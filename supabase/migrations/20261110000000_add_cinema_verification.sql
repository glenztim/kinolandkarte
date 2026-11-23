-- Cinema verification admin tool.
-- Run this yourself (Supabase dashboard -> SQL editor, or `supabase db push`).
-- It is idempotent: running it twice does no harm.

-- 1) Mark a cinema as manually checked.
alter table public.cinemas
  add column if not exists verified_at timestamptz,
  add column if not exists verified_notes text;

-- 2) Change log: one row per changed attribute (old value -> new value).
--    Values are jsonb so the same table works for booleans now and
--    numbers/text later.
create table if not exists public.cinema_verification_log (
  id          uuid primary key default gen_random_uuid(),
  cinema_id   uuid not null references public.cinemas (id) on delete cascade,
  field       text not null,   -- column name on cinemas, e.g. 'has_imax'
  old_value   jsonb,
  new_value   jsonb,
  changed_at  timestamptz not null default now()
);

create index if not exists cinema_verification_log_cinema_idx
  on public.cinema_verification_log (cinema_id);
create index if not exists cinema_verification_log_field_idx
  on public.cinema_verification_log (field);

-- 3) Lock the log down: RLS on, and no policies, so the public anon key
--    can neither read nor write it. The service role key bypasses RLS,
--    which is exactly what the admin tool uses.
alter table public.cinema_verification_log enable row level security;
