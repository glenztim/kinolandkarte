import "server-only";
import { getSupabaseAdmin } from "./supabaseAdmin";
import { IMAGE_COLUMNS, plainText, toDisplayImages, type CinemaImageRow } from "@/lib/cinemaImages";

/**
 * Review of the Wikimedia Commons photos in `cinema_images` (status pending / approved / rejected).
 * A decision sets `reviewed_at`, so scripts/commons-images never changes the status again.
 */

export type PhotoStatus = "pending" | "approved" | "rejected";
export type PhotoDecision = "approved" | "rejected";

const REVIEW_COLUMNS = `${IMAGE_COLUMNS}, file_title, review_reason, reject_reason`;

interface ReviewRow extends CinemaImageRow {
  file_title: string | null;
  review_reason: string | null;
  reject_reason: string | null;
}

/** One photo as the review card shows it. */
export interface ReviewPhoto {
  id: string;
  status: PhotoStatus;
  isPrimary: boolean;
  lowRes: boolean;
  storageKey: string | null;
  width: number | null;
  height: number | null;
  fileTitle: string | null;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
  sourceUrl: string | null;
  /** Why it waits for a human ("very small", "author unclear"), or why it was rejected. */
  reason: string | null;
}

/** Cinema id -> number of pending photos. */
export async function countPendingPhotos(): Promise<Map<string, number>> {
  const PAGE = 1000;
  const counts = new Map<string, number>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await getSupabaseAdmin()
      .from("cinema_images")
      .select("cinema_id")
      .eq("status", "pending")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`Supabase: ${error.message}`);
    for (const row of data as { cinema_id: string }[]) {
      counts.set(row.cinema_id, (counts.get(row.cinema_id) ?? 0) + 1);
    }
    if (data.length < PAGE) break;
  }
  return counts;
}

/** All photos of one cinema (any status): pending first, so the work is at the top. */
export async function loadReviewPhotos(cinemaId: string): Promise<ReviewPhoto[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("cinema_images")
    .select(REVIEW_COLUMNS)
    .eq("cinema_id", cinemaId)
    .order("is_primary", { ascending: false })
    .order("created_at")
    .order("id");
  if (error) throw new Error(`Supabase: ${error.message}`);

  return (data as unknown as ReviewRow[])
    .map((row) => ({
      id: row.id,
      status: row.status as PhotoStatus,
      isPrimary: row.is_primary === true,
      lowRes: row.low_res === true,
      storageKey: row.storage_key,
      width: row.width,
      height: row.height,
      fileTitle: row.file_title,
      author: plainText(row.author_override) ?? plainText(row.author),
      license: row.license,
      licenseUrl: row.license_url,
      sourceUrl: row.source_url,
      reason: row.status === "rejected" ? row.reject_reason : row.review_reason,
    }))
    .sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
}

export type ReviewResult = { ok: true; author: string | null } | { ok: false; error: string };

/**
 * Approves or rejects one photo. `author` is only used to fill in a missing author
 * (stored in author_override, which the pipeline never overwrites).
 */
export async function reviewPhoto(input: {
  photoId: string;
  decision: PhotoDecision;
  author?: string;
}): Promise<ReviewResult> {
  const db = getSupabaseAdmin();
  const { data, error: readError } = await db
    .from("cinema_images")
    .select(REVIEW_COLUMNS)
    .eq("id", input.photoId)
    .single();
  if (readError) return { ok: false, error: `Read failed: ${readError.message}` };

  const row = data as unknown as ReviewRow;
  const override = input.author || row.author_override;

  // Ask the same function the public site uses: an approved photo it would hide is no use.
  if (
    input.decision === "approved" &&
    toDisplayImages([{ ...row, author_override: override, status: "approved" }]).length === 0
  ) {
    return { ok: false, error: "The site can't show this photo: it lacks an author, license, Commons link or image file." };
  }

  const { error } = await db
    .from("cinema_images")
    .update({
      status: input.decision,
      reviewed_at: new Date().toISOString(),
      review_reason: null,
      reject_reason: input.decision === "rejected" ? "rejected in admin review" : null,
      ...(input.author ? { author_override: input.author } : {}),
    })
    .eq("id", input.photoId);
  if (error) return { ok: false, error: `Update failed: ${error.message}` };

  return { ok: true, author: plainText(override) ?? plainText(row.author) };
}
