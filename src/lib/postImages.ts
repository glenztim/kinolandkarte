import type { CreditedImage } from "@/types/blog";

/**
 * Credited photos for blog posts, used with `<PostImage id="..." />` in any
 * .mdx file (see `components/blog/PostImage.tsx`). One entry per photo, keyed
 * by an id you choose; the same id can be used in several posts.
 *
 * `src` is relative to /public/images/ (e.g. "70mm/odyssey-platter.jpg").
 * The other fields are documented on `CreditedImage` in `types/blog.ts`;
 * fill in all of them except `changes`. While one is empty, `npm run dev`
 * shows an orange warning under the picture (never in production).
 *
 * Copy this template:
 *
 *   "my-photo": {
 *     src: "blog/my-photo.jpg",
 *     alt: "What the picture shows",
 *     title: "Title of the file",
 *     author: "Photographer",
 *     license: "CC BY-SA 4.0",
 *     licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.de",
 *     sourceUrl: "https://commons.wikimedia.org/wiki/File:...",
 *     changes: "zugeschnitten", // optional
 *   },
 */
export const POST_IMAGES: Record<string, CreditedImage> = {
    "70mm-filmstrip": {
      src: "70mm/1280px-70mm_cinema_film_stripe.jpg",
      alt: "Ein Filmstreifen mit 3 70mm Bildern",
      title: "70mm_cinema_film_stripe",
      author: "Zigmej",
      license: "CC BY-SA 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:70mm_cinema_film_stripe.jpg",
    },
    "analog-film-comparison": {
      src: "70mm/1280px-Imax_format_srov_35mm_70mm.png",
      alt: "Vergleich von 35mm,70mm und 70mm IMAX Film",
      title: "Imax_format_srov_35mm_70mm",
      author: "Imaxman at Czech Wikipedia (Original text: Stanislav Novotný)v",
      license: "Public domain",
      licenseUrl: "https://creativecommons.org/public-domain/",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Imax_format_srov_35mm_70mm.png",
    },
    "abaton-hamburg": {
      src: "arthouse/1280px-Abaton_Cinema_Hamburg.jpg",
      alt: "Außenansicht des Abaton Kinos in Hamburg",
      title: "Abaton Cinema Hamburg",
      author: "Fronl",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Abaton_Cinema_Hamburg.jpg",
    },
    "babylon-berlin": {
      src: "arthouse/1280px-Aussenansicht_Kino_Babylon_-_12592495504.jpg",
      alt: "Außenansicht des Babylon Kinos in Berlin-Mitte",
      title: "Babylon Cinema Berlin",
      author: "boellstiftung",
      license: "CC BY-SA 2.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Aussenansicht_Kino_Babylon_-_12592495504.jpg",
    },
        "schauburg-karlsruhe": {
      src: "arthouse/1280px-Schauburg_Karlsruhe.jpg",
      alt: "Außenansicht des Schauburg Kinos in Karlsruhe",
      title: "Schauburg Karlsruhe",
      author: "Günter Josef Radig",
      license: "CC BY-SA 3.0 DE",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/de/deed.en",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Schauburg_Karlsruhe.JPG",
    },
        "central-wuerzburg": {
      src: "arthouse/1280px-Frankfurter_Straße_87_(Würzburg)_22.jpg",
      alt: "Außenansicht des Central Kinos in Würzburg",
      title: "Frankfurter Straße 87 (Würzburg)",
      author: "Didi43",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Frankfurter_Stra%C3%9Fe_87_(W%C3%BCrzburg)_22.jpg",
    },
};

export function getPostImage(id: string): CreditedImage {
  const image = POST_IMAGES[id];
  if (!image) {
    const known = Object.keys(POST_IMAGES);
    throw new Error(
      `Unknown post image "${id}" in lib/postImages.ts. ` +
        (known.length ? `Known ids: ${known.join(", ")}` : "No images registered yet."),
    );
  }
  return image;
}
