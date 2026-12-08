/**
 * Public URLs of the cinema photos. The files are already resized (WebP,
 * 800 px and 1600 px on the long side) and live in the Cloudflare R2 bucket
 * behind NEXT_PUBLIC_R2_URL (e.g. https://cdn.example.de), so they are served
 * as they are: no next/image optimizer, no resizing at request time.
 *
 * URL = base + "/" + storage_key + "." + variant + ".webp". The key contains a
 * content hash, so a URL never changes its content and can be cached forever.
 */

/** The two stored sizes (long side in px). */
export const IMAGE_VARIANT = { panel: 800, lightbox: 1600 } as const;
export type ImageVariant = (typeof IMAGE_VARIANT)[keyof typeof IMAGE_VARIANT];

// Read as a literal so Next.js can inline it into the client bundle.
const BASE_URL = (process.env.NEXT_PUBLIC_R2_URL ?? "").trim().replace(/\/+$/, "");

/** Pure; `base` is injected so it can be tested. */
export function buildImageUrl(base: string, storageKey: string, variant: ImageVariant): string | null {
  const b = base.trim().replace(/\/+$/, "");
  const key = storageKey.trim().replace(/^\/+/, "");
  if (!b || !key) return null;
  return `${b}/${key}.${variant}.webp`;
}

/**
 * URL of one variant, or `null` when NEXT_PUBLIC_R2_URL is not set (callers then
 * show the category picture instead of a broken image).
 */
export function getImageUrl(storageKey: string, variant: ImageVariant): string | null {
  return buildImageUrl(BASE_URL, storageKey, variant);
}
