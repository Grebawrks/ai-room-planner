import type { Metadata } from "next";

import { ProjectDetail } from "@/components/projects/project-detail";

export const metadata: Metadata = {
  title: "Project",
  description: "Full project details, AI renders and architectural specifications.",
};

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-8 sm:px-6">
      <ProjectDetail projectId={id} />
    </main>
  );
}
