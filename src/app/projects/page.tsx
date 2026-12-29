import { Plus } from "lucide-react";
import type { Metadata } from "next";

import { ProjectsDashboard } from "@/components/projects/projects-dashboard";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "My Projects",
  description: "Saved room projects, AI renders and demo rooms.",
};

export default function ProjectsPage() {
  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground font-mono text-[10px] tracking-[0.18em] uppercase">
            Archive
          </p>
          <h1 className="font-editorial text-2xl font-semibold sm:text-3xl">My Projects</h1>
          <p className="text-muted-foreground max-w-xl text-xs">
            Drafts live in this browser (or your account when signed in). Demos are built in
            and read-only.
          </p>
        </div>

        <ButtonLink href="/designer" size="sm">
          <Plus aria-hidden="true" className="size-3.5" />
          New project
        </ButtonLink>
      </header>

      <ProjectsDashboard />
    </main>
  );
}
