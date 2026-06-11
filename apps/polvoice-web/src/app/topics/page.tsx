import Link from "next/link";
import { getLang, type Lang, withLang } from "@/lib/i18n";
import { getTopicDefinitions } from "@/lib/polvoice-topics";

export const dynamic = "force-dynamic";

const COPY = {
  ja: {
    title: "トピック",
    subtitle:
      "発言を論点ごとにたどる入口です。各 topic から定義、時系列、主要発言者、代表的な認識を追えます。",
    langToggle: "EN",
    langToggleHref: "/topics?lang=en",
    viewTimeline: "時系列で見る",
    searchTerms: "検索語",
    open: "開く",
  },
  en: {
    title: "Topics",
    subtitle:
      "Browse issues as topics. Each topic includes a definition, chronology, major speakers, and representative statements.",
    langToggle: "JA",
    langToggleHref: "/topics",
    viewTimeline: "View timeline",
    searchTerms: "search terms",
    open: "Open",
  },
} satisfies Record<Lang, Record<string, string>>;

export default async function TopicsIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const { lang: rawLang } = await searchParams;
  const lang = getLang(rawLang);
  const copy = COPY[lang];
  const topics = await getTopicDefinitions();

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[var(--pv-text-primary)]">{copy.title}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--pv-text-secondary)]">
            {copy.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={copy.langToggleHref}
            className="pv-outline-button rounded-lg px-4 py-2 text-sm"
          >
            {copy.langToggle}
          </Link>
          <Link
            href={withLang("/timeline", lang)}
            className="pv-outline-button rounded-lg px-4 py-2 text-sm"
          >
            {copy.viewTimeline}
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {topics.map((topic) => (
          <Link
            key={topic.slug}
            href={withLang(`/topics/${topic.slug}`, lang)}
            className="pv-card pv-card-hover rounded-xl p-5"
          >
            <div className="flex flex-wrap gap-2">
              {topic.aliases.slice(0, 3).map((alias) => (
                <span key={alias} className="pv-outline-button rounded-full px-3 py-1 text-[11px]">
                  {alias}
                </span>
              ))}
            </div>
            <h2 className="mt-4 text-xl font-semibold text-[var(--pv-text-primary)]">
              {topic.label}
            </h2>
            <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-[var(--pv-text-secondary)]">
              {topic.description}
            </p>
            <div className="mt-4 flex items-center justify-between text-xs text-[var(--pv-text-muted)]">
              <span>
                {topic.searchTerms.length} {copy.searchTerms}
              </span>
              <span className="text-[var(--pv-accent)]">{copy.open} &rarr;</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
