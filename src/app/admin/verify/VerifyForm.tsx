"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { VERIFY_FIELDS, type VerifyFlags } from "@/lib/admin/verifyFields";
import { verifyUrl, type QueueMode } from "@/lib/admin/urls";
import { saveCinemaAction } from "./actions";

interface Props {
  cinema: {
    id: string;
    name: string;
    city: string | null;
    postcode: string | null;
    screenCount: number | null;
    rating: number | null;
    ratingsTotal: number | null;
    websiteUrl: string | null;
    mapsUrl: string;
  };
  initialFlags: VerifyFlags; // the values currently in the DB
  initialNotes: string;
  reasons: string[]; // why this cinema looks suspicious (may be empty)
  queue: { city?: string; mode: QueueMode }; // needed to build the "next" URL
}

/**
 * Client Component: it needs the browser for button clicks and key presses.
 * It holds the toggles in React state (`flags`), starting from the DB values,
 * so you only click what is WRONG - everything else is already filled in.
 */
export function VerifyForm({ cinema, initialFlags, initialNotes, reasons, queue }: Props) {
  const router = useRouter();
  const [flags, setFlags] = useState<VerifyFlags>(initialFlags);
  const [notes, setNotes] = useState(initialNotes);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const notesRef = useRef<HTMLTextAreaElement>(null);

  const changedKeys = VERIFY_FIELDS.filter((f) => flags[f.key] !== initialFlags[f.key]);

  function toggle(key: keyof VerifyFlags) {
    setFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function goToNext() {
    // "after" = this cinema, so the next page shows the unreviewed cinema after it.
    router.push(verifyUrl({ ...queue, after: cinema.id }));
  }

  async function saveAndNext() {
    if (saving) return; // ignore double-presses of Enter
    setSaving(true);
    setError(null);
    try {
      const result = await saveCinemaAction({ cinemaId: cinema.id, flags, notes });
      if (!result.ok) {
        setError(result.error);
        setSaving(false);
        return;
      }
      goToNext(); // stay in "saving" state until the next cinema replaces this form
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
      setSaving(false);
    }
  }

  function openInNewTab(url: string | null) {
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  }

  // Keyboard shortcuts. The effect re-registers after every render so the
  // handler always sees the latest `flags` / `notes` (no stale values).
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const isTyping = ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);

      // While typing: only Ctrl/Cmd+Enter saves and Escape leaves the field.
      if (isTyping) {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          void saveAndNext();
        } else if (e.key === "Escape") {
          target.blur();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone

      const field = VERIFY_FIELDS.find((f) => f.hotkey === e.key);
      if (field) {
        toggle(field.key);
      } else if (e.key === "Enter") {
        if (e.repeat) return;
        e.preventDefault(); // otherwise a focused button would also "click"
        void saveAndNext();
      } else if (e.key === "s" || e.key === "S") {
        if (!saving) goToNext();
      } else if (e.key === "w" || e.key === "W") {
        openInNewTab(cinema.websiteUrl);
      } else if (e.key === "m" || e.key === "M") {
        openInNewTab(cinema.mapsUrl);
      } else if (e.key === "n" || e.key === "N") {
        e.preventDefault(); // don't type the "n" into the field we're focusing
        notesRef.current?.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <div className="space-y-5 rounded-xl border border-border p-5">
      <div>
        <h2 className="text-xl font-semibold">{cinema.name}</h2>
        <p className="text-sm text-muted-foreground">
          {[cinema.postcode, cinema.city].filter(Boolean).join(" ") || "no city"}
          {" · "}
          {cinema.ratingsTotal !== null
            ? `${cinema.ratingsTotal} Google ratings (${cinema.rating ?? "–"}★)`
            : "no Google ratings"}
          {" · "}
          {cinema.screenCount !== null ? `${cinema.screenCount} screens` : "screen count unknown"}
        </p>
        {reasons.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-destructive">
            {reasons.map((r) => (
              <li key={r}>⚠ {r}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <a
          href={cinema.websiteUrl ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!cinema.websiteUrl}
          className={buttonVariants({ variant: "outline" }) + (cinema.websiteUrl ? "" : " pointer-events-none opacity-50")}
        >
          Website <Kbd>W</Kbd>
        </a>
        <a
          href={cinema.mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "outline" })}
        >
          Google Maps <Kbd>M</Kbd>
        </a>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {VERIFY_FIELDS.map((f) => {
          const on = flags[f.key];
          const changed = on !== initialFlags[f.key];
          return (
            <button
              key={f.key}
              type="button"
              role="switch"
              aria-checked={on}
              onClick={(e) => {
                toggle(f.key);
                e.currentTarget.blur(); // so Enter afterwards means "save", not "click again"
              }}
              className={[
                "flex items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                on ? "border-primary bg-primary/10 font-medium" : "border-border text-muted-foreground",
                changed ? "ring-2 ring-amber-500" : "",
              ].join(" ")}
            >
              <span>
                <Kbd>{f.hotkey}</Kbd> {f.label}
              </span>
              <span>
                {on ? "Yes" : "No"}
                {changed && <span className="ml-2 text-xs text-amber-600">was {initialFlags[f.key] ? "yes" : "no"}</span>}
              </span>
            </button>
          );
        })}
      </div>

      <label className="block text-sm">
        Notes <Kbd>N</Kbd>
        <textarea
          ref={notesRef}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Optional, e.g. 'IMAX confirmed on website, screen 1'"
          className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2"
        />
      </label>

      {error && <p className="text-sm text-destructive">Save failed: {error}</p>}

      <div className="flex items-center gap-3">
        <Button onClick={() => void saveAndNext()} disabled={saving}>
          {saving ? "Saving…" : changedKeys.length > 0 ? `Save ${changedKeys.length} change(s) & Next` : "Confirm & Next"}{" "}
          <Kbd>Enter</Kbd>
        </Button>
        <Button variant="outline" onClick={goToNext} disabled={saving}>
          Skip <Kbd>S</Kbd>
        </Button>
      </div>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-border bg-muted px-1 font-mono text-xs text-muted-foreground">
      {children}
    </kbd>
  );
}
