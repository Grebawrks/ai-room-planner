import { NextResponse } from "next/server";

import { isGeminiConfigured, resolveBackendMode, resolveModelName } from "@/lib/ai/config";
import type { AiStatus } from "@/types/studio";

/**
 * GET /api/ai/status
 *
 * Reports whether AI generation is available, which model would be used, and
 * which Google backend the configured key belongs to (`AQ.` keys are Vertex AI
 * Express Mode). The model name and mode are not secrets; the API key never
 * leaves the server.
 */
export function GET(): NextResponse<AiStatus> {
  return NextResponse.json({
    configured: isGeminiConfigured(),
    model: resolveModelName(),
    mode: resolveBackendMode(),
  });
}
