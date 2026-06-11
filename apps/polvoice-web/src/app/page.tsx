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

export default async function Home() {
  const [statementCount, politicianCount, recentStatements, sourceCounts] = await Promise.all([
    prisma.pVStatement.count(),
    prisma.politician.count({ where: { statements: { some: {} } } }),
    prisma.pVStatement.findMany({
      take: 5,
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
      <section className="mx-auto max-w-3xl px-6 pt-16 pb-12 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--pv-text-primary)] md:text-5xl">
          <span className="text-[var(--pv-accent)]">Pol</span>Voice
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-[var(--pv-text-secondary)]">
          国会議員から地方議員まで、政治家の発言を時系列でたどり、横断検索できます。
        </p>

        <form action="/search" method="get" className="mx-auto mt-8 max-w-xl">
          <div className="flex flex-wrap gap-3">
            <input
              type="search"
              name="q"
              placeholder="例: ごみ収集、保育園、防災…"
              aria-label="発言を検索"
              className="pv-input min-h-11 flex-1 rounded-lg px-4 py-3 text-base focus:border-[var(--pv-accent)] focus:outline-none"
            />
            <button
              type="submit"
              className="pv-accent-button min-h-11 rounded-lg px-6 py-3 text-sm font-medium"
            >
              検索
            </button>
          </div>
        </form>

        <div className="mx-auto mt-10 grid max-w-4xl gap-4 text-left sm:grid-cols-3">
          <Link href="/politicians" className="pv-card pv-card-hover rounded-xl p-5">
            <h2 className="text-lg font-semibold text-[var(--pv-text-primary)]">議員から探す</h2>
            <p className="mt-2 text-sm text-[var(--pv-text-secondary)]">
              国会・地方の議員一覧から発言をたどります。
            </p>
          </Link>
          <Link href="/topics" className="pv-card pv-card-hover rounded-xl p-5">
            <h2 className="text-lg font-semibold text-[var(--pv-text-primary)]">テーマから探す</h2>
            <p className="mt-2 text-sm text-[var(--pv-text-secondary)]">
              くらしや行政など、論点ごとに発言を読めます。
            </p>
          </Link>
          <Link href="/timeline" className="pv-card pv-card-hover rounded-xl p-5">
            <h2 className="text-lg font-semibold text-[var(--pv-text-primary)]">
              最近の議会を見る
            </h2>
            <p className="mt-2 text-sm text-[var(--pv-text-secondary)]">
              新しい発言を時系列で追いかけます。
            </p>
          </Link>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-6 pb-16">
        <section className="mb-10 grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="発言数" value={statementCount} />
          <StatCard label="政治家数" value={politicianCount} />
          <StatCard label="国会発言" value={sourceMap.DIET_SPEECH ?? 0} />
          <StatCard label="地方議会発言" value={sourceMap.LOCAL_COUNCIL_SPEECH ?? 0} />
        </section>

        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-[var(--pv-text-primary)]">新着の発言</h3>
            <Link href="/timeline" className="text-sm text-[var(--pv-accent)] hover:opacity-80">
              もっと見る &rarr;
            </Link>
          </div>
          {recentStatements.length === 0 ? (
            <p className="text-[var(--pv-text-muted)]">発言はまだありません。</p>
          ) : (
            <div className="space-y-3">
              {recentStatements.map((stmt) => (
                <StatementCard key={stmt.id} stmt={stmt} />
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
    <div className="pv-card rounded-lg px-3 py-3 text-center">
      <div className="text-xl font-bold text-[var(--pv-accent)] md:text-2xl">
        {value.toLocaleString()}
      </div>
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
      party: { name: string; shortName: string | null } | null;
    };
  };
}) {
  return (
    <Link href={`/statements/${stmt.id}`} className="pv-card pv-card-hover block rounded-lg p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--pv-text-secondary)]">
        <span className="pv-badge rounded px-2 py-1 text-xs">
          {SOURCE_LABELS[stmt.source] ?? stmt.source}
        </span>
        <span>{stmt.politician.name}</span>
        {stmt.politician.party && (
          <span className="text-[var(--pv-text-muted)]">
            ({stmt.politician.party.shortName ?? stmt.politician.party.name})
          </span>
        )}
        <time className="ml-auto text-xs text-[var(--pv-text-muted)]">
          {new Date(stmt.spokenAt).toLocaleDateString("ja-JP")}
        </time>
      </div>
      <h4 className="mt-1 font-medium text-[var(--pv-text-primary)]">{stmt.title}</h4>
      <p className="mt-1 line-clamp-2 text-sm text-[var(--pv-text-secondary)]">
        {sanitizeStatementContent(stmt.content).slice(0, 200)}...
      </p>
    </Link>
  );
}
