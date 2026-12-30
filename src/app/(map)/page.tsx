import type { Metadata } from "next";
import { Suspense } from "react";
import { MapExplorer } from "@/components/map/MapExplorer";
import { CINEMA_PARAM, isCinemaKey } from "@/lib/cinemaLink";
import { supabaseServer } from "@/lib/supabase/server";
import { getCinemaSignatureTags } from "@/types/cinema";

/**
 * Link preview for a shared cinema (`/?kino=<slug>`): chat apps read these tags
 * from the server's HTML and run no scripts. Reading `searchParams` makes this
 * page render per request.
 *
 * Only the preview (Open Graph / Twitter) is set, not the tab title: the open
 * cinema changes in the browser without a new render, so it would go stale.
 * No image, since the CC photos need a visible credit.
 */
export async function generateMetadata({
  searchParams,
}: PageProps<"/">): Promise<Metadata> {
  const key = (await searchParams)[CINEMA_PARAM];
  if (!isCinemaKey(key)) return {};

  const { data: cinema } = await supabaseServer
    .from("cinemas")
    .select(
      `name, city, tags, is_arthouse, is_open_air, is_drive_in,
       has_imax, has_70mm, has_35mm, has_dolby_atmos`,
    )
    .eq("slug", key)
    .maybeSingle();
  // Unknown cinema or DB error: the generic preview.
  if (!cinema) return {};

  const { name, city } = cinema;
  const place = city && !name.includes(city) ? `${name}, ${city}` : name;
  const formats = getCinemaSignatureTags({ ...cinema, tags: cinema.tags ?? [] }, 3);
  const preview = {
    title: `${place} – Kinolandkarte`,
    description:
      formats.length > 0
        ? `${formats.join(", ")} – auf der Kinolandkarte ansehen.`
        : "Dieses Kino auf der Kinolandkarte ansehen.",
  };

  return {
    openGraph: { ...preview, siteName: "Kinolandkarte", locale: "de_DE", type: "website" },
    twitter: { ...preview, card: "summary" },
  };
}

export default function MapPage() {
  // MapExplorer reads the URL (useSearchParams), which the build requires to
  // sit inside a Suspense boundary.
  return (
    <Suspense>
      <MapExplorer />
    </Suspense>
  );
}
