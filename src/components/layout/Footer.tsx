import Link from "next/link";
import { SOCIAL_LINKS } from "@/components/layout/SocialIcons";

const SITE_LINKS = [
  { label: "Start", href: "/" },
  { label: "Über", href: "/ueber" },
  { label: "Blog", href: "/blog" },
  { label: "Kontakt", href: "/kontakt" },
];

const LEGAL_LINKS = [
  { label: "Impressum", href: "/impressum" },
  { label: "Datenschutz", href: "/datenschutz" },
];

export function Footer() {
  return (
    <footer className="border-t border-border bg-background/80">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-6 py-10 sm:grid-cols-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Kinolandkarte</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Interaktive Kino-Karte für Deutschland — IMAX, 70mm, Dolby Atmos.
          </p>
        </div>

        <nav aria-label="Seiten">
          <p className="text-sm font-semibold text-foreground">Seiten</p>
          <ul className="mt-2 space-y-1.5">
            {SITE_LINKS.map(({ label, href }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Rechtliches">
          <p className="text-sm font-semibold text-foreground">Rechtliches</p>
          <ul className="mt-2 space-y-1.5">
            {LEGAL_LINKS.map(({ label, href }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col-reverse items-center gap-4 px-6 py-6 sm:flex-row sm:justify-between">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Kinolandkarte
          </p>
          <div className="flex items-center gap-4">
            {SOCIAL_LINKS.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                <Icon className="size-5" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
