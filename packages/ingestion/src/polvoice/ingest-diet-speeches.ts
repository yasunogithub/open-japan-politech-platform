import { prisma } from "@ojpp/db";
import { fetchSpeeches } from "../kokkai/client";

interface KokkaiSpeechRecord {
  speechID: string;
  session: number;
  nameOfHouse: string;
  nameOfMeeting: string;
  issue: string;
  date: string;
  speaker: string;
  speakerYomi: string;
  speakerGroup: string;
  speakerPosition: string;
  speakerRole: string | null;
  speech: string;
  speechURL: string;
  meetingURL: string;
}

interface KokkaiSpeechResponse {
  numberOfRecords: number;
  numberOfReturn: number;
  startRecord: number;
  nextRecordPosition: number | null;
  speechRecord: KokkaiSpeechRecord[] | null;
}

/**
 * Ingest Diet speeches for politicians already in the DB.
 *
 * Usage:
 *   pnpm ingest:diet-speeches
 *   pnpm ingest:diet-speeches -- --speaker "石破茂"
 *   pnpm ingest:diet-speeches -- --from 2024-01-01 --until 2024-12-31
 *   pnpm ingest:diet-speeches -- --max 100
 */
async function main() {
  const args = process.argv.slice(2);
  const speakerArg = getArg(args, "--speaker");
  const fromArg = getArg(args, "--from");
  const untilArg = getArg(args, "--until");
  const maxRecords = Number(getArg(args, "--max") ?? "500");

  if (speakerArg) {
    // Ingest for a specific speaker
    await ingestForSpeaker(speakerArg, { from: fromArg, until: untilArg, maxRecords });
  } else {
    // Ingest for all active national politicians in DB
    const politicians = await prisma.politician.findMany({
      where: {
        isActive: true,
        chamber: { not: "LOCAL" },
      },
    });

    console.log(`Found ${politicians.length} active national politicians`);

    for (const pol of politicians) {
      await ingestForSpeaker(pol.name, {
        from: fromArg,
        until: untilArg,
        maxRecords,
        politicianId: pol.id,
      });
    }
  }

  console.log("Done.");
}

async function ingestForSpeaker(
  speaker: string,
  opts: {
    from?: string | null;
    until?: string | null;
    maxRecords: number;
    politicianId?: string;
  },
) {
  console.log(`\nIngesting speeches for: ${speaker}`);

  // Resolve politician ID if not provided
  let politicianId = opts.politicianId;
  if (!politicianId) {
    const pol = await prisma.politician.findFirst({
      where: { name: speaker },
    });
    if (!pol) {
      console.warn(`  Politician "${speaker}" not found in DB, skipping`);
      return;
    }
    politicianId = pol.id;
  }

  let startRecord = 1;
  let totalIngested = 0;
  const batchSize = 50; // Kokkai API max per request

  while (totalIngested < opts.maxRecords) {
    const remaining = opts.maxRecords - totalIngested;
    const take = Math.min(batchSize, remaining);

    const response: KokkaiSpeechResponse = await fetchSpeeches({
      speaker,
      from: opts.from ?? undefined,
      until: opts.until ?? undefined,
      startRecord,
      maximumRecords: take,
    });

    if (!response.speechRecord || response.speechRecord.length === 0) {
      console.log(`  No more speeches found (total API records: ${response.numberOfRecords})`);
      break;
    }

    console.log(
      `  Fetched ${response.speechRecord.length} speeches (${startRecord}-${startRecord + response.speechRecord.length - 1} of ${response.numberOfRecords})`,
    );

    for (const record of response.speechRecord) {
      try {
        await prisma.pVStatement.upsert({
          where: {
            source_sourceId: {
              source: "DIET_SPEECH",
              sourceId: record.speechID,
            },
          },
          create: {
            politicianId,
            source: "DIET_SPEECH",
            title: `${record.nameOfMeeting} ${record.issue}`,
            content: cleanSpeechText(record.speech),
            spokenAt: new Date(record.date),
            meetingName: `${record.nameOfHouse} ${record.nameOfMeeting}`,
            sourceUrl: record.speechURL,
            sourceId: record.speechID,
          },
          update: {
            content: cleanSpeechText(record.speech),
            title: `${record.nameOfMeeting} ${record.issue}`,
            meetingName: `${record.nameOfHouse} ${record.nameOfMeeting}`,
            sourceUrl: record.speechURL,
          },
        });
        totalIngested++;
      } catch (error) {
        console.warn(`  Failed to upsert speech ${record.speechID}:`, error);
      }
    }

    if (!response.nextRecordPosition) break;
    startRecord = response.nextRecordPosition;
  }

  console.log(`  Ingested ${totalIngested} speeches for ${speaker}`);
}

/** Remove leading role markers like "○内閣総理大臣（石破茂君）" */
function cleanSpeechText(text: string): string {
  return text
    .replace(/^○[^）]+）\s*/, "")
    .replace(/\r\n/g, "\n")
    .trim();
}

function getArg(args: string[], flag: string): string | null {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return null;
  return args[idx + 1];
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
