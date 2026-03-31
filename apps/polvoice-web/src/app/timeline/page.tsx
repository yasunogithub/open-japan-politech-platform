import { prisma } from "@ojpp/db";
import Link from "next/link";

export const dynamic = "force-dynamic";

const SOURCE_LABELS: Record<string, string> = {
  DIET_SPEECH: "National Diet",
  DIET_QUESTION: "Diet Question",
  LOCAL_COUNCIL_SPEECH: "Local Council",
  PRESS_CONFERENCE: "Press Conference",
  SNS_POST: "SNS",
};

interface SearchParams {
  page?: string;
  source?: string;
  politician?: string;
}

export default async function TimelinePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const limit = 20;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {};
  if (params.source) where.source = params.source;
  if (params.politician) where.politicianId = params.politician;

  const [statements, total] = await Promise.all([
    prisma.pVStatement.findMany({
      where,
      skip,
      take: limit,
      orderBy: { spokenAt: "desc" },
      include: { politician: { include: { party: true } } },
    }),
    prisma.pVStatement.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="mb-8 text-2xl font-bold text-white">Timeline</h1>

      {statements.length === 0 ? (
        <p className="text-[#6b7280]">No statements found.</p>
      ) : (
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute top-0 left-4 h-full w-px bg-emerald-500/30" />

          <div className="space-y-6">
            {statements.map((stmt) => (
              <div key={stmt.id} className="relative pl-12">
                {/* Timeline dot */}
                <div className="absolute top-2 left-2.5 h-3 w-3 rounded-full border-2 border-emerald-500 bg-[#0f0f23]" />

                <Link
                  href={`/statements/${stmt.id}`}
                  className="block rounded-lg border border-white/6 bg-white/3 p-4 transition-colors hover:border-white/12 hover:bg-white/6"
                >
                  <div className="flex items-center gap-2 text-sm text-[#8b949e]">
                    <time className="font-mono text-xs text-emerald-400">
                      {new Date(stmt.spokenAt).toLocaleDateString("ja-JP")}
                    </time>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs">
                      {SOURCE_LABELS[stmt.source] ?? stmt.source}
                    </span>
                    <span>{stmt.politician.name}</span>
                    {stmt.politician.party && (
                      <span className="text-[#6b7280]">
                        ({stmt.politician.party.shortName ?? stmt.politician.party.name})
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 font-medium text-white">{stmt.title}</h3>
                  {stmt.meetingName && (
                    <p className="mt-1 text-xs text-[#6b7280]">{stmt.meetingName}</p>
                  )}
                  <p className="mt-2 line-clamp-3 text-sm text-[#8b949e]">
                    {stmt.content.slice(0, 300)}
                  </p>
                </Link>
                {stmt.meetingName && (
                  <Link
                    href={`/meetings/${new Date(stmt.spokenAt).toISOString().slice(0, 10)}/${encodeURIComponent(stmt.meetingName)}`}
                    className="mt-1 block pl-4 text-xs text-[#6b7280] hover:text-emerald-400"
                  >
                    View full meeting &rarr;
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-4">
          {page > 1 && (
            <Link
              href={`/timeline?page=${page - 1}`}
              className="rounded border border-white/10 px-4 py-2 text-sm text-[#8b949e] hover:border-white/20"
            >
              Previous
            </Link>
          )}
          <span className="text-sm text-[#6b7280]">
            Page {page} of {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={`/timeline?page=${page + 1}`}
              className="rounded border border-white/10 px-4 py-2 text-sm text-[#8b949e] hover:border-white/20"
            >
              Next
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
