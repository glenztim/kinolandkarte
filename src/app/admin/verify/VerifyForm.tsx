"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  LANGUAGE_OPTIONS,
  MAX_SCREEN_COUNT,
  SCREEN_COUNT_HOTKEY,
  THREE_D_HOTKEY,
  THREE_D_LABELS,
  THREE_D_OPTIONS,
  VERIFY_FIELDS,
  VERIFY_KEYS,
  cleanList,
  isKnownLanguage,
  orderLanguages,
  valuesEqual,
  type ThreeDValue,
  type VerifyFieldKey,
  type VerifyValues,
} from "@/lib/admin/verifyFields";
import { verifyUrl, type Filters } from "@/lib/admin/urls";
import { saveCinemaAction } from "./actions";
import { ResearchPanel, type ResearchRow } from "./ResearchPanel";
import { cutTrailAt, previousInTrail, pushTrail, readTrailRaw, subscribeToNothing } from "./trail";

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
  initialValues: VerifyValues; // the values currently in the DB
  initialNotes: string;
  tagSuggestions: string[]; // every tag in use, most common first
  reasons: string[]; // why this cinema looks suspicious (may be empty)
  research: { available: boolean; rows: ResearchRow[] }; // what the research pipeline found
  quickTags: { tag: string; count: number }[]; // most used tags in the whole DB (Shift+1..9 toggle the first nine)
  queue: Filters; // the active filters, needed to build the "next" / "back" URLs
  alreadyReviewedAt: string | null; // set when you opened a cinema that was reviewed before (Back / stats link)
}

// "None" first, then the enum members: the order the D key cycles through.
const THREE_D_CHOICES: ThreeDValue[] = [null, ...THREE_D_OPTIONS];
const threeDLabel = (v: ThreeDValue) => (v === null ? "None" : THREE_D_LABELS[v]);

/**
 * Adds one tag to a list. If the text matches an existing tag ignoring case
 * ("isense" vs "iSense"), the existing spelling wins, so variants can't creep in.
 */
function addTagTo(tags: string[], raw: string, suggestions: string[]): string[] {
  const text = raw.trim();
  if (!text) return tags;
  const canonical = suggestions.find((s) => s.toLowerCase() === text.toLowerCase()) ?? text;
  return cleanList([...tags, canonical]);
}

/**
 * Client Component: it needs the browser for button clicks and key presses.
 * It holds everything you can edit in React state (`values`), starting from
 * the DB values, so you only change what is WRONG - the rest is pre-filled.
 */
export function VerifyForm({
  cinema,
  initialValues,
  initialNotes,
  tagSuggestions,
  quickTags,
  reasons,
  research,
  queue,
  alreadyReviewedAt,
}: Props) {
  const router = useRouter();
  // The cinema the Back button goes to (null = nothing to go back to). The server renders
  // without it; the browser fills it in from sessionStorage right after loading.
  const trailScope = verifyUrl(queue); // one Back trail per filter combination
  const trailRaw = useSyncExternalStore(subscribeToNothing, () => readTrailRaw(trailScope), () => "");
  const previousId = previousInTrail(trailRaw, cinema.id);
  const [values, setValues] = useState<VerifyValues>(initialValues);
  const [notes, setNotes] = useState(initialNotes);
  const [tagInput, setTagInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const tagInputRef = useRef<HTMLInputElement>(null);
  const screenInputRef = useRef<HTMLInputElement>(null);

  const changedCount = VERIFY_KEYS.filter((k) => !valuesEqual(k, values[k], initialValues[k])).length;
  const addedTags = values.tags.filter((t) => !initialValues.tags.includes(t));
  const removedTags = initialValues.tags.filter((t) => !values.tags.includes(t));

  function toggle(key: VerifyFieldKey) {
    setValues((prev) => ({ ...prev, [key]: !prev[key] }));
  }
  function setScreenCount(raw: string) {
    // An empty box means "unknown" (null); anything that isn't a whole number is ignored.
    if (raw === "") return setValues((prev) => ({ ...prev, screen_count: null }));
    const n = Number(raw);
    if (Number.isInteger(n)) setValues((prev) => ({ ...prev, screen_count: n }));
  }
  function setThreeD(value: ThreeDValue) {
    setValues((prev) => ({ ...prev, has_3d: value }));
  }
  function cycleThreeD() {
    setValues((prev) => ({
      ...prev,
      has_3d: THREE_D_CHOICES[(THREE_D_CHOICES.indexOf(prev.has_3d) + 1) % THREE_D_CHOICES.length],
    }));
  }
  // Several languages can be on at once, so each option toggles on its own.
  function toggleLanguage(code: string) {
    setValues((prev) => ({
      ...prev,
      languages: orderLanguages(
        prev.languages.includes(code) ? prev.languages.filter((l) => l !== code) : [...prev.languages, code],
      ),
    }));
  }
  function addTag() {
    setValues((prev) => ({ ...prev, tags: addTagTo(prev.tags, tagInput, tagSuggestions) }));
    setTagInput("");
  }
  // Quick chips: clicking (or Shift+number) adds the tag to this cinema, or removes it again.
  function toggleTag(tag: string) {
    setValues((prev) => ({
      ...prev,
      tags: prev.tags.includes(tag) ? prev.tags.filter((t) => t !== tag) : cleanList([...prev.tags, tag]),
    }));
  }
  function removeTag(tag: string) {
    setValues((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }));
  }

  function goToNext() {
    pushTrail(trailScope, cinema.id); // remember where we were, for the Back button
    // "after" = this cinema, so the next page shows the unreviewed cinema after it.
    router.push(verifyUrl({ ...queue, after: cinema.id }));
  }

  function goBack() {
    if (!previousId || saving) return;
    cutTrailAt(trailScope, previousId); // we are visiting it again, so it is no longer "behind" us
    router.push(verifyUrl({ ...queue, cinema: previousId }));
  }

  async function saveAndNext() {
    if (saving) return; // ignore double-presses of Enter
    setSaving(true);
    setError(null);
    try {
      // Text still sitting in the tag box counts as "add this tag".
      const tags = addTagTo(values.tags, tagInput, tagSuggestions);
      const result = await saveCinemaAction({ cinemaId: cinema.id, values: { ...values, tags }, notes });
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
  // handler always sees the latest `values` / `notes` (no stale values).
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

      // Shift+1..9: quick tags. e.code is the physical key, because e.key would be "!" or "\"" with Shift.
      const digit = e.shiftKey ? /^Digit([1-9])$/.exec(e.code) : null;
      if (digit) {
        const quick = quickTags[Number(digit[1]) - 1];
        if (quick) toggleTag(quick.tag);
        return;
      }

      const key = e.key.toLowerCase();
      const field = VERIFY_FIELDS.find((f) => f.hotkey === key);
      if (field) {
        toggle(field.key);
      } else if (key === THREE_D_HOTKEY) {
        cycleThreeD();
      } else if (LANGUAGE_OPTIONS.some((o) => o.hotkey === key)) {
        toggleLanguage(LANGUAGE_OPTIONS.find((o) => o.hotkey === key)!.value);
      } else if (e.key === "Enter") {
        if (e.repeat) return;
        e.preventDefault(); // otherwise a focused button would also "click"
        void saveAndNext();
      } else if (key === "s") {
        if (!saving) goToNext();
      } else if (key === "b") {
        goBack();
      } else if (key === "w") {
        openInNewTab(cinema.websiteUrl);
      } else if (key === "m") {
        openInNewTab(cinema.mapsUrl);
      } else if (key === SCREEN_COUNT_HOTKEY) {
        e.preventDefault(); // don't type the "c" into the field we're focusing
        screenInputRef.current?.focus();
        screenInputRef.current?.select();
      } else if (key === "t") {
        e.preventDefault(); // don't type the "t" into the field we're focusing
        tagInputRef.current?.focus();
      } else if (key === "n") {
        e.preventDefault();
        notesRef.current?.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <div className="space-y-5 rounded-xl border border-border p-5">
      <div>
        {alreadyReviewedAt && (
          <p className="mb-2 text-xs text-muted-foreground">
            Already reviewed on {new Date(alreadyReviewedAt).toLocaleString("de-DE")}. Saving again updates it.
          </p>
        )}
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

      {/* Yes/no toggles */}
      <div className="grid gap-2 sm:grid-cols-2">
        {VERIFY_FIELDS.map((f) => {
          const on = values[f.key];
          const changed = on !== initialValues[f.key];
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
                <Kbd>{f.hotkey.toUpperCase()}</Kbd> {f.label}
              </span>
              <span>
                {on ? "Yes" : "No"}
                {changed && <span className="ml-2 text-xs text-amber-600">was {initialValues[f.key] ? "yes" : "no"}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {/* Number of screens: leave empty when the website doesn't say */}
      <div
        className={[
          "rounded-lg border p-3 text-sm",
          values.screen_count === initialValues.screen_count
            ? "border-border"
            : "border-amber-500 ring-2 ring-amber-500",
        ].join(" ")}
      >
        <label className="flex flex-wrap items-center gap-3">
          <span>
            <Kbd>{SCREEN_COUNT_HOTKEY.toUpperCase()}</Kbd> Number of screens
          </span>
          <input
            ref={screenInputRef}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_SCREEN_COUNT}
            step={1}
            value={values.screen_count ?? ""}
            onChange={(e) => setScreenCount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
                e.preventDefault();
                e.currentTarget.blur(); // leave the box, so the next Enter saves
              }
            }}
            placeholder="?"
            className="h-8 w-20 rounded-lg border border-border bg-background px-2"
          />
          {values.screen_count === null && (
            <span className="text-xs text-muted-foreground">unknown. Fill in if the website says.</span>
          )}
          {values.screen_count !== initialValues.screen_count && (
            <span className="text-xs text-amber-600">was {initialValues.screen_count ?? "unknown"}</span>
          )}
        </label>
      </div>

      {/* 3D: one brand or none (the database column is an enum, not a yes/no) */}
      <div
        className={[
          "rounded-lg border p-3 text-sm",
          values.has_3d !== initialValues.has_3d ? "border-amber-500 ring-2 ring-amber-500" : "border-border",
        ].join(" ")}
      >
        <p className="mb-2">
          <Kbd>{THREE_D_HOTKEY.toUpperCase()}</Kbd> 3D
          {values.has_3d !== initialValues.has_3d && (
            <span className="ml-2 text-xs text-amber-600">was {threeDLabel(initialValues.has_3d)}</span>
          )}
        </p>
        <div role="radiogroup" aria-label="3D" className="flex flex-wrap gap-2">
          {THREE_D_CHOICES.map((choice) => (
            <button
              key={choice ?? "none"}
              type="button"
              role="radio"
              aria-checked={values.has_3d === choice}
              onClick={(e) => {
                setThreeD(choice);
                e.currentTarget.blur();
              }}
              className={[
                "rounded-lg border px-3 py-1.5 transition-colors",
                values.has_3d === choice
                  ? "border-primary bg-primary/10 font-medium"
                  : "border-border text-muted-foreground",
              ].join(" ")}
            >
              {threeDLabel(choice)}
            </button>
          ))}
        </div>
      </div>

      {/* Languages: any combination (a text[] column), each option toggles on its own */}
      <div
        className={[
          "rounded-lg border p-3 text-sm",
          valuesEqual("languages", values.languages, initialValues.languages)
            ? "border-border"
            : "border-amber-500 ring-2 ring-amber-500",
        ].join(" ")}
      >
        <p className="mb-2">
          Languages
          {!valuesEqual("languages", values.languages, initialValues.languages) && (
            <span className="ml-2 text-xs text-amber-600">
              was {initialValues.languages.length > 0 ? initialValues.languages.join(", ") : "none"}
            </span>
          )}
        </p>
        <div role="group" aria-label="Languages" className="flex flex-wrap gap-2">
          {[
            ...LANGUAGE_OPTIONS.map((o) => ({ value: o.value as string, hint: o.hint as string, hotkey: o.hotkey as string | null })),
            // A code this cinema already has that we don't know (e.g. a typo like "Omu"): still shown, so it can be removed.
            ...initialValues.languages
              .filter((l) => !isKnownLanguage(l))
              .map((l) => ({ value: l, hint: "unknown spelling, probably a typo", hotkey: null })),
          ].map((option) => {
            const on = values.languages.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                role="checkbox"
                aria-checked={on}
                title={option.hint}
                onClick={(e) => {
                  toggleLanguage(option.value);
                  e.currentTarget.blur();
                }}
                className={[
                  "rounded-lg border px-3 py-1.5 transition-colors",
                  on ? "border-primary bg-primary/10 font-medium" : "border-border text-muted-foreground",
                  isKnownLanguage(option.value) ? "" : "border-dashed",
                ].join(" ")}
              >
                {option.hotkey && <Kbd>{option.hotkey.toUpperCase()}</Kbd>} {option.value}
                <span className="ml-1 text-xs text-muted-foreground">{option.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      <ResearchPanel available={research.available} rows={research.rows} values={values} />

      {/* Tags: free-form extras like "iSense" or "V-MAX" */}
      <div className="text-sm">
        <p className="mb-1">
          Tags <Kbd>T</Kbd>
          <span className="ml-2 text-xs text-muted-foreground">
            chain-specific formats, e.g. iSense. Enter or comma adds, × removes.
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {values.tags.map((tag) => (
            <span
              key={tag}
              className={[
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5",
                initialValues.tags.includes(tag) ? "border-border" : "border-amber-500 ring-1 ring-amber-500",
              ].join(" ")}
            >
              {tag}
              <button
                type="button"
                aria-label={`Remove tag ${tag}`}
                onClick={(e) => {
                  removeTag(tag);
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
            list="tag-suggestions"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
                e.preventDefault();
                addTag();
              } else if (e.key === ",") {
                e.preventDefault();
                addTag();
              }
            }}
            placeholder="add a tag…"
            className="h-7 w-40 rounded-lg border border-border bg-background px-2"
          />
          <datalist id="tag-suggestions">
            {tagSuggestions.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
        {/* Quick tags: the most used tags overall, one click each */}
        {quickTags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Quick tags">
            {quickTags.map(({ tag, count }, i) => {
              const on = values.tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  title={`${count} cinemas have this tag`}
                  onClick={(e) => {
                    toggleTag(tag);
                    e.currentTarget.blur(); // so Enter afterwards means "save", not "click again"
                  }}
                  className={[
                    "rounded-full border px-2 py-0.5 text-xs transition-colors",
                    on ? "border-primary bg-primary/10 font-medium" : "border-border text-muted-foreground",
                  ].join(" ")}
                >
                  {i < 9 && <Kbd>⇧{i + 1}</Kbd>} {tag} <span className="text-muted-foreground">{count}</span>
                </button>
              );
            })}
          </div>
        )}
        {(addedTags.length > 0 || removedTags.length > 0) && (
          <p className="mt-1 text-xs text-amber-600">
            {addedTags.map((t) => `+${t}`).join(" ")} {removedTags.map((t) => `−${t}`).join(" ")}
          </p>
        )}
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
        <Button variant="outline" onClick={goBack} disabled={saving || !previousId}>
          ← Back <Kbd>B</Kbd>
        </Button>
        <Button onClick={() => void saveAndNext()} disabled={saving}>
          {saving ? "Saving…" : changedCount > 0 ? `Save ${changedCount} change(s) & Next` : "Confirm & Next"}{" "}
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
