"use client";

import { useEffect, useState } from "react";

type Provider = "openai" | "anthropic";

const STORAGE_KEY = "polvoice-byok";

export function StatementSummaryCard({
  statementId,
  initialSummary,
  labels,
}: {
  statementId: string;
  initialSummary: string | null;
  labels: {
    title: string;
    empty: string;
    generate: string;
    generating: string;
    unavailable: string;
    byok: string;
    provider: string;
    apiKey: string;
    useServerKey: string;
  };
}) {
  const [summary, setSummary] = useState(initialSummary);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [provider, setProvider] = useState<Provider>("openai");
  const [apiKey, setApiKey] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { provider?: Provider; apiKey?: string };
      if (parsed.provider === "openai" || parsed.provider === "anthropic") {
        setProvider(parsed.provider);
      }
      if (parsed.apiKey) {
        setApiKey(parsed.apiKey);
      }
    } catch {}
  }, []);

  const persist = (nextProvider: Provider, nextApiKey: string) => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ provider: nextProvider, apiKey: nextApiKey }),
      );
    } catch {}
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);

    try {
      const headers: HeadersInit = {};
      if (apiKey.trim()) {
        headers["x-llm-provider"] = provider;
        headers["x-llm-api-key"] = apiKey.trim();
      }

      const response = await fetch(`/api/statements/${statementId}/summary`, {
        method: "POST",
        headers,
      });

      const data = (await response.json()) as { summary?: string; error?: string };
      if (!response.ok || !data.summary) {
        setError(data.error ?? labels.unavailable);
        return;
      }

      setSummary(data.summary);
      persist(provider, apiKey.trim());
    } catch {
      setError(labels.unavailable);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-6 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-emerald-400">{labels.title}</h3>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="rounded border border-emerald-500/30 px-3 py-1 text-xs text-emerald-300 transition-colors hover:bg-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? labels.generating : labels.generate}
        </button>
      </div>

      {summary ? (
        <p className="text-sm text-[#c9d1d9]">{summary}</p>
      ) : (
        <p className="text-sm text-[#8b949e]">{labels.empty}</p>
      )}

      <div className="mt-4 rounded border border-white/8 bg-black/10 p-3">
        <div className="mb-2 text-xs font-medium text-[#8b949e]">{labels.byok}</div>
        <div className="grid gap-2 md:grid-cols-[160px_1fr]">
          <select
            value={provider}
            onChange={(event) => {
              const nextProvider = event.target.value === "anthropic" ? "anthropic" : "openai";
              setProvider(nextProvider);
              persist(nextProvider, apiKey.trim());
            }}
            className="rounded border border-white/10 bg-[#0f172a] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500/40"
          >
            <option value="openai">{labels.provider}: OpenAI</option>
            <option value="anthropic">{labels.provider}: Anthropic</option>
          </select>
          <input
            type="password"
            value={apiKey}
            onChange={(event) => {
              const nextKey = event.target.value;
              setApiKey(nextKey);
              persist(provider, nextKey.trim());
            }}
            placeholder={labels.apiKey}
            className="rounded border border-white/10 bg-[#0f172a] px-3 py-2 text-sm text-white placeholder:text-[#6b7280] outline-none focus:border-emerald-500/40"
          />
        </div>
        <p className="mt-2 text-xs text-[#6b7280]">{labels.useServerKey}</p>
      </div>

      {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
    </div>
  );
}
