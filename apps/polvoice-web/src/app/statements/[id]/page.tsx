import { prisma } from "@ojpp/db";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { CreateTopicFromSelectionButton } from "@/components/create-topic-from-selection-button";
import { LinkedKeywordsText } from "@/components/linked-keywords-text";
import { getLang, type Lang, withLang } from "@/lib/i18n";
import { getTopicDefinitions, getTopicsForText } from "@/lib/polvoice-topics";
import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

export const dynamic = "force-dynamic";

const SOURCE_LABELS: Record<string, { ja: string; en: string }> = {
  DIET_SPEECH: { ja: "国会発言", en: "National Diet Speech" },
  DIET_QUESTION: { ja: "国会質問", en: "Diet Question" },
  LOCAL_COUNCIL_SPEECH: { ja: "地方議会発言", en: "Local Council Speech" },
  PRESS_CONFERENCE: { ja: "記者会見", en: "Press Conference" },
  SNS_POST: { ja: "SNS投稿", en: "SNS Post" },
};

const COPY = {
  ja: {
    home: "ホーム",
    politicians: "政治家",
    statement: "発言",
    fullText: "全文",
    previousStatement: "前の発言",
    nextStatement: "次の発言",
    noEarlier: "これより前の発言はありません。",
    noLater: "これより後の発言はありません。",
    meetingContext: "会議の前後文脈",
    viewFullMeeting: (n: number) => `会議全体を見る（${n}件） →`,
    previous: "前",
    next: "次",
    current: "現在",
    meetingFlow: "会議の流れ",
    meetingFlowHint: "同じ会議内を時系列で移動",
    viewSource: "元ソースを見る →",
    conversationNav: "発言の移動",
  },
  en: {
    home: "Home",
    politicians: "Politicians",
    statement: "Statement",
    fullText: "Full Text",
    previousStatement: "Previous Statement",
    nextStatement: "Next Statement",
    noEarlier: "There is no earlier statement.",
    noLater: "There is no later statement.",
    meetingContext: "Meeting Context",
    viewFullMeeting: (n: number) => `View full meeting (${n} speeches) →`,
    previous: "Previous",
    next: "Next",
    current: "Current",
    meetingFlow: "Meeting Flow",
    meetingFlowHint: "Move through the same meeting in chronological order",
    viewSource: "View original source →",
    conversationNav: "Conversation Navigation",
  },
} satisfies Record<Lang, Record<string, string | ((n: number) => string)>>;

const collator = new Intl.Collator("ja-JP", { numeric: true, sensitivity: "base" });

function getStatementOrderKey(statement: { sourceId: string | null; spokenAt: Date; id: string }) {
  return {
    sourceId: statement.sourceId ?? "",
    spokenAtMs: statement.spokenAt.getTime(),
    id: statement.id,
  };
}

function compareStatements(
  a: { sourceId: string | null; spokenAt: Date; id: string },
  b: { sourceId: string | null; spokenAt: Date; id: string },
) {
  const aKey = getStatementOrderKey(a);
  const bKey = getStatementOrderKey(b);
  const sourceCompare = collator.compare(aKey.sourceId, bKey.sourceId);
  if (sourceCompare !== 0) return sourceCompare;
  if (aKey.spokenAtMs !== bKey.spokenAtMs) return aKey.spokenAtMs - bKey.spokenAtMs;
  return collator.compare(aKey.id, bKey.id);
}

export default async function StatementDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ lang?: string }>;
}) {
  const { id } = await params;
  const search = (await searchParams) ?? {};
  const lang = getLang(search.lang);
  const copy = COPY[lang];
  const statement = await prisma.pVStatement.findUnique({
    where: { id },
    include: { politician: { include: { party: true } } },
  });

  if (!statement) notFound();

  const meetingDayStart = new Date(statement.spokenAt);
  meetingDayStart.setHours(0, 0, 0, 0);
  const meetingDayEnd = new Date(statement.spokenAt);
  meetingDayEnd.setHours(23, 59, 59, 999);

  // Fetch surrounding speeches from the same meeting for context
  const contextStatements = statement.meetingName
    ? await prisma.pVStatement.findMany({
        where: {
          meetingName: statement.meetingName,
          spokenAt: {
            gte: meetingDayStart,
            lte: meetingDayEnd,
          },
          id: { not: statement.id },
        },
        orderBy: [{ sourceId: "asc" }, { spokenAt: "asc" }, { id: "asc" }],
        include: { politician: true },
        take: 100,
      })
    : [];

  // Find the position of current statement in the meeting
  const allInMeeting = [statement, ...contextStatements].sort(compareStatements);
  const currentIdx = allInMeeting.findIndex((s) => s.id === id);
  const previousStatement = currentIdx > 0 ? allInMeeting[currentIdx - 1] : null;
  const nextStatement =
    currentIdx >= 0 && currentIdx < allInMeeting.length - 1 ? allInMeeting[currentIdx + 1] : null;
  const prevStatements = allInMeeting.slice(Math.max(0, currentIdx - 2), currentIdx);
  const nextStatements = allInMeeting.slice(currentIdx + 1, currentIdx + 3);

  const meetingUrl = statement.meetingName
    ? `/meetings/${new Date(statement.spokenAt).toISOString().slice(0, 10)}/${encodeURIComponent(statement.meetingName)}?highlight=${id}`
    : null;
  const sanitizedContent = sanitizeStatementContent(statement.content);
  const topicDefinitions = await getTopicDefinitions();
  const relatedTopics = getTopicsForText(
    `${statement.title}\n${sanitizedContent}`,
    topicDefinitions,
  );

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <Breadcrumbs
        lang={lang}
        items={[
          { label: copy.home as string, href: "/" },
          { label: copy.politicians as string, href: "/politicians" },
          { label: statement.politician.name, href: `/politicians/${statement.politician.id}` },
          { label: copy.statement as string },
        ]}
      />

      <div className="pv-card rounded-lg p-6">
        {/* Header */}
        <div className="flex items-center gap-2 text-sm text-[var(--pv-text-secondary)]">
          <span className="pv-badge rounded px-2 py-0.5 text-xs">
            {SOURCE_LABELS[statement.source]?.[lang] ?? statement.source}
          </span>
          <time className="font-mono">
            {new Date(statement.spokenAt).toLocaleDateString("ja-JP", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </time>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-[var(--pv-text-primary)]">{statement.title}</h1>

        {statement.meetingName && (
          <p className="mt-1 text-sm text-[var(--pv-text-muted)]">{statement.meetingName}</p>
        )}

        {relatedTopics.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {relatedTopics.map((topic) => (
              <Link
                key={topic.slug}
                href={withLang(`/topics/${topic.slug}`, lang)}
                className="pv-badge rounded-full px-3 py-1 text-xs hover:opacity-80"
              >
                {topic.label}
              </Link>
            ))}
          </div>
        )}

        {/* Speaker info */}
        <div className="pv-card mt-4 flex items-center gap-3 rounded-lg p-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--pv-accent-soft)] text-[var(--pv-accent)]">
            {statement.politician.name.charAt(0)}
          </div>
          <div>
            <Link
              href={`/politicians/${statement.politician.id}`}
              className="font-medium text-[var(--pv-text-primary)] hover:text-[var(--pv-accent)]"
            >
              {statement.politician.name}
            </Link>
            {statement.politician.party && (
              <p className="text-xs text-[var(--pv-text-muted)]">
                {statement.politician.party.name}
                {statement.politician.chamber === "LOCAL" && statement.politician.municipality && (
                  <> | {statement.politician.municipality}</>
                )}
              </p>
            )}
          </div>
        </div>

        {/* Summary */}
        {/* Full text */}
        <div className="mt-6">
          <h3 className="mb-3 text-sm font-semibold text-[var(--pv-text-secondary)]">
            {copy.fullText as string}
          </h3>
          <CreateTopicFromSelectionButton lang={lang} />
          <LinkedKeywordsText
            text={sanitizedContent}
            topics={topicDefinitions}
            className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--pv-text-primary)]"
          />
        </div>

        {(previousStatement || nextStatement) && (
          <div className="mt-6 border-t border-[var(--pv-border-card)] pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--pv-text-secondary)]">
                {copy.conversationNav as string}
              </h3>
              <span className="text-xs text-[var(--pv-text-muted)]">
                {currentIdx + 1} / {allInMeeting.length}
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {previousStatement ? (
                <Link
                  href={`/statements/${previousStatement.id}`}
                  className="pv-card pv-card-hover rounded-lg p-4"
                >
                  <div className="text-[11px] uppercase tracking-wide text-[var(--pv-text-muted)]">
                    {copy.previousStatement as string}
                  </div>
                  <div className="mt-2 text-sm font-medium text-[var(--pv-text-primary)]">
                    {previousStatement.politician.name}
                  </div>
                  <div className="mt-2 line-clamp-3 text-sm text-[var(--pv-text-secondary)]">
                    {sanitizeStatementContent(previousStatement.content)}
                  </div>
                </Link>
              ) : (
                <div className="rounded-lg border border-dashed border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] p-4 text-sm text-[var(--pv-text-muted)]">
                  {copy.noEarlier as string}
                </div>
              )}
              {nextStatement ? (
                <Link
                  href={`/statements/${nextStatement.id}`}
                  className="rounded-lg border border-[var(--pv-accent)]/20 bg-[var(--pv-accent-soft)] p-4 hover:opacity-90"
                >
                  <div className="text-[11px] uppercase tracking-wide text-[var(--pv-accent)]/70">
                    {copy.nextStatement as string}
                  </div>
                  <div className="mt-2 text-sm font-medium text-[var(--pv-text-primary)]">
                    {nextStatement.politician.name}
                  </div>
                  <div className="mt-2 line-clamp-3 text-sm text-[var(--pv-text-secondary)]">
                    {sanitizeStatementContent(nextStatement.content)}
                  </div>
                </Link>
              ) : (
                <div className="rounded-lg border border-dashed border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] p-4 text-sm text-[var(--pv-text-muted)]">
                  {copy.noLater as string}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Context: surrounding speeches */}
        {(prevStatements.length > 0 || nextStatements.length > 0) && (
          <div className="mt-6 border-t border-[var(--pv-border-card)] pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--pv-text-secondary)]">
                {copy.meetingContext as string}
              </h3>
              {meetingUrl && (
                <Link
                  href={withLang(meetingUrl, lang)}
                  className="text-xs text-[var(--pv-accent)] hover:opacity-80"
                >
                  {(copy.viewFullMeeting as (n: number) => string)(allInMeeting.length)}
                </Link>
              )}
            </div>
            <div className="space-y-2">
              {prevStatements.map((s) => (
                <Link
                  key={s.id}
                  href={`/statements/${s.id}`}
                  className="pv-card pv-card-hover block rounded p-3 text-xs text-[var(--pv-text-muted)]"
                >
                  <div className="mb-1 text-[11px] uppercase tracking-wide text-[var(--pv-text-muted)]">
                    {copy.previous as string}
                  </div>
                  <span className="text-[var(--pv-text-secondary)]">{s.politician.name}</span>
                  <span className="ml-2">
                    {sanitizeStatementContent(s.content).slice(0, 120)}...
                  </span>
                </Link>
              ))}
              <div className="rounded border border-[var(--pv-accent)]/30 bg-[var(--pv-accent-soft)] p-3 text-xs">
                <div className="mb-1 text-[11px] uppercase tracking-wide text-[var(--pv-accent)]/70">
                  {copy.current as string}
                </div>
                <span className="text-[var(--pv-accent)]">{statement.politician.name}</span>
                <span className="ml-2 text-[var(--pv-text-primary)]">
                  {sanitizedContent.slice(0, 120)}...
                </span>
                <span className="ml-1 text-[var(--pv-accent)]/60">(current)</span>
              </div>
              {nextStatements.map((s) => (
                <Link
                  key={s.id}
                  href={`/statements/${s.id}`}
                  className="pv-card pv-card-hover block rounded p-3 text-xs text-[var(--pv-text-muted)]"
                >
                  <div className="mb-1 text-[11px] uppercase tracking-wide text-[var(--pv-text-muted)]">
                    {copy.next as string}
                  </div>
                  <span className="text-[var(--pv-text-secondary)]">{s.politician.name}</span>
                  <span className="ml-2">
                    {sanitizeStatementContent(s.content).slice(0, 120)}...
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {allInMeeting.length > 1 && (
          <div className="mt-6 border-t border-[var(--pv-border-card)] pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--pv-text-secondary)]">
                {copy.meetingFlow as string}
              </h3>
              <span className="text-xs text-[var(--pv-text-muted)]">
                {copy.meetingFlowHint as string}
              </span>
            </div>
            <div className="space-y-2">
              {allInMeeting.map((s, index) => {
                const isCurrent = s.id === statement.id;
                return (
                  <Link
                    key={s.id}
                    href={`/statements/${s.id}`}
                    className={`block rounded-lg border p-3 text-sm transition-colors ${
                      isCurrent
                        ? "border-[var(--pv-accent)]/30 bg-[var(--pv-accent-soft)]"
                        : "border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] hover:border-[var(--pv-border-card-hover)] hover:bg-[var(--pv-bg-card-hover)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="text-xs text-[var(--pv-text-muted)]">#{index + 1}</span>
                        <span
                          className={
                            isCurrent ? "text-[var(--pv-accent)]" : "text-[var(--pv-text-primary)]"
                          }
                        >
                          {s.politician.name}
                        </span>
                      </div>
                      {isCurrent && (
                        <span className="shrink-0 text-[11px] uppercase tracking-wide text-[var(--pv-accent)]/70">
                          {copy.current as string}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 line-clamp-2 text-xs text-[var(--pv-text-secondary)]">
                      {sanitizeStatementContent(s.content)}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Source URL */}
        {statement.sourceUrl && (
          <div className="mt-6 border-t border-[var(--pv-border-card)] pt-4">
            <a
              href={statement.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-[var(--pv-accent)] hover:opacity-80"
            >
              {copy.viewSource as string}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
