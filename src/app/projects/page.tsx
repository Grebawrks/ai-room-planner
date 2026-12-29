import { Plus } from "lucide-react";
import type { Metadata } from "next";

import { ProjectsDashboard } from "@/components/projects/projects-dashboard";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "My Projects",
  description:
    "Every saved room draft and demo project, with search, filters and full details.",
};

export default function ProjectsPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">My Projects</h1>
          <p className="text-muted-foreground max-w-2xl text-sm">
            Saved drafts and example projects. Drafts live in this browser and can be
            deleted at any time; demos are built in and read-only.
          </p>
        </div>

        <ButtonLink href="/designer">
          <Plus aria-hidden="true" className="size-4" />
          New project
        </ButtonLink>
      </header>

      <ProjectsDashboard />
    </main>
  );
}
