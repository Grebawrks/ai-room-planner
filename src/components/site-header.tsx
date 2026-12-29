import Link from "next/link";
import { LogOut } from "lucide-react";

import { signOutAction } from "@/lib/auth/actions";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getCurrentUser } from "@/lib/supabase/server";

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/designer", label: "Designer" },
  { href: "/projects", label: "My Projects" },
];

/**
 * Top navigation with the account state.
 *
 * A Server Component: the session is read from cookies on the server, so the
 * header renders correct on first paint with no client-side flash of the wrong
 * state. Sign out is a plain form post to a Server Action, which needs no
 * JavaScript shipped to the browser.
 */
export async function SiteHeader() {
  const configured = isSupabaseConfigured();
  const user = configured ? await getCurrentUser() : null;

  return (
    <header className="border-border-subtle bg-background/85 sticky top-0 z-20 border-b backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight">
          <span
            aria-hidden="true"
            className="bg-primary text-primary-foreground grid size-8 place-items-center rounded-lg text-sm font-bold"
          >
            AR
          </span>
          <span className="hidden sm:inline">AI Room Planner</span>
        </Link>

        <nav aria-label="Main" className="flex items-center gap-1">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-muted-foreground hover:bg-surface-muted hover:text-foreground rounded-lg px-3 py-2 text-sm transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <>
              <span
                className="bg-surface-muted text-foreground hidden max-w-48 truncate rounded-full px-3 py-1 text-xs sm:inline"
                title={user.email ?? "Signed in"}
              >
                {user.email ?? "Signed in"}
              </span>
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="text-muted-foreground hover:bg-surface-muted hover:text-foreground inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm transition-colors"
                  aria-label="Sign out"
                >
                  <LogOut aria-hidden="true" className="size-4" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </form>
            </>
          ) : configured ? (
            <>
              <Link
                href="/login"
                className="text-muted-foreground hover:bg-surface-muted hover:text-foreground rounded-lg px-3 py-2 text-sm transition-colors"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="bg-primary text-primary-foreground hover:brightness-110 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
              >
                Register
              </Link>
            </>
          ) : (
            <span
              className="border-border-subtle bg-surface-muted text-muted-foreground rounded-full border px-3 py-1 text-xs"
              title="Supabase is not configured. Projects and photos stay in this browser."
            >
              Local mode
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
