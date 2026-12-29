"use client";

import { CircleAlert, CircleCheck, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";
import type { AiStatus } from "@/types/studio";

/** Human label for the backend mode reported by the API. */
function modeLabel(mode: AiStatus["mode"]): string {
  return mode === "vertex-express" ? "Vertex Express" : "AI Studio";
}

/**
 * AI availability pill.
 *
 * Reads `GET /api/ai/status` once on mount. A missing key is a normal state, so
 * it renders as a calm amber hint rather than an error. The backend mode tells
 * the user which Google endpoint their key targets, which is the single most
 * useful hint when authentication fails.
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
          "border-border-subtle bg-surface text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-wide uppercase",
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
          "border-danger/40 bg-danger/10 text-danger inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-wide uppercase",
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
          "border-success/40 bg-success/10 text-success inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-wide uppercase",
          className,
        )}
        title={`Model: ${status.model} · Backend: ${modeLabel(status.mode)}`}
      >
        <CircleCheck aria-hidden="true" className="size-3" />
        AI ready &middot; {modeLabel(status.mode)}
        <span className="text-success/70 normal-case">{status.model}</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "border-warning/40 bg-warning/10 text-warning inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-wide uppercase",
        className,
      )}
      title="Add GEMINI_API_KEY to .env.local to enable generation"
    >
      <CircleAlert aria-hidden="true" className="size-3" />
      Add GEMINI_API_KEY
      <span className="text-warning/70 normal-case">{modeLabel(status?.mode ?? "ai-studio")}</span>
    </span>
  );
}
