import { prisma } from "@ojpp/db";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getTopicDefinitions } from "@/lib/polvoice-topics";
import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

export const dynamic = "force-dynamic";

const SOURCE_LABELS: Record<string, string> = {
  DIET_SPEECH: "国会発言",
  DIET_QUESTION: "国会質問",
  LOCAL_COUNCIL_SPEECH: "地方議会発言",
  PRESS_CONFERENCE: "記者会見",
  SNS_POST: "SNS",
};

export default async function PoliticianDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const topics = await getTopicDefinitions();
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const politician = await prisma.politician.findUnique({
    where: { id },
    include: {
      party: true,
      statements: {
        orderBy: { spokenAt: "desc" },
        take: 50,
      },
    },
  });

  if (!politician) notFound();

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <Link href="/politicians" className="mb-6 inline-block text-sm text-[var(--pv-accent)] hover:opacity-80">
        &larr; 政治家一覧に戻る
      </Link>

      <div className="pv-card mb-8 rounded-[24px] p-6 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--pv-accent-soft)] text-2xl text-[var(--pv-accent)]">
            {politician.name.charAt(0)}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[var(--pv-text-primary)]">{politician.name}</h1>
            {politician.nameKana && (
              <p className="text-sm text-[var(--pv-text-muted)]">{politician.nameKana}</p>
            )}
            <p className="mt-1 text-sm text-[var(--pv-text-secondary)]">
              {politician.party?.name ?? "無所属"}
              {politician.district && <> | {politician.district}</>}
              {politician.municipality && <> | {politician.municipality}</>}
            </p>
          </div>
        </div>
        <div className="mt-4 text-sm text-[var(--pv-text-secondary)]">
          発言 {politician.statements.length} 件
        </div>
      </div>

      <h2 className="mb-4 text-lg font-semibold text-[var(--pv-text-primary)]">発言一覧</h2>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <form action="/search" method="get" className="flex items-center gap-2">
          <input
            name="q"
            defaultValue={politician.name}
            className="pv-input flex-1 rounded-lg px-3 py-2"
            placeholder="キーワードを追加検索"
          />
          <input type="hidden" name="politician" value={politician.id} />
          <button type="submit" className="pv-accent-button rounded-lg px-4 py-2 text-xs font-medium">
            検索
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          {topics.slice(0, 5).map((topic) => (
            <Link
              key={topic.slug}
              href={`/topics/${topic.slug}`}
              className="pv-outline-button rounded-full px-3 py-1 text-xs"
            >
              {topic.label}
            </Link>
          ))}
          <Link
            href="/topics"
            className="pv-outline-button rounded-full px-3 py-1 text-xs"
          >
            More Topics
          </Link>
        </div>
      </div>
      <div className="space-y-3">
        {politician.statements.map((stmt) => (
          <Link
            key={stmt.id}
            href={`/statements/${stmt.id}`}
            className="pv-card pv-card-hover block rounded-[22px] p-4"
          >
            <div className="flex items-center gap-2 text-sm text-[var(--pv-text-secondary)]">
              <time className="font-mono text-xs text-[var(--pv-accent)]">
                {new Date(stmt.spokenAt).toLocaleDateString("ja-JP")}
              </time>
              <span className="pv-badge rounded-full px-2 py-0.5 text-xs">
                {SOURCE_LABELS[stmt.source] ?? stmt.source}
              </span>
            </div>
            <h3 className="mt-2 font-medium text-[var(--pv-text-primary)]">{stmt.title}</h3>
            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--pv-text-secondary)]">
              {sanitizeStatementContent(stmt.content).slice(0, 200)}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
