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
 */
export async function SiteHeader() {
  const configured = isSupabaseConfigured();
  const user = configured ? await getCurrentUser() : null;

  return (
    <header className="border-border-subtle bg-background/80 sticky top-0 z-30 border-b backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="border-primary/40 bg-primary/10 text-primary grid size-7 place-items-center rounded-md border font-mono text-[11px] font-bold tracking-tight"
          >
            AR
          </span>
          <span className="text-sm font-semibold tracking-tight">
            <span className="hidden sm:inline">AI Room Planner</span>
            <span className="sm:hidden">AR</span>
          </span>
          <span className="text-muted-foreground border-border-subtle ml-1 hidden rounded border px-1.5 py-0.5 font-mono text-[10px] tracking-wide uppercase lg:inline">
            Studio
          </span>
        </Link>

        <nav aria-label="Main" className="flex items-center gap-0.5">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-muted-foreground hover:bg-white/5 hover:text-foreground rounded-md px-2.5 py-1.5 text-[13px] transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <>
              <span
                className="border-border-subtle text-muted-foreground hidden max-w-40 truncate rounded-md border px-2 py-1 font-mono text-[11px] sm:inline"
                title={user.email ?? "Signed in"}
              >
                {user.email ?? "signed in"}
              </span>
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="text-muted-foreground hover:bg-white/5 hover:text-foreground inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] transition-colors"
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
                className="text-muted-foreground hover:text-foreground rounded-md px-2.5 py-1.5 text-[13px] transition-colors"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="bg-primary text-primary-foreground hover:brightness-110 rounded-md px-3 py-1.5 text-[13px] font-medium transition-all"
              >
                Register
              </Link>
            </>
          ) : (
            <span
              className="border-border-subtle bg-surface text-muted-foreground rounded-md border px-2 py-1 font-mono text-[10px] tracking-wide uppercase"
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
