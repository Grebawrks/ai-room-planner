import type { Metadata } from "next";

import { RoomForm } from "@/components/room-form";

export const metadata: Metadata = {
  title: "Plan a room",
};

export default function NewRoomPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-5 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Plan a new room</h1>
        <p className="text-muted-foreground text-sm">
          Enter the real measurements of the room. The generated plan will respect the
          clearances on the overview page.
        </p>
      </header>

      <RoomForm />
    </main>
  );
}
