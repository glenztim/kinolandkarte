Product Requirement Document (PRD): Kinokarte

Product Name: Kinokarte

Version: 1.0 (MVP)

Status: Draft

Target Market: Germany (Phase 1)
1. Executive Summary & Vision

Kinokarte is an interactive web application designed for film enthusiasts to locate cinemas across Germany based on specific technical projection and sound capabilities (e.g., true 70mm, 35mm, dual-laser IMAX, Dolby Atmos).

Standard mapping applications fail to distinguish high-end screening formats from standard digital multiplex rooms. Kinokarte solves this by indexing venue capacities and auditorium specifications, serving as a comprehensive directory and content platform for moviegoers.
2. Target Persona & Use Cases

    The Cinephile / Format Enthusiast: Wants to travel to watch event cinema (e.g., Oppenheimer or The Odyssey) specifically on 70mm or dual-laser IMAX screens.

    The Local Moviegoer: Wants to discover independent or arthouse Kiez-Kinos in their immediate region that offer non-dubbed screenings (OV / OmU).

    The Community Contributor: Wants to suggest or correct hardware specs for their local theater.

3. Product Scope & Functional Requirements
3.1 Interactive Map Shell

    Map Renderer: Full-screen responsive map using Leaflet with dark-mode vector raster tiles (CartoDB Dark Matter style).

    Geographic Restraint: Locked bounding box restricting panning/zooming strictly around Germany (SW: [47.27, 5.86], NE: [55.05, 15.04]).

    Custom Pins: Visual distinction on map markers based on primary capabilities (e.g., custom SVG badges for 70mm vs. IMAX vs. Arthouse).

3.2 Floating Sidebar Panel

    Default State (Search & Filter):

        Search bar for city or cinema name queries.

        Fast filter tags: [70mm], [35mm], [IMAX], [Dolby Atmos], [Arthouse].

        Scrollable list of cinemas visible within the current viewport.

    Selected State (Cinema Detail View):

        Venue header: Name, City, Full Address, Official Website Link.

        Feature Badges: High-contrast capability tags.

        Auditorium Breakdown: Multi-screen breakdown displaying seat counts, projection systems, and audio setups per hall.

3.3 Data Pipeline & Seeding

    OSM Ingestion: Node-based script leveraging the Overpass API to query all amenity=cinema nodes in Germany.

    Enrichment Interface: Admin workflow to manually flag special projection capabilities (70mm, Laser, IMAX GT) into Supabase PostgreSQL.

3.4 Blog Engine (SEO Focus)

    Blog Index Page (/blog): Search bar, tag filtering (Newest, Oldest, Featured), and category badges.

    Post Reader (/blog/[slug]): Static pre-rendering (SSG) powered by local MDX files.

    Rich Media: Custom MDX components rendering high-performance images via Next.js <Image/>.

4. Technical Architecture & Stack

    Frontend: Next.js 15 (App Router, TypeScript strict mode)

    Styling: Tailwind CSS v4 + shadcn/ui primitives

    Map Canvas: react-leaflet dynamically loaded without SSR

    Database & BaaS: Supabase (PostgreSQL with PostGIS extensions)

    CMS / Content: Local MDX (@next/mdx)

5. Non-Functional Requirements & Security

    SEO: Dynamic OpenGraph tags, Twitter cards, and structured JSON-LD schemas generated for every blog article and individual cinema route.

    Performance: Initial map paint in <1.5s; map tile fetching optimized through open CDN limits.

    Security & Access Control: Public anon keys restricted to read operations; write access to cinema tables secured behind Supabase Row Level Security (RLS) and environment secrets.

6. Out of Scope for MVP (Phase 2 Roadmap)

    Live ticketing API integrations or showtime schedules.

    Full-fledged user profile registration and community review forums (replaced by binary enthusiast recommendations in v1).

    Mobile app builds (iOS/Android) — site will rely on responsive web design for mobile browsers.