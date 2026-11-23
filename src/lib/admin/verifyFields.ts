/**
 * The attributes you verify by hand. This array is the single place that
 * decides which toggles exist, in what order, and on which number key.
 * To verify another boolean column on `cinemas`, add one line here.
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
] as const;

/** "has_imax" | "has_imax3d" | ... derived from the array above. */
export type VerifyFieldKey = (typeof VERIFY_FIELDS)[number]["key"];

/** One boolean per verifiable attribute. */
export type VerifyFlags = Record<VerifyFieldKey, boolean>;

export const VERIFY_FIELD_KEYS: VerifyFieldKey[] = VERIFY_FIELDS.map((f) => f.key);

export function fieldLabel(key: string): string {
  return VERIFY_FIELDS.find((f) => f.key === key)?.label ?? key;
}
