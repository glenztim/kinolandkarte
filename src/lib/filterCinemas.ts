import { cinemaHasPracticalFeature } from "@/lib/cinemaFeatures";
import { cinemaHasSignatureTag, type CinemaMapPin } from "@/types/cinema";

export function filterCinemas(
  cinemas: CinemaMapPin[],
  query: string,
  signatureTags: string[],
  practicalKeys: string[],
): CinemaMapPin[] {
  const normalizedQuery = query.trim().toLowerCase();

  return cinemas.filter((cinema) => {
    const matchesQuery =
      normalizedQuery.length === 0 ||
      cinema.name.toLowerCase().includes(normalizedQuery) ||
      (cinema.city ?? "").toLowerCase().includes(normalizedQuery);

    const matchesSignatureTags = signatureTags.every((tag) =>
      cinemaHasSignatureTag(cinema, tag),
    );

    const matchesPracticalKeys = practicalKeys.every((key) =>
      cinemaHasPracticalFeature(cinema, key),
    );

    return matchesQuery && matchesSignatureTags && matchesPracticalKeys;
  });
}
