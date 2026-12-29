"use client";

import { useSearchParams } from "next/navigation";

import { StudioWorkspace } from "@/components/studio/studio-workspace";
import { STYLE_IDS, type StyleId } from "@/types/architecture";

/**
 * Reads `?style=` from the URL and hands it to the workspace.
 *
 * Kept in its own client component so the page itself can stay a Server
 * Component and wrap this in Suspense, which Next.js requires for
 * `useSearchParams` on a statically rendered route.
 */
export function StudioWorkspaceLoader() {
  const searchParams = useSearchParams();
  const requested = searchParams.get("style");

  const initialStyleId =
    requested && (STYLE_IDS as readonly string[]).includes(requested)
      ? (requested as StyleId)
      : undefined;

  return <StudioWorkspace initialStyleId={initialStyleId} />;
}
