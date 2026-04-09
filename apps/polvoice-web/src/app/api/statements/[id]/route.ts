export const dynamic = "force-dynamic";

import { handleApiError, jsonResponse } from "@ojpp/api";
import { prisma } from "@ojpp/db";

import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const statement = await prisma.pVStatement.findUnique({
      where: { id },
      include: {
        politician: { include: { party: true } },
      },
    });

    if (!statement) {
      return jsonResponse({ error: "Statement not found" }, 404);
    }

    return jsonResponse({
      ...statement,
      content: sanitizeStatementContent(statement.content),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
