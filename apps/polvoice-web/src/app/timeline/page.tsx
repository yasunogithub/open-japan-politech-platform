import { prisma } from "@ojpp/db";
import Link from "next/link";

import { getLang, withLang } from "@/lib/i18n";
import { getTopicDefinitions } from "@/lib/polvoice-topics";
import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

export const dynamic = "force-dynamic";

type SortOrder = "desc" | "asc";
type LangKey = "ja" | "en";

const SOURCE_LABELS: Record<string, { ja: string; en: string }> = {
  DIET_SPEECH: { ja: "国会発言", en: "National Diet" },
  DIET_QUESTION: { ja: "国会質問", en: "Diet Question" },
  LOCAL_COUNCIL_SPEECH: { ja: "地方議会発言", en: "Local Council" },
  PRESS_CONFERENCE: { ja: "記者会見", en: "Press Conference" },
  SNS_POST: { ja: "SNS", en: "SNS" },
};

const COPY = {
  ja: {
    title: "タイムライン",
    noData: "発言が見つかりません。",
    allMeeting: "会議全体を見る",
    newer: "新しい順",
    older: "古い順",
    sort: "並び順",
    page: "ページ",
    of: "/",
    previous: "前へ",
    next: "次へ",
    language: "表示言語",
    topicLabel: "トピック",
    topicAll: "すべてのトピック",
    topicApply: "反映",
    topicSelectedLabel: "選択中のトピック",
    topicExport: "CSV出力",
    topicFilterTitle: "トピックフィルター",
    topicOverviewLink: "トピックを見る",
    topicAliasLabel: "別称",
  },
  en: {
    title: "Timeline",
    noData: "No statements found.",
    allMeeting: "View full meeting",
    newer: "Newest first",
    older: "Oldest first",
    sort: "Sort",
    page: "Page",
    of: "of",
    previous: "Previous",
    next: "Next",
    language: "Language",
    topicLabel: "Topic",
    topicAll: "All topics",
    topicApply: "Apply",
    topicSelectedLabel: "Selected topic",
    topicExport: "Export CSV",
    topicFilterTitle: "Topic filter",
    topicOverviewLink: "View topic",
    topicAliasLabel: "Aliases",
  },
} satisfies Record<
  LangKey,
  {
    title: string;
    noData: string;
    allMeeting: string;
    newer: string;
    older: string;
    sort: string;
    page: string;
    of: string;
    previous: string;
    next: string;
    language: string;
    topicLabel: string;
    topicAll: string;
    topicApply: string;
    topicSelectedLabel: string;
    topicExport: string;
    topicFilterTitle: string;
    topicOverviewLink: string;
    topicAliasLabel: string;
  }
>;

interface SearchParams {
  page?: string;
  source?: string;
  politician?: string;
  order?: string;
  lang?: string;
  topic?: string;
}

function buildHref({
  page,
  source,
  politician,
  order,
  lang,
  topic,
}: {
  page?: number;
  source?: string;
  politician?: string;
  order: SortOrder;
  lang: LangKey;
  topic?: string;
}) {
  const params = new URLSearchParams();
  if (page && page > 1) params.set("page", String(page));
  if (source) params.set("source", source);
  if (politician) params.set("politician", politician);
  if (topic) params.set("topic", topic);
  if (order !== "desc") params.set("order", order);
  if (lang !== "ja") params.set("lang", lang);
  const query = params.toString();
  return query ? `/timeline?${query}` : "/timeline";
}

export default async function TimelinePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const order = (params.order === "asc" ? "asc" : "desc") as SortOrder;
  const lang = getLang(params.lang) as LangKey;
  const limit = 20;
  const skip = (page - 1) * limit;
  const copy = COPY[lang];
  const topicParam = params.topic?.trim();
  const topics = await getTopicDefinitions();
  const topicOptions = [...topics].sort((a, b) =>
    a.label.localeCompare(b.label, lang === "ja" ? "ja-JP" : "en-US"),
  );
  const selectedTopic =
    topicParam && topicOptions.length > 0
      ? (topicOptions.find((topic) => topic.slug === topicParam) ?? null)
      : null;

  const where: Record<string, unknown> = {};
  if (params.source) where.source = params.source;
  if (params.politician) where.politicianId = params.politician;
  if (selectedTopic) {
    where.OR = selectedTopic.searchTerms.flatMap((term) => [
      { title: { contains: term, mode: "insensitive" as const } },
      { content: { contains: term, mode: "insensitive" as const } },
      { meetingName: { contains: term, mode: "insensitive" as const } },
    ]);
  }

  const exportParams = new URLSearchParams();
  exportParams.set("order", order);
  exportParams.set("limit", "1000");
  if (params.source) exportParams.set("source", params.source);
  if (params.politician) exportParams.set("politician", params.politician);
  if (selectedTopic) exportParams.set("topic", selectedTopic.slug);

  const [statements, total] = await Promise.all([
    prisma.pVStatement.findMany({
      where,
      skip,
      take: limit,
      orderBy: { spokenAt: order },
      include: { politician: { include: { party: true } } },
    }),
    prisma.pVStatement.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-bold text-[var(--pv-text-primary)]">{copy.title}</h1>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[var(--pv-text-muted)]">{copy.language}</span>
          {(["ja", "en"] as const).map((option) => (
            <Link
              key={option}
              href={buildHref({
                page,
                source: params.source,
                politician: params.politician,
                order,
                lang: option,
                topic: topicParam,
              })}
              className={`rounded px-3 py-2 transition-colors ${
                lang === option ? "pv-badge" : "pv-outline-button"
              }`}
            >
              {option.toUpperCase()}
            </Link>
          ))}
        </div>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-sm text-[var(--pv-text-secondary)]">{copy.sort}</span>
        <Link
          href={buildHref({
            source: params.source,
            politician: params.politician,
            order: "desc",
            lang,
            topic: topicParam,
          })}
          className={`rounded px-3 py-2 text-xs transition-colors ${
            order === "desc" ? "pv-badge" : "pv-outline-button"
          }`}
        >
          {copy.newer}
        </Link>
        <Link
          href={buildHref({
            source: params.source,
            politician: params.politician,
            order: "asc",
            lang,
            topic: topicParam,
          })}
          className={`rounded px-3 py-2 text-xs transition-colors ${
            order === "asc" ? "pv-badge" : "pv-outline-button"
          }`}
        >
          {copy.older}
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <form method="get" className="flex flex-wrap items-center gap-3 text-xs">
          <input type="hidden" name="order" value={order} />
          <input type="hidden" name="page" value="1" />
          <input type="hidden" name="lang" value={lang} />
          {params.source && <input type="hidden" name="source" value={params.source} />}
          {params.politician && <input type="hidden" name="politician" value={params.politician} />}
          <label className="flex items-center gap-2 text-[var(--pv-text-muted)]">
            <span className="text-xs">{copy.topicLabel}</span>
            <select
              name="topic"
              defaultValue={selectedTopic?.slug ?? ""}
              className="rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-secondary)] px-3 py-2 text-[var(--pv-text-primary)] outline-none focus:border-[var(--pv-border-card-hover)]"
            >
              <option value="">{copy.topicAll}</option>
              {topicOptions.map((topicOption) => (
                <option key={topicOption.slug} value={topicOption.slug}>
                  {topicOption.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] px-3 py-2 text-xs text-[var(--pv-text-secondary)] transition-colors hover:border-[var(--pv-border-card-hover)] hover:text-[var(--pv-text-primary)]"
          >
            {copy.topicApply}
          </button>
        </form>
        <a
          href={`/api/export/statements?${exportParams.toString()}`}
          className="pv-outline-button rounded px-3 py-2 text-xs"
        >
          {copy.topicExport}
        </a>
      </div>

      {selectedTopic && (
        <div className="mb-6 rounded-xl border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] p-5 text-sm text-[var(--pv-text-secondary)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs uppercase tracking-wide text-[var(--pv-text-muted)]">
                {copy.topicFilterTitle}
              </div>
              <h2 className="text-lg font-semibold text-[var(--pv-text-primary)]">
                {selectedTopic.label}
              </h2>
            </div>
            <Link
              href={withLang(`/topics/${selectedTopic.slug}`, lang)}
              className="text-xs text-[var(--pv-accent)] hover:opacity-80"
            >
              {copy.topicOverviewLink} &rarr;
            </Link>
          </div>
          <p className="mt-3 text-sm text-[var(--pv-text-secondary)]">
            {selectedTopic.description}
          </p>
          {selectedTopic.aliases.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="text-[var(--pv-text-muted)]">{copy.topicAliasLabel}:</span>
              {selectedTopic.aliases.map((alias) => (
                <span
                  key={alias}
                  className="rounded-full border border-[var(--pv-border-card)] px-2 py-1 text-[var(--pv-text-secondary)]"
                >
                  {alias}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {statements.length === 0 ? (
        <p className="text-[var(--pv-text-muted)]">{copy.noData}</p>
      ) : (
        <div className="relative">
          <div className="absolute top-0 left-4 h-full w-px bg-[var(--pv-accent-soft)]" />

          <div className="space-y-6">
            {statements.map((stmt) => (
              <div key={stmt.id} className="relative pl-12">
                <div className="absolute top-2 left-2.5 h-3 w-3 rounded-full border-2 border-[var(--pv-accent)] bg-[var(--pv-bg-primary)]" />

                <Link
                  href={withLang(`/statements/${stmt.id}`, lang)}
                  className="pv-card pv-card-hover block rounded-lg p-4"
                >
                  <div className="flex items-center gap-2 text-sm text-[var(--pv-text-secondary)]">
                    <time className="font-mono text-xs text-[var(--pv-accent)]">
                      {new Date(stmt.spokenAt).toLocaleDateString(
                        lang === "ja" ? "ja-JP" : "en-US",
                      )}
                    </time>
                    <span className="pv-badge rounded px-1.5 py-0.5 text-xs">
                      {SOURCE_LABELS[stmt.source]?.[lang] ?? stmt.source}
                    </span>
                    <span>{stmt.politician.name}</span>
                    {stmt.politician.party && (
                      <span className="text-[var(--pv-text-muted)]">
                        ({stmt.politician.party.shortName ?? stmt.politician.party.name})
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 font-medium text-[var(--pv-text-primary)]">{stmt.title}</h3>
                  {stmt.meetingName && (
                    <p className="mt-1 text-xs text-[var(--pv-text-muted)]">{stmt.meetingName}</p>
                  )}
                  <p className="mt-2 line-clamp-3 text-sm text-[var(--pv-text-secondary)]">
                    {sanitizeStatementContent(stmt.content).slice(0, 300)}
                  </p>
                </Link>
                {stmt.meetingName && (
                  <Link
                    href={`/meetings/${new Date(stmt.spokenAt).toISOString().slice(0, 10)}/${encodeURIComponent(stmt.meetingName)}`}
                    className="mt-1 block pl-4 text-xs text-[var(--pv-text-muted)] hover:text-[var(--pv-accent)]"
                  >
                    {copy.allMeeting} &rarr;
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-4">
          {page > 1 && (
            <Link
              href={buildHref({
                page: page - 1,
                source: params.source,
                politician: params.politician,
                order,
                lang,
                topic: topicParam,
              })}
              className="pv-outline-button rounded px-4 py-2 text-sm"
            >
              {copy.previous}
            </Link>
          )}
          <span className="text-sm text-[var(--pv-text-muted)]">
            {copy.page} {page} {copy.of} {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={buildHref({
                page: page + 1,
                source: params.source,
                politician: params.politician,
                order,
                lang,
                topic: topicParam,
              })}
              className="pv-outline-button rounded px-4 py-2 text-sm"
            >
              {copy.next}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
