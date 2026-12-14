/**
 * Everything you can verify by hand. Three kinds of values:
 *
 *   1. yes/no toggles (VERIFY_FIELDS)      e.g. IMAX, 70mm, HFR
 *   2. the 3D brand (has_3d)               an enum column: none, or exactly one brand
 *   3. free-form format tags (tags)        e.g. "iSense", "V-MAX", "Cinity"
 *
 * To verify another boolean column on `cinemas`, add one line to VERIFY_FIELDS.
 */
export const VERIFY_FIELDS = [
  { key: "has_imax", label: "IMAX", hotkey: "1" },
  { key: "has_imax3d", label: "IMAX 3D", hotkey: "2" },
  { key: "has_70mm", label: "70mm", hotkey: "3" },
  { key: "has_35mm", label: "35mm", hotkey: "4" },
  { key: "has_dolby_atmos", label: "Dolby Atmos", hotkey: "5" },
  { key: "has_dolby_cinema", label: "Dolby Cinema", hotkey: "6" },
  { key: "has_4dx", label: "4DX", hotkey: "7" },
  { key: "has_dbox", label: "D-BOX", hotkey: "8" },
  { key: "has_screenx", label: "ScreenX", hotkey: "9" },
  { key: "has_laser_projection", label: "Laser", hotkey: "0" },
  // Note the upper-case column name in the database: `HFR`, not `has_hfr`.
  { key: "HFR", label: "HFR", hotkey: "h" },
  // Not a projection format, but a hand-checked property of the cinema itself.
  { key: "is_arthouse", label: "Arthouse", hotkey: "a" },
  // Not a property of the cinema: a note that its WEBSITE has per-screen details
  // (sizes, seats, technology). Marks where to look when we do the auditoriums.
  { key: "has_screen_details", label: "Site has screen details", hotkey: "i" },
] as const;

/** "has_imax" | "has_imax3d" | ... | "HFR", derived from the array above. */
export type VerifyFieldKey = (typeof VERIFY_FIELDS)[number]["key"];

/** One boolean per yes/no attribute. */
export type VerifyFlags = Record<VerifyFieldKey, boolean>;

export const VERIFY_FIELD_KEYS: VerifyFieldKey[] = VERIFY_FIELDS.map((f) => f.key);

/**
 * The members of the Postgres enum `standard_3d_brand`, as read from the live
 * database (2026-11-29). If a brand is added to the enum, add it here too.
 */
export const THREE_D_OPTIONS = ["3D", "RealD_3D", "XpanD_3D", "MasterImage_3D", "Dolby_3D"] as const;
/** A brand, or null = "no 3D". */
export type ThreeDValue = (typeof THREE_D_OPTIONS)[number] | null;
export const THREE_D_LABELS: Record<(typeof THREE_D_OPTIONS)[number], string> = {
  "3D": "3D (generic)",
  RealD_3D: "RealD",
  XpanD_3D: "XpanD",
  MasterImage_3D: "MasterImage",
  Dolby_3D: "Dolby 3D",
};
export const THREE_D_HOTKEY = "d";

/**
 * Screening languages (`cinemas.languages`, a text[] column). Unlike 3D you can
 * pick several at once. The values are the codes used in the database; every
 * cinema currently has "DF". The `hotkey` toggles that option.
 */
export const LANGUAGE_OPTIONS = [
  { value: "DF", hint: "German dubbed", hotkey: "f" },
  { value: "OV", hint: "original language", hotkey: "o" },
  { value: "OmU", hint: "original, subtitles", hotkey: "u" },
  { value: "OmeU", hint: "original, English subtitles", hotkey: "e" },
  { value: "UkrF", hint: "Ukrainian version", hotkey: "k" },
] as const;
const KNOWN_LANGUAGES: string[] = LANGUAGE_OPTIONS.map((o) => o.value);

/** Known codes first (in the order above), then anything unexpected the cinema already has. */
export function orderLanguages(list: string[]): string[] {
  return [
    ...KNOWN_LANGUAGES.filter((k) => list.includes(k)),
    ...list.filter((l) => !KNOWN_LANGUAGES.includes(l)),
  ];
}
export const isKnownLanguage = (value: string) => KNOWN_LANGUAGES.includes(value);

/** Number of screens (`cinemas.screen_count`): a whole number from 1 up, or null = unknown. */
/**
 * Quick-tag chips under the Tags input: the most used tags in the whole database, shown with
 * Shift+1..9 shortcuts (the first nine). Tags listed in PINNED_QUICK_TAGS always come first,
 * however rarely they are used; write them exactly as they are spelled in the database.
 */
export const QUICK_TAG_COUNT = 12;
export const PINNED_QUICK_TAGS: string[] = ["Highlight", "Einzigartig", "Besonderes Ambiente"];

export const SCREEN_COUNT_HOTKEY = "c";
export const MAX_SCREEN_COUNT = 50;

/** Everything the review form edits. */
export interface VerifyValues extends VerifyFlags {
  has_3d: ThreeDValue;
  languages: string[];
  tags: string[];
  screen_count: number | null;
}
export type VerifyKey = keyof VerifyValues;

/** Every column the tool reads and may write. */
export const VERIFY_KEYS: VerifyKey[] = [
  ...VERIFY_FIELD_KEYS,
  "has_3d",
  "languages",
  "tags",
  "screen_count",
];

/** Keys the research pipeline reports on (it only knows "3D yes/no", not the brand). */
export type ResearchKey = VerifyFieldKey | "has_3d";

const LABELS: Record<string, string> = {
  ...Object.fromEntries(VERIFY_FIELDS.map((f) => [f.key, f.label])),
  has_3d: "3D",
  languages: "Languages",
  tags: "Tags",
  screen_count: "Screens",
};
export function fieldLabel(key: string): string {
  return LABELS[key] ?? key;
}

/** Compares two values of the same column. Lists (tags, languages) are compared as a set: order doesn't matter. */
export function valuesEqual(key: VerifyKey, a: unknown, b: unknown): boolean {
  if (key === "tags" || key === "languages") {
    const norm = (v: unknown) => [...((v as string[] | null) ?? [])].sort().join("\u0000");
    return norm(a) === norm(b);
  }
  return a === b;
}

/** Normalises a list of strings (tags, languages): trims, drops empties, removes case-insensitive duplicates. */
export function cleanList(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const item = raw.trim();
    if (!item || seen.has(item.toLowerCase())) continue;
    seen.add(item.toLowerCase());
    out.push(item);
  }
  return out;
}
