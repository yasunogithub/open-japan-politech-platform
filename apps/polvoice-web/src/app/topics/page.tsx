import Link from "next/link";

import { getTopicDefinitions } from "@/lib/polvoice-topics";

export const dynamic = "force-dynamic";

export default async function TopicsIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const { lang: rawLang } = await searchParams;
  const lang = rawLang === "en" ? "en" : "ja";
  const topics = await getTopicDefinitions();

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">{lang === "en" ? "Topics" : "トピック"}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#8b949e]">
            {lang === "en"
              ? "Browse issues as topics. Each topic includes a definition, chronology, major speakers, and representative statements."
              : "発言を論点ごとにたどる入口です。各 topic から定義、時系列、主要発言者、代表的な認識を追えます。"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={lang === "en" ? "/topics" : "/topics?lang=en"}
            className="rounded-lg border border-white/10 px-4 py-2 text-sm text-[#8b949e] hover:border-white/20 hover:text-white"
          >
            {lang === "en" ? "JA" : "EN"}
          </Link>
          <Link
            href={`/topics/manage${lang === "en" ? "?lang=en" : ""}`}
            className="rounded-lg border border-white/10 px-4 py-2 text-sm text-[#8b949e] hover:border-white/20 hover:text-white"
          >
            {lang === "en" ? "Manage Dictionary" : "辞書を管理"}
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {topics.map((topic) => (
          <Link
            key={topic.slug}
            href={`/topics/${topic.slug}${lang === "en" ? "?lang=en" : ""}`}
            className="rounded-xl border border-white/8 bg-white/3 p-5 transition-colors hover:border-white/14 hover:bg-white/5"
          >
            <div className="flex flex-wrap gap-2">
              {topic.aliases.slice(0, 3).map((alias) => (
                <span
                  key={alias}
                  className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-[#8b949e]"
                >
                  {alias}
                </span>
              ))}
            </div>
            <h2 className="mt-4 text-xl font-semibold text-white">{topic.label}</h2>
            <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-[#8b949e]">
              {topic.description}
            </p>
            <div className="mt-4 flex items-center justify-between text-xs text-[#6b7280]">
              <span>
                {topic.searchTerms.length} {lang === "en" ? "search terms" : "検索語"}
              </span>
              <span className="text-emerald-400">{lang === "en" ? "Open" : "開く"} &rarr;</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
