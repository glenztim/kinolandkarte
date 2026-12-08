-- cinema_images: the public (anon) and logged-in roles may only SEE approved photos.
-- Run it yourself (SQL editor or `supabase db push`). Idempotent.
--
-- Why: rows with status 'pending' / 'rejected' hold photos that nobody approved
-- (wrong building, unclear author, ...) plus review notes. The app filters on
-- status = 'approved' itself, but a direct request to the REST API with the
-- public anon key would otherwise return everything.
--
-- What is NOT affected (they use the service role key, which bypasses RLS):
--   * the admin tools (src/lib/admin/supabaseAdmin.ts),
--   * the import / image scripts (scripts/commons-images, ...),
--   * (the public API routes /api/cinemas/* used to be on this list; they now use the
--     anon key only, so THIS policy is what they rely on. They also filter on
--     status = 'approved' in code.)
--
-- Careful: enabling RLS WITHOUT a select policy hides every row from anon, and
-- the app (without a service role key) would show no photos. The policy below
-- is created in the same transaction for that reason.

begin;

alter table public.cinema_images enable row level security;

-- Read access: approved rows only.
drop policy if exists "cinema_images: public read approved" on public.cinema_images;
create policy "cinema_images: public read approved"
  on public.cinema_images
  for select
  to anon, authenticated
  using (status = 'approved');

-- No insert / update / delete policy exists for anon or authenticated, so they
-- cannot write. Take the table privileges away as well (defence in depth:
-- Supabase grants them by default, RLS is then the only thing in the way).
revoke insert, update, delete, truncate on public.cinema_images from anon, authenticated;

commit;

-- Checks to run afterwards (SQL editor):
--
--   select relrowsecurity, relforcerowsecurity
--     from pg_class where oid = 'public.cinema_images'::regclass;      -- t, f
--   select policyname, cmd, roles, qual
--     from pg_policies where tablename = 'cinema_images';              -- only the policy above
--   -- an older permissive policy (e.g. "allow all" with using (true)) would still
--   -- let anon see everything: policies are OR-ed. Drop any other select policy:
--   --   drop policy "<its name>" on public.cinema_images;
--
--   set local role anon;
--   select status, count(*) from public.cinema_images group by 1;      -- approved only
--   reset role;
--
-- Not done on purpose: hiding single columns (author_override, reviewed_at,
-- wikidata_qid, review_reason, ...) from anon. Approved rows expose them, which
-- is harmless today. Column privileges would break `select *` for anyone using
-- the anon key; revisit if the review notes ever become sensitive.
