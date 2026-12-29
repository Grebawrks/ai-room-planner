"use client";

import { CircleAlert, CircleCheck, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";
import type { AiBackendMode, AiStatus } from "@/types/studio";

/**
 * Human label for the backend reported by the API.
 *
 * `huggingface` is a provider of its own; the two Gemini labels say which Google
 * endpoint the configured key targets, which is the most useful hint when
 * authentication fails.
 */
export function modeLabel(mode: AiBackendMode): string {
  switch (mode) {
    case "huggingface":
      return "Hugging Face";
    case "vertex-express":
      return "Vertex Express";
    default:
      return "AI Studio";
  }
}

/** Copy shown when nothing is configured, named after the missing variable. */
function setupHint(mode: AiBackendMode): { variable: string; message: string } {
  if (mode === "huggingface") {
    return {
      variable: "Add HF_TOKEN",
      message:
        "Add HF_TOKEN to .env.local for free Hugging Face rendering, or GEMINI_API_KEY to use Gemini.",
    };
  }

  return {
    variable: "Add GEMINI_API_KEY",
    message:
      "Add GEMINI_API_KEY to .env.local, or HF_TOKEN for the free Hugging Face provider.",
  };
}

/**
 * AI availability pill.
 *
 * Reads `GET /api/ai/status` once on mount. A missing credential is a normal
 * state, so it renders as a calm amber hint rather than an error. The pill names
 * both the active provider and the model, because "which model produced this
 * render" is the first question after a disappointing result.
 *
 * Phase 5B changed only the palette: forest sage for ready, warm amber for
 * setup, terracotta for a failed status. The behaviour and the labels the AI
 * phases depend on are untouched.
 */
export function StatusPill({ className }: { className?: string }) {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch("/api/ai/status", { cache: "no-store" });
        if (!response.ok) throw new Error("status request failed");

        const data = (await response.json()) as AiStatus;
        if (!cancelled) setStatus(data);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (status === null && !failed) {
    return (
      <span
        className={cn(
          "border-border-subtle bg-surface text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] uppercase",
          className,
        )}
      >
        <Loader2 aria-hidden="true" className="size-3 animate-spin" />
        Checking AI
      </span>
    );
  }

  if (failed) {
    return (
      <span
        className={cn(
          "border-danger/30 bg-danger/8 text-danger inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] uppercase",
          className,
        )}
      >
        <CircleAlert aria-hidden="true" className="size-3" />
        Status unavailable
      </span>
    );
  }

  if (status?.configured) {
    return (
      <span
        className={cn(
          "border-success/30 bg-success/8 text-success inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] uppercase",
          className,
        )}
        title={`Provider: ${status.provider} · Backend: ${modeLabel(status.mode)} · Model: ${status.model}`}
      >
        <CircleCheck aria-hidden="true" className="size-3" />
        AI ready &middot; {modeLabel(status.mode)}
        <span className="text-success/70 normal-case">{status.model}</span>
      </span>
    );
  }

  const hint = setupHint(status?.mode ?? "ai-studio");

  return (
    <span
      className={cn(
        "border-warning/30 bg-warning/8 text-warning inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] uppercase",
        className,
      )}
      title={hint.message}
    >
      <CircleAlert aria-hidden="true" className="size-3" />
      {hint.variable}
      <span className="text-warning/70 normal-case">{modeLabel(status?.mode ?? "ai-studio")}</span>
    </span>
  );
}
