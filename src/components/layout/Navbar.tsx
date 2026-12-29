import Link from "next/link";

import { MobileNav } from "./MobileNav";
import { NavDropdown } from "./NavDropdown";
import { NAV_ITEMS } from "./navItems";

const DESKTOP_ITEM_CLASS =
  "text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground";

export function Navbar() {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-background/80 px-6 backdrop-blur-md">
      <div className="flex items-center">
        <Link
          href="/">
          <img src="/logo_new.svg"
            alt="Kinolandkarte Logo"
            className="w-8 p-2 pl-0">
          </img>
        </Link>
        <Link
          href="/"
          className="text-2xl font-semibold tracking-wide text-foreground font-serif"
        >
          Kinolandkarte
        </Link>
      </div>

      {/* md and up: inline links / dropdowns. Below: hamburger + drawer. */}
      <nav aria-label="Hauptnavigation" className="hidden items-center gap-6 md:flex">
        {NAV_ITEMS.map((item) => {
          if (item.children?.length) {
            return (
              <NavDropdown key={item.label} label={item.label} items={item.children} />
            );
          }
          return item.href ? (
            <Link key={item.label} href={item.href} className={DESKTOP_ITEM_CLASS}>
              {item.label}
            </Link>
          ) : (
            <span key={item.label} className={DESKTOP_ITEM_CLASS}>
              {item.label}
            </span>
          );
        })}
      </nav>
      <MobileNav items={NAV_ITEMS} />
    </header>
  );
}
