export const dynamic = "force-dynamic";

import { buildPaginatedResponse, handleApiError, jsonResponse, parsePagination } from "@ojpp/api";
import { prisma } from "@ojpp/db";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const { page, limit, skip } = parsePagination(request);
    const url = new URL(request.url);
    const q = url.searchParams.get("q");
    const source = url.searchParams.get("source");
    const politicianId = url.searchParams.get("politician");
    const from = url.searchParams.get("from");
    const until = url.searchParams.get("until");

    if (!q) {
      return jsonResponse({ error: "Query parameter 'q' is required" }, 400);
    }

    const where: Record<string, unknown> = {
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { content: { contains: q, mode: "insensitive" } },
        { meetingName: { contains: q, mode: "insensitive" } },
      ],
    };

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

    return jsonResponse(buildPaginatedResponse(statements, total, { page, limit, skip }));
  } catch (error) {
    return handleApiError(error);
  }
}
