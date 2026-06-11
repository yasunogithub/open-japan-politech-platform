import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { prisma } from "@ojpp/db";

import { ingestDietBulkRange } from "./ingest-diet-bulk";

interface LoopProgress {
  from: string;
  until: string;
  chunk: "monthly" | "yearly";
  currentIndex: number;
  completedRanges: number;
  updatedAt: string;
}

async function main() {
  const args = process.argv.slice(2);
  const from = getRequiredArg(args, "--from");
  const until = getRequiredArg(args, "--until");
  const chunk = (getArg(args, "--chunk") ?? "monthly") as "monthly" | "yearly";
  const checkpointDir = getArg(args, "--checkpoint-dir") ?? "tmp/polvoice-diet-all";
  const maxRanges = Number(getArg(args, "--max-ranges") ?? "0");
  const resume = args.includes("--resume");

  if (chunk !== "monthly" && chunk !== "yearly") {
    throw new Error(`Unsupported chunk: ${chunk}`);
  }

  const ranges = chunk === "yearly" ? buildYearRanges(from, until) : buildMonthRanges(from, until);
  const progressPath = join(checkpointDir, "progress.json");
  let progress = resume
    ? await loadProgress(progressPath, from, until, chunk)
    : createProgress(from, until, chunk);

  console.log(
    `Starting Diet loop ingest: ${from}..${until}, chunk=${chunk}, resume=${resume}, totalRanges=${ranges.length}`,
  );

  for (let index = progress.currentIndex; index < ranges.length; index++) {
    if (maxRanges > 0 && index - progress.currentIndex >= maxRanges) {
      console.log(`Reached max ranges: ${maxRanges}`);
      break;
    }

    const range = ranges[index];
    const checkpointPath = join(checkpointDir, `${range.from}_${range.until}.json`);

    console.log(`[${index + 1}/${ranges.length}] ${range.from}..${range.until}`);
    const checkpoint = await ingestDietBulkRange({
      from: range.from,
      until: range.until,
      checkpointPath,
      resume: true,
    });

    if (checkpoint.completedAt) {
      progress.completedRanges = index + 1;
      progress.currentIndex = index + 1;
      progress.updatedAt = new Date().toISOString();
      await writeProgress(progressPath, progress);
    } else {
      progress.currentIndex = index;
      progress.updatedAt = new Date().toISOString();
      await writeProgress(progressPath, progress);
      console.log(`Paused on incomplete range ${range.from}..${range.until}`);
      break;
    }
  }

  console.log(
    `Loop ingest progress: completedRanges=${progress.completedRanges}/${ranges.length}, nextIndex=${progress.currentIndex + 1}`,
  );

  await prisma.$disconnect();
}

function buildMonthRanges(from: string, until: string) {
  const ranges: Array<{ from: string; until: string }> = [];
  let cursor = startOfMonth(parseDate(from));
  const end = parseDate(until);

  while (cursor <= end) {
    const monthStart = cursor;
    const monthEnd = endOfMonth(monthStart);
    ranges.push({
      from: formatDate(maxDate(monthStart, parseDate(from))),
      until: formatDate(minDate(monthEnd, end)),
    });
    cursor = addMonths(cursor, 1);
  }

  return ranges;
}

function buildYearRanges(from: string, until: string) {
  const ranges: Array<{ from: string; until: string }> = [];
  let year = parseDate(from).getUTCFullYear();
  const end = parseDate(until);
  const endYear = end.getUTCFullYear();

  while (year <= endYear) {
    const yearStart = new Date(Date.UTC(year, 0, 1));
    const yearEnd = new Date(Date.UTC(year, 11, 31));
    ranges.push({
      from: formatDate(maxDate(yearStart, parseDate(from))),
      until: formatDate(minDate(yearEnd, end)),
    });
    year++;
  }

  return ranges;
}

function startOfMonth(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function endOfMonth(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
}

function addMonths(date: Date, months: number) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
}

function parseDate(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date: ${value}`);
  }
  return parsed;
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function maxDate(left: Date, right: Date) {
  return left > right ? left : right;
}

function minDate(left: Date, right: Date) {
  return left < right ? left : right;
}

function createProgress(from: string, until: string, chunk: "monthly" | "yearly"): LoopProgress {
  return {
    from,
    until,
    chunk,
    currentIndex: 0,
    completedRanges: 0,
    updatedAt: new Date().toISOString(),
  };
}

async function loadProgress(
  path: string,
  from: string,
  until: string,
  chunk: "monthly" | "yearly",
) {
  try {
    const raw = await readFile(path, "utf8");
    const parsed = JSON.parse(raw) as LoopProgress;
    if (parsed.from !== from || parsed.until !== until || parsed.chunk !== chunk) {
      throw new Error("Loop progress range mismatch");
    }
    return parsed;
  } catch {
    return createProgress(from, until, chunk);
  }
}

async function writeProgress(path: string, progress: LoopProgress) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(progress, null, 2));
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
