import { cinemaHasPracticalFeature, PRACTICAL_FILTER_KEYS } from "@/lib/cinemaFeatures";
import { EXTRA_FILTER_TAGS } from "@/lib/featureDescriptions";
import { cinemaHasSignatureTag, type CinemaMapPin } from "@/types/cinema";

/**
 * The filters offered behind the "+ n weitere" toggle, i.e. everything that is
 * not a quick-filter pill. Both lists are already in display order.
 */
export interface ExtraFilterOptions {
  /** Format/venue tags ("Weitere Merkmale"). */
  tags: string[];
  /** Amenity/accessibility keys ("Praktische Filter"). */
  practicalKeys: string[];
}

export const NO_EXTRA_FILTER_OPTIONS: ExtraFilterOptions = {
  tags: [],
  practicalKeys: [],
};

/**
 * Derives the extra filters from the config (`EXTRA_FILTER_TAGS`,
 * `PRACTICAL_FILTER_KEYS`), keeping only those at least one cinema in
 * `cinemas` actually has, so the panel never offers a filter that returns
 * nothing. The toggle's "n" is the sum of both lengths.
 *
 * Returns empty lists while `cinemas` is empty (still loading).
 */
export function getExtraFilterOptions(
  cinemas: CinemaMapPin[],
): ExtraFilterOptions {
  return {
    tags: EXTRA_FILTER_TAGS.filter((tag) =>
      cinemas.some((cinema) => cinemaHasSignatureTag(cinema, tag)),
    ),
    practicalKeys: PRACTICAL_FILTER_KEYS.filter((key) =>
      cinemas.some((cinema) => cinemaHasPracticalFeature(cinema, key)),
    ),
  };
}
