import { prisma } from "@ojpp/db";
import { fetchSpeeches } from "../kokkai/client";

interface KokkaiSpeechRecord {
  speechID: string;
  session: number;
  nameOfHouse: string;
  nameOfMeeting: string;
  issue: string;
  date: string;
  speechOrder: number;
  speaker: string;
  speakerYomi: string | null;
  speakerGroup: string | null;
  speakerPosition: string | null;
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

async function main() {
  const args = process.argv.slice(2);
  const date = getRequiredArg(args, "--date");
  const house = getRequiredArg(args, "--house");
  const meeting = getRequiredArg(args, "--meeting");
  const maxRecords = Number(getArg(args, "--max") ?? "500");

  console.log(`Ingesting Diet meeting: ${date} ${house} ${meeting}`);

  let startRecord = 1;
  let processed = 0;
  let ingested = 0;
  let skipped = 0;
  const batchSize = 50;
  const politicianCache = new Map<string, string | null>();

  while (processed < maxRecords) {
    const remaining = maxRecords - processed;
    const take = Math.min(batchSize, remaining);

    const response: KokkaiSpeechResponse = await fetchSpeeches({
      nameOfHouse: house,
      nameOfMeeting: meeting,
      from: date,
      until: date,
      startRecord,
      maximumRecords: take,
    });

    const records = response.speechRecord ?? [];
    if (records.length === 0) {
      break;
    }

    console.log(
      `  Fetched ${records.length} speeches (${startRecord}-${startRecord + records.length - 1} of ${response.numberOfRecords})`,
    );

    for (const record of records) {
      processed++;

      // "会議録情報" is structural metadata, not an actual speaker statement.
      if (record.speaker === "会議録情報") {
        skipped++;
        continue;
      }

      const politicianId = await resolvePoliticianId(record.speaker, politicianCache);
      if (!politicianId) {
        console.warn(`  Skipping ${record.speechID}: politician not found for "${record.speaker}"`);
        skipped++;
        continue;
      }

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
          politicianId,
          title: `${record.nameOfMeeting} ${record.issue}`,
          content: cleanSpeechText(record.speech),
          meetingName: `${record.nameOfHouse} ${record.nameOfMeeting}`,
          sourceUrl: record.speechURL,
        },
      });

      ingested++;
    }

    if (!response.nextRecordPosition || processed >= maxRecords) {
      break;
    }
    startRecord = response.nextRecordPosition;
  }

  console.log(`Done. ingested=${ingested}, skipped=${skipped}, processed=${processed}`);
  await prisma.$disconnect();
}

async function resolvePoliticianId(
  speaker: string,
  cache: Map<string, string | null>,
): Promise<string | null> {
  if (cache.has(speaker)) {
    return cache.get(speaker) ?? null;
  }

  const politician = await prisma.politician.findFirst({
    where: {
      name: normalizeSpeakerName(speaker),
    },
    select: { id: true },
  });

  const politicianId = politician?.id ?? null;
  cache.set(speaker, politicianId);
  return politicianId;
}

function normalizeSpeakerName(name: string): string {
  return name.replace(/\s+/g, "").trim();
}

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

function getRequiredArg(args: string[], flag: string): string {
  const value = getArg(args, flag);
  if (!value) {
    throw new Error(`Missing required argument: ${flag}`);
  }
  return value;
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
