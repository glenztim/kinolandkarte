-- Cinema verification admin tool: "this cinema's website has specific information
-- about its screens" (sizes, seats, technology per room...).
-- Run this yourself (Supabase dashboard -> SQL editor, or `supabase db push`).
-- It is idempotent: running it twice does no harm.
--
-- It is a pointer for the later auditorium work: cinemas where this is true are the
-- ones worth scraping/reading for per-screen data. Note that false means "no such
-- information was found OR this cinema hasn't been checked yet"; only trust it on
-- cinemas that have verified_at set.

alter table public.cinemas
  add column if not exists has_screen_details boolean not null default false;

comment on column public.cinemas.has_screen_details is
  'Website lists specific information per screen (set by hand in the admin verification tool; only meaningful where verified_at is set).';
