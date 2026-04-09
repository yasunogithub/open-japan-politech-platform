import { prisma } from "@ojpp/db";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getTopicBySlug } from "@/lib/polvoice-topics";
import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

export const dynamic = "force-dynamic";

function extractTopicExcerpt(text: string, terms: string[]) {
  const normalized = text.replace(/\r\n/g, "\n");
  const sentences = normalized
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const matched = sentences.find((sentence) => terms.some((term) => sentence.includes(term)));
  if (matched) return matched;

  return normalized.slice(0, 160);
}

export default async function TopicPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; lang?: string }>;
}) {
  const { slug } = await params;
  const { page: rawPage, lang: rawLang } = await searchParams;
  const lang = rawLang === "en" ? "en" : "ja";
  const topic = await getTopicBySlug(slug);

  if (!topic) notFound();

  const page = Math.max(1, Number(rawPage) || 1);
  const limit = 20;
  const skip = (page - 1) * limit;

  const where = {
    OR: topic.searchTerms.flatMap((term) => [
      { title: { contains: term, mode: "insensitive" as const } },
      { content: { contains: term, mode: "insensitive" as const } },
      { meetingName: { contains: term, mode: "insensitive" as const } },
    ]),
  };

  const [statements, total] = await Promise.all([
    prisma.pVStatement.findMany({
      where,
      skip,
      take: limit,
      orderBy: { spokenAt: "desc" },
      include: { politician: { include: { party: true } } },
    }),
    prisma.pVStatement.count({ where }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const speakerCounts = await prisma.pVStatement.groupBy({
    by: ["politicianId"],
    where,
    _count: { _all: true },
    orderBy: { _count: { politicianId: "desc" } },
    take: 8,
  });

  const speakerOverview = await Promise.all(
    speakerCounts.map(async (entry) => {
      const [politician, latestStatement] = await Promise.all([
        prisma.politician.findUnique({
          where: { id: entry.politicianId },
          include: { party: true },
        }),
        prisma.pVStatement.findFirst({
          where: { ...where, politicianId: entry.politicianId },
          orderBy: { spokenAt: "desc" },
          select: {
            id: true,
            spokenAt: true,
            content: true,
          },
        }),
      ]);

      if (!politician || !latestStatement) return null;

      return {
        politician,
        count: entry._count._all,
        latestStatement,
        excerpt: extractTopicExcerpt(sanitizeStatementContent(latestStatement.content), topic.searchTerms),
      };
    }),
  );
  const populatedSpeakerOverview = speakerOverview.filter((entry) => entry !== null);

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex flex-wrap items-center gap-4 text-sm">
        <Link href={`/topics${lang === "en" ? "?lang=en" : ""}`} className="text-emerald-400 hover:text-emerald-300">
          &larr; {lang === "en" ? "Back to Topics" : "トピック一覧に戻る"}
        </Link>
        <Link href={`/search${lang === "en" ? "?lang=en" : ""}`} className="text-[#8b949e] hover:text-white">
          {lang === "en" ? "Search statements" : "発言を検索"}
        </Link>
        <Link href={`/topics/manage${lang === "en" ? "?lang=en" : ""}`} className="text-[#8b949e] hover:text-white">
          {lang === "en" ? "Manage dictionary" : "辞書を管理"}
        </Link>
        <a
          href={`/api/export/statements?topic=${encodeURIComponent(topic.slug)}&limit=2000&order=desc`}
          className="text-[#8b949e] hover:text-white"
        >
          {lang === "en" ? "Export CSV" : "CSV出力"}
        </a>
      </div>

      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
            Topic
          </span>
          {topic.aliases.map((alias) => (
            <span key={alias} className="rounded-full border border-white/10 px-3 py-1 text-xs text-[#8b949e]">
              {alias}
            </span>
          ))}
        </div>
        <h1 className="mt-3 text-3xl font-bold text-white">{topic.label}</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#c9d1d9]">{topic.description}</p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <Link
            href={`/search${lang === "en" ? "?lang=en&" : "?"}q=${encodeURIComponent(topic.label)}&type=keyword`}
            className="rounded-lg border border-white/10 px-3 py-2 text-[#8b949e] hover:border-white/20 hover:text-white"
          >
            {lang === "en" ? "Search view" : "検索で見る"}
          </Link>
          <span className="rounded-lg border border-white/10 px-3 py-2 text-[#6b7280]">
            {total} {lang === "en" ? "statements" : "件"}
          </span>
        </div>
      </div>

      <div className="mt-8">
        {populatedSpeakerOverview.length > 0 && (
          <div className="mb-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">{lang === "en" ? "Speaker Overview" : "発言者の概要"}</h2>
              <span className="text-sm text-[#6b7280]">
                {lang === "en" ? "Volume and representative statements" : "発言数と代表的な認識"}
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {populatedSpeakerOverview.map((entry) => (
                <div
                  key={entry.politician.id}
                  className="rounded-lg border border-white/6 bg-white/3 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/politicians/${entry.politician.id}${lang === "en" ? "?lang=en" : ""}`}
                        className="font-medium text-white hover:text-emerald-400"
                      >
                        {entry.politician.name}
                      </Link>
                      {entry.politician.party && (
                        <div className="mt-1 text-xs text-[#6b7280]">
                          {entry.politician.party.shortName ?? entry.politician.party.name}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 rounded-full border border-emerald-500/20 bg-emerald-500/8 px-3 py-1 text-xs text-emerald-300">
                      {entry.count} {lang === "en" ? "statements" : "件"}
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#c9d1d9]">{entry.excerpt}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-[#6b7280]">
                    <span>{new Date(entry.latestStatement.spokenAt).toLocaleDateString("ja-JP")}</span>
                    <Link
                      href={`/statements/${entry.latestStatement.id}`}
                      className="text-emerald-400 hover:text-emerald-300"
                    >
                      {lang === "en" ? "View statement" : "発言を見る"} &rarr;
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{lang === "en" ? "Timeline" : "時系列"}</h2>
          <span className="text-sm text-[#6b7280]">
            {lang === "en" ? `Page ${page} of ${totalPages}` : `${page} / ${totalPages} ページ`}
          </span>
        </div>

        {statements.length === 0 ? (
          <p className="text-sm text-[#6b7280]">
            {lang === "en" ? "No statements found for this topic." : "このトピックに該当する発言はありません。"}
          </p>
        ) : (
          <div className="space-y-3">
            {statements.map((stmt) => (
              <Link
                key={stmt.id}
                href={`/statements/${stmt.id}${lang === "en" ? "?lang=en" : ""}`}
                className="block rounded-lg border border-white/6 bg-white/3 p-4 transition-colors hover:border-white/12 hover:bg-white/6"
              >
                <div className="flex flex-wrap items-center gap-2 text-sm text-[#8b949e]">
                  <time className="font-mono text-xs text-emerald-400">
                    {new Date(stmt.spokenAt).toLocaleDateString("ja-JP")}
                  </time>
                  <span>{stmt.politician.name}</span>
                  {stmt.politician.party && (
                    <span className="text-[#6b7280]">
                      ({stmt.politician.party.shortName ?? stmt.politician.party.name})
                    </span>
                  )}
                  {stmt.meetingName && <span className="text-[#6b7280]">{stmt.meetingName}</span>}
                </div>
                <h3 className="mt-2 font-medium text-white">{stmt.title}</h3>
                <p className="mt-2 line-clamp-3 text-sm text-[#8b949e]">
                  {sanitizeStatementContent(stmt.content).slice(0, 280)}
                </p>
              </Link>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-4">
            {page > 1 && (
              <Link
                href={`/topics/${topic.slug}?page=${page - 1}${lang === "en" ? "&lang=en" : ""}`}
                className="rounded border border-white/10 px-4 py-2 text-sm text-[#8b949e] hover:border-white/20"
              >
                {lang === "en" ? "Previous" : "前へ"}
              </Link>
            )}
            <span className="text-sm text-[#6b7280]">
              {total} {lang === "en" ? "statements" : "件"}
            </span>
            {page < totalPages && (
              <Link
                href={`/topics/${topic.slug}?page=${page + 1}${lang === "en" ? "&lang=en" : ""}`}
                className="rounded border border-white/10 px-4 py-2 text-sm text-[#8b949e] hover:border-white/20"
              >
                {lang === "en" ? "Next" : "次へ"}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
