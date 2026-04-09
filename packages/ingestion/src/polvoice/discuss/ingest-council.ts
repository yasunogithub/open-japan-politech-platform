/**
 * Unified local council ingestion script.
 *
 * Scrapes meeting transcripts from Discuss (議事録センター) system municipalities
 * and upserts them into the database. Auto-creates Politician records for
 * unknown speakers.
 *
 * Usage:
 *   pnpm ingest:council -- --municipality hayama --max 5
 *   pnpm ingest:council -- --all --max 20
 *   pnpm ingest:council -- --all --year 2025
 */

import { prisma } from "@ojpp/db";
import { fetchTranscript, listAvailableYears, listMeetings } from "./scraper";
import { findMunicipality, loadMunicipalities } from "./municipalities";
import type { MunicipalityConfig } from "./municipalities";

async function main() {
  const args = process.argv.slice(2);
  const municipalityArg = getArg(args, "--municipality");
  const allFlag = args.includes("--all");
  const yearArg = getArg(args, "--year");
  const maxMeetings = Number(getArg(args, "--max") ?? "999");

  if (!municipalityArg && !allFlag) {
    console.error("Usage: --municipality <id> or --all");
    process.exit(1);
  }

  let targets: MunicipalityConfig[];
  if (allFlag) {
    targets = loadMunicipalities();
    console.log(`Processing all ${targets.length} municipalities`);
  } else {
    const config = findMunicipality(municipalityArg!);
    if (!config) {
      console.error(`Municipality "${municipalityArg}" not found in registry`);
      process.exit(1);
    }
    targets = [config];
  }

  let grandTotalIngested = 0;
  let grandTotalMeetings = 0;

  for (const config of targets) {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`Municipality: ${config.name} (${config.id})`);
    console.log(`URL: ${config.baseUrl}`);
    console.log(`${"=".repeat(60)}`);

    try {
      const result = await ingestMunicipality(config, { yearArg, maxMeetings });
      grandTotalIngested += result.ingested;
      grandTotalMeetings += result.meetings;
    } catch (error) {
      console.error(`Failed to ingest ${config.id}:`, error);
    }
  }

  console.log(`\n${"=".repeat(60)}`);
  console.log(`Grand Total: ${grandTotalMeetings} meetings, ${grandTotalIngested} speeches`);
}

async function ingestMunicipality(
  config: MunicipalityConfig,
  opts: { yearArg: string | null; maxMeetings: number },
): Promise<{ meetings: number; ingested: number }> {
  // Load existing politicians for this municipality
  const existingPoliticians = await prisma.politician.findMany({
    where: { chamber: "LOCAL", municipality: config.id },
  });

  const politicianMap = new Map<string, string>();
  for (const p of existingPoliticians) {
    politicianMap.set(p.name, p.id);
    politicianMap.set(p.name.replace(/\s/g, ""), p.id);
    const surname = p.name.split(/\s/)[0];
    if (surname && !politicianMap.has(surname)) {
      politicianMap.set(surname, p.id);
    }
  }
  console.log(`  Loaded ${existingPoliticians.length} existing politicians`);

  // Determine years
  let years: string[];
  if (opts.yearArg) {
    years = [opts.yearArg];
  } else {
    years = await listAvailableYears(config.baseUrl);
    console.log(`  Available years: ${years.join(", ")}`);
  }

  let totalIngested = 0;
  let totalMeetings = 0;

  for (const year of years) {
    if (totalMeetings >= opts.maxMeetings) break;

    console.log(`\n  === Year ${year} ===`);
    const meetings = await listMeetings(config.baseUrl, year);
    console.log(`  Found ${meetings.length} meetings`);

    for (const meeting of meetings) {
      if (totalMeetings >= opts.maxMeetings) break;
      totalMeetings++;

      console.log(`\n    [${totalMeetings}] ${meeting.title}`);
      console.log(`        Date: ${meeting.date ?? "unknown"}, FINO=${meeting.fino}`);

      try {
        const speeches = await fetchTranscript(config.baseUrl, meeting);
        console.log(`        Speeches: ${speeches.length}`);

        let meetingIngested = 0;
        for (const speech of speeches) {
          const speakerName = cleanSpeakerName(speech.speaker);

          // Skip role-only speakers (部長, 課長, etc.)
          if (isRoleOnly(speakerName)) continue;

          // Try to match to existing politician
          let politicianId = matchPolitician(speakerName, politicianMap);

          // Auto-create politician if not found
          if (!politicianId) {
            politicianId = await createPolitician(config, speakerName, politicianMap);
            console.log(`        Auto-created politician: ${speakerName}`);
          }

          const sourceId = `${config.id}-${meeting.fino}-${speech.huid}`;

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
                speakerName: speech.speaker,
                spokenAt: meeting.date ? new Date(meeting.date) : new Date("1900-01-01"),
                meetingName: meeting.title,
                sourceUrl: `${config.baseUrl}?ACT=203&FINO=${meeting.fino}&HATSUGENMODE=1&HYOUJIMODE=0&STYLE=0`,
                sourceId,
              },
              update: {
                content: speech.text,
                title: meeting.title,
                speakerName: speech.speaker,
              },
            });
            meetingIngested++;
          } catch (error) {
            console.warn(`        Failed to upsert ${sourceId}:`, error);
          }
        }

        totalIngested += meetingIngested;
        console.log(`        Ingested: ${meetingIngested} speeches`);
      } catch (error) {
        console.warn(`        Failed to fetch transcript:`, error);
      }
    }
  }

  console.log(`\n  --- ${config.name} ---`);
  console.log(`  Meetings: ${totalMeetings}, Speeches: ${totalIngested}`);

  return { meetings: totalMeetings, ingested: totalIngested };
}

function matchPolitician(
  speaker: string,
  politicianMap: Map<string, string>,
): string | null {
  if (politicianMap.has(speaker)) return politicianMap.get(speaker)!;

  const noSpace = speaker.replace(/[\s\u3000]/g, "");
  if (politicianMap.has(noSpace)) return politicianMap.get(noSpace)!;

  // Surname-only matching removed: too risky for large councils with duplicate surnames.
  // Unmatched speakers will be auto-created as new Politician records.
  return null;
}

async function createPolitician(
  config: MunicipalityConfig,
  speakerName: string,
  politicianMap: Map<string, string>,
): Promise<string> {
  const id = `${config.id}-${speakerName.replace(/[\s\u3000]/g, "")}`;

  const politician = await prisma.politician.upsert({
    where: { id },
    create: {
      id,
      name: speakerName,
      chamber: "LOCAL",
      municipality: config.id,
      isActive: true,
    },
    update: {},
  });

  // Update the map for subsequent matches
  politicianMap.set(speakerName, politician.id);
  politicianMap.set(speakerName.replace(/[\s\u3000]/g, ""), politician.id);

  return politician.id;
}

const ROLE_ONLY_PATTERNS = [
  /^議長$/,
  /^副議長$/,
  /^委員長$/,
  /^副委員長$/,
  /^事務局/,
  /^書記$/,
  /^説明員$/,
  /^陳情提出人$/,
  /^参考人$/,
  /^年長委員$/,
  /^答$/,
  /部長$/,
  /課長/,
  /局長$/,
  /室長$/,
  /館長$/,
  /^市長$/,
  /^副市長$/,
  /^区長$/,
  /^副区長$/,
  /^町長$/,
  /^村長$/,
  /^教育長$/,
  /^議事課/,
];

function isRoleOnly(speaker: string): boolean {
  const trimmed = speaker.trim();
  if (!trimmed) return true;
  // Single character is never a valid politician name
  if (trimmed.length <= 1) return true;
  return ROLE_ONLY_PATTERNS.some((p) => p.test(trimmed));
}

function cleanSpeakerName(name: string): string {
  return name
    .replace(/[\s\u3000]+議員$/, "")  // "永井浩介　議員" -> "永井浩介"
    .replace(/[\s\u3000]+$/, "")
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
