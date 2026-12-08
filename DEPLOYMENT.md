# Deployment checklist (Vercel)

The live site is public-read-only: anon Supabase key, no admin tools, no service-role key.

## Before every deploy

1. `npm run typecheck` and `npm run test:admin` (fails if an admin route lacks the guard).
2. `npm run verify:deploy`: builds like Vercel (`VERCEL=1`, no service key), checks that public pages
   and `/api/cinemas/*` work, every `/admin` and `/api/admin` URL is 404, and the client bundle holds
   no service key / admin code. It then rebuilds normally so `next start` works locally afterwards.
   If it complains about `.next/dev/types`, delete that folder (stale output of `next dev`).
3. Run `supabase/migrations/20261208000000_anon_read_policies.sql` (and `20261207...` if not yet) once, by hand.
   Without it the opening hours vanish from the detail panel (`cinema_opening_hours` is invisible to anon).

## Environment variables on Vercel

| Variable | Set on Vercel? | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | **yes** (Production + Preview) | public, inlined into the client bundle at build time |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **yes** (Production + Preview) | public by design; the anon policies are what protect the data |
| `NEXT_PUBLIC_R2_URL` | **yes** (Production + Preview) | base URL of the photo bucket; without it photos fall back to category pictures |
| `SUPABASE_SERVICE_ROLE_KEY` | **NO, never** | bypasses RLS. Not needed by the site; if it is there, remove it |
| `ADMIN_ENABLED` | **NO, never** | local `.env` only. Even if set, `VERCEL` being set keeps the tools off |
| `GEOAPIFY_API_KEY`, `COMMONS_CONTACT`, `RESEARCH_RUN_ID` | no | used only by offline scripts / local admin tool |

`VERCEL` is set by Vercel itself. Do not define it yourself, and never add it locally except to test.

Check in Vercel: Project > Settings > Environment Variables, look at all three environments
(Production, Preview, Development) and remove any `SUPABASE_SERVICE_ROLE_KEY` / `ADMIN_ENABLED`. Note that `NEXT_PUBLIC_*` values are
baked in at build time: after changing one, redeploy.

## Local `.env` (your machine only)

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
NEXT_PUBLIC_R2_URL=...
SUPABASE_SERVICE_ROLE_KEY=...   # admin tools + scripts
ADMIN_ENABLED=true              # switches the admin tools on (localhost only)
```

## After the deploy

- `https://<site>/admin/verify`, `/admin/verify/stats`, `/api/admin/x` all answer 404.
- Open a cinema on the map: details, auditoriums, opening hours and photo load.
