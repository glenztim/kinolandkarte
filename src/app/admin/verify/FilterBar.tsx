"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { VERIFY_FIELDS, type VerifyFieldKey } from "@/lib/admin/verifyFields";
import { DEFAULT_FILTERS, verifyUrl, type Filters, type QueueMode, type QueueStatus } from "@/lib/admin/urls";

interface Props {
  filters: Filters;
  cities: { city: string; count: number }[];
  flagCounts: Record<VerifyFieldKey, number>; // how many cinemas have each flag (city/status/tag filters applied)
  allTags: string[]; // every tag in the database, for the autocomplete
  pendingPhotoCinemas: number; // cinemas with a photo to review (all other filters but status applied)
}

const selectClass = "h-8 rounded-lg border border-border bg-background px-2";

/**
 * The filter bar. Every change navigates straight away to a new URL (no Apply button), and
 * the server page then builds the queue from the URL. Changing a filter drops `after`/`cinema`,
 * so you start at the top of the new selection.
 */
export function FilterBar({ filters, cities, flagCounts, allTags, pendingPhotoCinemas }: Props) {
  const router = useRouter();
  const [tagInput, setTagInput] = useState("");
  const [tagUnknown, setTagUnknown] = useState(false);
  const tagInputRef = useRef<HTMLInputElement>(null);

  function apply(patch: Partial<Filters>) {
    router.push(verifyUrl({ ...filters, ...patch }));
  }

  function toggleFlag(key: VerifyFieldKey) {
    apply({ has: filters.has.includes(key) ? filters.has.filter((k) => k !== key) : [...filters.has, key] });
  }

  /** Adds a tag to the filter. Only tags that exist are accepted; the existing spelling wins. */
  function addTag(raw: string) {
    const text = raw.trim().toLowerCase();
    if (!text) return;
    const tag = allTags.find((t) => t.toLowerCase() === text);
    if (!tag) return setTagUnknown(true);
    setTagInput("");
    setTagUnknown(false);
    if (!filters.tags.includes(tag)) apply({ tags: [...filters.tags, tag] });
  }

  // "/" jumps to the tag filter (unless you are typing somewhere already).
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); // Firefox would open its quick-find otherwise
      tagInputRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const isDefault =
    !filters.city &&
    !filters.photos &&
    filters.mode === DEFAULT_FILTERS.mode &&
    filters.status === DEFAULT_FILTERS.status &&
    filters.has.length === 0 &&
    filters.tags.length === 0;

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          City
          <select
            value={filters.city ?? ""}
            onChange={(e) => apply({ city: e.target.value || undefined })}
            className={selectClass}
          >
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c.city} value={c.city}>
                {c.city} ({c.count})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Order
          <select
            value={filters.mode}
            onChange={(e) => apply({ mode: e.target.value as QueueMode })}
            className={selectClass}
          >
            <option value="suspicious">Suspicious first, then rating count</option>
            <option value="rating">Rating count only</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Status
          <select
            value={filters.status}
            onChange={(e) => apply({ status: e.target.value as QueueStatus })}
            className={selectClass}
          >
            <option value="unreviewed">Unreviewed only</option>
            <option value="reviewed">Reviewed only</option>
            <option value="all">All</option>
          </select>
        </label>
        {!isDefault && (
          <Link href={verifyUrl({})} className="pb-1 text-xs underline underline-offset-4">
            Reset filters
          </Link>
        )}
      </div>

      {/* Photo review. Turning it on shows every status: verified cinemas can have pending photos too. */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">Photos</span>
        <button
          type="button"
          aria-pressed={filters.photos === "pending"}
          onClick={(e) => {
            apply(
              filters.photos
                ? { photos: undefined, status: DEFAULT_FILTERS.status }
                : { photos: "pending", status: "all" },
            );
            e.currentTarget.blur();
          }}
          className={[
            "rounded-full border px-2.5 py-0.5 transition-colors",
            filters.photos ? "border-primary bg-primary/10 font-medium" : "border-border text-muted-foreground",
          ].join(" ")}
        >
          Waiting for review ({pendingPhotoCinemas} cinemas)
        </button>
      </div>

      {/* "Has" chips: one per yes/no field, generated from the same list as the toggles on the card */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">Has</span>
        {VERIFY_FIELDS.map((f) => {
          const on = filters.has.includes(f.key);
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={on}
              onClick={(e) => {
                toggleFlag(f.key);
                e.currentTarget.blur(); // so a later Enter means "save", not "click this chip again"
              }}
              className={[
                "rounded-full border px-2.5 py-0.5 transition-colors",
                on ? "border-primary bg-primary/10 font-medium" : "border-border text-muted-foreground",
              ].join(" ")}
            >
              {f.label} ({flagCounts[f.key]})
            </button>
          );
        })}
        {filters.has.length > 1 && (
          <button
            type="button"
            title="All: the cinema needs every selected flag. Any: at least one of them."
            onClick={(e) => {
              apply({ match: filters.match === "all" ? "any" : "all" });
              e.currentTarget.blur();
            }}
            className="rounded-lg border border-border px-2 py-0.5 text-xs"
          >
            match: <strong>{filters.match}</strong>
          </button>
        )}
      </div>

      {/* Tag filter: only existing tags, all of them must be present */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">Tag</span>
        {filters.tags.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 rounded-full border border-primary bg-primary/10 px-2 py-0.5">
            {tag}
            <button
              type="button"
              aria-label={`Remove tag filter ${tag}`}
              onClick={(e) => {
                apply({ tags: filters.tags.filter((t) => t !== tag) });
                e.currentTarget.blur();
              }}
              className="text-muted-foreground hover:text-destructive"
            >
              ×
            </button>
          </span>
        ))}
        <input
          ref={tagInputRef}
          list="filter-tag-suggestions"
          value={tagInput}
          onChange={(e) => {
            setTagInput(e.target.value);
            setTagUnknown(false);
            // Picking an entry from the autocomplete list (rather than typing) adds it right away.
            if ((e.nativeEvent as InputEvent).inputType === "insertReplacementText") addTag(e.target.value);
          }}
          onKeyDown={(e) => {
            e.stopPropagation(); // typing here must never reach the card's shortcuts (incl. Ctrl+Enter = save)
            if (e.key === "Enter") {
              e.preventDefault();
              addTag(tagInput);
            } else if (e.key === "Escape") {
              e.currentTarget.blur();
            }
          }}
          placeholder="filter by tag… ( / )"
          aria-invalid={tagUnknown}
          className={[
            "h-7 w-44 rounded-lg border bg-background px-2",
            tagUnknown ? "border-destructive" : "border-border",
          ].join(" ")}
        />
        <datalist id="filter-tag-suggestions">
          {allTags
            .filter((t) => !filters.tags.includes(t))
            .map((t) => (
              <option key={t} value={t} />
            ))}
        </datalist>
        {tagUnknown && <span className="text-xs text-destructive">no such tag</span>}
      </div>
    </div>
  );
}
