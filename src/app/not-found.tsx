import Link from "next/link";

import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col items-start gap-4 px-5 py-24">
      <p className="text-primary text-sm font-semibold">404</p>
      <h1 className="text-3xl font-semibold tracking-tight">This page does not exist</h1>
      <p className="text-muted-foreground text-sm">
        The project may have been deleted, or the link is incorrect.
      </p>
      <div className="flex gap-3">
        <ButtonLink href="/projects">Back to my projects</ButtonLink>
        <Link
          href="/"
          className="text-muted-foreground hover:text-foreground inline-flex h-11 items-center rounded-lg px-4 text-sm"
        >
          Overview
        </Link>
      </div>
    </main>
  );
}
