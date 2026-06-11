import { prisma } from "@ojpp/db";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { getLang, withLang } from "@/lib/i18n";
import { getTopicDefinitions } from "@/lib/polvoice-topics";
import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

export const dynamic = "force-dynamic";

const SOURCE_LABELS: Record<string, { ja: string; en: string }> = {
  DIET_SPEECH: { ja: "国会発言", en: "National Diet" },
  DIET_QUESTION: { ja: "国会質問", en: "Diet Question" },
  LOCAL_COUNCIL_SPEECH: { ja: "地方議会発言", en: "Local Council" },
  PRESS_CONFERENCE: { ja: "記者会見", en: "Press Conference" },
  SNS_POST: { ja: "SNS", en: "SNS" },
};

const COPY = {
  ja: {
    home: "ホーム",
    politicians: "政治家",
    independent: "無所属",
    statementsCount: (n: number) => `発言 ${n} 件`,
    statementsList: "発言一覧",
    searchPlaceholder: "キーワードを追加検索",
    search: "検索",
    moreTopics: "トピックをもっと見る",
    focusTopics: "注力テーマ",
  },
  en: {
    home: "Home",
    politicians: "Politicians",
    independent: "Independent",
    statementsCount: (n: number) => `${n} statements`,
    statementsList: "Statements",
    searchPlaceholder: "Add keywords to search",
    search: "Search",
    moreTopics: "More topics",
    focusTopics: "Focus topics",
  },
};

export default async function PoliticianDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const topics = await getTopicDefinitions();
  const { id: rawId } = await params;
  const { lang: rawLang } = await searchParams;
  const lang = getLang(rawLang);
  const copy = COPY[lang];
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
      <Breadcrumbs
        lang={lang}
        items={[
          { label: copy.home, href: "/" },
          { label: copy.politicians, href: "/politicians" },
          { label: politician.name },
        ]}
      />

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
              {politician.party?.name ?? copy.independent}
              {politician.district && <> | {politician.district}</>}
              {politician.municipality && <> | {politician.municipality}</>}
            </p>
          </div>
        </div>
        <div className="mt-4 text-sm text-[var(--pv-text-secondary)]">
          {copy.statementsCount(politician.statements.length)}
        </div>
      </div>

      <h2 className="mb-4 text-lg font-semibold text-[var(--pv-text-primary)]">
        {copy.statementsList}
      </h2>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <form action="/search" method="get" className="flex flex-wrap items-center gap-2">
          <input
            name="q"
            defaultValue={politician.name}
            aria-label={copy.searchPlaceholder}
            className="pv-input min-h-11 flex-1 rounded-lg px-3 py-2 focus:border-[var(--pv-accent)] focus:outline-none"
            placeholder={copy.searchPlaceholder}
          />
          <input type="hidden" name="politician" value={politician.id} />
          {lang === "en" && <input type="hidden" name="lang" value="en" />}
          <button
            type="submit"
            className="pv-accent-button min-h-11 rounded-lg px-4 py-2 text-sm font-medium"
          >
            {copy.search}
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-full text-xs text-[var(--pv-text-muted)] sm:w-auto">
            {copy.focusTopics}
          </span>
          {topics.slice(0, 5).map((topic) => (
            <Link
              key={topic.slug}
              href={withLang(`/topics/${topic.slug}`, lang)}
              className="pv-outline-button rounded-full px-3 py-2 text-sm"
            >
              {topic.label}
            </Link>
          ))}
          <Link
            href={withLang("/topics", lang)}
            className="pv-outline-button rounded-full px-3 py-2 text-sm"
          >
            {copy.moreTopics}
          </Link>
        </div>
      </div>
      <div className="space-y-3">
        {politician.statements.map((stmt) => (
          <Link
            key={stmt.id}
            href={withLang(`/statements/${stmt.id}`, lang)}
            className="pv-card pv-card-hover block rounded-[22px] p-4"
          >
            <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--pv-text-secondary)]">
              <time className="font-mono text-xs text-[var(--pv-accent)]">
                {new Date(stmt.spokenAt).toLocaleDateString(lang === "ja" ? "ja-JP" : "en-US")}
              </time>
              <span className="pv-badge rounded-full px-2 py-1 text-xs">
                {SOURCE_LABELS[stmt.source]?.[lang] ?? stmt.source}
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
