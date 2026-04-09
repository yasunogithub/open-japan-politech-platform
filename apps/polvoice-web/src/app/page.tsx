import { prisma } from "@ojpp/db";
import Link from "next/link";

import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

export const dynamic = "force-dynamic";

const SOURCE_LABELS: Record<string, string> = {
  DIET_SPEECH: "国会発言",
  DIET_QUESTION: "国会質問",
  LOCAL_COUNCIL_SPEECH: "地方議会発言",
  PRESS_CONFERENCE: "記者会見",
  SNS_POST: "SNS",
};

const CHAMBER_LABELS: Record<string, string> = {
  HOUSE_OF_REPRESENTATIVES: "衆議院",
  HOUSE_OF_COUNCILLORS: "参議院",
  LOCAL: "地方議会",
};

export default async function Home() {
  const [
    statementCount,
    politicianCount,
    recentDietStatements,
    recentLocalStatements,
    sourceCounts,
  ] = await Promise.all([
    prisma.pVStatement.count(),
    prisma.politician.count({ where: { statements: { some: {} } } }),
    prisma.pVStatement.findMany({
      take: 6,
      where: {
        source: {
          in: ["DIET_SPEECH", "DIET_QUESTION"],
        },
      },
      orderBy: { spokenAt: "desc" },
      include: { politician: { include: { party: true } } },
    }),
    prisma.pVStatement.findMany({
      take: 4,
      where: {
        source: "LOCAL_COUNCIL_SPEECH",
      },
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
    <div className="min-h-screen">
      {/* Hero */}
      <section className="px-6 pt-16 pb-12 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--pv-text-primary)] md:text-5xl">
          <span className="text-[var(--pv-accent)]">Pol</span>Voice
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-[var(--pv-text-secondary)]">
          国会議員から地方議員まで、政治家の発言を時系列でたどり、横断検索できます。
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/search"
            className="pv-accent-button rounded-lg px-5 py-3 text-sm font-medium"
          >
            発言を検索
          </Link>
          <Link
            href="/topics"
            className="pv-outline-button rounded-lg px-5 py-3 text-sm font-medium"
          >
            トピックを見る
          </Link>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-6 pb-16">
        {/* Stats */}
        <section className="mb-10 grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatCard label="発言数" value={statementCount} />
          <StatCard label="政治家数" value={politicianCount} />
          <StatCard label="国会発言" value={sourceMap.DIET_SPEECH ?? 0} />
          <StatCard label="地方議会発言" value={sourceMap.LOCAL_COUNCIL_SPEECH ?? 0} />
        </section>

        {/* Source breakdown */}
        {Object.keys(sourceMap).length > 0 && (
          <section className="mb-10">
            <h3 className="mb-4 text-lg font-semibold text-[var(--pv-text-primary)]">ソース別</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(sourceMap).map(([source, count]) => (
                <div
                  key={source}
                  className="pv-card rounded-lg px-4 py-3"
                >
                  <span className="text-sm text-[var(--pv-text-secondary)]">{SOURCE_LABELS[source] ?? source}</span>
                  <span className="ml-2 text-lg font-bold text-[var(--pv-accent)]">{count}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="grid gap-10 xl:grid-cols-[1.2fr_0.8fr]">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[var(--pv-text-primary)]">最新の国会発言</h3>
              <Link href="/timeline" className="text-sm text-[var(--pv-accent)] hover:opacity-80">
                すべて見る &rarr;
              </Link>
            </div>
            {recentDietStatements.length === 0 ? (
              <p className="text-[var(--pv-text-muted)]">国会発言はまだありません。</p>
            ) : (
              <div className="space-y-3">
                {recentDietStatements.map((stmt) => (
                  <StatementCard key={stmt.id} stmt={stmt} />
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[var(--pv-text-primary)]">最新の地方議会発言</h3>
              <Link href="/timeline" className="text-sm text-[var(--pv-accent)] hover:opacity-80">
                すべて見る &rarr;
              </Link>
            </div>
            {recentLocalStatements.length === 0 ? (
              <p className="text-[var(--pv-text-muted)]">地方議会発言はまだありません。</p>
            ) : (
              <div className="space-y-3">
                {recentLocalStatements.map((stmt) => (
                  <StatementCard key={stmt.id} stmt={stmt} />
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="pv-card rounded-lg px-4 py-4 text-center">
      <div className="text-2xl font-bold text-[var(--pv-accent)]">{value.toLocaleString()}</div>
      <div className="mt-1 text-xs text-[var(--pv-text-secondary)]">{label}</div>
    </div>
  );
}

function StatementCard({
  stmt,
}: {
  stmt: {
    id: string;
    title: string;
    content: string;
    source: string;
    spokenAt: Date;
    politician: {
      name: string;
      chamber: string | null;
      party: { name: string; shortName: string | null } | null;
    };
  };
}) {
  return (
    <Link
      href={`/statements/${stmt.id}`}
      className="pv-card pv-card-hover block rounded-lg p-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm text-[var(--pv-text-secondary)]">
            <span className="pv-badge rounded px-1.5 py-0.5 text-xs">
              {SOURCE_LABELS[stmt.source] ?? stmt.source}
            </span>
            <span>{stmt.politician.name}</span>
            {stmt.politician.party && (
              <span className="text-[var(--pv-text-muted)]">
                ({stmt.politician.party.shortName ?? stmt.politician.party.name})
              </span>
            )}
            {stmt.politician.chamber && (
              <span className="text-[var(--pv-text-muted)]">
                {CHAMBER_LABELS[stmt.politician.chamber] ?? stmt.politician.chamber}
              </span>
            )}
          </div>
          <h4 className="mt-1 font-medium text-[var(--pv-text-primary)]">{stmt.title}</h4>
          <p className="mt-1 line-clamp-2 text-sm text-[var(--pv-text-secondary)]">
            {sanitizeStatementContent(stmt.content).slice(0, 200)}...
          </p>
        </div>
        <time className="shrink-0 text-xs text-[var(--pv-text-muted)]">
          {new Date(stmt.spokenAt).toLocaleDateString("ja-JP")}
        </time>
      </div>
    </Link>
  );
}
