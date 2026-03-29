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
