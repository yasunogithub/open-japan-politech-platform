"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

const SOURCE_LABELS: Record<string, { ja: string; en: string }> = {
  DIET_SPEECH: { ja: "国会発言", en: "Diet Speech" },
  DIET_QUESTION: { ja: "国会質問", en: "Diet Question" },
  LOCAL_COUNCIL_SPEECH: { ja: "地方議会発言", en: "Local Council" },
  PRESS_CONFERENCE: { ja: "記者会見", en: "Press Conference" },
  SNS_POST: { ja: "SNS", en: "SNS" },
};

interface SearchResult {
  id: string;
  title: string;
  content: string;
  source: string;
  spokenAt: string;
  meetingName: string | null;
  score?: number;
  matchType?: string;
  politician: {
    id: string;
    name: string;
    chamber: string | null;
    municipality: string | null;
    party: { name: string; shortName: string | null } | null;
  };
}

interface SearchResponse {
  data: SearchResult[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  searchType?: string;
}

type SearchMode = "hybrid" | "keyword" | "semantic";
type LangKey = "ja" | "en";

const COPY = {
  ja: {
    title: "検索",
    browseTopics: "トピック一覧",
    hybrid: "ハイブリッド",
    keyword: "キーワード",
    semantic: "意味検索",
    placeholder: "発言や論点を検索",
    search: "検索",
    loading: "検索中...",
    found: "件ヒット",
    empty: "条件に一致する発言はありません。",
    language: "表示言語",
    aiTag: "関連",
    exportCsv: "CSV出力",
  },
  en: {
    title: "Search",
    browseTopics: "Browse Topics",
    hybrid: "Hybrid",
    keyword: "Keyword",
    semantic: "Semantic",
    placeholder: "Search statements or issues",
    search: "Search",
    loading: "Loading...",
    found: "results",
    empty: "No statements matched your query.",
    language: "Language",
    aiTag: "Related",
    exportCsv: "Export CSV",
  },
} satisfies Record<
  LangKey,
  {
    title: string;
    browseTopics: string;
    hybrid: string;
    keyword: string;
    semantic: string;
    placeholder: string;
    search: string;
    loading: string;
    found: string;
    empty: string;
    language: string;
    aiTag: string;
    exportCsv: string;
  }
>;

export default function SearchPage() {
  const searchParams = useSearchParams();
  const lang = (searchParams.get("lang") === "en" ? "en" : "ja") as LangKey;
  const copy = COPY[lang];

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [mode, setMode] = useState<SearchMode>("hybrid");
  const [searchType, setSearchType] = useState("");

  const langQuery = useMemo(() => (lang === "en" ? "?lang=en" : ""), [lang]);

  const handleSearch = useCallback(async () => {
    if (!query.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&type=${mode}`);
      const data: SearchResponse = await res.json();
      setResults(data.data);
      setTotal(data.pagination.total);
      setSearchType(data.searchType ?? mode);
    } catch {
      setResults([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [query, mode]);

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[var(--pv-text-primary)]">{copy.title}</h1>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--pv-text-muted)]">{copy.language}</span>
            {(["ja", "en"] as const).map((option) => (
              <Link
                key={option}
                href={option === "en" ? "/search?lang=en" : "/search"}
                className={`rounded px-3 py-2 transition-colors ${
                  lang === option
                    ? "pv-badge"
                    : "pv-outline-button"
                }`}
              >
                {option.toUpperCase()}
              </Link>
            ))}
          </div>
          <Link
            href={`/topics${langQuery}`}
            className="pv-outline-button rounded px-3 py-2 text-xs"
          >
            {copy.browseTopics}
          </Link>
          <a
            href={`/api/export/statements?q=${encodeURIComponent(query)}&limit=2000`}
            className="pv-outline-button rounded px-3 py-2 text-xs"
          >
            {copy.exportCsv}
          </a>
        </div>
      </div>

      <div className="mb-4 flex gap-2">
        {(["hybrid", "keyword", "semantic"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === m
                ? "pv-accent-button"
                : "pv-outline-button"
            }`}
          >
            {m === "hybrid" ? copy.hybrid : m === "keyword" ? copy.keyword : copy.semantic}
          </button>
        ))}
      </div>

      <div className="flex gap-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder={copy.placeholder}
          className="pv-input flex-1 rounded-lg px-4 py-3 focus:border-[var(--pv-accent)] focus:outline-none"
        />
        <button
          type="button"
          onClick={handleSearch}
          disabled={loading}
          className="pv-accent-button rounded-lg px-6 py-3 font-medium disabled:opacity-50"
        >
          {loading ? copy.loading : copy.search}
        </button>
      </div>

      {searched && (
        <div className="mt-6">
          <p className="mb-4 text-sm text-[var(--pv-text-secondary)]">
            {total} {copy.found}
            {searchType && <span className="ml-2 text-[var(--pv-text-muted)]">({searchType})</span>}
          </p>
          {results.length === 0 ? (
            <p className="text-sm text-[var(--pv-text-muted)]">{copy.empty}</p>
          ) : (
            <div className="space-y-3">
              {results.map((stmt) => (
                <Link
                  key={stmt.id}
                  href={`/statements/${stmt.id}${langQuery}`}
                  className="pv-card pv-card-hover block rounded-lg p-4"
                >
                  <div className="flex items-center gap-2 text-sm text-[var(--pv-text-secondary)]">
                    <time className="font-mono text-xs text-[var(--pv-accent)]">
                      {new Date(stmt.spokenAt).toLocaleDateString(lang === "ja" ? "ja-JP" : "en-US")}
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
                  <div className="mt-1 flex items-center gap-2">
                    <h3 className="font-medium text-[var(--pv-text-primary)]">{stmt.title}</h3>
                    {stmt.score != null && stmt.score > 0 && (
                      <span className="shrink-0 text-xs text-[var(--pv-text-muted)]">
                        {(stmt.score * 100).toFixed(0)}%
                      </span>
                    )}
                    {stmt.matchType && stmt.matchType !== "keyword" && (
                      <span className="pv-badge shrink-0 rounded px-1.5 py-0.5 text-xs">
                        {copy.aiTag}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-[var(--pv-text-secondary)]">
                    {stmt.content.slice(0, 200)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
