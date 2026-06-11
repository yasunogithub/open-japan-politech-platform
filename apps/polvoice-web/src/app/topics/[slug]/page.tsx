import { prisma } from "@ojpp/db";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { getLang, type Lang, withLang } from "@/lib/i18n";
import { getTopicBySlug } from "@/lib/polvoice-topics";
import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

export const dynamic = "force-dynamic";

const COPY = {
  ja: {
    home: "ホーム",
    topics: "トピック",
    searchStatements: "発言を検索",
    exportCsv: "CSV出力",
    searchView: "検索で見る",
    countUnit: "件",
    speakerOverview: "発言者の概要",
    speakerOverviewHint: "発言数と代表的な認識",
    viewStatement: "発言を見る",
    timeline: "時系列",
    pageOf: (page: number, total: number) => `${page} / ${total} ページ`,
    noStatements: "このトピックに該当する発言はありません。",
    previous: "前へ",
    next: "次へ",
  },
  en: {
    home: "Home",
    topics: "Topics",
    searchStatements: "Search statements",
    exportCsv: "Export CSV",
    searchView: "Search view",
    countUnit: "statements",
    speakerOverview: "Speaker Overview",
    speakerOverviewHint: "Volume and representative statements",
    viewStatement: "View statement",
    timeline: "Timeline",
    pageOf: (page: number, total: number) => `Page ${page} of ${total}`,
    noStatements: "No statements found for this topic.",
    previous: "Previous",
    next: "Next",
  },
} satisfies Record<Lang, Record<string, string | ((page: number, total: number) => string)>>;

function extractTopicExcerpt(text: string, terms: string[]) {
  const normalized = text.replace(/\r\n/g, "\n");
  const sentences = normalized
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const matched = sentences.find((sentence) => terms.some((term) => sentence.includes(term)));
  if (matched) return matched;

  return normalized.slice(0, 160);
}

function topicPageHref(slug: string, page: number, lang: Lang) {
  const base = `/topics/${slug}?page=${page}`;
  return withLang(base, lang);
}

export default async function TopicPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; lang?: string }>;
}) {
  const { slug } = await params;
  const { page: rawPage, lang: rawLang } = await searchParams;
  const lang = getLang(rawLang);
  const copy = COPY[lang];
  const topic = await getTopicBySlug(slug);

  if (!topic) notFound();

  const page = Math.max(1, Number(rawPage) || 1);
  const limit = 20;
  const skip = (page - 1) * limit;

  const where = {
    OR: topic.searchTerms.flatMap((term) => [
      { title: { contains: term, mode: "insensitive" as const } },
      { content: { contains: term, mode: "insensitive" as const } },
      { meetingName: { contains: term, mode: "insensitive" as const } },
    ]),
  };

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
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const speakerCounts = await prisma.pVStatement.groupBy({
    by: ["politicianId"],
    where,
    _count: { _all: true },
    orderBy: { _count: { politicianId: "desc" } },
    take: 8,
  });

  const speakerOverview = await Promise.all(
    speakerCounts.map(async (entry) => {
      const [politician, latestStatement] = await Promise.all([
        prisma.politician.findUnique({
          where: { id: entry.politicianId },
          include: { party: true },
        }),
        prisma.pVStatement.findFirst({
          where: { ...where, politicianId: entry.politicianId },
          orderBy: { spokenAt: "desc" },
          select: {
            id: true,
            spokenAt: true,
            content: true,
          },
        }),
      ]);

      if (!politician || !latestStatement) return null;

      return {
        politician,
        count: entry._count._all,
        latestStatement,
        excerpt: extractTopicExcerpt(
          sanitizeStatementContent(latestStatement.content),
          topic.searchTerms,
        ),
      };
    }),
  );
  const populatedSpeakerOverview = speakerOverview.filter((entry) => entry !== null);

  const searchTopicHref = withLang(
    `/search?q=${encodeURIComponent(topic.label)}&type=keyword`,
    lang,
  );

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <Breadcrumbs
        lang={lang}
        items={[
          { label: copy.home as string, href: "/" },
          { label: copy.topics as string, href: "/topics" },
          { label: topic.label },
        ]}
      />

      <div className="mb-6 flex flex-wrap items-center gap-3 text-sm">
        <Link href={withLang("/search", lang)} className="pv-outline-button rounded-lg px-3 py-2">
          {copy.searchStatements as string}
        </Link>
        <a
          href={`/api/export/statements?topic=${encodeURIComponent(topic.slug)}&limit=2000&order=desc`}
          className="pv-outline-button rounded-lg px-3 py-2"
        >
          {copy.exportCsv as string}
        </a>
      </div>

      <div className="rounded-xl border border-[var(--pv-border-card-hover)] bg-[var(--pv-accent-soft)] p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="pv-badge rounded-full px-3 py-1 text-xs font-medium">
            {copy.topics as string}
          </span>
          {topic.aliases.map((alias) => (
            <span key={alias} className="pv-outline-button rounded-full px-3 py-1 text-xs">
              {alias}
            </span>
          ))}
        </div>
        <h1 className="mt-3 text-3xl font-bold text-[var(--pv-text-primary)]">{topic.label}</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--pv-text-secondary)]">
          {topic.description}
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <Link href={searchTopicHref} className="pv-outline-button rounded-lg px-3 py-2">
            {copy.searchView as string}
          </Link>
          <span className="pv-outline-button rounded-lg px-3 py-2 text-[var(--pv-text-muted)]">
            {total} {copy.countUnit as string}
          </span>
        </div>
      </div>

      <div className="mt-8">
        {populatedSpeakerOverview.length > 0 && (
          <div className="mb-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[var(--pv-text-primary)]">
                {copy.speakerOverview as string}
              </h2>
              <span className="text-sm text-[var(--pv-text-muted)]">
                {copy.speakerOverviewHint as string}
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {populatedSpeakerOverview.map((entry) => (
                <div key={entry.politician.id} className="pv-card rounded-lg p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={withLang(`/politicians/${entry.politician.id}`, lang)}
                        className="font-medium text-[var(--pv-text-primary)] hover:text-[var(--pv-accent)]"
                      >
                        {entry.politician.name}
                      </Link>
                      {entry.politician.party && (
                        <div className="mt-1 text-xs text-[var(--pv-text-muted)]">
                          {entry.politician.party.shortName ?? entry.politician.party.name}
                        </div>
                      )}
                    </div>
                    <div className="pv-badge shrink-0 rounded-full px-3 py-1 text-xs">
                      {entry.count} {copy.countUnit as string}
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--pv-text-secondary)]">
                    {entry.excerpt}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-xs text-[var(--pv-text-muted)]">
                    <span>
                      {new Date(entry.latestStatement.spokenAt).toLocaleDateString(
                        lang === "ja" ? "ja-JP" : "en-US",
                      )}
                    </span>
                    <Link
                      href={withLang(`/statements/${entry.latestStatement.id}`, lang)}
                      className="text-[var(--pv-accent)] hover:opacity-80"
                    >
                      {copy.viewStatement as string} &rarr;
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[var(--pv-text-primary)]">
            {copy.timeline as string}
          </h2>
          <span className="text-sm text-[var(--pv-text-muted)]">
            {(copy.pageOf as (page: number, total: number) => string)(page, totalPages)}
          </span>
        </div>

        {statements.length === 0 ? (
          <p className="text-sm text-[var(--pv-text-muted)]">{copy.noStatements as string}</p>
        ) : (
          <div className="space-y-3">
            {statements.map((stmt) => (
              <Link
                key={stmt.id}
                href={withLang(`/statements/${stmt.id}`, lang)}
                className="pv-card pv-card-hover block rounded-lg p-4"
              >
                <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--pv-text-secondary)]">
                  <time className="font-mono text-xs text-[var(--pv-accent)]">
                    {new Date(stmt.spokenAt).toLocaleDateString(lang === "ja" ? "ja-JP" : "en-US")}
                  </time>
                  <span>{stmt.politician.name}</span>
                  {stmt.politician.party && (
                    <span className="text-[var(--pv-text-muted)]">
                      ({stmt.politician.party.shortName ?? stmt.politician.party.name})
                    </span>
                  )}
                  {stmt.meetingName && (
                    <span className="text-[var(--pv-text-muted)]">{stmt.meetingName}</span>
                  )}
                </div>
                <h3 className="mt-2 font-medium text-[var(--pv-text-primary)]">{stmt.title}</h3>
                <p className="mt-2 line-clamp-3 text-sm text-[var(--pv-text-secondary)]">
                  {sanitizeStatementContent(stmt.content).slice(0, 280)}
                </p>
              </Link>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            {page > 1 && (
              <Link
                href={topicPageHref(topic.slug, page - 1, lang)}
                className="pv-outline-button rounded px-4 py-2 text-sm"
              >
                {copy.previous as string}
              </Link>
            )}
            <span className="text-sm text-[var(--pv-text-muted)]">
              {total} {copy.countUnit as string}
            </span>
            {page < totalPages && (
              <Link
                href={topicPageHref(topic.slug, page + 1, lang)}
                className="pv-outline-button rounded px-4 py-2 text-sm"
              >
                {copy.next as string}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
