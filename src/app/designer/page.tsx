import type { Metadata } from "next";

import { DesignerWizard } from "@/components/designer/designer-wizard";

export const metadata: Metadata = {
  title: "Designer",
  description:
    "Walk through five steps to describe a room, choose a style and save a draft project ready for AI visualisation.",
};

export default function DesignerPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-5 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Room designer</h1>
        <p className="text-muted-foreground max-w-2xl text-sm">
          Describe the room, pick a direction and save a draft. Your work is kept in this
          browser as you move between steps.
        </p>
      </header>

      <DesignerWizard />
    </main>
  );
}
