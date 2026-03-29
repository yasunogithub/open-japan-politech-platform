export const dynamic = "force-dynamic";

import { handleApiError, jsonResponse } from "@ojpp/api";
import { prisma } from "@ojpp/db";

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

    return jsonResponse(statement);
  } catch (error) {
    return handleApiError(error);
  }
}
