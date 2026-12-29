import { NextResponse } from "next/server";

import { resolveActiveProvider } from "@/lib/ai/config";
import type { AiStatus } from "@/types/studio";

/**
 * GET /api/ai/status
 *
 * Reports whether AI generation is available, which provider will serve the next
 * request, which model it will use, and the backend label for the status pill
 * (`huggingface`, `vertex-express` or `ai-studio`).
 *
 * None of these values is a secret: the tokens and keys never leave the server.
 * The route reads `process.env` on every call, so it must not be cached.
 */
export const dynamic = "force-dynamic";

export function GET(): NextResponse<AiStatus> {
  const active = resolveActiveProvider();

  return NextResponse.json({
    configured: active.configured,
    provider: active.provider,
    model: active.model,
    mode: active.mode,
  });
}
