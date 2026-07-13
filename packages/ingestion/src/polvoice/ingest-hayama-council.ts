import { prisma } from "@ojpp/db";
import { fetchTranscript, listAvailableYears, listMeetings } from "./hayama/scraper";

/**
 * Ingest Hayama Town Council meeting minutes.
 *
 * Usage:
 *   pnpm ingest:hayama-council
 *   pnpm ingest:hayama-council -- --year 2025
 *   pnpm ingest:hayama-council -- --max 5
 */
async function main() {
  const args = process.argv.slice(2);
  const yearArg = getArg(args, "--year");
  const maxMeetings = Number(getArg(args, "--max") ?? "999");

  // Load Hayama politicians for name matching
  const hayamaPoliticians = await prisma.politician.findMany({
    where: { chamber: "LOCAL", municipality: "hayama" },
  });

  if (hayamaPoliticians.length === 0) {
    console.error("No Hayama politicians found. Run seed-hayama-politicians.ts first.");
    process.exit(1);
  }

  console.log(`Loaded ${hayamaPoliticians.length} Hayama politicians`);
  const politicianMap = new Map<string, string>();
  for (const p of hayamaPoliticians) {
    // Map both full name and name without spaces
    politicianMap.set(p.name, p.id);
    politicianMap.set(p.name.replace(/\s/g, ""), p.id);
    // Also try surname only for common matching
    const surname = p.name.split(/\s/)[0];
    if (surname && !politicianMap.has(surname)) {
      politicianMap.set(surname, p.id);
    }
  }

  // Determine years to scrape
  let years: string[];
  if (yearArg) {
    years = [yearArg];
  } else {
    years = await listAvailableYears();
    console.log(`Available years: [${years.join(", ")}]`);
  }

  let totalIngested = 0;
  let totalMeetings = 0;

  for (const year of years) {
    if (totalMeetings >= maxMeetings) break;

    console.log(`\n=== Year ${year} ===`);
    const meetings = await listMeetings(year);
    console.log(`Found ${meetings.length} meetings`);

    for (const meeting of meetings) {
      if (totalMeetings >= maxMeetings) break;
      totalMeetings++;

      console.log(`\n  [${totalMeetings}] ${meeting.title}`);
      console.log(`      Date: ${meeting.date ?? "unknown"}, FINO=${meeting.fino}`);

      try {
        const speeches = await fetchTranscript(meeting);
        console.log(`      Speeches: ${speeches.length}`);

        let meetingIngested = 0;
        for (const speech of speeches) {
          // Match speaker to politician
          const politicianId = matchPolitician(speech.speaker, politicianMap);
          if (!politicianId) {
            // Skip non-politician speakers (陳情提出人, 説明員, etc.)
            continue;
          }

          const sourceId = `hayama-${meeting.fino}-${speech.huid}`;

          try {
            await prisma.pVStatement.upsert({
              where: {
                source_sourceId: {
                  source: "LOCAL_COUNCIL_SPEECH",
                  sourceId,
                },
              },
              create: {
                politicianId,
                source: "LOCAL_COUNCIL_SPEECH",
                title: meeting.title,
                content: speech.text,
                spokenAt: meeting.date ? new Date(meeting.date) : new Date(),
                meetingName: meeting.title,
                sourceUrl: `https://hayama-gikai.gijiroku.com/voices/cgi/voiweb.exe?ACT=203&FINO=${meeting.fino}&HATSUGENMODE=1&HYOUJIMODE=0&STYLE=0`,
                sourceId,
              },
              update: {
                content: speech.text,
                title: meeting.title,
              },
            });
            meetingIngested++;
          } catch (error) {
            console.warn(`      Failed to upsert ${sourceId}:`, error);
          }
        }

        totalIngested += meetingIngested;
        console.log(`      Ingested: ${meetingIngested} politician speeches`);
      } catch (error) {
        console.warn(`      Failed to fetch transcript:`, error);
      }
    }
  }

  console.log(`\n=== Done ===`);
  console.log(`Total meetings processed: ${totalMeetings}`);
  console.log(`Total speeches ingested: ${totalIngested}`);
}

/**
 * Match a speaker name to a politician ID.
 * Handles variations like "伊東圭介" vs "伊東 圭介".
 */
function matchPolitician(
  speaker: string,
  politicianMap: Map<string, string>,
): string | null {
  // Direct match
  if (politicianMap.has(speaker)) return politicianMap.get(speaker)!;

  // Without spaces
  const noSpace = speaker.replace(/\s/g, "");
  if (politicianMap.has(noSpace)) return politicianMap.get(noSpace)!;

  // Surname only (risky but useful for small councils)
  const surname = speaker.split(/\s/)[0];
  if (surname && politicianMap.has(surname)) return politicianMap.get(surname)!;

  return null;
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
