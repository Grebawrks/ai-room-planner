import Link from "next/link";
import { LogOut } from "lucide-react";

import { signOutAction } from "@/lib/auth/actions";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getCurrentUser } from "@/lib/supabase/server";

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/designer", label: "AI Studio" },
  { href: "/projects", label: "My Projects" },
];

/**
 * Top navigation with the account state.
 *
 * A Server Component: the session is read from cookies on the server, so the
 * header renders correctly on first paint with no flash of the wrong state.
 * Sign out is a plain form post to a Server Action, so it needs no client JS.
 *
 * Visually this is a gallery wall label, not an app bar: a hairline rule, a
 * serif wordmark and quiet sans navigation. The warm translucent alabaster
 * keeps photographs from colliding with the nav as the page scrolls.
 */
export async function SiteHeader() {
  const configured = isSupabaseConfigured();
  const user = configured ? await getCurrentUser() : null;

  return (
    <header className="border-border-subtle bg-background/85 sticky top-0 z-30 border-b backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="group flex shrink-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="border-primary/35 text-primary grid size-8 place-items-center rounded-md border font-editorial text-sm leading-none font-semibold"
          >
            AR
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-editorial text-[17px] leading-tight font-medium tracking-tight">
              <span className="hidden sm:inline">AI Room Planner</span>
              <span className="sm:hidden">AI Room</span>
            </span>
            <span className="text-muted-foreground mt-0.5 hidden font-mono text-[9px] tracking-[0.2em] uppercase sm:block">
              Architectural Studio
            </span>
          </span>
        </Link>

        <nav aria-label="Main" className="flex items-center gap-1">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-muted-foreground hover:text-foreground rounded-md px-3 py-2 text-[13px] transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <>
              <span
                className="border-border-subtle text-muted-foreground hidden max-w-40 truncate rounded-full border px-2.5 py-1 font-mono text-[10px] sm:inline"
                title={user.email ?? "Signed in"}
              >
                {user.email ?? "signed in"}
              </span>
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="text-muted-foreground hover:bg-surface-muted hover:text-foreground inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-[13px] transition-colors"
                  aria-label="Sign out"
                >
                  <LogOut aria-hidden="true" className="size-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </form>
            </>
          ) : configured ? (
            <>
              <Link
                href="/login"
                className="text-muted-foreground hover:text-foreground rounded-md px-3 py-2 text-[13px] transition-colors"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="bg-primary text-primary-foreground hover:bg-[#966E47] rounded-md px-3.5 py-2 text-[13px] font-medium shadow-[0_1px_2px_rgb(24_23_21/0.12)] transition-colors"
              >
                Register
              </Link>
            </>
          ) : (
            <span
              className="border-border-subtle bg-surface text-muted-foreground rounded-full border px-2.5 py-1 font-mono text-[9px] tracking-[0.14em] uppercase"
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
