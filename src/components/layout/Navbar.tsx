import Link from "next/link";

const NAV_LINKS: { label: string; href?: string }[] = [
  { label: "Über", href: "/ueber" },
  { label: "Blog", href: "/blog" },
  { label: "Kontakt", href: "/kontakt" },
];

export function Navbar() {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-background/80 px-6 backdrop-blur-md">
      <div className="flex items-center">
        <Link
          href="/">
          <img src="./logo_square.svg"
            alt="Company Logooooo"
            className="w-12 p-4 pl-0">  
          </img>
        </Link>
        <Link
          href="/"
          className="text-2xl font-semibold tracking-wide text-foreground font-serif"
        >
          Kinolandkarte
        </Link>
      </div>
      <nav className="flex items-center gap-6">
        {NAV_LINKS.map(({ label, href }) =>
          href ? (
            <Link
              key={label}
              href={href}
              className="text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              {label}
            </Link>
          ) : (
            <span
              key={label}
              className="text-sm text-muted-foreground font-semibold transition-colors hover:text-foreground"
            >
              {label}
            </span>
          ),
        )}
      </nav>
    </header>
  );
}
