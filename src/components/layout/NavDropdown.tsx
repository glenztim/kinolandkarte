"use client";

import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { ChevronDown } from "lucide-react";

import type { NavLeaf } from "./navItems";

/** Desktop dropdown for a nav item with `children`. Opens on hover or click. */
export function NavDropdown({
  label,
  items,
}: {
  label: string;
  items: NavLeaf[];
}) {
  return (
    <Menu.Root>
      <Menu.Trigger
        openOnHover
        delay={80}
        closeDelay={120}
        className="group/trigger flex items-center gap-1 text-sm font-semibold text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:text-foreground aria-expanded:text-foreground"
      >
        {label}
        <ChevronDown className="size-3.5 transition-transform group-aria-expanded/trigger:rotate-180" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={12} align="end" className="z-50">
          <Menu.Popup className="min-w-40 origin-(--transform-origin) rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none transition-[opacity,scale] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            {items.map(({ label: itemLabel, href }) => (
              <Menu.LinkItem
                key={href}
                closeOnClick
                render={<Link href={href} />}
                className="block rounded-md px-3 py-2 text-sm font-semibold text-muted-foreground outline-none data-[highlighted]:bg-muted data-[highlighted]:text-foreground"
              >
                {itemLabel}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
