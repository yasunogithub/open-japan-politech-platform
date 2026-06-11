import { prisma } from "@ojpp/db";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { getLang, type Lang, withLang } from "@/lib/i18n";

export const dynamic = "force-dynamic";

const SOURCE_LABELS: Record<string, { ja: string; en: string }> = {
  DIET_SPEECH: { ja: "国会", en: "National Diet" },
  LOCAL_COUNCIL_SPEECH: { ja: "地方議会", en: "Local Council" },
};

const COPY = {
  ja: {
    home: "ホーム",
    speeches: (n: number) => `${n} 件の発言`,
    speakers: (n: number) => `${n} 名の発言者`,
  },
  en: {
    home: "Home",
    speeches: (n: number) => `${n} speeches`,
    speakers: (n: number) => `by ${n} speakers`,
  },
} satisfies Record<Lang, Record<string, string | ((n: number) => string)>>;

export default async function MeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ date: string; name: string }>;
  searchParams: Promise<{ highlight?: string; lang?: string }>;
}) {
  const { date, name: rawName } = await params;
  const { highlight, lang: rawLang } = await searchParams;
  const lang = getLang(rawLang);
  const copy = COPY[lang];
  const meetingName = decodeURIComponent(rawName);

  const statements = await prisma.pVStatement.findMany({
    where: {
      spokenAt: new Date(date),
      meetingName: { contains: meetingName },
    },
    orderBy: { sourceId: "asc" },
    include: { politician: { include: { party: true } } },
  });

  if (statements.length === 0) notFound();

  const meetingTitle = statements[0].meetingName ?? meetingName;
  const source = statements[0].source;
  const dateStr = new Date(date).toLocaleDateString(lang === "ja" ? "ja-JP" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const speakerCount = new Set(statements.map((s) => s.politician.name)).size;

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <Breadcrumbs
        lang={lang}
        items={[
          { label: copy.home as string, href: "/" },
          { label: `${meetingTitle}（${dateStr}）` },
        ]}
      />

      <div className="mb-8 pv-card rounded-lg p-6">
        <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--pv-text-secondary)]">
          <span className="pv-badge rounded px-2 py-1 text-xs">
            {SOURCE_LABELS[source]?.[lang] ?? source}
          </span>
          <time className="font-mono">{dateStr}</time>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-[var(--pv-text-primary)]">{meetingTitle}</h1>
        <p className="mt-1 text-sm text-[var(--pv-text-muted)]">
          {(copy.speeches as (n: number) => string)(statements.length)}{" "}
          {(copy.speakers as (n: number) => string)(speakerCount)}
        </p>
      </div>

      <div className="space-y-4">
        {statements.map((stmt, i) => {
          const isHighlighted = stmt.id === highlight;
          const prevSpeaker = i > 0 ? statements[i - 1].politician.id : null;
          const isSameSpeaker = stmt.politician.id === prevSpeaker;

          return (
            <div
              key={stmt.id}
              id={stmt.id}
              className={`rounded-lg border p-4 transition-colors ${
                isHighlighted
                  ? "border-[var(--pv-border-card-hover)] bg-[var(--pv-accent-soft)]"
                  : "border-[var(--pv-border-card)] bg-[var(--pv-bg-card)]"
              }`}
            >
              {!isSameSpeaker && (
                <div className="mb-2 flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--pv-accent-soft)] text-sm text-[var(--pv-accent)]">
                    {stmt.politician.name.charAt(0)}
                  </div>
                  <div>
                    <Link
                      href={withLang(`/politicians/${stmt.politician.id}`, lang)}
                      className="text-sm font-medium text-[var(--pv-text-primary)] hover:text-[var(--pv-accent)]"
                    >
                      {stmt.politician.name}
                    </Link>
                    {stmt.politician.party && (
                      <span className="ml-2 text-xs text-[var(--pv-text-muted)]">
                        {stmt.politician.party.shortName ?? stmt.politician.party.name}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--pv-text-secondary)]">
                {stmt.content}
              </div>

              <div className="mt-2 text-right">
                <Link
                  href={withLang(`/statements/${stmt.id}`, lang)}
                  className="text-xs text-[var(--pv-text-muted)] hover:text-[var(--pv-accent)]"
                >
                  #{i + 1}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
