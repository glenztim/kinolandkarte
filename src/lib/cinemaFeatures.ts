import {
  Accessibility,
  AirVent,
  Armchair,
  Baby,
  Banknote,
  Beer,
  CalendarCheck,
  Car,
  Coins,
  CreditCard,
  Dog,
  Ear,
  Eye,
  HandCoins,
  MicVocal,
  Nfc,
  Sofa,
  Toilet,
  Users,
  Utensils,
  Wifi,
  Wine,
  type LucideIcon,
} from "lucide-react";
import type {
  CinemaFeatureMap,
  CinemaFeatureValue,
  CinemaMapPin,
} from "@/types/cinema";

/**
 * Presentation layer for the freeform `amenities` and `accessibility` JSONB
 * maps on a cinema. The database keys stay the stable identifiers; everything
 * user-facing (label, icon, grouping, how a value is rendered) is defined
 * here so it can be reused by the list card, a future detail page and
 * filtering without re-deriving copy in each component.
 */

export type FeatureGroup = "amenities" | "payment" | "accessibility";

export const FEATURE_GROUP_LABELS: Record<FeatureGroup, string> = {
  amenities: "Komfort & Service",
  payment: "Bezahlung",
  accessibility: "Barrierefreiheit",
};

export const FEATURE_GROUP_ORDER: FeatureGroup[] = [
  "amenities",
  "payment",
  "accessibility",
];

type FeatureDisplay =
  /** Shown only when the value is affirmative (true / "yes" / "true"). */
  | { kind: "boolean" }
  /** Shown for "yes" and "limited"; "limited" gets an "(eingeschränkt)" hint. */
  | { kind: "enum" }
  /** Descriptive free text rendered verbatim on its own line. */
  | { kind: "text" }
  /** Positive integer rendered with an optional unit. */
  | { kind: "number"; unit?: string };

export interface FeatureMeta {
  key: string;
  label: string;
  icon: LucideIcon;
  group: FeatureGroup;
  display: FeatureDisplay;
  /** Lower sorts first within its group. */
  order: number;
}

/**
 * Every known key across both JSONB maps. `accessibility`-group keys are read
 * from the `accessibility` map; all other keys from `amenities` (payment
 * methods live in `amenities` too). Unknown keys are ignored by design.
 */
export const FEATURE_META: Record<string, FeatureMeta> = {
  // ---- Payment (compact, icon-first) ----
  accepts_credit_cards: {
    key: "accepts_credit_cards",
    label: "Kreditkarte",
    icon: CreditCard,
    group: "payment",
    display: { kind: "boolean" },
    order: 10,
  },
  accepts_debit_cards: {
    key: "accepts_debit_cards",
    label: "EC-/Debitkarte",
    icon: CreditCard,
    group: "payment",
    display: { kind: "boolean" },
    order: 20,
  },
  accepts_nfc_payment: {
    key: "accepts_nfc_payment",
    label: "Kontaktlos (NFC)",
    icon: Nfc,
    group: "payment",
    display: { kind: "boolean" },
    order: 30,
  },
  accepts_cash: {
    key: "accepts_cash",
    label: "Barzahlung",
    icon: Banknote,
    group: "payment",
    display: { kind: "boolean" },
    order: 40,
  },
  cash_only: {
    key: "cash_only",
    label: "Nur Barzahlung",
    icon: Coins,
    group: "payment",
    display: { kind: "boolean" },
    order: 50,
  },

  // ---- Amenities ----
  serves_food: {
    key: "serves_food",
    label: "Essen",
    icon: Utensils,
    group: "amenities",
    display: { kind: "boolean" },
    order: 10,
  },
  restaurant: {
    key: "restaurant",
    label: "Restaurant",
    icon: Utensils,
    group: "amenities",
    display: { kind: "boolean" },
    order: 20,
  },
  bar: {
    key: "bar",
    label: "Bar",
    icon: Beer,
    group: "amenities",
    display: { kind: "boolean" },
    order: 30,
  },
  serves_alcohol: {
    key: "serves_alcohol",
    label: "Alkoholausschank",
    icon: Wine,
    group: "amenities",
    display: { kind: "boolean" },
    order: 40,
  },
  wifi: {
    key: "wifi",
    label: "WLAN",
    icon: Wifi,
    group: "amenities",
    display: { kind: "boolean" },
    order: 50,
  },
  stadium_seating: {
    key: "stadium_seating",
    label: "Stadionbestuhlung",
    icon: Armchair,
    group: "amenities",
    display: { kind: "boolean" },
    order: 60,
  },
  outdoor_seating: {
    key: "outdoor_seating",
    label: "Außenbereich",
    icon: Sofa,
    group: "amenities",
    display: { kind: "boolean" },
    order: 70,
  },
  air_conditioning: {
    key: "air_conditioning",
    label: "Klimaanlage",
    icon: AirVent,
    group: "amenities",
    display: { kind: "boolean" },
    order: 80,
  },
  parking: {
    key: "parking",
    label: "Parkplatz",
    icon: Car,
    group: "amenities",
    display: { kind: "boolean" },
    order: 90,
  },
  good_for_kids: {
    key: "good_for_kids",
    label: "Kinderfreundlich",
    icon: Baby,
    group: "amenities",
    display: { kind: "boolean" },
    order: 100,
  },
  changing_table: {
    key: "changing_table",
    label: "Wickeltisch",
    icon: Baby,
    group: "amenities",
    display: { kind: "boolean" },
    order: 110,
  },
  live_performances: {
    key: "live_performances",
    label: "Live-Veranstaltungen",
    icon: MicVocal,
    group: "amenities",
    display: { kind: "boolean" },
    order: 120,
  },
  restroom: {
    key: "restroom",
    label: "Toiletten",
    icon: Toilet,
    group: "amenities",
    display: { kind: "boolean" },
    order: 130,
  },
  gender_neutral_restroom: {
    key: "gender_neutral_restroom",
    label: "Unisex-Toilette",
    icon: Toilet,
    group: "amenities",
    display: { kind: "boolean" },
    order: 140,
  },
  dogs_allowed: {
    key: "dogs_allowed",
    label: "Hunde erlaubt",
    icon: Dog,
    group: "amenities",
    display: { kind: "boolean" },
    order: 150,
  },
  accepts_reservations: {
    key: "accepts_reservations",
    label: "Reservierung möglich",
    icon: CalendarCheck,
    group: "amenities",
    display: { kind: "boolean" },
    order: 160,
  },
  capacity: {
    key: "capacity",
    label: "Plätze",
    icon: Users,
    group: "amenities",
    display: { kind: "number", unit: "Plätze" },
    order: 170,
  },
  min_age: {
    key: "min_age",
    label: "Mindestalter",
    icon: HandCoins,
    group: "amenities",
    display: { kind: "number", unit: "Jahre" },
    order: 180,
  },

  // ---- Accessibility ----
  wheelchair: {
    key: "wheelchair",
    label: "Rollstuhlgerecht",
    icon: Accessibility,
    group: "accessibility",
    display: { kind: "enum" },
    order: 10,
  },
  wheelchair_accessible_entrance: {
    key: "wheelchair_accessible_entrance",
    label: "Barrierefreier Eingang",
    icon: Accessibility,
    group: "accessibility",
    display: { kind: "boolean" },
    order: 20,
  },
  wheelchair_accessible_seating: {
    key: "wheelchair_accessible_seating",
    label: "Rollstuhlplätze im Saal",
    icon: Armchair,
    group: "accessibility",
    display: { kind: "boolean" },
    order: 30,
  },
  wheelchair_accessible_restroom: {
    key: "wheelchair_accessible_restroom",
    label: "Barrierefreies WC",
    icon: Toilet,
    group: "accessibility",
    display: { kind: "enum" },
    order: 40,
  },
  wheelchair_accessible_parking: {
    key: "wheelchair_accessible_parking",
    label: "Behindertenparkplatz",
    icon: Car,
    group: "accessibility",
    display: { kind: "boolean" },
    order: 50,
  },
  hearing_loop: {
    key: "hearing_loop",
    label: "Induktive Höranlage",
    icon: Ear,
    group: "accessibility",
    display: { kind: "boolean" },
    order: 60,
  },
  assisted_listening_devices: {
    key: "assisted_listening_devices",
    label: "Mobile Hörhilfen",
    icon: Ear,
    group: "accessibility",
    display: { kind: "boolean" },
    order: 70,
  },
  wheelchair_description: {
    key: "wheelchair_description",
    label: "Hinweis für Rollstuhlfahrer",
    icon: Accessibility,
    group: "accessibility",
    display: { kind: "text" },
    order: 80,
  },
  deaf_description: {
    key: "deaf_description",
    label: "Hinweis für gehörlose Gäste",
    icon: Ear,
    group: "accessibility",
    display: { kind: "text" },
    order: 90,
  },
  blind_description: {
    key: "blind_description",
    label: "Hinweis für blinde Gäste",
    icon: Eye,
    group: "accessibility",
    display: { kind: "text" },
    order: 100,
  },
};

/** A single feature ready to render. */
export interface ResolvedFeature {
  key: string;
  label: string;
  icon: LucideIcon;
  group: FeatureGroup;
  /** Extra qualifier ("eingeschränkt") or the descriptive text for `text` keys. */
  detail: string | null;
  /** `text` features render full-width rather than as a chip. */
  isText: boolean;
}

type Affirmation = "yes" | "limited" | "no" | null;

function readAffirmation(value: CinemaFeatureValue): Affirmation {
  if (value === true) return "yes";
  if (value === false) return "no";
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (v === "yes" || v === "true") return "yes";
    if (v === "limited" || v === "partial") return "limited";
    if (v === "no" || v === "false") return "no";
  }
  return null;
}

function resolveOne(
  meta: FeatureMeta,
  value: CinemaFeatureValue | undefined,
): ResolvedFeature | null {
  if (value === undefined || value === null || value === "") return null;

  const base = {
    key: meta.key,
    label: meta.label,
    icon: meta.icon,
    group: meta.group,
  };

  switch (meta.display.kind) {
    case "boolean":
      return readAffirmation(value) === "yes"
        ? { ...base, detail: null, isText: false }
        : null;
    case "enum": {
      const state = readAffirmation(value);
      if (state === "yes") return { ...base, detail: null, isText: false };
      if (state === "limited")
        return { ...base, detail: "eingeschränkt", isText: false };
      return null;
    }
    case "text": {
      const text = String(value).trim();
      return text ? { ...base, detail: text, isText: true } : null;
    }
    case "number": {
      const n = typeof value === "number" ? value : Number(value);
      if (!Number.isFinite(n) || n <= 0) return null;
      const unit = meta.display.unit ? ` ${meta.display.unit}` : "";
      return { ...base, detail: `${n}${unit}`, isText: false };
    }
  }
}

/**
 * Resolves the raw JSONB maps into render-ready features, grouped and sorted.
 * Only features that are actually present and affirmative are returned — there
 * is no false/empty state.
 */
export function resolveCinemaFeatures(
  amenities: CinemaFeatureMap | null | undefined,
  accessibility: CinemaFeatureMap | null | undefined,
): Record<FeatureGroup, ResolvedFeature[]> {
  const result: Record<FeatureGroup, ResolvedFeature[]> = {
    amenities: [],
    payment: [],
    accessibility: [],
  };

  for (const meta of Object.values(FEATURE_META)) {
    const source = meta.group === "accessibility" ? accessibility : amenities;
    const resolved = resolveOne(meta, source?.[meta.key]);
    if (resolved) result[meta.group].push(resolved);
  }

  for (const group of FEATURE_GROUP_ORDER) {
    result[group].sort(
      (a, b) => FEATURE_META[a.key].order - FEATURE_META[b.key].order,
    );
  }

  return result;
}

export function hasAnyResolvedFeature(
  grouped: Record<FeatureGroup, ResolvedFeature[]>,
): boolean {
  return FEATURE_GROUP_ORDER.some((group) => grouped[group].length > 0);
}

/**
 * Decision-relevant amenity/accessibility keys surfaced as "Praktische
 * Filter" in the expanded filter panel — a deliberate shortlist rather than
 * all ~25 keys in `FEATURE_META`, most of which are too niche to filter by.
 */
export const PRACTICAL_FILTER_KEYS: string[] = [
  "wheelchair",
  "good_for_kids",
  "parking",
  "dogs_allowed",
];

/** Checks a cinema against one `PRACTICAL_FILTER_KEYS` entry. */
export function cinemaHasPracticalFeature(
  cinema: Pick<CinemaMapPin, "amenities" | "accessibility">,
  key: string,
): boolean {
  const grouped = resolveCinemaFeatures(cinema.amenities, cinema.accessibility);
  return Object.values(grouped).some((features) =>
    features.some((feature) => feature.key === key),
  );
}
