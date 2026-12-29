export interface FeatureDescription {
  label: string;
  description: string;
  premium: boolean;
  /**
   * Hand-curated "how impressive is this format" weight (1-10), used as a
   * multiplier alongside corpus rarity in the carousel's notability score
   * (see `lib/notability.ts`). Keeps ranking sane while the underlying
   * dataset is still being backfilled, since raw rarity alone would be
   * skewed by under-seeded tags.
   */
  desirability: number;
  /**
   * Other spellings of this tag as they occur in the free-form `tags` column
   * (matched exactly, like the key itself). The key is the canonical spelling
   * and what the UI shows; aliases only widen the match.
   */
  tagAliases?: string[];
}

/**
 * Text shown in the "Ausstattung & Formate" list, next to each pill badge.
 * Edit the `description` strings here to change the copy shown in the app.
 * `premium` controls the pill's styling: bold accent for headline formats
 * (70mm/IMAX/Atmos-style), subtle neutral for everything else.
 */
export const FEATURE_DESCRIPTIONS: Record<string, FeatureDescription> = {
  "70mm": {
    label: "70mm",
    description: "Analog-Projektion auf 70-mm-Film",
    premium: true,
    desirability: 10,
  },
  IMAX: {
    label: "IMAX",
    description: "IMAX-Großformat-Leinwand",
    premium: true,
    desirability: 6,
  },
  "Dolby Atmos": {
    label: "Dolby Atmos",
    description: "Immersiver, objektbasierter Raumklang",
    premium: true,
    desirability: 5,
  },
  "Dolby Cinema": {
    label: "Dolby Cinema",
    description: "Premium-Bild und -Ton von Dolby Cinema",
    premium: true,
    desirability: 7,
  },
  "35mm": {
    label: "35mm",
    description: "Analoge 35-mm-Filmprojektion",
    premium: false,
    desirability: 4,
  },
  "16mm": {
    label: "16mm",
    description: "Analoge 16-mm-Filmprojektion",
    premium: false,
    desirability: 6,
  },
  "8mm": {
    label: "8mm",
    description: "Analoge 8-mm-Filmprojektion (inkl. Super 8)",
    premium: false,
    desirability: 7,
    tagAliases: ["Super 8"],
  },
  "4DX": {
    label: "4DX",
    description: "Bewegte Sitze und Umgebungseffekte",
    premium: false,
    desirability: 6,
  },
  "D-BOX": {
    label: "D-BOX",
    description: "Bewegungssynchronisierte Sitze",
    premium: false,
    desirability: 6,
  },
  ScreenX: {
    label: "ScreenX",
    description: "Erweiterte 270°-Panoramaleinwand",
    premium: false,
    desirability: 9,
  },
  iSense: {
    label: "iSense",
    description: "Premium-Saal mit Laser-Projektion und Dolby Atmos",
    premium: true,
    desirability: 8,
    // "iSens" is a spelling variant that exists in the data (2 of 11 rows).
    tagAliases: ["iSens"],
  },
  Laser: {
    label: "Laser",
    description: "Laser-Projektion für höheren Kontrast",
    premium: false,
    desirability: 3,
  },
  Arthouse: {
    label: "Arthouse",
    description: "Programmkino mit kuratiertem Filmprogramm",
    premium: false,
    desirability: 3,
  },
  "3D": {
    label: "3D",
    description: "Stereoskopische 3D-Vorführung",
    premium: false,
    desirability: 1,
  },
  "4D": {
    label: "4D",
    description: "Multisensorisches 4D-Erlebnis",
    premium: false,
    desirability: 2,
  },
  Kuppelkino: {
    label: "Kuppelkino",
    description: "Vorführung auf einer Kuppel-Leinwand",
    premium: false,
    desirability: 5,
  },
  Digital: {
    label: "Digital",
    description: "Digitale Projektion",
    premium: false,
    desirability: 1,
  },
  Autokino: {
    label: "Autokino",
    description: "Filme vom eigenen Auto aus sehen",
    premium: false,
    desirability: 5,
  },
  "Open Air": {
    label: "Open Air",
    description: "Vorführung unter freiem Himmel",
    premium: false,
    desirability: 3,
  },
  Originalversion: {
    label: "Originalversion",
    description: "Filme in Originalsprache (OV)",
    premium: false,
    desirability: 2,
  },
  HFR: {
    label: "HFR",
    description: "High Frame Rate für ein flüssigeres Bild",
    premium: false,
    desirability: 2,
  },
};

/** Priority order for picking the single "primary" format badge (highest first). */
export const PRIMARY_FORMAT_PRIORITY = [
  "70mm",
  "IMAX",
  "Dolby Cinema",
  "Dolby Atmos",
  "4DX",
  "ScreenX",
  "D-BOX",
  "Laser",
  "35mm",
  "iSense",
];

/** The signature pills shown in the quick-filter row (always visible). */
export const SIGNATURE_PILL_TAGS = [
  "35mm",
  "70mm",
  "IMAX",
  "Dolby Atmos",
  "Dolby Cinema",
  "ScreenX",
  "Arthouse",
];

/**
 * Order of the filters in the expanded "Weitere Merkmale" group: film formats
 * first (35mm itself is a quick pill), then picture/sound/experience formats, special venue types last.
 * Tags missing here still show up, after the listed ones. Quick-filter tags
 * (`SIGNATURE_PILL_TAGS`) are never repeated in that group.
 */
const EXTRA_FILTER_TAG_ORDER = [
  "16mm",
  "8mm",
  "Laser",
  "HFR",
  "3D",
  "4D",
  "4DX",
  "D-BOX",
  "iSense",
  "Kuppelkino",
  "Digital",
  "Originalversion",
  "Autokino",
  "Open Air",
];

/** Every signature tag that is not a quick-filter pill, in display order. */
export const EXTRA_FILTER_TAGS: string[] = Object.keys(FEATURE_DESCRIPTIONS)
  .filter((tag) => !SIGNATURE_PILL_TAGS.includes(tag))
  .sort((a, b) => {
    const rank = (tag: string) => {
      const index = EXTRA_FILTER_TAG_ORDER.indexOf(tag);
      return index === -1 ? EXTRA_FILTER_TAG_ORDER.length : index;
    };
    return rank(a) - rank(b);
  });

/** Maps an alias spelling from the `tags` column to its canonical key. */
export function canonicalizeTag(tag: string): string {
  if (tag in FEATURE_DESCRIPTIONS) return tag;
  const entry = Object.entries(FEATURE_DESCRIPTIONS).find(([, description]) =>
    description.tagAliases?.includes(tag),
  );
  return entry ? entry[0] : tag;
}

export function getFeatureDescription(tag: string): FeatureDescription {
  return (
    FEATURE_DESCRIPTIONS[canonicalizeTag(tag)] ?? {
      label: tag,
      description: tag,
      premium: false,
      desirability: 1,
    }
  );
}
