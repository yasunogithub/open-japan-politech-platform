"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

const SOURCE_LABELS: Record<string, string> = {
  DIET_SPEECH: "Diet Speech",
  DIET_QUESTION: "Diet Question",
  LOCAL_COUNCIL_SPEECH: "Local Council",
  PRESS_CONFERENCE: "Press Conference",
  SNS_POST: "SNS",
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

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [mode, setMode] = useState<SearchMode>("hybrid");
  const [searchType, setSearchType] = useState("");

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
      <h1 className="mb-8 text-2xl font-bold text-white">Search</h1>

      {/* Search mode toggle */}
      <div className="mb-4 flex gap-2">
        {(["hybrid", "keyword", "semantic"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === m
                ? "bg-emerald-600 text-white"
                : "border border-white/10 text-[#8b949e] hover:text-white"
            }`}
          >
            {m.charAt(0).toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>

      {/* Search bar */}
      <div className="flex gap-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder="Search statements..."
          className="flex-1 rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-[#6b7280] focus:border-emerald-500/50 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleSearch}
          disabled={loading}
          className="rounded-lg bg-emerald-600 px-6 py-3 font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
        >
          {loading ? "..." : "Search"}
        </button>
      </div>

      {/* Results */}
      {searched && (
        <div className="mt-6">
          <p className="mb-4 text-sm text-[#8b949e]">
            {total} result{total !== 1 ? "s" : ""} found
            {searchType && <span className="ml-2 text-[#6b7280]">({searchType})</span>}
          </p>
          <div className="space-y-3">
            {results.map((stmt) => (
              <Link
                key={stmt.id}
                href={`/statements/${stmt.id}`}
                className="block rounded-lg border border-white/6 bg-white/3 p-4 transition-colors hover:border-white/12 hover:bg-white/6"
              >
                <div className="flex items-center gap-2 text-sm text-[#8b949e]">
                  <time className="font-mono text-xs text-emerald-400">
                    {new Date(stmt.spokenAt).toLocaleDateString("ja-JP")}
                  </time>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs">
                    {SOURCE_LABELS[stmt.source] ?? stmt.source}
                  </span>
                  <span>{stmt.politician.name}</span>
                  {stmt.politician.party && (
                    <span className="text-[#6b7280]">
                      ({stmt.politician.party.shortName ?? stmt.politician.party.name})
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <h3 className="font-medium text-white">{stmt.title}</h3>
                  {stmt.score != null && stmt.score > 0 && (
                    <span className="shrink-0 text-xs text-[#6b7280]">
                      {(stmt.score * 100).toFixed(0)}%
                    </span>
                  )}
                  {stmt.matchType && stmt.matchType !== "keyword" && (
                    <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-xs text-emerald-400">
                      {stmt.matchType}
                    </span>
                  )}
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-[#8b949e]">
                  {stmt.content.slice(0, 200)}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
