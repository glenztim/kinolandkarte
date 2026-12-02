/**
 * Screen dimensions and image credits for the IMAX blog post
 * (`components/blog/ImaxScreens.tsx`, `ImaxScreenCompare.tsx`, `CinemaImage.tsx`).
 * Every number the charts draw comes from this file; the components hardcode
 * no dimensions.
 *
 * Order: `IMAX_SCREENS` is sorted by screen AREA (widthM * heightM), smallest
 * first, and the blog post follows the same order. Keep it that way when
 * adding or correcting a screen.
 *
 * `verified: true`  -> width AND height come from a reliable primary source
 *                      (the operator, IMAX or Guinness) that was read directly.
 * `verified: false` -> best available figure, estimate, or sources disagree.
 *                      The charts draw these with a dashed outline and prefix
 *                      the numbers with "≈".
 *
 * ── Sources (researched 2026-11-25) ─────────────────────────────────────────
 *
 * VERIFIED
 *  - Leonberg: 38.80 × 21.00 m, 814.8 m².
 *      Guinness World Records, "Largest permanent IMAX screen unveiled in
 *      Germany" (Jan 2023); matches en.wikipedia.org/wiki/Traumpalast_Leonberg_Theater.
 *      (Press elsewhere says 38 × 22 or 39 × 21 m; the Guinness figure is the
 *      measured record entry.)
 *  - Frankfurt: 21.34 × 11.30 m.
 *      CineStar Metropolis press release of 18.12.2024, republished by
 *      frankfurt-tipp.de: "The handmade IMAX special screen (21.34 m x 11.30 m)".
 *      NB: the hall has been closed since a fire on 7/8 Oct 2026; CineStar
 *      expects reopening end of January 2027 at the earliest.
 *  - Leipzig: 20.00 × 10.19 m.
 *      cinestar.de/kino-leipzig/imax states "Die 204 m² Leinwand ..."; the
 *      CineStar text quotes "Leinwandgröße: 20,00 m x 10,19 m" (= 203.8 m²).
 *
 * NOT VERIFIED (verified: false)
 *  - Dortmund: 20.04 × 10.15 m, as quoted from CineStar's page text
 *      ("Leinwandgröße: 20,04 m x 10,15 m" = 203.4 m²). BUT cinestar.de/
 *      kino-dortmund/imax says "225 ²" (sic, no unit), which does not match.
 *      Unresolved, so kept as unverified.
 *  - Oberhausen: only an AREA is published (cinestar.de: 165 m²; KinoNow: 164).
 *      Width/height are ESTIMATED here by assuming the 1.90:1 ratio of the
 *      other laser halls: w = sqrt(165 × 1.9) ≈ 17.7 m, h = w / 1.9 ≈ 9.3 m.
 *  - Karlsruhe: 22.3 × 15.8 m (KinoNow, area 352 m²). Wikipedia's IMAX venue
 *      list is reported to give 21.3 × 15.8 m, so the width is disputed.
 *  - Berlin: 22.3 × 13.5 m (KinoNow and Wikipedia's list agree, but no primary
 *      source could be read; imax.com returned 403).
 *  - Sinsheim: 27 × 22 m, the museum's figure for the whole screen. The page
 *      could not be re-read directly. The projected 1.43:1 image is smaller
 *      (KinoNow: ~594 m²).
 *  - Bad Oeynhausen, Neu-Ulm, Hamburg, Düsseldorf, Kassel, Bochum: KinoNow
 *      (kinonow.de/en/imax) only. No operator page with W × H was found.
 *      Hamburg's 2018 UCI press release mentions "almost 230 m²" (consistent
 *      with 20.9 × 11), but the PDF is no longer online.
 *  - Dresden: KinoNow only (hall opened July 2026).
 *  - Berlin-Tegel: 18.5 × 10.1 m, IMAX with Laser, 1.90:1, as told by the site
 *      owner (2026-11-30). Opens by the end of 2026; no published source read yet.
 *  - KinoNow's own area column does not always match its width × height
 *      (Neu-Ulm 240 vs 220 m², Dresden 190 vs 180, Kassel 185 vs 182). The
 *      charts and the blog text use width × height, so these are marked as
 *      unverified.
 *
 * EXCLUDED FROM THE CHARTS
 *  - Speyer Technik Museum: an IMAX Dome (analog 15/70, ~24 m diameter). A dome
 *    cannot honestly be drawn as a flat rectangle, so it has no width/height
 *    here. It still appears in the post (and has an image slot) via `IMAX_DOME`.
 */

import type { CreditedImage } from "@/types/blog";

/**
 * Photo credit for one cinema (shape: `CreditedImage`, see types/blog.ts). All fields start empty and are filled in by hand
 * once a picture has been chosen on Wikimedia Commons:
 *   src        filename of a LOCAL file in /public/images/imax/,
 *              e.g. "traumpalast-leonberg.jpg" (no path, no URL)
 *   alt        alt text describing the photo (German, for screen readers)
 *   title      the file's title as on the Commons file page, without quotes
 *              (shown in the credit line, linked to sourceUrl)
 *   author     photographer / rights holder as named on the Commons file page
 *   license    short license name, e.g. "CC BY-SA 4.0" (linked to licenseUrl)
 *   licenseUrl link to the license text, e.g. the creativecommons.org deed
 *   sourceUrl  the Wikimedia Commons file page the image was taken from
 *   changes    OPTIONAL. What was changed from the original, e.g.
 *              "zugeschnitten". Leave empty / omit if the file is unmodified.
 *              When set, it is appended to the credit line, and for
 *              ShareAlike licenses (name contains "SA", e.g. "CC BY-SA 4.0")
 *              the note "(Ausschnitt ebenfalls unter <license>)" follows.
 * Credit line: Foto: „<title>“ von <author>, <license>[, <changes>[ (Ausschnitt …)]]
 * While `src` is empty, <CinemaImage> shows a placeholder box instead.
 */
export type CinemaImageInfo = CreditedImage;

/** A fresh, empty credit object (each venue needs its own instance). */
const noImage = (): CinemaImageInfo => ({
  src: "",
  alt: "",
  title: "",
  author: "",
  license: "",
  licenseUrl: "",
  sourceUrl: "",
  changes: "",
});

/**
 * One source for the facts about a cinema (dimensions, year, technology).
 *   label  Short name of the source as shown to readers, e.g. "CineStar-Website".
 *   url    Link to the page; opens in a new tab.
 *   note   OPTIONAL. What the source backs up, shown in parentheses after the
 *          label, e.g. "Fläche laut Betreiber".
 * Shown by <CinemaSources> as: Quellen: <label> (<note>), <label>, ...
 * A cinema with `verified: true` must have at least one source; in development
 * a warning shows where it is missing. Estimates need none, but should have one
 * if one exists.
 */
export interface CinemaSource {
  label: string;
  url: string;
  note?: string;
}

/** Anything that gets a section in the post. */
export interface ImaxVenue {
  /** Stable id used in the MDX: `<ImaxScreenCompare cinema="..." />`. */
  slug: string;
  cinema: string;
  city: string;
  area: number;
  /** Sources for this cinema's facts, see `CinemaSource`. Empty / omitted = none yet. */
  sources?: CinemaSource[];
  image: CinemaImageInfo;
}

/** Dimensions as drawn in the charts. */
export interface ScreenDimensions {
  cinema: string;
  city: string;
  widthM: number;
  heightM: number;
  area: number;
  /** Shown as a tooltip / screen-reader text, not drawn on the chart. */
  format: string;
  verified: boolean;
}

export interface ImaxScreen extends ImaxVenue, ScreenDimensions {}

/**
 * The comparison screen drawn first in the overview and next to every cinema.
 * ASSUMPTION: ~12 × 5 m is a placeholder for a typical multiplex screen, not a
 * sourced average. Replace it once a real figure is chosen.
 */
export const REFERENCE_SCREEN: ScreenDimensions = {
  cinema: "Typischer Kinosaal",
  city: "Annahme",
  widthM: 12,
  heightM: 5,
  area: 60,
  format: "Platzhalter für einen durchschnittlichen Saal",
  verified: false,
};

/** Height of the human silhouette drawn next to every screen. */
export const HUMAN_HEIGHT_M = 1.75;

/** Sorted by area (widthM * heightM), smallest first. */
export const IMAX_SCREENS: ImaxScreen[] = [
  {
    // Estimated from the published 165 m² area at 1.90:1, see header comment.
    slug: "cinestar-centro-oberhausen",
    cinema: "CineStar im CentrO",
    city: "Oberhausen",
    widthM: 17.71,
    heightM: 9.32,
    area: 165,
    format: "IMAX with Laser, 1,90:1 (Maße geschätzt)",
    verified: false,
    sources: [
      {label: "CineStar.de", url: "https://www.cinestar.de/kinos/oberhausen/imax", note: "Fläche laut Betreiber"},
      {label: "KinoFans.com", url: "https://kinofans.com/cinestar-oberhausen-eroeffnet-neuen-imax-saal-avatar-fire-and-ash/"}
    ],
    image: {
    src: "cinestar-centro-oberhausen.jpg",
    alt: "Außenansicht des Cinema-Kinos in Oberhausen",
    title: "Cinestar im Centro Oberhausen",
    author: "herr.g",
    license: "CC BY-SA 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/deed.de",
    sourceUrl: "https://www.flickr.com/photos/migebert/14161694859",
    },
  },
  {
    slug: "uci-kinowelt-ruhr-park-bochum",
    cinema: "UCI Kinowelt Ruhr-Park",
    city: "Bochum",
    widthM: 18,
    heightM: 9.5,
    area: 170,
    format: "IMAX Xenon 2K, 1,90:1",
    verified: false,
    sources: [
      {label: "UCI Kinowelt", url: "https://www.uci-kinowelt.de/kinoinformation/bochum-ruhr-park", note: "Fläche laut Betreiber"},
      {label: "WAZ", url: "https://www.waz.de/staedte/bochum/article214435335/neue-technik-vermittelt-spektakulaere-kino-erlebnisse.html", note: "Bericht über die Eröffnung 2026"}
    ],
    image: {
    src: "uci-bochum.jpg",
    alt: "Außenansicht des UCI-Kinos im Ruhr-Park in Bochum",
    title: "Am Einkaufszentrum Ruhrpark 18",
    author: "Frank Vincentz",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Bochum_-_Am_Einkaufszentrum_-_Ruhrpark_18_ies.jpg",
    },
  },
  {
    slug: "filmpalast-kassel",
    cinema: "Filmpalast Kassel",
    city: "Kassel",
    widthM: 18.6,
    heightM: 9.8,
    area: 185,
    format: "IMAX with Laser, 1,90:1",
    verified: false,
    sources: [
      {label: "Filmpalast Kassel", url: "https://filmpalastkassel.de/imax/", note: "Fläche laut Betreiber"},
    ],
        image: {
    src: "filmpalast-kassel.jpg",
    alt: "Innenansicht des Filmpalasts in Kassel",
    title: "Neu Kaskade Kino Filmpalast Kassel",
    author: "MarkusNue",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Neu_Kaskade_Kino_Filmpalast_Kassel.jpg",
    },
  },
  {
    // Not open yet (announced for the end of 2026). Dimensions as given by the
    // site owner; no published source has been read, so verified stays false.
    // The cinema name is a placeholder until the operator is confirmed.
    slug: "berlin-tegel",
    cinema: "Kino in Berlin-Tegel",
    city: "Berlin",
    widthM: 18.75,
    heightM: 9.87,
    area: 187,
    format: "IMAX with Laser, 1,90:1",
    verified: false,
    image: {
      src: "berlin-tegel.jpg",
    alt: "CineStar Berlin Tegel Außenansicht",
    title: "Tegel Am Borsigturm Cine Star",
    author: "Fridolin freudenfett",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Tegel_Am_Borsigturm_Cine_Star.JPG",
    },
  },
  {
    slug: "cineplex-kristallpalast-dresden",
    cinema: "Cineplex Kristallpalast",
    city: "Dresden",
    widthM: 19,
    heightM: 10,
    area: 190,
    format: "IMAX with Laser, 1,90:1",
    verified: false,
    sources: [
      {label: "Cineplex", url: "https://www.cineplex.de/dresden/cineplex-kristallpalast/infos-und-preise/", note: "Fläche laut Betreiber"},
      {label: "mdr", url: "https://www.mdr.de/nachrichten/sachsen/dresden/dresden-radebeul/filme-,imax-kino-100.html"}
    ],
        image: {
    src: "UFA-Kristallpalast.jpg",
    alt: "UFA-Kristallpalast",
    title: "UFA-Kristallpalast",
    author: "mamnaimie",
    license: "CC BY 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/deed.de",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:UFA-Kristallpalast.jpg",
    },
  },
  {
    slug: "cinestar-dortmund",
    cinema: "CineStar Dortmund",
    city: "Dortmund",
    widthM: 20.04,
    heightM: 10.15,
    area: 203,
    format: "IMAX with Laser, 1,90:1",
    verified: false,
    sources: [
      {label: "CineStar Dortmund", url: "https://www.cinestar.de/kino/dortmund/imax/", note: "Fläche laut Betreiber"},
      {label: "Ruhr Nachrichten", url: "https://www.ruhrnachrichten.de/themenseiten-rn/cinestar-dortmund-modernisierung-imax-vmax-marketplace-kinoerlebnis-2025-w1110622-2001886054/"},
      {label: "Ruhr Nachrichten", url: "https://www.ruhrnachrichten.de/themenseiten-rn/cinestar-dortmund-modernisierung-imax-vmax-marketplace-kinoerlebnis-2025-w1110622-2001886054/"}
    ],
        image: {
    src: "cinestar-dortmund.jpg",
    alt: "Außenansicht des CineStar-Kinos in Dortmund",
    title: "CineStar-IMG 6827",
    author: "Mathias Bigge",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:CineStar-IMG_6827.JPG",
    },
  },
  {
    slug: "cinestar-leipzig",
    cinema: "CineStar Leipzig",
    city: "Leipzig",
    widthM: 20.0,
    heightM: 10.19,
    area: 204,
    format: "IMAX with Laser, 1,90:1",
    verified: true,
    sources: [
      {label: "CineStar Leipzig", url: "https://www.cinestar.de/kino-leipzig/dein-kinoerlebnis", note: "Fläche laut Betreiber"},
    ],
        image: {
    src: "cinestar-leipzig.jpg",
    alt: "Außenansicht des CineStar-Kinos in Leipzig",
    title: "Leipzig, Einkaufszentrum Petersbogen, Westseite",
    author: "Aisano",
    license: "CC0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Leipzig,_Einkaufszentrum_Petersbogen,_Westseite,_1.jpeg",
    },
  },
  {
    slug: "uci-kinowelt-duesseldorf",
    cinema: "UCI Kinowelt",
    city: "Düsseldorf",
    widthM: 20.0,
    heightM: 10.5,
    area: 210,
    format: "IMAX with Laser, 1,90:1",
    verified: false,
    sources: [
      {label: "UCI Kinowelt", url: "https://www.uci-kinowelt.de/kinoinformation/duesseldorf-franziusstrasse", note: "Fläche laut Betreiber"},
      {label: "The Shark", url: "https://www.the-shark.de/imax-duesseldorf/"}
    ],
        image: {
    src: "UCI-dusseldorf.jpg",
    alt: "Außenansicht des UCI-Kinos in Düsseldorf",
    title: "Düsseldorf - Franziusstraße - UCI 02 ies",
    author: "Frank Vincentz",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:D%C3%BCsseldorf_-_Franziusstra%C3%9Fe_-_UCI_02_ies.jpg",
    },
  },
  {
    slug: "uci-kinowelt-wandsbek-hamburg",
    cinema: "UCI Kinowelt Wandsbek",
    city: "Hamburg",
    widthM: 20.9,
    heightM: 11,
    area: 230,
    format: "IMAX Xenon 2K, 1,90:1",
    verified: false,
    sources: [
      {label: "UCI Kinowelt", url: "https://www.uci-kinowelt.de/kinoinformation/hh-wandsbek-smart-city"},
      {label: "Odeon Cinema Group", url: "https://www.odeoncinemasgroup.com/wp-content/themes/odeoncinemasgroup/media/filer_public/08/b7/08b7ec40-ea3d-44d0-80ff-e7b9745b2790/press_release_-_wandsbek_imax.pdf", note: ""}
    ],
        image: {
    src: "UCI-hamburg.jpg",
    alt: "Außenansicht des UCI-Kinos in Hamburg",
    title: "UCI Wandsbek front DSC-1316",
    author: "Self-photographed by Bullenwächter",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:UCI_Wandsbek_front_DSC-1316.jpg",
    },
  },
  {
    slug: "dietrich-theater-neu-ulm",
    cinema: "Dietrich Theater",
    city: "Neu-Ulm",
    widthM: 21.35,
    heightM: 11.24,
    area: 240.0,
    format: "IMAX with Laser, 1,90:1",
    verified: false,
    sources: [
      {label: "Cineplex", url: "https://www.cineplex.de/neu-ulm/dietrichtheater-neuulm/infos-und-preise/", note: "Fläche laut Betreiber"},
      {label: "Cineplex Archiv", url: "https://web.archive.org/web/20251028222958/https://www.cineplex.de/infos/imax/3240/neu-ulm/", note: "Fläche laut Betreiber"},
    ],
        image: {
    src: "dietrich-theater.jpg",
    alt: "Ansicht des Kinos „Dietrich Theater“ in Neu-Ulm von der Europastraße aus ",
    title: "Dietrich Theater (Neu-Ulm)",
    author: "-stk",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Dietrich_Theater_(Neu-Ulm).jpg",
    },
  },
  {
    slug: "cinestar-metropolis-frankfurt",
    cinema: "CineStar Metropolis",
    city: "Frankfurt am Main",
    widthM: 21.34,
    heightM: 11.3,
    area: 241,
    format: "IMAX with Laser, 1,90:1",
    verified: true,
    sources: [
      {label: "CineStar Metropolis", url: "https://www.cinestar.de/kino-frankfurt-main-metropolis#kinoprogramm", note: "Fläche laut Betreiber"},
    ],
        image: {
    src: "cinestar-frankfurt.jpg",
    alt: "Außenansicht des CineStar-Kinos in Frankfurt am Main",
    title: "Cinestar Metropolis, Frankfurt, South view 20200419 1",
    author: "DXR",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Cinestar_Metropolis,_Frankfurt,_South_view_20200419_1.jpg",
    },
  },
  {
    slug: "uci-luxe-bad-oeynhausen",
    cinema: "UCI Luxe",
    city: "Bad Oeynhausen",
    widthM: 21.3,
    heightM: 11.65,
    area: 248,
    format: "IMAX with Laser, 1,90:1",
    verified: false,
    sources: [
      {label: "UCI Kinowelt", url: "https://www.uci-kinowelt.de/kinoinformation/bad-oeynhausen/73"},
      {label: "Wikipedia", url: "https://de.wikipedia.org/wiki/IMAX#Aktuelle_Installationen"}
    ],
        image: {
    src: "",
    alt: "",
    title: "",
    author: "",
    license: "",
    licenseUrl: "",
    sourceUrl: "",
    },
  },
  {
    slug: "uci-luxe-mercedes-platz-berlin",
    cinema: "UCI Luxe Mercedes-Platz",
    city: "Berlin",
    widthM: 22.3,
    heightM: 13.5,
    area: 300,
    format: "IMAX with Laser, 1,90:1",
    verified: false,
    sources: [
      {label: "UCI Kinowelt", url: "https://www.uci-kinowelt.de/kinoinformation/berlin-east-side-gallery/82"},
      {label: "Kinokompendium", url: "https://www.kinokompendium.de/uci_luxe_east_side_gallery_berlin.htm"}
    ],
        image: {
    src: "UCI-mercedes-berlin.jpg",
    alt: "Friedrichshain Mercedes-Platz ",
    title: "Friedrichshain Mercedes-Platz UCI",
    author: "Fridolin freudenfett",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:UCI_Mercedes-Platz_Berlin.jpg",
    },
  },
  {
    slug: "filmpalast-am-zkm-karlsruhe",
    cinema: "Filmpalast am ZKM",
    city: "Karlsruhe",
    widthM: 22.3,
    heightM: 15.8,
    area: 353,
    format: "IMAX GT Laser, 1,43:1",
    verified: false,
    sources: [
    {label: "Filmpalast am ZKM", url: "https://filmpalast.net/unser-kino/"}
    ],
        image: {
    src: "filmpalast-karlsruhe.jpg",
    alt: "Außenansicht des Filmpalasts am ZKM in Karlsruhe",
    title: "Filmpalast am ZKM vorne by Anna Gnyp",
    author: "annagnyp",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Filmpalast_am_ZKM_vorne_by_Anna_Gnyp.jpg",
    },
  },
  {
    slug: "technik-museum-sinsheim",
    cinema: "Technik Museum Sinsheim",
    city: "Sinsheim",
    widthM: 27,
    heightM: 22,
    area: 594,
    format: "IMAX GT Laser, 1,43:1",
    verified: false,
    sources: [
      {label: "Technik Museum Sinsheim", url: "https://www.technik-museum.de/de/imax/"},
    ],
        image: {
    src: "IMAX-sinsheim.jpg",
    alt: "Außenansicht des Technik-Museums in Sinsheim",
    title: "IMAX Sinsheim Haupteingang",
    author: "IMAX-Fan",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:IMAX_Sinsheim_Haupteingang.jpg",
    },
  },
  {
    slug: "traumpalast-leonberg",
    cinema: "Traumpalast Leonberg",
    city: "Leonberg",
    widthM: 38.8,
    heightM: 21,
    area: 815,
    format: "IMAX with Laser, 1,90:1",
    verified: true,
    sources: [
      {label: "Traumpalast Leonberg", url: "https://leonberg.traumpalast.de/index.php/PID/11385.html", note: "Fläche laut Betreiber"},
    ],
        image: {
    src: "traumpalast-leonberg.jpg",
    alt: "Das IMAX-Kino im Traumpalast in Leonberg ",
    title: "Traumpalast Leonberg IMAX am 25.02.2024",
    author: "Janjonas",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Traumpalast_Leonberg_IMAX_am_25.02.2024.jpg",
    },
  },
];

/**
 * The 16th venue: a dome, so it has no width × height and is not in the charts
 * (see "EXCLUDED" above). In the post it sits between Sinsheim and Leonberg,
 * following the roughly 800 m² stated there.
 */
export const IMAX_DOME: ImaxVenue = {
  slug: "technik-museum-speyer",
  cinema: "Technik Museum Speyer",
  city: "Speyer",
  area: 800, // rough estimate
    sources: [],
          image: {
    src: "IMAX-speyer.jpg",
    alt: "Flugzeug über dem IMAX-Dome im Technik-Museum Speyer",
    title: "56-3659 Lockheed T-33A at Speyer (9570323577)",
    author: "Simon Boddy",
    license: "CC BY-SA 2.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:56-3659_Lockheed_T-33A_at_Speyer_(9570323577).jpg",
    },
};

/** Every venue with a section in the post. */
export const IMAX_VENUES: ImaxVenue[] = [...IMAX_SCREENS, IMAX_DOME];

export function getVenue(slug: string): ImaxVenue {
  const venue = IMAX_VENUES.find((v) => v.slug === slug);
  if (!venue) {
    throw new Error(
      `Unknown IMAX venue "${slug}". Known slugs: ${IMAX_VENUES.map((v) => v.slug).join(", ")}`,
    );
  }
  return venue;
}

/** Venues that have a flat screen, i.e. can be drawn in a chart. */
export function getScreen(slug: string): ImaxScreen {
  const screen = IMAX_SCREENS.find((s) => s.slug === slug);
  if (!screen) {
    throw new Error(
      `No screen dimensions for "${slug}" (the dome in Speyer has none). Known slugs: ${IMAX_SCREENS.map((s) => s.slug).join(", ")}`,
    );
  }
  return screen;
}
