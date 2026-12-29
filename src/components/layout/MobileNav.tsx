"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Collapsible } from "@base-ui/react/collapsible";
import { Dialog } from "@base-ui/react/dialog";
import { ChevronDown, Menu, X } from "lucide-react";

import { MOBILE_QUERY } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";

import type { NavItem } from "./navItems";

const ITEM_CLASS =
  "block rounded-md px-3 py-3 text-base font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground focus-visible:outline-none";

const ICON_BUTTON_CLASS =
  "inline-flex size-9 items-center justify-center rounded-lg text-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * Hamburger button + right-hand slide-in drawer. Only visible below `md`
 * (same threshold as the map's bottom sheet, see MOBILE_QUERY).
 */
export function MobileNav({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);

  // The drawer is hidden by CSS above `md`; also close it when the viewport
  // grows past that so its scroll lock and focus trap don't linger (e.g. after
  // rotating a tablet).
  useEffect(() => {
    const mql = window.matchMedia(MOBILE_QUERY);
    const onChange = () => {
      if (!mql.matches) setOpen(false);
    };
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const close = () => setOpen(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-label="Menü öffnen"
        className={cn(ICON_BUTTON_CLASS, "md:hidden")}
      >
        <Menu className="size-5" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/60 transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 md:hidden" />
        <Dialog.Popup className="fixed inset-y-0 right-0 z-50 flex w-[min(20rem,85vw)] flex-col border-l border-border bg-background shadow-2xl outline-none transition-transform duration-200 ease-out data-[ending-style]:translate-x-full data-[starting-style]:translate-x-full md:hidden">
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
            <Dialog.Title className="font-serif text-xl font-semibold tracking-wide">
              Menü
            </Dialog.Title>
            <Dialog.Close aria-label="Menü schließen" className={ICON_BUTTON_CLASS}>
              <X className="size-5" />
            </Dialog.Close>
          </div>
          <nav
            aria-label="Hauptnavigation"
            className="flex flex-1 flex-col gap-1 overflow-y-auto p-3"
          >
            {items.map((item) => (
              <MobileNavEntry key={item.label} item={item} onNavigate={close} />
            ))}
          </nav>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function MobileNavEntry({
  item,
  onNavigate,
}: {
  item: NavItem;
  onNavigate: () => void;
}) {
  if (item.children?.length) {
    return (
      <Collapsible.Root>
        <Collapsible.Trigger
          className={cn(
            ITEM_CLASS,
            "group/trigger flex w-full items-center justify-between text-left",
          )}
        >
          {item.label}
          <ChevronDown className="size-4 transition-transform group-data-[panel-open]/trigger:rotate-180" />
        </Collapsible.Trigger>
        <Collapsible.Panel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 data-[ending-style]:h-0 data-[starting-style]:h-0">
          <div className="ml-3 flex flex-col gap-1 border-l border-border pl-2">
            {item.children.map(({ label, href }) => (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                className={ITEM_CLASS}
              >
                {label}
              </Link>
            ))}
          </div>
        </Collapsible.Panel>
      </Collapsible.Root>
    );
  }

  if (item.href) {
    return (
      <Link href={item.href} onClick={onNavigate} className={ITEM_CLASS}>
        {item.label}
      </Link>
    );
  }

  return <span className={cn(ITEM_CLASS, "hover:bg-transparent")}>{item.label}</span>;
}
