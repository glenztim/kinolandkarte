/**
 * A photo plus everything needed to credit it. Shared by the blog hero
 * (`heroImage` frontmatter) and the IMAX cinema photos (`lib/imaxScreens.ts`),
 * and rendered by `<ImageCredit />`. This is the one place the shape is defined.
 *
 *   src         Local image file, relative to a base folder that depends on the
 *               consumer: hero -> /public/images/ (e.g. "blog/leonberg.jpg"),
 *               cinema photos -> /public/images/imax/. No URLs (next/image is
 *               not configured for remote hosts).
 *   alt         Alt text describing the picture.
 *   title       Title of the photo / file, shown in quotes and linked to sourceUrl.
 *   author      Photographer / rights holder.
 *   license     License name, e.g. "CC BY-SA 4.0". A name containing "SA" is
 *               treated as ShareAlike (see ImageCredit).
 *   licenseUrl  Link to the license text; the license name links here.
 *   sourceUrl   Page the photo came from (e.g. Wikimedia Commons file page).
 *   changes     Optional. What was changed, e.g. "zugeschnitten". For ShareAlike
 *               licenses "(Ausschnitt ebenfalls unter <license>)" is appended.
 *
 * Credit line: Foto: „<title>“ von <author>, <license>[, <changes>]
 * Once `src` is set, every field except `changes` should be filled; in
 * development a warning lists what is missing.
 */
export interface CreditedImage {
  src: string;
  alt: string;
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  changes?: string;
}

/**
 * A post's `heroImage` frontmatter after parsing. All credit fields are
 * strings (empty when not filled in yet).
 */
export interface HeroImage extends CreditedImage {
  /**
   * Set by the parser only (never a frontmatter field) for the legacy form
   * `heroImage: "/images/fallbacks/x.jpg"`: a project-owned stock image that
   * needs no credit, so no missing-credit warning is shown for it.
   */
  stock?: boolean;
}
