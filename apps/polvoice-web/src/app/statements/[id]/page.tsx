import { prisma } from "@ojpp/db";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

const SOURCE_LABELS: Record<string, string> = {
  DIET_SPEECH: "National Diet Speech",
  DIET_QUESTION: "Diet Question",
  LOCAL_COUNCIL_SPEECH: "Local Council Speech",
  PRESS_CONFERENCE: "Press Conference",
  SNS_POST: "SNS Post",
};

export default async function StatementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const statement = await prisma.pVStatement.findUnique({
    where: { id },
    include: { politician: { include: { party: true } } },
  });

  if (!statement) notFound();

  // Fetch surrounding speeches from the same meeting for context
  const contextStatements = statement.meetingName
    ? await prisma.pVStatement.findMany({
        where: {
          meetingName: statement.meetingName,
          spokenAt: statement.spokenAt,
          id: { not: statement.id },
        },
        orderBy: { sourceId: "asc" },
        include: { politician: true },
        take: 100,
      })
    : [];

  // Find the position of current statement in the meeting
  const allInMeeting = [statement, ...contextStatements].sort((a, b) =>
    (a.sourceId ?? "").localeCompare(b.sourceId ?? ""),
  );
  const currentIdx = allInMeeting.findIndex((s) => s.id === id);
  const prevStatements = allInMeeting.slice(Math.max(0, currentIdx - 2), currentIdx);
  const nextStatements = allInMeeting.slice(currentIdx + 1, currentIdx + 3);

  const meetingUrl = statement.meetingName
    ? `/meetings/${new Date(statement.spokenAt).toISOString().slice(0, 10)}/${encodeURIComponent(statement.meetingName)}?highlight=${id}`
    : null;

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <Link href="/timeline" className="mb-6 inline-block text-sm text-emerald-400 hover:text-emerald-300">
        &larr; Back to Timeline
      </Link>

      <div className="rounded-lg border border-white/6 bg-white/3 p-6">
        {/* Header */}
        <div className="flex items-center gap-2 text-sm text-[#8b949e]">
          <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-400">
            {SOURCE_LABELS[statement.source] ?? statement.source}
          </span>
          <time className="font-mono">
            {new Date(statement.spokenAt).toLocaleDateString("ja-JP", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </time>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-white">{statement.title}</h1>

        {statement.meetingName && (
          <p className="mt-1 text-sm text-[#6b7280]">{statement.meetingName}</p>
        )}

        {/* Speaker info */}
        <div className="mt-4 flex items-center gap-3 rounded-lg border border-white/6 bg-white/3 p-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            {statement.politician.name.charAt(0)}
          </div>
          <div>
            <Link
              href={`/politicians/${statement.politician.id}`}
              className="font-medium text-white hover:text-emerald-400"
            >
              {statement.politician.name}
            </Link>
            {statement.politician.party && (
              <p className="text-xs text-[#6b7280]">
                {statement.politician.party.name}
                {statement.politician.chamber === "LOCAL" && statement.politician.municipality && (
                  <> | {statement.politician.municipality}</>
                )}
              </p>
            )}
          </div>
        </div>

        {/* Summary */}
        {statement.summary && (
          <div className="mt-6 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4">
            <h3 className="mb-2 text-sm font-semibold text-emerald-400">AI Summary</h3>
            <p className="text-sm text-[#8b949e]">{statement.summary}</p>
          </div>
        )}

        {/* Full text */}
        <div className="mt-6">
          <h3 className="mb-3 text-sm font-semibold text-[#8b949e]">Full Text</h3>
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#c9d1d9]">
            {statement.content}
          </div>
        </div>

        {/* Context: surrounding speeches */}
        {(prevStatements.length > 0 || nextStatements.length > 0) && (
          <div className="mt-6 border-t border-white/6 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#8b949e]">Meeting Context</h3>
              {meetingUrl && (
                <Link href={meetingUrl} className="text-xs text-emerald-400 hover:text-emerald-300">
                  View full meeting ({allInMeeting.length} speeches) &rarr;
                </Link>
              )}
            </div>
            <div className="space-y-2">
              {prevStatements.map((s) => (
                <Link
                  key={s.id}
                  href={`/statements/${s.id}`}
                  className="block rounded border border-white/4 bg-white/2 p-3 text-xs text-[#6b7280] hover:border-white/8"
                >
                  <span className="text-[#8b949e]">{s.politician.name}</span>
                  <span className="ml-2">{s.content.slice(0, 120)}...</span>
                </Link>
              ))}
              <div className="rounded border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs">
                <span className="text-emerald-400">{statement.politician.name}</span>
                <span className="ml-2 text-[#c9d1d9]">{statement.content.slice(0, 120)}...</span>
                <span className="ml-1 text-emerald-400/60">(current)</span>
              </div>
              {nextStatements.map((s) => (
                <Link
                  key={s.id}
                  href={`/statements/${s.id}`}
                  className="block rounded border border-white/4 bg-white/2 p-3 text-xs text-[#6b7280] hover:border-white/8"
                >
                  <span className="text-[#8b949e]">{s.politician.name}</span>
                  <span className="ml-2">{s.content.slice(0, 120)}...</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Source URL */}
        {statement.sourceUrl && (
          <div className="mt-6 border-t border-white/6 pt-4">
            <a
              href={statement.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-emerald-400 hover:text-emerald-300"
            >
              View original source &rarr;
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
