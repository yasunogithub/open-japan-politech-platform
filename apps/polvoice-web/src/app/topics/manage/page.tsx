"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

interface TopicDefinition {
  slug: string;
  label: string;
  aliases: string[];
  description: string;
  searchTerms: string[];
}

interface TopicsResponse {
  data: TopicDefinition[];
}

function splitLinesOrCommas(value: string) {
  return Array.from(
    new Set(
      value
        .split(/\r?\n|,/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );
}

function extractCandidateTerms(text: string) {
  const quoted = Array.from(text.matchAll(/[「『"]([^」』"]{2,30})[」』"]/g)).map((match) => match[1]);
  const tokens = Array.from(
    new Set(
      (text.match(/[一-龠ぁ-んァ-ヶA-Za-z0-9]{3,20}/g) ?? [])
        .map((token) => token.trim())
        .filter((token) => token.length >= 3),
    ),
  );

  return Array.from(new Set([...quoted, ...tokens])).slice(0, 8);
}

function buildTopicDraftFromText(sourceText: string) {
  const cleaned = sourceText.replace(/\s+/g, " ").trim();
  const firstSentence = cleaned.split(/[。！？\n]/).map((item) => item.trim()).find(Boolean) ?? cleaned;
  const label = firstSentence.length > 24 ? `${firstSentence.slice(0, 24)}…` : firstSentence;
  const terms = Array.from(new Set([label, ...extractCandidateTerms(cleaned)])).slice(0, 8);

  return {
    label,
    slug: "",
    aliases: "",
    searchTerms: terms.join("\n"),
    description: `選択テキストから作成した下書きです。\n\n${cleaned.slice(0, 240)}`,
    sourceText: cleaned,
  };
}

export default function TopicDictionaryManagePage() {
  const searchParams = useSearchParams();
  const lang = searchParams.get("lang") === "en" ? "en" : "ja";

  const [topics, setTopics] = useState<TopicDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [form, setForm] = useState({
    label: "",
    slug: "",
    aliases: "",
    searchTerms: "",
    description: "",
    sourceText: "",
  });

  async function loadTopics() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/topics", { cache: "no-store" });
      const data: TopicsResponse = await response.json();
      if (!response.ok) {
        throw new Error("Failed to load topic dictionary.");
      }
      setTopics(data.data);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Failed to load topic dictionary.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTopics();
  }, []);

  useEffect(() => {
    const draft = searchParams.get("draft");
    if (!draft) return;
    setForm((current) => {
      if (current.sourceText) return current;
      return buildTopicDraftFromText(draft);
    });
  }, [searchParams]);

  const previewAliases = useMemo(() => splitLinesOrCommas(form.aliases), [form.aliases]);
  const previewSearchTerms = useMemo(
    () => splitLinesOrCommas(form.searchTerms),
    [form.searchTerms],
  );

  function applySourceText(nextSourceText: string) {
    setForm((current) => ({
      ...current,
      ...buildTopicDraftFromText(nextSourceText),
      slug: current.slug,
    }));
    setSuccess(null);
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: form.label,
          slug: form.slug || undefined,
          aliases: splitLinesOrCommas(form.aliases),
          searchTerms: splitLinesOrCommas(form.searchTerms),
          description: form.description,
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to create topic.");
      }

      setForm({
        label: "",
        slug: "",
        aliases: "",
        searchTerms: "",
        description: "",
        sourceText: "",
      });
      setSuccess(lang === "en" ? "Topic was added to the dictionary." : "トピックを辞書に追加しました。");
      await loadTopics();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Failed to create topic.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <Link href={`/topics${lang === "en" ? "?lang=en" : ""}`} className="text-sm text-emerald-400 hover:text-emerald-300">
            &larr; {lang === "en" ? "Back to Topics" : "トピック一覧に戻る"}
          </Link>
          <h1 className="mt-3 text-3xl font-bold text-white">
            {lang === "en" ? "Topic Dictionary" : "トピック辞書"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#8b949e]">
            {lang === "en"
              ? "Words added here are used for topic pages, statement tags, and in-text keyword links."
              : "ここで追加した語彙は、topic ページ、個別投稿のタグ、本文中のキーワードリンクに使われます。"}
          </p>
        </div>
      </div>

      <div className="mb-8 rounded-xl border border-dashed border-emerald-500/30 bg-emerald-500/5 p-6">
        <h2 className="text-lg font-semibold text-white">
          {lang === "en" ? "Quick Draft from Text" : "テキストから下書き作成"}
        </h2>
        <p className="mt-2 text-sm text-[#8b949e]">
          {lang === "en"
            ? "Drop text here, paste it below, or jump here from a selected statement snippet."
            : "ここにテキストをドロップするか、下に貼り付けると topic の下書きを自動生成します。個別投稿で選択した本文からも飛べます。"}
        </p>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDropActive(true);
          }}
          onDragLeave={() => setDropActive(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDropActive(false);
            const droppedText = event.dataTransfer.getData("text/plain").trim();
            if (droppedText) applySourceText(droppedText);
          }}
          className={`mt-4 rounded-xl border border-dashed p-4 transition-colors ${
            dropActive ? "border-emerald-400 bg-emerald-500/10" : "border-white/10 bg-black/10"
          }`}
        >
          <textarea
            value={form.sourceText}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                sourceText: event.target.value,
              }))
            }
            className="min-h-32 w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-white focus:border-emerald-500/50 focus:outline-none"
            placeholder={
              lang === "en"
                ? "Paste or drop the source text here"
                : "選択したテキストやメモをここに貼り付ける / ドロップする"
            }
          />
          <div className="mt-3 flex gap-3">
            <button
              type="button"
              onClick={() => form.sourceText.trim() && applySourceText(form.sourceText)}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm text-[#8b949e] transition-colors hover:border-white/20 hover:text-white"
            >
              {lang === "en" ? "Generate Draft" : "下書きを作る"}
            </button>
            <button
              type="button"
              onClick={() =>
                setForm({
                  label: "",
                  slug: "",
                  aliases: "",
                  searchTerms: "",
                  description: "",
                  sourceText: "",
                })
              }
              className="rounded-lg border border-white/10 px-4 py-2 text-sm text-[#8b949e] transition-colors hover:border-white/20 hover:text-white"
            >
              {lang === "en" ? "Clear" : "クリア"}
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-xl border border-white/8 bg-white/3 p-6">
          <h2 className="text-lg font-semibold text-white">{lang === "en" ? "Add Topic" : "トピックを追加"}</h2>
          <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
            <label className="block">
              <span className="mb-2 block text-sm text-[#8b949e]">Label</span>
              <input
                value={form.label}
                onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-white focus:border-emerald-500/50 focus:outline-none"
                placeholder="例: マイナ保険証"
                required
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[#8b949e]">Slug</span>
              <input
                value={form.slug}
                onChange={(event) => setForm((current) => ({ ...current, slug: event.target.value }))}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-white focus:border-emerald-500/50 focus:outline-none"
                placeholder={lang === "en" ? "Auto-generated from label if left blank" : "空なら label から自動生成"}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[#8b949e]">Aliases</span>
              <textarea
                value={form.aliases}
                onChange={(event) => setForm((current) => ({ ...current, aliases: event.target.value }))}
                className="min-h-28 w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-white focus:border-emerald-500/50 focus:outline-none"
                placeholder={lang === "en" ? "Split by newline or comma" : "改行またはカンマ区切り"}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[#8b949e]">Search Terms</span>
              <textarea
                value={form.searchTerms}
                onChange={(event) => setForm((current) => ({ ...current, searchTerms: event.target.value }))}
                className="min-h-28 w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-white focus:border-emerald-500/50 focus:outline-none"
                placeholder={lang === "en" ? "Terms to match in statements" : "拾いたい表記を追加"}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[#8b949e]">Description</span>
              <textarea
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                className="min-h-32 w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-white focus:border-emerald-500/50 focus:outline-none"
                placeholder={lang === "en" ? "What this topic should track" : "このトピックで何を見るのか"}
                required
              />
            </label>

            {error && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/8 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/8 px-4 py-3 text-sm text-emerald-300">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-600 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
            >
              {saving ? (lang === "en" ? "Saving..." : "保存中...") : lang === "en" ? "Add Topic" : "追加する"}
            </button>
          </form>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-white/8 bg-white/3 p-6">
            <h2 className="text-lg font-semibold text-white">{lang === "en" ? "Preview" : "プレビュー"}</h2>
            <div className="mt-4 space-y-3 text-sm text-[#c9d1d9]">
              <div>
                <div className="text-xs uppercase tracking-wide text-[#6b7280]">Aliases</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {previewAliases.length > 0 ? previewAliases.map((alias) => (
                    <span key={alias} className="rounded-full border border-white/10 px-3 py-1 text-xs">
                      {alias}
                    </span>
                  )) : <span className="text-[#6b7280]">{lang === "en" ? "Empty" : "未入力"}</span>}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide text-[#6b7280]">Search Terms</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {previewSearchTerms.length > 0 ? previewSearchTerms.map((term) => (
                    <span key={term} className="rounded-full border border-emerald-500/20 bg-emerald-500/8 px-3 py-1 text-xs text-emerald-300">
                      {term}
                    </span>
                  )) : <span className="text-[#6b7280]">{lang === "en" ? "Empty" : "未入力"}</span>}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/8 bg-white/3 p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-white">{lang === "en" ? "Current Topics" : "現在のトピック"}</h2>
              <button
                type="button"
                onClick={() => void loadTopics()}
                className="rounded border border-white/10 px-3 py-2 text-xs text-[#8b949e] hover:border-white/20 hover:text-white"
              >
                {lang === "en" ? "Refresh" : "更新"}
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {loading ? (
                <p className="text-sm text-[#6b7280]">{lang === "en" ? "Loading..." : "読み込み中..."}</p>
              ) : (
                topics.map((topic) => (
                  <div key={topic.slug} className="rounded-lg border border-white/8 bg-black/10 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-medium text-white">{topic.label}</div>
                        <div className="mt-1 text-xs text-[#6b7280]">{topic.slug}</div>
                      </div>
                      <Link
                        href={`/topics/${topic.slug}${lang === "en" ? "?lang=en" : ""}`}
                        className="text-xs text-emerald-400 hover:text-emerald-300"
                      >
                        {lang === "en" ? "Open" : "開く"}
                      </Link>
                    </div>
                    <p className="mt-3 text-sm text-[#8b949e]">{topic.description}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {topic.searchTerms.map((term) => (
                        <span
                          key={`${topic.slug}-${term}`}
                          className="rounded-full border border-white/10 px-2 py-1 text-[11px] text-[#8b949e]"
                        >
                          {term}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
