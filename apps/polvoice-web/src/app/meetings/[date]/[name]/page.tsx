import { prisma } from "@ojpp/db";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

const SOURCE_LABELS: Record<string, string> = {
  DIET_SPEECH: "National Diet",
  LOCAL_COUNCIL_SPEECH: "Local Council",
};

export default async function MeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ date: string; name: string }>;
  searchParams: Promise<{ highlight?: string }>;
}) {
  const { date, name: rawName } = await params;
  const { highlight } = await searchParams;
  const meetingName = decodeURIComponent(rawName);

  // Fetch all statements from this meeting, ordered by sourceId (preserves speech order)
  const statements = await prisma.pVStatement.findMany({
    where: {
      spokenAt: new Date(date),
      meetingName: { contains: meetingName },
    },
    orderBy: { sourceId: "asc" },
    include: { politician: { include: { party: true } } },
  });

  if (statements.length === 0) notFound();

  const meetingTitle = statements[0].meetingName ?? meetingName;
  const source = statements[0].source;
  const dateStr = new Date(date).toLocaleDateString("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <Link href="/timeline" className="mb-6 inline-block text-sm text-emerald-400 hover:text-emerald-300">
        &larr; Back to Timeline
      </Link>

      {/* Meeting header */}
      <div className="mb-8 rounded-lg border border-white/6 bg-white/3 p-6">
        <div className="flex items-center gap-2 text-sm text-[#8b949e]">
          <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-400">
            {SOURCE_LABELS[source] ?? source}
          </span>
          <time className="font-mono">{dateStr}</time>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-white">{meetingTitle}</h1>
        <p className="mt-1 text-sm text-[#6b7280]">
          {statements.length} speeches by{" "}
          {new Set(statements.map((s) => s.politician.name)).size} speakers
        </p>
      </div>

      {/* Transcript */}
      <div className="space-y-4">
        {statements.map((stmt, i) => {
          const isHighlighted = stmt.id === highlight;
          const prevSpeaker = i > 0 ? statements[i - 1].politician.id : null;
          const isSameSpeaker = stmt.politician.id === prevSpeaker;

          return (
            <div
              key={stmt.id}
              id={stmt.id}
              className={`rounded-lg border p-4 transition-colors ${
                isHighlighted
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : "border-white/6 bg-white/3"
              }`}
            >
              {/* Speaker header (skip if same speaker as previous) */}
              {!isSameSpeaker && (
                <div className="mb-2 flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 text-sm text-emerald-400">
                    {stmt.politician.name.charAt(0)}
                  </div>
                  <div>
                    <Link
                      href={`/politicians/${stmt.politician.id}`}
                      className="text-sm font-medium text-white hover:text-emerald-400"
                    >
                      {stmt.politician.name}
                    </Link>
                    {stmt.politician.party && (
                      <span className="ml-2 text-xs text-[#6b7280]">
                        {stmt.politician.party.shortName ?? stmt.politician.party.name}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Speech text */}
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#c9d1d9]">
                {stmt.content}
              </div>

              {/* Link to individual statement */}
              <div className="mt-2 text-right">
                <Link
                  href={`/statements/${stmt.id}`}
                  className="text-xs text-[#6b7280] hover:text-emerald-400"
                >
                  #{i + 1}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
