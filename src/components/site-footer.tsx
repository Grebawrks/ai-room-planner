import Link from "next/link";

const LISTS = [
  {
    title: "Studio",
    links: [
      { href: "/designer", label: "AI Studio" },
      { href: "/projects", label: "My Projects" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/login", label: "Sign in" },
      { href: "/register", label: "Register" },
    ],
  },
];

/**
 * Footer as a colophon.
 *
 * Generous top space, one hairline, three quiet columns: the page ends the way a
 * printed catalogue ends, with credits rather than another call to action.
 *
 * The signature line at the foot is deliberately typographic rather than
 * decorative — a name set in the mono face with one bronze accent, the way a
 * print carries its maker's mark. No logo, no badge, no second call to action.
 */
export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-border-subtle mt-auto border-t">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-10 px-5 py-14 sm:px-8 md:flex-row md:justify-between">
        <div className="flex max-w-sm flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="border-primary/35 text-primary font-editorial grid size-7 place-items-center rounded border text-[11px] leading-none font-semibold"
            >
              AR
            </span>
            <span className="font-editorial text-base font-medium tracking-tight">
              AI Room Planner
            </span>
          </div>
          <p className="text-muted-foreground text-[13px] leading-relaxed">
            Architecture-first interior visualisation. Structure is preserved; only the
            interior changes. Renders are a design starting point, not a construction
            document.
          </p>
        </div>

        <div className="flex gap-14">
          {LISTS.map((list) => (
            <div key={list.title} className="flex flex-col gap-2.5">
              <p className="text-muted-foreground font-mono text-[9px] tracking-[0.18em] uppercase">
                {list.title}
              </p>
              {list.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-muted-foreground hover:text-foreground text-[13px] transition-colors"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="border-border-subtle border-t">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-2 px-5 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:px-8">
          <p className="text-muted-foreground flex flex-wrap items-baseline gap-x-2 gap-y-1 font-mono text-[10px]">
            <span className="font-editorial text-foreground text-[13px] tracking-tight">
              AI Room Planner Studio
            </span>
            <span aria-hidden="true" className="bg-border-strong h-3 w-px self-center" />
            <span>
              Designed &amp; built by{" "}
              <span className="text-primary font-medium">Emin Grebić</span>
            </span>
          </p>

          <p className="text-muted-foreground font-mono text-[10px]">
            <span className="text-foreground font-medium">&copy; {year}</span> &middot; All
            measurements in metres
          </p>
        </div>
      </div>
    </footer>
  );
}
