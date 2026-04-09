export const dynamic = "force-dynamic";

import { buildPaginatedResponse, handleApiError, jsonResponse, parsePagination } from "@ojpp/api";
import { prisma } from "@ojpp/db";
import type { NextRequest } from "next/server";

import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

export async function GET(request: NextRequest) {
  try {
    const { page, limit, skip } = parsePagination(request);
    const url = new URL(request.url);
    const source = url.searchParams.get("source");
    const politicianId = url.searchParams.get("politician");
    const from = url.searchParams.get("from");
    const until = url.searchParams.get("until");

    const where: Record<string, unknown> = {};
    if (source) where.source = source;
    if (politicianId) where.politicianId = politicianId;
    if (from || until) {
      where.spokenAt = {
        ...(from && { gte: new Date(from) }),
        ...(until && { lte: new Date(until) }),
      };
    }

    const [statements, total] = await Promise.all([
      prisma.pVStatement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { spokenAt: "desc" },
        include: {
          politician: { include: { party: true } },
        },
      }),
      prisma.pVStatement.count({ where }),
    ]);

    return jsonResponse(
      buildPaginatedResponse(
        statements.map((statement) => ({
          ...statement,
          content: sanitizeStatementContent(statement.content),
        })),
        total,
        { page, limit, skip },
      ),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
