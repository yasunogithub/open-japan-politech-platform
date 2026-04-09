export const dynamic = "force-dynamic";

import { ApiError, handleApiError, jsonResponse } from "@ojpp/api";
import type { NextRequest } from "next/server";

import {
  createTopicDefinition,
  getTopicDefinitions,
  type PolvoiceTopicDraft,
} from "@/lib/polvoice-topics";

export async function GET() {
  try {
    const topics = await getTopicDefinitions();
    return jsonResponse({ data: topics });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as PolvoiceTopicDraft;
    const created = await createTopicDefinition(body);
    return jsonResponse({ data: created }, 201);
  } catch (error) {
    if (error instanceof Error) {
      return handleApiError(ApiError.badRequest(error.message));
    }
    return handleApiError(error);
  }
}
