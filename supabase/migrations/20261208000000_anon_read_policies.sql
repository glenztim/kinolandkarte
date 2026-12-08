-- Anon read policies, so the LIVE site works WITHOUT the service-role key.
-- NOT applied automatically: run it yourself (SQL editor or `supabase db push`). Idempotent.
--
-- Background: the public API routes (src/lib/supabase/server.ts) used the service
-- role when SUPABASE_SERVICE_ROLE_KEY was set, which bypasses RLS. They now use the
-- anon key only, so every table the public site reads must be readable by anon.
-- Probed against the live DB on 2026-12-07 with the anon key (rows anon can see / rows in table):
--
--   table                      read by the public site?                     anon today        this file
--   -------------------------  -------------------------------------------  ----------------  -----------------------------
--   cinemas                    yes: map pins (browser), /api/cinemas/[id]    1765 / 1765  ok   policy added (idempotent)
--   auditoriums                yes: embedded in /api/cinemas/[id]             455 /  455  ok   policy added (idempotent)
--   cinema_images              yes: embedded in /api/cinemas/*, approved only 319 /  395  ok   unchanged, see 20261207...
--   cinema_opening_hours       yes: embedded in /api/cinemas/[id]               0 / 2018  BAD  policy added  <-- the fix
--   cinema_reviews             no (the route returns reviews: [])               0 /    0       no policy, RLS on
--   cinema_verification_log    no (admin tool only)                             0 /  345  ok   no policy, RLS on
--
-- Without the policy on cinema_opening_hours the opening hours would silently vanish
-- from the detail panel: PostgREST returns an empty embedded array, not an error.
--
-- Writes: no insert/update/delete policy is created for anon/authenticated, and the
-- table privileges are revoked as well (defence in depth: Supabase grants them by
-- default). All scripts and the admin tool use the service role, which bypasses both.
--
-- Run the cinema_images migration (20261207000000_...) too if you have not already.

begin;

-- cinemas ---------------------------------------------------------------------------
alter table public.cinemas enable row level security;
drop policy if exists "cinemas: public read" on public.cinemas;
create policy "cinemas: public read"
  on public.cinemas for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.cinemas from anon, authenticated;

-- auditoriums -----------------------------------------------------------------------
alter table public.auditoriums enable row level security;
drop policy if exists "auditoriums: public read" on public.auditoriums;
create policy "auditoriums: public read"
  on public.auditoriums for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.auditoriums from anon, authenticated;

-- cinema_opening_hours --------------------------------------------------------------
alter table public.cinema_opening_hours enable row level security;
drop policy if exists "cinema_opening_hours: public read" on public.cinema_opening_hours;
create policy "cinema_opening_hours: public read"
  on public.cinema_opening_hours for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.cinema_opening_hours from anon, authenticated;

-- Admin-only / unused tables: RLS on and deliberately NO policy = invisible to anon. ---
alter table public.cinema_verification_log enable row level security;  -- already on (20261110...)
alter table public.cinema_reviews enable row level security;
revoke all on public.cinema_verification_log from anon, authenticated;
revoke all on public.cinema_reviews from anon, authenticated;

commit;

-- Checks to run afterwards (SQL editor):
--
--   select c.relname, c.relrowsecurity
--     from pg_class c join pg_namespace n on n.oid = c.relnamespace
--    where n.nspname = 'public'
--      and c.relname in ('cinemas','auditoriums','cinema_images','cinema_opening_hours',
--                        'cinema_reviews','cinema_verification_log');           -- all true
--   select tablename, policyname, cmd, roles, qual
--     from pg_policies where schemaname = 'public' order by tablename;
--   -- policies are OR-ed: an older permissive policy (e.g. "allow all" for insert/update)
--   -- would still apply. Drop any policy that is not listed in this file.
--
--   set local role anon;
--   select count(*) from public.cinemas;                  -- 1765
--   select count(*) from public.cinema_opening_hours;     -- 2018
--   select count(*) from public.cinema_verification_log;  -- permission denied (expected)
--   reset role;
--
-- Not done on purpose: hiding single columns from anon (cinemas.verified_notes,
-- cinemas.metadata with Google match info, cinema_images.review_reason, ...).
-- The map reads cinemas with an explicit column list, but a direct REST call with the
-- public anon key can ask for every column. That is harmless today; if it ever stops
-- being harmless, move those columns to an admin-only table or use column privileges.
