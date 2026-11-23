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
  "IMAX 3D": {
    label: "IMAX 3D",
    description: "IMAX-Großformat in stereoskopischem 3D",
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
  iSens: {
    label: "iSens",
    description: "Premium-Saal mit Laser-Projektion und Dolby Atmos",
    premium: true,
    desirability: 8,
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
  "IMAX 3D",
  "iSens",
];

/** The six signature pills shown in the compact quick-filter row. */
export const SIGNATURE_PILL_TAGS = [
  "70mm",
  "IMAX",
  "Dolby Atmos",
  "Dolby Cinema",
  "ScreenX",
  "Arthouse",
];

export function getFeatureDescription(tag: string): FeatureDescription {
  return (
    FEATURE_DESCRIPTIONS[tag] ?? {
      label: tag,
      description: tag,
      premium: false,
      desirability: 1,
    }
  );
}
