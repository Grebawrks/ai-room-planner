import Link from "next/link";

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/designer", label: "Designer" },
  { href: "/projects", label: "My Projects" },
  { href: "/rooms", label: "Rooms" },
];

export function SiteHeader() {
  return (
    <header className="border-border-subtle bg-background/85 sticky top-0 z-20 border-b backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span
            aria-hidden="true"
            className="bg-primary text-primary-foreground grid size-8 place-items-center rounded-lg text-sm font-bold"
          >
            AR
          </span>
          <span>AI Room Planner</span>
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
      </div>
    </header>
  );
}
