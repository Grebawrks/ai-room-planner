import { NextResponse } from "next/server";

import { isGeminiConfigured, resolveModelName } from "@/lib/ai/config";
import type { AiStatus } from "@/types/studio";

/**
 * GET /api/ai/status
 *
 * Reports whether AI generation is available and which model would be used.
 * The model name is not a secret, so the Studio can show it in the status pill.
 * The API key is never exposed.
 */
export function GET(): NextResponse<AiStatus> {
  return NextResponse.json({
    configured: isGeminiConfigured(),
    model: resolveModelName(),
  });
}
