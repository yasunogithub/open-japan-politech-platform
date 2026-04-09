import { handleApiError, jsonResponse } from "@ojpp/api";
import { prisma } from "@ojpp/db";
import type { NextRequest } from "next/server";

import { generateStatementSummary } from "@/lib/generate-statement-summary";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const statement = await prisma.pVStatement.findUnique({
      where: { id },
      include: { politician: true },
    });

    if (!statement) {
      return jsonResponse({ error: "Statement not found" }, 404);
    }

    const summary = await generateStatementSummary({
      title: statement.title,
      politicianName: statement.politician.name,
      meetingName: statement.meetingName,
      content: statement.content,
      provider:
        _request.headers.get("x-llm-provider") === "anthropic"
          ? "anthropic"
          : _request.headers.get("x-llm-provider") === "openai"
            ? "openai"
            : undefined,
      apiKey: _request.headers.get("x-llm-api-key") ?? undefined,
    });

    const updated = await prisma.pVStatement.update({
      where: { id },
      data: { summary },
      select: { id: true, summary: true },
    });

    return jsonResponse(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
