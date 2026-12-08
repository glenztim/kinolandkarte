import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { IMAGE_COLUMNS, toDisplayImages } from "@/lib/cinemaImages";
import type { CinemaImageRow } from "@/lib/cinemaImages";
import type { CinemaImage } from "@/types/cinema";

/**
 * Batch image lookup for a small set of cinema ids — used to fetch the
 * curated carousel's images without widening the lightweight map/list query
 * that runs for the full ~1800-row dataset. Runs server-side with the
 * anon-key client, like `/api/cinemas/[id]`. Approved-only is enforced here
 * (query + toDisplayImages) and by the anon policy on `cinema_images`.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const idsParam = searchParams.get("ids") ?? "";
  const ids = idsParam
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  if (ids.length === 0) {
    return NextResponse.json({});
  }

  const { data, error } = await supabaseServer
    .from("cinema_images")
    .select(IMAGE_COLUMNS)
    .eq("status", "approved")
    .not("storage_key", "is", null)
    .in("cinema_id", ids);

  if (error) {
    return NextResponse.json(
      { error: `fetchCinemaImages failed: ${error.message}` },
      { status: 500 },
    );
  }

  const rowsByCinemaId: Record<string, CinemaImageRow[]> = {};
  for (const image of (data ?? []) as unknown as CinemaImageRow[]) {
    if (!image.cinema_id) continue; // nullable in the DB; the .in() filter above excludes it anyway
    (rowsByCinemaId[image.cinema_id] ??= []).push(image);
  }

  // Same rule as the detail route: only displayable images. A cinema without
  // any simply has no entry, and its card shows the category picture.
  const byCinemaId: Record<string, CinemaImage[]> = {};
  for (const [cinemaId, rows] of Object.entries(rowsByCinemaId)) {
    const images = toDisplayImages(rows);
    if (images.length > 0) byCinemaId[cinemaId] = images;
  }

  return NextResponse.json(byCinemaId);
}
