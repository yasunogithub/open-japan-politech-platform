export const dynamic = "force-dynamic";

import { handleApiError } from "@ojpp/api";
import type { Prisma, StatementSource } from "@ojpp/db";
import { prisma } from "@ojpp/db";
import type { NextRequest } from "next/server";

import { getTopicBySlug } from "@/lib/polvoice-topics";
import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

function escapeCsv(value: string | null | undefined) {
  const normalized = (value ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  return `"${normalized.replace(/"/g, '""')}"`;
}

const VALID_SOURCES: StatementSource[] = [
  "DIET_SPEECH",
  "DIET_QUESTION",
  "LOCAL_COUNCIL_SPEECH",
  "PRESS_CONFERENCE",
  "SNS_POST",
];

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.trim();
    const topicSlug = url.searchParams.get("topic")?.trim();
    const politicianId = url.searchParams.get("politician")?.trim();
    const source = url.searchParams.get("source")?.trim();
    const from = url.searchParams.get("from")?.trim();
    const until = url.searchParams.get("until")?.trim();
    const order = url.searchParams.get("order") === "asc" ? "asc" : "desc";
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? "1000"), 1), 5000);

    const where: Prisma.PVStatementWhereInput = {};

    if (source && VALID_SOURCES.includes(source as StatementSource)) {
      where.source = source as StatementSource;
    }
    if (politicianId) where.politicianId = politicianId;
    if (from || until) {
      where.spokenAt = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(until ? { lte: new Date(until) } : {}),
      };
    }

    if (topicSlug) {
      const topic = await getTopicBySlug(topicSlug);
      if (topic) {
        where.OR = topic.searchTerms.flatMap((term) => [
          { title: { contains: term, mode: "insensitive" } },
          { content: { contains: term, mode: "insensitive" } },
          { meetingName: { contains: term, mode: "insensitive" } },
        ]);
      }
    } else if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { content: { contains: q, mode: "insensitive" } },
        { meetingName: { contains: q, mode: "insensitive" } },
      ];
    }

    const statements = await prisma.pVStatement.findMany({
      where,
      take: limit,
      orderBy: { spokenAt: order },
      include: {
        politician: { include: { party: true } },
      },
    });

    const rows = [
      [
        "id",
        "spokenAt",
        "source",
        "politicianName",
        "party",
        "chamber",
        "municipality",
        "meetingName",
        "title",
        "content",
        "sourceUrl",
      ].join(","),
      ...statements.map((statement) =>
        [
          escapeCsv(statement.id),
          escapeCsv(statement.spokenAt.toISOString()),
          escapeCsv(statement.source),
          escapeCsv(statement.politician.name),
          escapeCsv(
            statement.politician.party?.shortName ?? statement.politician.party?.name ?? "",
          ),
          escapeCsv(statement.politician.chamber ?? ""),
          escapeCsv(statement.politician.municipality ?? ""),
          escapeCsv(statement.meetingName ?? ""),
          escapeCsv(statement.title),
          escapeCsv(sanitizeStatementContent(statement.content)),
          escapeCsv(statement.sourceUrl ?? ""),
        ].join(","),
      ),
    ];

    return new Response(rows.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="polvoice-statements-${Date.now()}.csv"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
