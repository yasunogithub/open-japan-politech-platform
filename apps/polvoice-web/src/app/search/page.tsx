"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { getLang, type Lang, withLang } from "@/lib/i18n";

const SOURCE_LABELS: Record<string, { ja: string; en: string }> = {
  DIET_SPEECH: { ja: "国会発言", en: "Diet Speech" },
  DIET_QUESTION: { ja: "国会質問", en: "Diet Question" },
  LOCAL_COUNCIL_SPEECH: { ja: "地方議会発言", en: "Local Council" },
  PRESS_CONFERENCE: { ja: "記者会見", en: "Press Conference" },
  SNS_POST: { ja: "SNS", en: "SNS" },
};

interface TopicChip {
  slug: string;
  label: string;
}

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

const COPY = {
  ja: {
    title: "検索",
    browseTopics: "トピック一覧",
    viewTimeline: "時系列で見る",
    placeholder: "発言や論点を検索",
    search: "検索",
    loading: "検索中...",
    found: "件ヒット",
    empty: "条件に一致する発言はありません。",
    language: "表示言語",
    exportCsv: "CSV出力",
    advanced: "詳細設定",
    searchMethod: "検索方法",
    modeHybrid: "おすすめ（関連する発言も含む）",
    modeKeyword: "完全一致のみ",
    modeSemantic: "関連語を広く拾う",
    periodFrom: "期間（から）",
    periodUntil: "期間（まで）",
    sourceType: "発言の種類",
    sourceAll: "すべて",
    sourceDiet: "国会発言",
    sourceLocal: "地方議会発言",
    relevanceHigh: "関連度: 高",
    relevanceMid: "関連度: 中",
    popularTopics: "よく見られているテーマ",
    searchExamples: "検索例",
    example1: "学校給食",
    example2: "避難所",
    searchAria: "発言を検索",
  },
  en: {
    title: "Search",
    browseTopics: "Browse Topics",
    viewTimeline: "View timeline",
    placeholder: "Search statements or issues",
    search: "Search",
    loading: "Loading...",
    found: "results",
    empty: "No statements matched your query.",
    language: "Language",
    exportCsv: "Export CSV",
    advanced: "Advanced options",
    searchMethod: "Search method",
    modeHybrid: "Recommended (includes related statements)",
    modeKeyword: "Exact match only",
    modeSemantic: "Broader related terms",
    periodFrom: "From",
    periodUntil: "Until",
    sourceType: "Statement type",
    sourceAll: "All",
    sourceDiet: "National Diet",
    sourceLocal: "Local council",
    relevanceHigh: "Relevance: High",
    relevanceMid: "Relevance: Medium",
    popularTopics: "Popular topics",
    searchExamples: "Try searching for",
    example1: "school lunch",
    example2: "evacuation shelters",
    searchAria: "Search statements",
  },
} satisfies Record<Lang, Record<string, string>>;

function relevanceLabel(score: number, copy: (typeof COPY)[Lang]): string | null {
  if (score >= 0.7) return copy.relevanceHigh;
  if (score >= 0.4) return copy.relevanceMid;
  return null;
}

export default function SearchPage() {
  const searchParams = useSearchParams();
  const lang = getLang(searchParams.get("lang"));
  const copy = COPY[lang];

  const initialQuery = searchParams.get("q") ?? "";
  const initialPolitician = searchParams.get("politician") ?? "";

  const [query, setQuery] = useState(initialQuery);
  const [politicianId] = useState(initialPolitician);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [mode, setMode] = useState<SearchMode>("hybrid");
  const [fromDate, setFromDate] = useState("");
  const [untilDate, setUntilDate] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [topicChips, setTopicChips] = useState<TopicChip[]>([]);

  useEffect(() => {
    void fetch("/api/topics")
      .then((res) => res.json())
      .then((data: { data: TopicChip[] }) => setTopicChips(data.data.slice(0, 6)))
      .catch(() => setTopicChips([]));
  }, []);

  const handleSearch = useCallback(async () => {
    if (!query.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const params = new URLSearchParams({
        q: query.trim(),
        type: mode,
      });
      if (politicianId) params.set("politician", politicianId);
      if (fromDate) params.set("from", fromDate);
      if (untilDate) params.set("until", untilDate);
      if (sourceFilter) params.set("source", sourceFilter);

      const res = await fetch(`/api/search?${params.toString()}`);
      const data: SearchResponse = await res.json();
      setResults(data.data);
      setTotal(data.pagination.total);
    } catch {
      setResults([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [query, mode, politicianId, fromDate, untilDate, sourceFilter]);

  useEffect(() => {
    if (!initialQuery.trim()) return;
    const params = new URLSearchParams({ q: initialQuery.trim(), type: "hybrid" });
    if (initialPolitician) params.set("politician", initialPolitician);
    setLoading(true);
    setSearched(true);
    void fetch(`/api/search?${params.toString()}`)
      .then((res) => res.json())
      .then((data: SearchResponse) => {
        setResults(data.data);
        setTotal(data.pagination.total);
      })
      .catch(() => {
        setResults([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [initialQuery, initialPolitician]);

  const showSuggestions = !searched || (searched && results.length === 0 && !loading);

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[var(--pv-text-primary)]">{copy.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[var(--pv-text-muted)]">{copy.language}</span>
            {(["ja", "en"] as const).map((option) => (
              <Link
                key={option}
                href={option === "en" ? "/search?lang=en" : "/search"}
                className={`rounded px-3 py-2 transition-colors ${
                  lang === option ? "pv-badge" : "pv-outline-button"
                }`}
              >
                {option.toUpperCase()}
              </Link>
            ))}
          </div>
          <Link
            href={withLang("/topics", lang)}
            className="pv-outline-button rounded px-3 py-2 text-xs"
          >
            {copy.browseTopics}
          </Link>
          <Link
            href={withLang("/timeline", lang)}
            className="pv-outline-button rounded px-3 py-2 text-xs"
          >
            {copy.viewTimeline}
          </Link>
          <a
            href={`/api/export/statements?q=${encodeURIComponent(query)}&limit=2000`}
            className="pv-outline-button rounded px-3 py-2 text-xs"
          >
            {copy.exportCsv}
          </a>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder={copy.placeholder}
          aria-label={copy.searchAria}
          className="pv-input min-h-11 flex-1 rounded-lg px-4 py-3 focus:border-[var(--pv-accent)] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void handleSearch()}
          disabled={loading}
          className="pv-accent-button min-h-11 rounded-lg px-6 py-3 font-medium disabled:opacity-50"
        >
          {loading ? copy.loading : copy.search}
        </button>
      </div>

      <details className="mt-4">
        <summary className="cursor-pointer rounded-lg border border-[var(--pv-border-card)] px-4 py-3 text-sm text-[var(--pv-text-secondary)] hover:border-[var(--pv-border-card-hover)]">
          {copy.advanced}
        </summary>
        <div className="mt-3 space-y-4 rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] p-4">
          <fieldset>
            <legend className="mb-2 text-sm text-[var(--pv-text-secondary)]">
              {copy.searchMethod}
            </legend>
            <div className="flex flex-col gap-2">
              {(
                [
                  ["hybrid", copy.modeHybrid],
                  ["keyword", copy.modeKeyword],
                  ["semantic", copy.modeSemantic],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="searchMode"
                    value={value}
                    checked={mode === value}
                    onChange={() => setMode(value)}
                    className="accent-[var(--pv-accent)]"
                  />
                  <span className="text-[var(--pv-text-primary)]">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block text-[var(--pv-text-secondary)]">{copy.periodFrom}</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="pv-input w-full rounded-lg px-3 py-2 focus:border-[var(--pv-accent)] focus:outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-[var(--pv-text-secondary)]">{copy.periodUntil}</span>
              <input
                type="date"
                value={untilDate}
                onChange={(e) => setUntilDate(e.target.value)}
                className="pv-input w-full rounded-lg px-3 py-2 focus:border-[var(--pv-accent)] focus:outline-none"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--pv-text-secondary)]">{copy.sourceType}</span>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="pv-input w-full rounded-lg px-3 py-2 focus:border-[var(--pv-accent)] focus:outline-none"
            >
              <option value="">{copy.sourceAll}</option>
              <option value="DIET_SPEECH">{copy.sourceDiet}</option>
              <option value="LOCAL_COUNCIL_SPEECH">{copy.sourceLocal}</option>
            </select>
          </label>
        </div>
      </details>

      {showSuggestions && (
        <div className="mt-8 space-y-4">
          {topicChips.length > 0 && (
            <div>
              <h2 className="mb-3 text-sm font-medium text-[var(--pv-text-secondary)]">
                {copy.popularTopics}
              </h2>
              <div className="flex flex-wrap gap-2">
                {topicChips.map((topic) => (
                  <Link
                    key={topic.slug}
                    href={withLang(`/topics/${topic.slug}`, lang)}
                    className="pv-outline-button rounded-full px-3 py-2 text-sm"
                  >
                    {topic.label}
                  </Link>
                ))}
              </div>
            </div>
          )}
          <div>
            <h2 className="mb-3 text-sm font-medium text-[var(--pv-text-secondary)]">
              {copy.searchExamples}
            </h2>
            <div className="flex flex-wrap gap-2">
              {[copy.example1, copy.example2].map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setQuery(example);
                    setSearched(false);
                  }}
                  className="pv-outline-button rounded-full px-3 py-2 text-sm"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {searched && (
        <div className="mt-6">
          <p className="mb-4 text-sm text-[var(--pv-text-secondary)]">
            {total} {copy.found}
          </p>
          {results.length === 0 ? (
            <p className="text-sm text-[var(--pv-text-muted)]">{copy.empty}</p>
          ) : (
            <div className="space-y-3">
              {results.map((stmt) => {
                const relevance = stmt.score != null ? relevanceLabel(stmt.score, copy) : null;
                return (
                  <Link
                    key={stmt.id}
                    href={withLang(`/statements/${stmt.id}`, lang)}
                    className="pv-card pv-card-hover block rounded-lg p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--pv-text-secondary)]">
                      <time className="font-mono text-xs text-[var(--pv-accent)]">
                        {new Date(stmt.spokenAt).toLocaleDateString(
                          lang === "ja" ? "ja-JP" : "en-US",
                        )}
                      </time>
                      <span className="pv-badge rounded px-2 py-1 text-xs">
                        {SOURCE_LABELS[stmt.source]?.[lang] ?? stmt.source}
                      </span>
                      <span>{stmt.politician.name}</span>
                      {stmt.politician.party && (
                        <span className="text-[var(--pv-text-muted)]">
                          ({stmt.politician.party.shortName ?? stmt.politician.party.name})
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <h3 className="font-medium text-[var(--pv-text-primary)]">{stmt.title}</h3>
                      {relevance && (
                        <span className="pv-badge shrink-0 rounded px-2 py-1 text-xs">
                          {relevance}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-[var(--pv-text-secondary)]">
                      {stmt.content.slice(0, 200)}
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
