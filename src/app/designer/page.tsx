import type { Metadata } from "next";
import { Suspense } from "react";

import { StudioWorkspaceLoader } from "@/components/studio/studio-workspace-loader";

export const metadata: Metadata = {
  title: "AI Studio",
  description:
    "Split-screen architectural studio: load a room, choose a mode and style, and generate a structure-locked redesign.",
};

export default function DesignerPage() {
  return (
    <main className="studio-vignette min-h-[calc(100vh-3.5rem)]">
      <Suspense
        fallback={
          <div className="flex min-h-[60vh] items-center justify-center">
            <p className="text-muted-foreground font-mono text-xs">Preparing the Studio…</p>
          </div>
        }
      >
        <StudioWorkspaceLoader />
      </Suspense>
    </main>
  );
}
