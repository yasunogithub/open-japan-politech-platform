import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";

import type { Chamber } from "@ojpp/db";
import { prisma } from "@ojpp/db";

import { fetchSpeeches } from "../kokkai/client";

interface KokkaiSpeechRecord {
  speechID: string;
  nameOfHouse: string;
  nameOfMeeting: string;
  issue: string;
  date: string;
  speaker: string;
  speakerYomi: string | null;
  speakerGroup: string | null;
  speech: string;
  speechURL: string;
}

interface KokkaiSpeechResponse {
  numberOfRecords: number;
  numberOfReturn: number;
  startRecord: number;
  nextRecordPosition: number | null;
  speechRecord: KokkaiSpeechRecord[] | null;
}

export interface Checkpoint {
  from: string;
  until: string;
  startRecord: number;
  processed: number;
  ingested: number;
  skippedMetadata: number;
  createdPoliticians: number;
  lastSpeechId: string | null;
  updatedAt: string;
  completedAt: string | null;
}

export interface IngestDietBulkRangeOptions {
  from: string;
  until: string;
  checkpointPath?: string;
  maxPages?: number;
  resume?: boolean;
  log?: (...args: unknown[]) => void;
}

export async function ingestDietBulkRange({
  from,
  until,
  checkpointPath = "tmp/polvoice-diet-bulk-checkpoint.json",
  maxPages = 0,
  resume = false,
  log = console.log,
}: IngestDietBulkRangeOptions) {
  const checkpoint = resume
    ? await loadCheckpoint(checkpointPath, from, until)
    : createCheckpoint(from, until);

  if (checkpoint.completedAt) {
    log(
      `Skipping completed range ${checkpoint.from}..${checkpoint.until} (completed at ${checkpoint.completedAt})`,
    );
    return checkpoint;
  }

  let pageCount = 0;
  const politicianCache = new Map<string, string | null>();

  log(
    `Starting bulk Diet ingest from ${checkpoint.from} to ${checkpoint.until} at startRecord=${checkpoint.startRecord}`,
  );

  while (true) {
    if (maxPages > 0 && pageCount >= maxPages) {
      console.log(`Reached max pages: ${maxPages}`);
      break;
    }

    const response: KokkaiSpeechResponse = await fetchSpeeches({
      from: checkpoint.from,
      until: checkpoint.until,
      startRecord: checkpoint.startRecord,
      maximumRecords: 50,
    });

    const records = response.speechRecord ?? [];
    if (records.length === 0) {
      checkpoint.completedAt = new Date().toISOString();
      await writeCheckpoint(checkpointPath, checkpoint);
      log("No more records.");
      break;
    }

    pageCount++;
    log(
      `Page ${pageCount}: fetched ${records.length} speeches (${checkpoint.startRecord}-${checkpoint.startRecord + records.length - 1} of ${response.numberOfRecords})`,
    );

    for (const record of records) {
      checkpoint.processed++;
      checkpoint.lastSpeechId = record.speechID;

      if (record.speaker === "会議録情報") {
        checkpoint.skippedMetadata++;
        continue;
      }

      const resolution = await ensurePoliticianForSpeaker(record, politicianCache);
      if (resolution.created) {
        checkpoint.createdPoliticians++;
      }

      await prisma.pVStatement.upsert({
        where: {
          source_sourceId: {
            source: "DIET_SPEECH",
            sourceId: record.speechID,
          },
        },
        create: {
          politicianId: resolution.politicianId,
          source: "DIET_SPEECH",
          title: `${record.nameOfMeeting} ${record.issue}`,
          content: cleanSpeechText(record.speech),
          spokenAt: new Date(record.date),
          meetingName: `${record.nameOfHouse} ${record.nameOfMeeting}`,
          sourceUrl: record.speechURL,
          sourceId: record.speechID,
        },
        update: {
          politicianId: resolution.politicianId,
          title: `${record.nameOfMeeting} ${record.issue}`,
          content: cleanSpeechText(record.speech),
          meetingName: `${record.nameOfHouse} ${record.nameOfMeeting}`,
          sourceUrl: record.speechURL,
        },
      });

      checkpoint.ingested++;
    }

    checkpoint.startRecord = response.nextRecordPosition ?? checkpoint.startRecord + records.length;
    checkpoint.updatedAt = new Date().toISOString();
    if (!response.nextRecordPosition) {
      checkpoint.completedAt = checkpoint.updatedAt;
    }
    await writeCheckpoint(checkpointPath, checkpoint);

    if (!response.nextRecordPosition) {
      log("Reached final page.");
      break;
    }
  }

  log(
    `Done. processed=${checkpoint.processed}, ingested=${checkpoint.ingested}, metadataSkipped=${checkpoint.skippedMetadata}, createdPoliticians=${checkpoint.createdPoliticians}, lastSpeechId=${checkpoint.lastSpeechId}`,
  );
  return checkpoint;
}

async function ensurePoliticianForSpeaker(
  record: KokkaiSpeechRecord,
  cache: Map<string, string | null>,
): Promise<{ politicianId: string; created: boolean }> {
  const cacheKey = `${record.nameOfHouse}:${record.speaker}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    return { politicianId: cached, created: false };
  }

  const normalizedName = normalizeSpeakerName(record.speaker);
  const existing = await prisma.politician.findFirst({
    where: { name: normalizedName },
    select: { id: true },
  });
  if (existing) {
    cache.set(cacheKey, existing.id);
    return { politicianId: existing.id, created: false };
  }

  const [party, prefecture] = await Promise.all([
    record.speakerGroup
      ? prisma.party.findFirst({
          where: {
            OR: [{ name: record.speakerGroup }, { shortName: record.speakerGroup }],
          },
          select: { id: true },
        })
      : Promise.resolve(null),
    resolvePrefectureFromSpeech(record),
  ]);

  const created = await prisma.politician.create({
    data: {
      name: normalizedName,
      nameKana: record.speakerYomi,
      partyId: party?.id,
      chamber: inferChamber(record.nameOfHouse),
      district: null,
      prefectureId: prefecture?.id,
      isActive: false,
    },
    select: { id: true },
  });

  cache.set(cacheKey, created.id);
  console.log(`  Created placeholder politician: ${normalizedName}`);

  return { politicianId: created.id, created: true };
}

async function resolvePrefectureFromSpeech(record: KokkaiSpeechRecord) {
  const match = record.speech.match(/([^\s　]{2,4}[都道府県])(?:選出|区|君)/);
  if (!match) return null;
  return prisma.prefecture.findFirst({
    where: { name: match[1] },
    select: { id: true },
  });
}

function inferChamber(nameOfHouse: string): Chamber {
  return nameOfHouse === "参議院" ? "HOUSE_OF_COUNCILLORS" : "HOUSE_OF_REPRESENTATIVES";
}

function normalizeSpeakerName(name: string) {
  return name.replace(/\s+/g, "").trim();
}

function cleanSpeechText(text: string) {
  return text
    .replace(/^○[^）]+）\s*/, "")
    .replace(/\r\n/g, "\n")
    .trim();
}

function createCheckpoint(from: string, until: string): Checkpoint {
  return {
    from,
    until,
    startRecord: 1,
    processed: 0,
    ingested: 0,
    skippedMetadata: 0,
    createdPoliticians: 0,
    lastSpeechId: null,
    updatedAt: new Date().toISOString(),
    completedAt: null,
  };
}

async function loadCheckpoint(path: string, from: string, until: string) {
  try {
    const raw = await readFile(path, "utf8");
    const parsed = JSON.parse(raw) as Checkpoint;
    if (parsed.from !== from || parsed.until !== until) {
      throw new Error(`Checkpoint range mismatch: expected ${from}..${until}, got ${parsed.from}..${parsed.until}`);
    }
    return parsed;
  } catch {
    return createCheckpoint(from, until);
  }
}

async function writeCheckpoint(path: string, checkpoint: Checkpoint) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(checkpoint, null, 2));
}

async function main() {
  const args = process.argv.slice(2);
  const from = getRequiredArg(args, "--from");
  const until = getRequiredArg(args, "--until");
  const checkpointPath = getArg(args, "--checkpoint") ?? "tmp/polvoice-diet-bulk-checkpoint.json";
  const maxPages = Number(getArg(args, "--max-pages") ?? "0");
  const resume = args.includes("--resume");

  await ingestDietBulkRange({
    from,
    until,
    checkpointPath,
    maxPages,
    resume,
  });
  await prisma.$disconnect();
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

const isEntrypoint =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  main().catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
}
