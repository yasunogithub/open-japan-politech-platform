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

const CHAMBER_LABELS: Record<string, string> = {
  HOUSE_OF_REPRESENTATIVES: "House of Representatives",
  HOUSE_OF_COUNCILLORS: "House of Councillors",
  LOCAL: "Local Council",
};

export default async function Home() {
  const [statementCount, politicianCount, recentStatements, sourceCounts] = await Promise.all([
    prisma.pVStatement.count(),
    prisma.politician.count({ where: { statements: { some: {} } } }),
    prisma.pVStatement.findMany({
      take: 10,
      orderBy: { spokenAt: "desc" },
      include: { politician: { include: { party: true } } },
    }),
    prisma.pVStatement.groupBy({
      by: ["source"],
      _count: { id: true },
    }),
  ]);

  const sourceMap: Record<string, number> = {};
  for (const item of sourceCounts) {
    sourceMap[item.source] = item._count.id;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0f0f23] to-[#0d1a2d]">
      {/* Hero */}
      <section className="px-6 pt-16 pb-12 text-center">
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
          <span className="text-emerald-400">Pol</span>Voice
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-[#8b949e]">
          Political statements from national Diet members and local council members,
          searchable in chronological order.
        </p>
      </section>

      <div className="mx-auto max-w-7xl px-6 pb-16">
        {/* Stats */}
        <section className="mb-10 grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatCard label="Statements" value={statementCount} />
          <StatCard label="Politicians" value={politicianCount} />
          <StatCard label="Diet Speeches" value={sourceMap.DIET_SPEECH ?? 0} />
          <StatCard label="Local Council" value={sourceMap.LOCAL_COUNCIL_SPEECH ?? 0} />
        </section>

        {/* Source breakdown */}
        {Object.keys(sourceMap).length > 0 && (
          <section className="mb-10">
            <h3 className="mb-4 text-lg font-semibold text-white">By Source</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(sourceMap).map(([source, count]) => (
                <div
                  key={source}
                  className="rounded-lg border border-white/6 bg-white/3 px-4 py-3"
                >
                  <span className="text-sm text-[#8b949e]">{SOURCE_LABELS[source] ?? source}</span>
                  <span className="ml-2 text-lg font-bold text-emerald-400">{count}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Recent statements */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-white">Recent Statements</h3>
            <Link href="/timeline" className="text-sm text-emerald-400 hover:text-emerald-300">
              View all &rarr;
            </Link>
          </div>
          {recentStatements.length === 0 ? (
            <p className="text-[#6b7280]">
              No statements yet. Run ingestion scripts to populate data.
            </p>
          ) : (
            <div className="space-y-3">
              {recentStatements.map((stmt) => (
                <Link
                  key={stmt.id}
                  href={`/statements/${stmt.id}`}
                  className="block rounded-lg border border-white/6 bg-white/3 p-4 transition-colors hover:border-white/12 hover:bg-white/6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-sm text-[#8b949e]">
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-xs text-emerald-400">
                          {SOURCE_LABELS[stmt.source] ?? stmt.source}
                        </span>
                        <span>{stmt.politician.name}</span>
                        {stmt.politician.party && (
                          <span className="text-[#6b7280]">({stmt.politician.party.shortName ?? stmt.politician.party.name})</span>
                        )}
                        {stmt.politician.chamber && (
                          <span className="text-[#6b7280]">{CHAMBER_LABELS[stmt.politician.chamber] ?? stmt.politician.chamber}</span>
                        )}
                      </div>
                      <h4 className="mt-1 font-medium text-white">{stmt.title}</h4>
                      <p className="mt-1 line-clamp-2 text-sm text-[#8b949e]">
                        {stmt.content.slice(0, 200)}...
                      </p>
                    </div>
                    <time className="shrink-0 text-xs text-[#6b7280]">
                      {new Date(stmt.spokenAt).toLocaleDateString("ja-JP")}
                    </time>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-4 text-center">
      <div className="text-2xl font-bold text-emerald-400">{value.toLocaleString()}</div>
      <div className="mt-1 text-xs text-[#8b949e]">{label}</div>
    </div>
  );
}
