"use client";

import { usePathname } from "next/navigation";

/**
 * Renders the footer everywhere except the full-height Studio.
 *
 * `/designer` is a split-screen workspace sized against the viewport, so a
 * document footer there would push the canvas below the fold. The Studio carries
 * a single discreet signature line of its own instead (see `studio-workspace.tsx`).
 *
 * The footer itself stays a Server Component: it is passed in as `children` from
 * `layout.tsx`, so only this thin gate ships to the browser.
 */
const HIDDEN_ON = ["/designer"];

export function SiteFooterGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const hidden = HIDDEN_ON.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  if (hidden) return null;

  return <>{children}</>;
}
