"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { getImageUrl } from "@/lib/imageUrl";
import type { PhotoDecision, ReviewPhoto } from "@/lib/admin/photos";
import { safeWebsiteUrl, verifyUrl, type Filters } from "@/lib/admin/urls";
import { reviewPhotoAction } from "./actions";
import { Kbd } from "./Kbd";
import { cutTrailAt, previousInTrail, pushTrail, readTrailRaw, subscribeToNothing } from "./trail";

interface Props {
  cinema: {
    id: string;
    name: string;
    city: string | null;
    postcode: string | null;
    websiteUrl: string | null;
    mapsUrl: string;
  };
  initialPhotos: ReviewPhoto[];
  queue: Filters; // the active filters, needed to build the "next" / "back" URLs
}

const STATUS_STYLE: Record<ReviewPhoto["status"], string> = {
  pending: "border-amber-500 text-amber-600",
  approved: "border-primary bg-primary/10",
  rejected: "border-destructive text-destructive",
};

/**
 * The card shown when the "photos to review" filter is on. Every Approve / Reject is saved at
 * once. It deliberately has no way to save the cinema's data, so reviewing photos never stamps
 * the cinema as verified.
 */
export function PhotoReview({ cinema, initialPhotos, queue }: Props) {
  const router = useRouter();
  const trailScope = verifyUrl(queue);
  const trailRaw = useSyncExternalStore(subscribeToNothing, () => readTrailRaw(trailScope), () => "");
  const previousId = previousInTrail(trailRaw, cinema.id);
  const [photos, setPhotos] = useState(initialPhotos);
  const [authors, setAuthors] = useState<Record<string, string>>({}); // typed in for photos without one
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pending = photos.filter((p) => p.status === "pending");
  const nextUp = pending[0]; // the one A / X act on

  async function decide(photo: ReviewPhoto, decision: PhotoDecision) {
    if (savingId) return;
    setSavingId(photo.id);
    setError(null);
    try {
      const result = await reviewPhotoAction({ photoId: photo.id, decision, author: authors[photo.id] });
      if (result.ok) {
        setPhotos((prev) =>
          prev.map((p) =>
            p.id === photo.id ? { ...p, status: decision, author: result.author, reason: null } : p,
          ),
        );
      } else {
        setError(result.error);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    }
    setSavingId(null);
  }

  function goToNext() {
    if (savingId) return;
    pushTrail(trailScope, cinema.id);
    router.push(verifyUrl({ ...queue, after: cinema.id }));
  }

  function goBack() {
    if (!previousId || savingId) return;
    cutTrailAt(trailScope, previousId);
    router.push(verifyUrl({ ...queue, cinema: previousId }));
  }

  // Re-registers after every render so the handler sees the latest state.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) {
        if (e.key === "Escape") target.blur();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;

      const key = e.key.toLowerCase();
      if (key === "a") {
        if (nextUp) void decide(nextUp, "approved");
      } else if (key === "x") {
        if (nextUp) void decide(nextUp, "rejected");
      } else if (key === "s" || e.key === "Enter") {
        e.preventDefault(); // otherwise a focused button would also "click"
        goToNext();
      } else if (key === "b") {
        goBack();
      } else if (key === "w" && cinema.websiteUrl) {
        window.open(cinema.websiteUrl, "_blank", "noopener,noreferrer");
      } else if (key === "m") {
        window.open(cinema.mapsUrl, "_blank", "noopener,noreferrer");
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
          {pending.length} of {photos.length} photo(s) waiting for review
        </p>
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
        <a href={cinema.mapsUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
          Google Maps <Kbd>M</Kbd>
        </a>
      </div>

      <ul className="space-y-4">
        {photos.map((photo) => {
          const thumb = photo.storageKey ? getImageUrl(photo.storageKey, 800) : null;
          const large = photo.storageKey ? getImageUrl(photo.storageKey, 1600) : null;
          const sourceUrl = safeWebsiteUrl(photo.sourceUrl);
          const licenseUrl = safeWebsiteUrl(photo.licenseUrl);
          const isNextUp = photo.id === nextUp?.id;
          return (
            <li
              key={photo.id}
              className={["space-y-2 rounded-lg border p-3 text-sm", isNextUp ? "border-amber-500 ring-2 ring-amber-500" : "border-border"].join(" ")}
            >
              {thumb ? (
                <a href={large ?? thumb} target="_blank" rel="noopener noreferrer" title="Open the large version">
                  <Image
                    src={thumb}
                    alt={photo.fileTitle ?? cinema.name}
                    width={photo.width ?? 800}
                    height={photo.height ?? 600}
                    unoptimized
                    className="mx-auto h-auto max-h-96 w-auto max-w-full rounded-md"
                  />
                </a>
              ) : (
                <p className="text-muted-foreground">No image file yet (run the image pipeline&apos;s --download).</p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full border px-2 py-0.5 text-xs ${STATUS_STYLE[photo.status]}`}>{photo.status}</span>
                {photo.isPrimary && <span className="rounded-full border border-border px-2 py-0.5 text-xs">primary</span>}
                {photo.lowRes && <span className="rounded-full border border-border px-2 py-0.5 text-xs">low res</span>}
                {photo.reason && <span className="text-xs text-destructive">⚠ {photo.reason}</span>}
              </div>

              <p className="break-words">{photo.fileTitle ?? "(no file name)"}</p>
              <p className="text-xs text-muted-foreground">
                Author: {photo.author ?? "unknown"}
                {" · "}
                License:{" "}
                {licenseUrl ? (
                  <a href={licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">
                    {photo.license}
                  </a>
                ) : (
                  (photo.license ?? "unknown")
                )}
                {sourceUrl && (
                  <>
                    {" · "}
                    <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
                      Commons file page
                    </a>
                  </>
                )}
              </p>

              {!photo.author && (
                <label className="flex flex-wrap items-center gap-2 text-xs">
                  Author (needed to approve)
                  <input
                    value={authors[photo.id] ?? ""}
                    onChange={(e) => setAuthors((prev) => ({ ...prev, [photo.id]: e.target.value }))}
                    placeholder="from the Commons file page"
                    className="h-7 w-60 rounded-lg border border-border bg-background px-2"
                  />
                </label>
              )}

              <div className="flex gap-2">
                <Button
                  onClick={(e) => {
                    e.currentTarget.blur();
                    void decide(photo, "approved");
                  }}
                  disabled={savingId !== null || photo.status === "approved"}
                >
                  Approve {isNextUp && <Kbd>A</Kbd>}
                </Button>
                <Button
                  variant="outline"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    void decide(photo, "rejected");
                  }}
                  disabled={savingId !== null || photo.status === "rejected"}
                >
                  Reject {isNextUp && <Kbd>X</Kbd>}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      {error && <p className="text-sm text-destructive">Save failed: {error}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={goBack} disabled={savingId !== null || !previousId}>
          ← Back <Kbd>B</Kbd>
        </Button>
        <Button onClick={goToNext} disabled={savingId !== null}>
          Next cinema <Kbd>Enter</Kbd>
        </Button>
      </div>
    </div>
  );
}
