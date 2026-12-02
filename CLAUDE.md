@AGENTS.md

Kinokarte (Cinema Map Germany)

Interactive German cinema directory & format tracker (IMAX, 70mm, Dolby Atmos) built with Next.js 16, Supabase, MapLibre GL, and MDX.
Tech Layers

    Framework: Next.js 16.x (App Router)
    Language: TypeScript 5.x (strict mode)
    Styling: Tailwind CSS v4 + shadcn/ui components
    Map Library: MapLibre GL (react-map-gl) + OpenFreeMap tiles. Leaflet/react-leaflet were the original map stack and no longer render anything: only a commented-out legacy block in MapView.tsx, the unused cinemaIcon.ts, a type import in germanyBounds.ts, `.leaflet-*` rules in globals.css and the packages themselves remain (safe to remove)
    Database / Auth: Supabase (PostgreSQL + PostGIS for spatial queries). No end-user auth.
    Content / Blog: next-mdx-remote + gray-matter (local MDX files in content/blog)

Project Structure
Plaintext

├── public/                    # Static assets served at root /
│   └── images/                # App stock graphics & Cinema fallbacks
│       └── fallbacks/         # default-cinema.jpg, imax-cinema.jpg, 70mm-cinema.jpg, arthouse-cinema.jpg
├── src/
│   ├── app/                   # Main map canvas layout & side-panel route
│   │   ├── (map)/             # Map page
│   │   ├── (site)/            # Static pages: blog/, ueber, kontakt, impressum, datenschutz
│   │   ├── api/               # Route handlers: cinemas/[id], cinemas/images, geocode
│   │   └── admin/verify/      # Local-only cinema verification tool (see below)
│   ├── components/
│   │   ├── map/               # Map canvas, markers, list/detail panels, filters
│   │   ├── ui/                # Custom & shadcn UI primitives
│   │   ├── blog/              # MDX components, post cards
│   │   └── layout/, legal/    # Navbar, footer, legal text
│   ├── hooks/                 # useMediaQuery, useReferencePoint, ...
│   ├── lib/
│   │   ├── supabase/server.ts # Server client (service role if set, else anon)
│   │   ├── admin/             # Admin tool logic (server-only service-role client, queue, logging)
│   │   ├── api/               # Client-side fetch helpers for the route handlers
│   │   └── utils.ts           # Utility classes & helper functions
│   └── types/cinema.ts        # CinemaRow (full table), CinemaDetails/CinemaMapPin (API shapes), ...
├── content/
│   └── blog/                  # MDX blog articles (.mdx)
├── scripts/                   # Offline data pipeline (seed, Google import, enrichment)
├── data/                      # Source/intermediate data files for those scripts
└── supabase/migrations/       # SQL migrations. Run manually; nothing applies them automatically

Important Commands
Bash

npm run dev          # Start local development server
npm run build        # Production build check
npm run lint         # Run ESLint validation
npm run typecheck    # Run strict TypeScript compiler check
npm run research:cinemas  # Cinema research pipeline CLI (scripts/cinema-research)
npm run test:research     # Tests for that pipeline

Core Architectural Rules

    Client vs Server Components: Keep the root page as a Server Component. Isolating map interactions and filter toggles into dedicated client components ("use client") keeps server rendering fast.

    Supabase Boundaries: Do not expose SUPABASE_SERVICE_ROLE_KEY to client components (it lives in .env without a NEXT_PUBLIC_ prefix). Use public anon keys for read-only map fetching. There is no Supabase Auth: the admin tool is protected by being local-only (src/lib/admin/localOnly.ts: 404 in production and for non-localhost hosts), so never deploy anything under /admin that relies on that without adding real auth.

    Single Source of Truth: Cinema geometry (latitude, longitude, plus PostGIS location) and the format flags (has_70mm, has_imax, ...) live in the top-level cinemas table. Auditorium specs live in the relational auditoriums table.

Database Schema (verified against the live DB, 2026-11-10)

    Column names are snake_case. Full row type: CinemaRow in src/types/cinema.ts.

    cinemas (~1,766 rows)
        Identity/address: id (uuid), osm_id, name, slug, street, housenumber, postcode, city, neighborhood, website, phone, languages (text[]), tags (text[]), metadata (jsonb: Google match info, see CinemaMetadata)
        Location: latitude, longitude, location (PostGIS geography Point 4326)
        Google: google_rating, google_user_ratings_total (null for ~30% of rows)
        Format flags (boolean, default false): has_imax, has_imax3d, has_70mm, has_35mm, has_dolby_atmos, has_dolby_cinema, has_4dx, has_dbox, has_screenx, has_laser_projection, HFR (upper-case column name!)
        Other: has_3d (enum standard_3d_brand: '3D' | 'RealD_3D' | 'XpanD_3D' | 'MasterImage_3D' | 'Dolby_3D', null = no 3D), is_arthouse, is_open_air, is_drive_in, has_recliner, has_sofa, is_finished (set true by scripts/import-cinema-research-to-supabase.ts for every cinema it wrote to), screen_count (null for ~72%), total_capacity, inception, heritage_status, wikipedia_entry, wikipedia_description, opening_hours (JSON as text), amenities (jsonb), accessibility (jsonb), created_at, updated_at
        Verification (added by supabase/migrations/20261110000000_add_cinema_verification.sql): verified_at, verified_notes
        has_screen_details (boolean, added by supabase/migrations/20261129000000_add_cinema_screen_details_flag.sql): the cinema's website lists specific info per screen; set by hand in the admin tool, only meaningful where verified_at is set
    auditoriums (~455 rows): id, cinema_id, name, seats, projection_types (text[]), sound_system (text[]), tags (text[]), created_at
    cinema_images (~736 rows): id, cinema_id, url, caption, source, is_primary, created_at
    cinema_opening_hours (~2,018 rows): id, cinema_id, day_of_week (0 = Monday), opens_at, closes_at, is_closed, is_twenty_four_hours, is_open_ended, raw_text, created_at. Not readable by the anon role.
    cinema_reviews (empty): id, cinema_id, author_name, rating, title, content, is_verified_cinephile, created_at
    cinema_verification_log (added by the same migration): id, cinema_id, field, old_value, new_value (jsonb), changed_at. One row per corrected attribute; RLS on with no policies, so only the service role can touch it.

    Data caveats: the scraped format flags are not fully trusted (that is why the verification tool exists). Only ~10 rows have an "IMAX" tag but 32 have has_imax = true.

Admin Verification Tool (local only)

    Start with: npx next dev -H 127.0.0.1, then open http://localhost:3000/admin/verify
    Shows one cinema at a time, ordered by Google rating count (or suspicious-first), pre-filled from the DB: yes/no toggles (format flags incl. HFR, plus is_arthouse and "site has screen details"), the number of screens (screen_count), the 3D brand (has_3d), the screening languages (languages, multi-select: DF, OV, OmU, OmeU, UkrF) and the free-form tags column (e.g. chain formats like "iSense"). Every changed value is logged to cinema_verification_log; /admin/verify/stats summarises how much the scraping got wrong.
    Filters (all in the URL, parsed by parseFilters in src/lib/admin/urls.ts, applied server-side on the in-memory cinema list): city, order, status (default unreviewed), "Has" chips (has=has_70mm,..., match=all|any), tag (repeatable, AND). Quick-tag chips under the Tags input = most used tags in the DB (Shift+1..9); PINNED_QUICK_TAGS in verifyFields.ts keeps tags there permanently. "/" focuses the tag filter.
    Navigation: Back button / key B goes to the cinema you just left (trail kept in sessionStorage, src/app/admin/verify/trail.ts); /admin/verify?cinema=<id> opens exactly that cinema, even if already reviewed (the stats page links to it).
    Code: src/lib/admin/ (logic, server-only) and src/app/admin/verify/ (pages). The verifiable toggles are listed in src/lib/admin/verifyFields.ts; the "suspicious" heuristics in src/lib/admin/suspicion.ts.
    Needs SUPABASE_SERVICE_ROLE_KEY in .env. Next to the toggles it shows what the cinema-research pipeline found (src/lib/admin/research.ts reads data/cinema-research/runs/<RESEARCH_RUN_ID>/sanitized.json and data/import/cinema_research_import_plan.json; both optional).
    WARNING: scripts/import-cinema-research-to-supabase.ts --execute does not know about verified_at and would overwrite manually verified values. Do not re-run it until it skips verified cinemas. See cinema-research-progress.md.

Code & Formatting Standards

    Component File Naming: PascalCase for React files (CinemaDrawer.tsx).

    Utility Naming: camelCase for helper modules (parseOverpassData.ts).

    CSS Strategy: Tailwind CSS exclusively. Avoid standalone .module.css files.

    Language: German content (UI text, blog posts, cinema descriptions), English codebase (variables, comments, commit messages).

Common Mistakes to Avoid

    DON'T: Re-invent UI primitives if a matching component exists inside components/ui/.

    DON'T: Store unoptimized image files in /public. Use WebP or Next.js <Image/> optimization.

    ALWAYS: Validate database responses using strict TypeScript interfaces (types/cinema.ts).

    ALWAYS: Run npm run typecheck before pushing code changes.
