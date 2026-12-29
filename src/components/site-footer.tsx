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

export function SiteFooter() {
  return (
    <footer className="border-border-subtle mt-auto border-t">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:justify-between">
        <div className="flex max-w-md flex-col gap-2">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="border-primary/40 bg-primary/10 text-primary grid size-6 place-items-center rounded border font-mono text-[10px] font-bold"
            >
              AR
            </span>
            <span className="text-sm font-semibold tracking-tight">AI Room Planner</span>
          </div>
          <p className="text-muted-foreground text-xs leading-relaxed">
            Architecture-first interior visualisation. Structure is preserved; only the
            interior changes. Renders are a design starting point, not a construction
            document.
          </p>
        </div>

        <div className="flex gap-12">
          {LISTS.map((list) => (
            <div key={list.title} className="flex flex-col gap-2">
              <p className="text-muted-foreground font-mono text-[10px] tracking-[0.14em] uppercase">
                {list.title}
              </p>
              {list.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-muted-foreground hover:text-foreground text-xs transition-colors"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="border-border-subtle border-t">
        <div className="text-muted-foreground mx-auto flex w-full max-w-[1600px] flex-col gap-1 px-4 py-4 font-mono text-[10px] sm:flex-row sm:justify-between sm:px-6">
          <span>AI Room Planner &middot; architectural studio</span>
          <span>All measurements in metres</span>
        </div>
      </div>
    </footer>
  );
}
