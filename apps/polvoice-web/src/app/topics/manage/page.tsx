"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { getLang, type Lang, withLang } from "@/lib/i18n";

const COPY = {
  ja: {
    backToTopics: "トピック一覧に戻る",
    title: "トピック辞書",
    intro:
      "ここで追加した語彙は、topic ページ、個別投稿のタグ、本文中のキーワードリンクに使われます。",
    quickDraft: "テキストから下書き作成",
    quickDraftHint:
      "ここにテキストをドロップするか、下に貼り付けると topic の下書きを自動生成します。個別投稿で選択した本文からも飛べます。",
    sourcePlaceholder: "選択したテキストやメモをここに貼り付ける / ドロップする",
    generateDraft: "下書きを作る",
    clear: "クリア",
    addTopic: "トピックを追加",
    adminCreds: "管理認証（保存時に必要）",
    adminUser: "管理ユーザー名",
    adminPass: "管理パスワード",
    slugPlaceholder: "空なら label から自動生成",
    aliasesPlaceholder: "改行またはカンマ区切り",
    termsPlaceholder: "拾いたい表記を追加",
    descPlaceholder: "このトピックで何を見るのか",
    saving: "保存中...",
    submit: "追加する",
    preview: "プレビュー",
    empty: "未入力",
    currentTopics: "現在のトピック",
    refresh: "更新",
    loading: "読み込み中...",
    open: "開く",
    success: "トピックを辞書に追加しました。",
    authFailed: "認証に失敗しました。ユーザー名とパスワードを確認してください。",
  },
  en: {
    backToTopics: "Back to Topics",
    title: "Topic Dictionary",
    intro: "Words added here are used for topic pages, statement tags, and in-text keyword links.",
    quickDraft: "Quick Draft from Text",
    quickDraftHint:
      "Drop text here, paste it below, or jump here from a selected statement snippet.",
    sourcePlaceholder: "Paste or drop the source text here",
    generateDraft: "Generate Draft",
    clear: "Clear",
    addTopic: "Add Topic",
    adminCreds: "Admin credentials (required to save)",
    adminUser: "Admin username",
    adminPass: "Admin password",
    slugPlaceholder: "Auto-generated from label if left blank",
    aliasesPlaceholder: "Split by newline or comma",
    termsPlaceholder: "Terms to match in statements",
    descPlaceholder: "What this topic should track",
    saving: "Saving...",
    submit: "Add Topic",
    preview: "Preview",
    empty: "Empty",
    currentTopics: "Current Topics",
    refresh: "Refresh",
    loading: "Loading...",
    open: "Open",
    success: "Topic was added to the dictionary.",
    authFailed: "Authentication failed. Check your username and password.",
  },
} satisfies Record<Lang, Record<string, string>>;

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
  const quoted = Array.from(text.matchAll(/[「『"]([^」』"]{2,30})[」』"]/g)).map(
    (match) => match[1],
  );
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
  const firstSentence =
    cleaned
      .split(/[。！？\n]/)
      .map((item) => item.trim())
      .find(Boolean) ?? cleaned;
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
  const lang = getLang(searchParams.get("lang"));
  const copy = COPY[lang];

  const [topics, setTopics] = useState<TopicDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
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
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (adminUsername && adminPassword) {
        headers.Authorization = `Basic ${btoa(`${adminUsername}:${adminPassword}`)}`;
      }

      const response = await fetch("/api/topics", {
        method: "POST",
        headers,
        body: JSON.stringify({
          label: form.label,
          slug: form.slug || undefined,
          aliases: splitLinesOrCommas(form.aliases),
          searchTerms: splitLinesOrCommas(form.searchTerms),
          description: form.description,
        }),
      });

      const payload = (await response.json()) as { error?: string };
      if (response.status === 401) {
        throw new Error(copy.authFailed);
      }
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
      setSuccess(copy.success);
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
          <Link
            href={withLang("/topics", lang)}
            className="text-sm text-[var(--pv-accent)] hover:opacity-80"
          >
            &larr; {copy.backToTopics}
          </Link>
          <h1 className="mt-3 text-3xl font-bold text-[var(--pv-text-primary)]">{copy.title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--pv-text-secondary)]">
            {copy.intro}
          </p>
        </div>
      </div>

      <div className="mb-8 rounded-xl border border-dashed border-[var(--pv-border-card-hover)] bg-[var(--pv-accent-soft)] p-6">
        <h2 className="text-lg font-semibold text-[var(--pv-text-primary)]">{copy.quickDraft}</h2>
        <p className="mt-2 text-sm text-[var(--pv-text-secondary)]">{copy.quickDraftHint}</p>

        <section
          aria-label={copy.quickDraft}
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
            dropActive
              ? "border-[var(--pv-accent)] bg-[var(--pv-accent-soft)]"
              : "border-[var(--pv-border-card)] bg-[var(--pv-bg-card)]"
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
            className="min-h-32 w-full rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] px-4 py-3 text-[var(--pv-text-primary)] focus:border-[var(--pv-accent)] focus:outline-none"
            placeholder={copy.sourcePlaceholder}
          />
          <div className="mt-3 flex gap-3">
            <button
              type="button"
              onClick={() => form.sourceText.trim() && applySourceText(form.sourceText)}
              className="rounded-lg border border-[var(--pv-border-card)] px-4 py-2 text-sm text-[var(--pv-text-secondary)] transition-colors hover:border-[var(--pv-border-card-hover)] hover:text-[var(--pv-text-primary)]"
            >
              {copy.generateDraft}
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
              className="rounded-lg border border-[var(--pv-border-card)] px-4 py-2 text-sm text-[var(--pv-text-secondary)] transition-colors hover:border-[var(--pv-border-card-hover)] hover:text-[var(--pv-text-primary)]"
            >
              {copy.clear}
            </button>
          </div>
        </section>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-xl border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] p-6">
          <h2 className="text-lg font-semibold text-[var(--pv-text-primary)]">{copy.addTopic}</h2>
          <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
            <div className="rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] p-4">
              <p className="mb-3 text-sm text-[var(--pv-text-secondary)]">{copy.adminCreds}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm text-[var(--pv-text-secondary)]">
                    {copy.adminUser}
                  </span>
                  <input
                    type="text"
                    value={adminUsername}
                    onChange={(event) => setAdminUsername(event.target.value)}
                    autoComplete="username"
                    className="w-full rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] px-4 py-3 text-[var(--pv-text-primary)] focus:border-[var(--pv-accent)] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm text-[var(--pv-text-secondary)]">
                    {copy.adminPass}
                  </span>
                  <input
                    type="password"
                    value={adminPassword}
                    onChange={(event) => setAdminPassword(event.target.value)}
                    autoComplete="current-password"
                    className="w-full rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] px-4 py-3 text-[var(--pv-text-primary)] focus:border-[var(--pv-accent)] focus:outline-none"
                  />
                </label>
              </div>
            </div>
            <label className="block">
              <span className="mb-2 block text-sm text-[var(--pv-text-secondary)]">Label</span>
              <input
                value={form.label}
                onChange={(event) =>
                  setForm((current) => ({ ...current, label: event.target.value }))
                }
                className="w-full rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] px-4 py-3 text-[var(--pv-text-primary)] focus:border-[var(--pv-accent)] focus:outline-none"
                placeholder="例: マイナ保険証"
                required
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[var(--pv-text-secondary)]">Slug</span>
              <input
                value={form.slug}
                onChange={(event) =>
                  setForm((current) => ({ ...current, slug: event.target.value }))
                }
                className="w-full rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] px-4 py-3 text-[var(--pv-text-primary)] focus:border-[var(--pv-accent)] focus:outline-none"
                placeholder={copy.slugPlaceholder}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[var(--pv-text-secondary)]">Aliases</span>
              <textarea
                value={form.aliases}
                onChange={(event) =>
                  setForm((current) => ({ ...current, aliases: event.target.value }))
                }
                className="min-h-28 w-full rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] px-4 py-3 text-[var(--pv-text-primary)] focus:border-[var(--pv-accent)] focus:outline-none"
                placeholder={copy.aliasesPlaceholder}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[var(--pv-text-secondary)]">
                Search Terms
              </span>
              <textarea
                value={form.searchTerms}
                onChange={(event) =>
                  setForm((current) => ({ ...current, searchTerms: event.target.value }))
                }
                className="min-h-28 w-full rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] px-4 py-3 text-[var(--pv-text-primary)] focus:border-[var(--pv-accent)] focus:outline-none"
                placeholder={copy.termsPlaceholder}
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-[var(--pv-text-secondary)]">
                Description
              </span>
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({ ...current, description: event.target.value }))
                }
                className="min-h-32 w-full rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] px-4 py-3 text-[var(--pv-text-primary)] focus:border-[var(--pv-accent)] focus:outline-none"
                placeholder={copy.descPlaceholder}
                required
              />
            </label>

            {error && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/8 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-lg border border-[var(--pv-border-card-hover)] bg-[var(--pv-accent-soft)] px-4 py-3 text-sm text-[var(--pv-accent-light)]">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg pv-accent-button px-5 py-3 text-sm font-medium text-[var(--pv-text-primary)] transition-colors  disabled:opacity-50"
            >
              {saving ? copy.saving : copy.submit}
            </button>
          </form>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] p-6">
            <h2 className="text-lg font-semibold text-[var(--pv-text-primary)]">{copy.preview}</h2>
            <div className="mt-4 space-y-3 text-sm text-[var(--pv-text-secondary)]">
              <div>
                <div className="text-xs uppercase tracking-wide text-[var(--pv-text-muted)]">
                  Aliases
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {previewAliases.length > 0 ? (
                    previewAliases.map((alias) => (
                      <span
                        key={alias}
                        className="rounded-full border border-[var(--pv-border-card)] px-3 py-1 text-xs"
                      >
                        {alias}
                      </span>
                    ))
                  ) : (
                    <span className="text-[var(--pv-text-muted)]">{copy.empty}</span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide text-[var(--pv-text-muted)]">
                  Search Terms
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {previewSearchTerms.length > 0 ? (
                    previewSearchTerms.map((term) => (
                      <span
                        key={term}
                        className="rounded-full border border-[var(--pv-border-card-hover)] bg-[var(--pv-accent-soft)] px-3 py-1 text-xs text-[var(--pv-accent-light)]"
                      >
                        {term}
                      </span>
                    ))
                  ) : (
                    <span className="text-[var(--pv-text-muted)]">{copy.empty}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[var(--pv-text-primary)]">
                {copy.currentTopics}
              </h2>
              <button
                type="button"
                onClick={() => void loadTopics()}
                className="rounded border border-[var(--pv-border-card)] px-3 py-2 text-xs text-[var(--pv-text-secondary)] hover:border-[var(--pv-border-card-hover)] hover:text-[var(--pv-text-primary)]"
              >
                {copy.refresh}
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {loading ? (
                <p className="text-sm text-[var(--pv-text-muted)]">{copy.loading}</p>
              ) : (
                topics.map((topic) => (
                  <div
                    key={topic.slug}
                    className="rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-medium text-[var(--pv-text-primary)]">
                          {topic.label}
                        </div>
                        <div className="mt-1 text-xs text-[var(--pv-text-muted)]">{topic.slug}</div>
                      </div>
                      <Link
                        href={withLang(`/topics/`, lang)}
                        className="text-xs text-[var(--pv-accent)] hover:opacity-80"
                      >
                        {copy.open}
                      </Link>
                    </div>
                    <p className="mt-3 text-sm text-[var(--pv-text-secondary)]">
                      {topic.description}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {topic.searchTerms.map((term) => (
                        <span
                          key={`${topic.slug}-${term}`}
                          className="rounded-full border border-[var(--pv-border-card)] px-2 py-1 text-[11px] text-[var(--pv-text-secondary)]"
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
