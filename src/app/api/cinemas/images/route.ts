import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import type { CinemaImage } from "@/types/cinema";

/**
 * Batch image lookup for a small set of cinema ids — used to fetch the
 * curated carousel's images without widening the lightweight map/list query
 * that runs for the full ~1800-row dataset. Runs server-side with the
 * service-role client for consistency with `/api/cinemas/[id]`, sidestepping
 * any uncertainty about anon-role RLS on `cinema_images`.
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
    .select("id, cinema_id, url, caption, source, is_primary")
    .in("cinema_id", ids);

  if (error) {
    return NextResponse.json(
      { error: `fetchCinemaImages failed: ${error.message}` },
      { status: 500 },
    );
  }

  const byCinemaId: Record<string, CinemaImage[]> = {};
  for (const image of (data ?? []) as CinemaImage[]) {
    if (!image.cinema_id) continue; // nullable in the DB; the .in() filter above excludes it anyway
    (byCinemaId[image.cinema_id] ??= []).push(image);
  }

  return NextResponse.json(byCinemaId);
}
