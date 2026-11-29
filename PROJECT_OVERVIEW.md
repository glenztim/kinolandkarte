# Kinokarte — Project Overview

> Source material for a blog post or GitHub description. Written from a read-through of the codebase
> (`CLAUDE.md`, `requirements.md`, `src/`, `scripts/`, `supabase/`, `content/`) as of 2026-11-24.
> Where the code and the original PRD disagree, this document follows the code (see [Section 9](#9-prd-vs-reality)).

---

## 1. Short descriptions (copy-paste ready)

**GitHub "About" line (≤ 350 chars)**

> Interactive map of ~1,750 German cinemas, built to answer one question normal map apps can't: *where can I actually watch a film in 70mm, IMAX or Dolby Atmos?* Next.js 16 · MapLibre GL · Supabase/PostGIS · MDX blog.

**Elevator pitch (3 sentences)**

Google Maps will tell you where a cinema is, but not whether it can project 70mm film, runs a real IMAX screen, or has a Dolby Atmos hall. Kinokarte is a map-first directory of German cinemas that indexes exactly those technical capabilities, so a film enthusiast can plan a trip around the format rather than the nearest multiplex. Underneath it sits an offline data pipeline that combines OpenStreetMap, Wikidata, Google Maps data and crawled cinema websites, plus a manual verification tool to correct what the scraping got wrong.

**Topics / tags for GitHub:** `nextjs` `react` `typescript` `maplibre-gl` `supabase` `postgis` `tailwindcss` `mdx` `openstreetmap` `cinema` `germany` `data-pipeline`

---

## 2. What it is and who it's for

Kinokarte ("Cinema Map Germany", branded *Kinolandkarte* in the navbar) is a German-language web app. It is a full-screen dark map of Germany with a floating side panel (a bottom sheet on phones) for searching, filtering and reading about cinemas.

The core idea is **format-first discovery**. The product requirements doc names three personas:

| Persona | What they want |
|---|---|
| The cinephile / format enthusiast | Travel to see a film on true 70mm or dual-laser IMAX |
| The local moviegoer | Find independent / arthouse "Kiez-Kinos" nearby, ideally with original-language screenings (OV/OmU) |
| The community contributor | Report or correct hardware specs for a local cinema *(only a contact page exists so far)* |

Explicitly **out of scope**: ticketing, showtimes, user accounts, review forums, native mobile apps.

---

## 3. What the user sees

### 3.1 Pages

| Route | Purpose |
|---|---|
| `/` | The map experience (the whole product) |
| `/blog`, `/blog/[slug]` | Searchable, paginated blog index and statically generated article pages (MDX) |
| `/ueber`, `/kontakt`, `/impressum`, `/datenschutz` | About, contact and legal pages |
| `/admin/verify` (+ `/stats`) | Local-only data verification tool (404 in production) |
| `/api/cinemas/[id]`, `/api/cinemas/images`, `/api/geocode` | Server route handlers backing the map |

### 3.2 Map and panel features

- **Pins that mean something.** Three icon families (IMAX, analog film = 70mm/35mm, standard), each in a small and large size that swaps at zoom 10. IMAX and analog pins win label collisions over standard ones.
- **Format filters.** Quick pills for 70mm, IMAX, Dolby Atmos, Dolby Cinema, ScreenX and Arthouse, plus an expanded "Alle Merkmale" panel with every format and "practical" filters (amenities, accessibility, payment). Active filters are AND-combined.
- **Place search.** Typing live-filters by cinema or city name. Pressing Enter resolves the text to a location: first a fuzzy match against city names already in the data (typo-tolerant, no network call), then Nominatim geocoding as a fallback.
- **Reference point.** The app keeps one "where am I looking" point, which drives the list sort, the carousel and the map's fly-to. It comes from IP geolocation at first, a popular-city pill, a search result, or an opt-in browser GPS fix. The dot on the map is labelled honestly: "Ungefährer Standort" (approximate) for IP, "Dein Standort" for GPS.
- **"Diesen Bereich durchsuchen".** After the user pans away from the current scope, a button offers to restrict the list to the visible map area.
- **Curated carousel ("Besonders sehenswert").** Picks the 60 cinemas nearest the current scope and re-ranks them by a *notability score* (see 5.4), showing the top 8.
- **Virtualised list** of up to ~1,800 cinemas, sorted by distance, rendered with `react-window`.
- **Detail view.** Hero image (with format-aware fallback artwork), address, badges for formats, Wikipedia blurb, per-auditorium breakdown (seats, projection, sound), opening hours, amenities and accessibility, Google rating, share button and directions link.
- **Responsive layout.** Above 768px: a floating card on the left. Below: a three-snap Vaul bottom sheet (peek / half / full) that the map pads around.

---

## 4. Tech stack

| Layer | Technology |
|---|---|
| Framework | **Next.js 16.3** (App Router), **React 19.2**, **TypeScript 5** (strict) |
| Styling | **Tailwind CSS v4**, shadcn/ui primitives on `@base-ui/react`, `class-variance-authority`, `tw-animate-css`, `lucide-react` icons. Dark theme, orange `#FF7D00` primary, cyan `#42BFDD` secondary |
| Fonts | Montserrat and Lora via `next/font` |
| Map | **MapLibre GL 5** through **react-map-gl 8**, vector tiles from **OpenFreeMap** (dark style), GPU symbol layers for pins |
| Mobile sheet / list | **Vaul** (drawer), **react-window** (virtual list) |
| Database | **Supabase** (PostgreSQL + **PostGIS**), `@supabase/supabase-js`. No end-user auth |
| Blog | **MDX** files in `content/blog`, `gray-matter` frontmatter, `next-mdx-remote` (RSC), statically generated |
| External services | Nominatim (geocoding), ipapi.co (IP location), Wikimedia Commons / Wikidata (images, metadata), Google Maps data via Apify-style exports (ratings, hours, amenities) |
| Data pipeline | Node scripts (type-stripping `node` / `tsx`), **Playwright** and **Cheerio** for crawling, `opening_hours` for parsing OSM hours, `node --test` for tests |

Leaflet and `react-leaflet` are still installed, but the live map no longer uses them (see Section 9).

---

## 5. How it works

### 5.1 Architecture at a glance

```
                 ┌──────────────────────────────────────────────┐
  Browser        │  MapExplorer  (client component, owns state) │
                 │   ├─ MapView (MapLibre canvas, dynamic, no SSR)
                 │   ├─ Desktop: CinemaListCard / CinemaDetailView
                 │   └─ Mobile : MobileSheet → MobileListPanel / MobileDetailPanel
                 └───────┬──────────────────────┬───────────────┘
                         │ anon key, 1 query    │ fetch()
                         ▼                      ▼
                 Supabase (cinemas)     /api/cinemas/[id]   /api/cinemas/images   /api/geocode
                 ~1,750 lightweight     (service role,      (service role)        (Nominatim,
                 pins loaded once        joins auditoriums,                        1 req/s, cached)
                                         images, hours)
```

- The root page is a thin Server Component that renders `MapExplorer`. Everything interactive is a client component.
- **All ~1,750 cinemas are loaded once** as a lightweight "pin" row (id, name, city, coordinates, a few format flags, rating, amenities). Filtering, sorting by distance, fuzzy city matching and the notability ranking all happen **in the browser**, so interaction feels instant and needs no per-keystroke network calls.
- **Details are fetched on demand** through a server route handler. The handler uses the service-role key because `cinema_opening_hours` isn't readable by the anonymous role. That key never reaches the client.

### 5.2 The map components (`src/components/map/`)

| Component | Role |
|---|---|
| `MapExplorer.tsx` | The orchestrator and only stateful parent. Fetches pins, selected details and carousel images. Owns the filter, search, selection, area-filter and reference-point state. Derives `filteredCinemas` → `listCinemas` (area-clipped, distance-sorted) and `carouselCinemas` from one shared `currentScope` so list, map and carousel can't drift apart |
| `MapView.tsx` | MapLibre canvas, loaded with `next/dynamic` (`ssr: false`). Converts pins to GeoJSON, registers six SVG icons as GPU textures (rasterised at DPR × 3 for sharpness), and draws label, pin, hover-overlay and reference-point layers. Handles fly-to on selection or reference change, debounced bounds tracking for "search this area", and a pulsing halo for approximate locations |
| `CinemaListCard` / `MobileListPanel` | Desktop and mobile list shells. Both compose the search field, filter pills, carousel and list |
| `CinemaDetailView` | Detail body, shared by the desktop card and the mobile panel |
| `MobileSheet` | Vaul drawer with `peek` (84px), `half` and `full` snap points computed from the available height |
| `CinemaSearchField`, `FilterPillsRow`, `ExpandedFilterPanel` | Search with autocomplete; quick and full filters |
| `CuratedCarousel`, `CinemaList`, `CinemaListItem`, `PillScrollbar` | Carousel, virtualised list, custom Firefox scrollbar |
| `CinemaFeatures`, `CinemaOpeningHours`, `SignatureFeatureTags` | Presentational pieces of the detail view |

Hooks: `useMediaQuery` (SSR-safe, returns `null` until known so the wrong layout never flashes), `useElementHeight` (ResizeObserver), `useReferencePoint` (IP location kept separate from overrides so clearing an override falls back to it).

### 5.3 Notable engineering details

- **Hover without re-layout.** Hovering a pin writes a one-feature GeoJSON source and MapLibre *feature-state*, so the main 1,750-feature source (and its label collision pass) is never touched.
- **Labels dodge pins.** Layer order and `symbol-sort-key` make pins claim space first, then labels place around them, with IMAX and analog cinemas given priority.
- **Theme tokens in WebGL.** GL paint can't read CSS variables, so `resolveColor` reads the theme tokens from the DOM.
- **Race-safe data loading.** Each fetch effect has a `cancelled` flag, and "loading" is *derived* by comparing `detailsResult.id` to `selectedCinemaId` instead of being stored.
- **Geocoding is polite.** A client cooldown, a server-side 1 req/s throttle and an in-memory result cache respect Nominatim's usage policy.
- **Location honesty.** IP, search and GPS points are tracked as distinct `source` values and shown differently.

### 5.4 The notability score

For the carousel, each cinema gets, summed over its signature format tags:

```
score = Σ  desirability(tag) × (1 / number of cinemas that have the tag)
```

`desirability` is a hand-curated 1–10 weight (70mm = 10, ScreenX = 9, Dolby Cinema = 7 …) and the rarity term is computed from the live dataset. A 70mm cinema therefore beats a cinema that merely has Atmos, and the carousel never shows a hard-coded "featured" list.

### 5.5 Blog

Posts are MDX files in `content/blog/` with `title`, `slug`, `date`, `excerpt`, `heroImage` and `tags` frontmatter. They are read from disk at build time (`node:fs` + `gray-matter`), validated (a missing title or invalid date fails the build), compiled with `next-mdx-remote/rsc`, and statically generated via `generateStaticParams`. The index is paginated (12 per page). There is no CMS, because publishing is "write a file, git push". Four posts exist today (welcome post, 70mm comeback, arthouse tips and an unfinished IMAX stub).

---

## 6. Data model (Supabase / PostgreSQL + PostGIS)

| Table | Rows (approx.) | Contents |
|---|---|---|
| `cinemas` | 1,766 | Identity and address, lat/lng plus a PostGIS `location`, Google rating, ~13 format flags (`has_imax`, `has_70mm`, `has_35mm`, `has_dolby_atmos`, `has_dolby_cinema`, `has_4dx`, `has_dbox`, `has_screenx`, `has_laser_projection`, `has_imax3d`, `has_3d`, `HFR`…), venue flags (arthouse, open-air, drive-in, recliner, sofa), capacity, screen count, heritage status, Wikipedia blurb, `amenities` / `accessibility` JSONB, import metadata |
| `auditoriums` | 455 | Per-hall name, seats, projection types, sound systems |
| `cinema_images` | 736 | Photos with source, caption, primary flag |
| `cinema_opening_hours` | 2,018 | Structured weekly rows (not readable by the anon role) |
| `cinema_reviews` | 0 | Reserved; the UI hides the section while empty |
| `cinema_verification_log` | grows | One row per manually corrected attribute (service role only) |

`CLAUDE.md` is the source of truth for the column list. Types live in `src/types/cinema.ts`, with three shapes: `CinemaRow` (full table), `CinemaMapPin` (lightweight) and `CinemaDetails` (API response).

---

## 7. The data pipeline (`scripts/`, `data/`)

The most distinctive part of the project is that **the data is the product**, and it is assembled offline in stages.

1. **Seed from open data.** OSM / Geoapify cinema listings (`fetch-all-german-cinemas.ts`, loaded into Supabase by `seed-geojson.ts`) provide the base locations. Wikidata (`02-build-staging.ts`) adds inception dates, capacity and heritage status.
2. **Images.** Wikimedia Commons images, with artist and license metadata (`01-enrich-image-metadata.ts`, `match-wikidata-images.ts`), are synced to `cinema_images` (`03-sync-to-supabase.ts`). Wikipedia descriptions are backfilled separately.
3. **Google data.** Ratings, hours, amenities and accessibility are consolidated and matched to existing cinemas with confidence scoring. Uncertain matches go to `needs-review.json`, and new cinemas are only inserted when unambiguous (`consolidate-google-maps-data.ts`, `import-google-to-supabase.ts`). Imports are dry-run by default and idempotent.
4. **Website research pipeline** (`scripts/cinema-research/`, `npm run research:cinemas`). A crawler that visits each cinema's own website to find technical specs. It is deliberately *not* an LLM scraper:
   - analyses domains (many cinemas share a chain domain),
   - discovers relevant pages with a priority queue (keyword links, then nav links, then sitemap, then guessed paths),
   - fetches with plain HTTP, escalating to **Playwright** for JS-heavy pages and clicking open accordions and tabs, with an avoid-list for cookie, login and purchase controls,
   - extracts features with deterministic, German-aware text rules (word-boundary matching, proximity-windowed negation, idiom handling) and keeps full evidence as JSON and HTML snapshots so extraction is re-runnable offline,
   - enforces a `null` vs `false` discipline, so a failed fetch never counts as "feature absent".

   The `full-2026-09-21` run covered 753 cinemas and its import updated 644 of them (for example 68 Dolby Atmos, 93 laser, 160 screen counts), and created all 455 auditorium rows. The LLM layer in the original spec was never built.
5. **Manual verification** (below), because scraped flags are not fully trusted. Only ~10 rows carry an "IMAX" tag while 32 have `has_imax = true`.

89 unit tests cover the research pipeline (`npm run test:research`).

### Admin verification tool (local only)

`/admin/verify` shows one cinema at a time (ordered by Google rating count, or "suspicious first"), pre-fills toggles from the DB, supports number-key hotkeys, and logs every changed value to `cinema_verification_log`. `/admin/verify/stats` summarises how often the scraping was wrong. Suspicion heuristics include "IMAX but 12+ screens", "IMAX in a 1–2 screen house", "IMAX with under 100 Google ratings" and "70mm at an open-air venue". Access is gated by `localOnly.ts` (404 in production or for non-localhost hosts). It is **not** real auth, so it must never be deployed behind that check alone.

---

## 8. Project structure

```
kinokarte/
├── src/
│   ├── app/
│   │   ├── (map)/page.tsx          # map page
│   │   ├── (site)/                 # blog/, ueber, kontakt, impressum, datenschutz
│   │   ├── admin/verify/           # local-only verification tool
│   │   └── api/                    # cinemas/[id], cinemas/images, geocode
│   ├── components/{map,ui,blog,layout,legal}/
│   ├── hooks/                      # useMediaQuery, useElementHeight, useReferencePoint
│   ├── lib/                        # filterCinemas, notability, cityMatch, distance, mapBounds,
│   │   │                           # featureDescriptions, cinemaFeatures, blog, geolocation, …
│   │   ├── supabase/ api/ admin/
│   └── types/cinema.ts
├── content/blog/                   # MDX posts
├── scripts/                        # seed, enrichment, imports, cinema-research crawler (+ tests)
├── data/                           # source / intermediate JSON, research runs, import plans
├── supabase/migrations/            # SQL, applied manually
├── public/{map,images}/            # pin SVGs, fallback artwork, logos
└── CLAUDE.md · AGENTS.md · requirements.md · FUNCTION_MAP.md · cinema-research-*.md
```

Conventions: PascalCase component files, camelCase helpers, Tailwind only (no CSS modules), **German UI and content, English code and commits**.

---

## 9. PRD vs. reality

`requirements.md` is the original draft; the build diverged in several ways worth mentioning if the post tells the project's story.

| PRD says | Code does |
|---|---|
| Next.js 15 | Next.js 16.3 |
| Leaflet / react-leaflet, CartoDB Dark Matter tiles | MapLibre GL via react-map-gl, OpenFreeMap dark tiles (a Leaflet + `maplibre-gl-leaflet` version still sits commented out in `MapView.tsx`) |
| Bounding box SW [47.27, 5.86] / NE [55.05, 15.04] | Looser: `[1.0, 45.0, 17.0, 56.5]`, zoom 5–15 |
| `@next/mdx` | `next-mdx-remote` + `gray-matter` |
| Pins as custom SVG badges per capability | Done (IMAX / analog / standard, two sizes each) |
| Admin enrichment workflow | Done as the local-only verify tool plus the research pipeline |
| JSON-LD and OpenGraph for every blog post and cinema route | Only partial: blog posts set title, description and an OG image. There are no JSON-LD schemas, no per-cinema routes and no sitemap yet |
| Community suggestions | Contact page only |

---

## 10. Status, rough edges and ideas

Useful for an honest "what's next" section.

- **Still maturing:** the format flags (hence the verification tool), `screen_count` (null for ~72%), Wikipedia blurbs (~7%), `cinema_reviews` (empty), the unexplained `is_finished` column.
- **Content:** `content/blog/imax-kinos-deutschland.mdx` is a stub that duplicates the 70mm post's frontmatter and has no body. The navbar says "Kinolandkarte" while everything else says "Kinokarte". The README is still the create-next-app default.
- **Known code issues** (documented in `FUNCTION_MAP.md`): the carousel index isn't reset when its list changes, a second search within 1s silently no-ops, and there's dead Leaflet code (`cinemaIcon.ts`, the commented block in `MapView`).
- **Not built:** the LLM-assisted extraction and review phases of the research pipeline, showtimes, user contributions, per-cinema SEO pages.

---

## 11. Angles for a blog post

1. **"Why Google Maps can't find you a 70mm screening"** — the problem, the personas, a tour of the UI.
2. **"Building the data nobody has"** — the multi-source pipeline, plus the choice of deterministic extraction over LLM scraping and the `null` vs `false` rule.
3. **"A MapLibre map that stays fast with 1,750 pins"** — GPU symbol layers, feature-state hover, the shared `currentScope`, client-side filtering.
4. **"Trust, but verify"** — the scraped-flag error problem and the verification tool with suspicion heuristics and an audit log.
5. **"Ranking cinemas by rarity"** — the notability formula.
