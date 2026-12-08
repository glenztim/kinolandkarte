-- Cinema photo pipeline: per-photo attribution, review status and storage key.
-- Run this yourself (Supabase dashboard -> SQL editor, or `supabase db push`).
-- It is idempotent: running it twice does no harm, and a second run never
-- touches the status of a row that was reviewed in the meantime.
--
-- Background (investigated 2026-12): cinema_images held two kinds of rows.
--   * 2026-08-31 (345 rows): upload.wikimedia.org URL, caption "Author (License)",
--     source = Commons file page. Written by scripts/03-sync-to-supabase.ts.
--   * 2026-09-15 (391 rows): Special:FilePath URL, caption NULL, source 'wikidata'.
--     Written by scripts/match-wikidata-images.ts, which never fetched metadata and
--     compared files by URL, so 341 of them are the same Commons file as an
--     existing row (the rest are 50 new files, some from unrelated items).
-- This migration:
--   1. adds the columns the download tool (scripts/commons-images/) fills in;
--   2. backfills file_title (decoded Commons file name) for every row;
--   3. merges rows that are the same file of the same cinema, keeping the
--      attributed one (needed before step 4 can succeed);
--   4. adds UNIQUE (cinema_id, file_title).
--
-- Status after this migration (the app does not look at it yet):
--   approved = the primary photo of the 08-31 import (baseline, still to be
--              re-validated by the tool, which may set it to 'rejected')
--   pending  = everything else (non-primary 08-31 rows, all wikidata rows)
--   rejected = set only by the tool / the review view.
--
-- Not changed on purpose: the old UNIQUE (cinema_id, url) stays (harmless), and
-- file_title stays nullable so a legacy writer that does not know the column
-- can still insert (such a row is not covered by the new constraint; the tool
-- always sets file_title).

begin;

-- 1) Columns ---------------------------------------------------------------

alter table public.cinema_images
  add column if not exists file_title       text,         -- Commons title without "File:", spaces not underscores, first letter upper-case
  add column if not exists author           text,         -- from Commons: Artist -> Attribution -> uploader if Credit says "Own work"; HTML stripped
  add column if not exists author_source    text,         -- artist | attribution | uploader (where `author` came from)
  add column if not exists author_override  text,         -- set by hand in the review view; never written by the tool. Shown author = coalesce(author_override, author)
  add column if not exists license          text,         -- LicenseShortName, e.g. 'CC BY-SA 4.0'
  add column if not exists license_url      text,
  add column if not exists source_url       text,         -- Commons file page (https://commons.wikimedia.org/wiki/File:...)
  add column if not exists status           text not null default 'pending',
  add column if not exists reject_reason    text,         -- why status = 'rejected'
  add column if not exists review_reason    text,         -- why a row waits for a human decision: 'very small', 'author unclear'
  add column if not exists low_res          boolean not null default false,  -- long side < 1000 px: show at natural size, never stretched
  add column if not exists reviewed_at      timestamptz,  -- set when a human approves/rejects in the review view; re-validation never overrides such a row
  add column if not exists width            integer,      -- of the stored large (1600 px) WebP variant
  add column if not exists height           integer,
  add column if not exists storage_key      text,         -- key in the ImageStore; the public URL is built from it
  add column if not exists blur_data_url    text,         -- ~16 px WebP as a data URL, for the blur-up placeholder
  add column if not exists wikidata_qid     text,         -- e.g. 'Q220069'
  add column if not exists wikidata_property text,        -- e.g. 'P18'
  add column if not exists fetched_at       timestamptz;  -- when metadata/files were last fetched from Commons

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'cinema_images_status_check'
      and conrelid = 'public.cinema_images'::regclass
  ) then
    alter table public.cinema_images
      add constraint cinema_images_status_check
      check (status in ('pending', 'approved', 'rejected'));
  end if;
end $$;

-- 2) Backfill ---------------------------------------------------------------
-- Same normalisation as the tool (scripts/lib/commonsTitle.ts): last path
-- segment (the original file name for /thumb/ URLs), query/fragment removed,
-- percent-decoded as UTF-8, underscores -> spaces, whitespace collapsed,
-- first letter upper-case (Commons titles are case-sensitive except for that).

create or replace function pg_temp.commons_title(u text)
returns text
language plpgsql
immutable
as $fn$
declare
  path text;
  seg  text;
  raw  bytea;
begin
  if u is null then
    return null;
  end if;

  path := split_part(split_part(u, '#', 1), '?', 1);

  -- .../thumb/a/ab/Name.jpg/600px-Name.jpg -> Name.jpg
  seg := (regexp_match(path, '/thumb/.*/([^/]+)/[^/]+$'))[1];
  if seg is null then
    seg := (regexp_match(path, '([^/]+)$'))[1];
  end if;
  if seg is null then
    return null;
  end if;

  -- percent-decode byte-wise, then read the bytes as UTF-8
  select string_agg(
           case when m.t[1] ~ '^%[0-9A-Fa-f]{2}$'
                then decode(substr(m.t[1], 2), 'hex')
                else convert_to(m.t[1], 'UTF8')
           end,
           ''::bytea order by m.n)
    into raw
    from regexp_matches(seg, '%[0-9A-Fa-f]{2}|[^%]+|%', 'g') with ordinality as m(t, n);

  begin
    seg := convert_from(raw, 'UTF8');
  exception when others then
    null; -- not valid UTF-8: keep the undecoded text
  end;

  seg := btrim(regexp_replace(replace(seg, '_', ' '), '\s+', ' ', 'g'));
  if seg = '' then
    return null;
  end if;

  return upper(left(seg, 1)) || substr(seg, 2);
end
$fn$;

-- Only rows without file_title: on a second run this is a no-op, so statuses
-- set later by the tool are never reset.
update public.cinema_images
set file_title = pg_temp.commons_title(url),
    source_url = case
                   when source ~ '^https://commons\.wikimedia\.org/wiki/File:' then source
                   else source_url
                 end,
    status     = case
                   when is_primary and source ~ '^https://commons\.wikimedia\.org/wiki/File:'
                     then 'approved'
                   else 'pending'
                 end
where file_title is null;

-- 3) Merge rows that are the same file of the same cinema -------------------
-- Keep the attributed row (caption present, then a Commons file page, then the
-- oldest). The kept row inherits is_primary / 'approved' if a removed row had it.

create temporary table cinema_image_dedup_plan on commit drop as
select
  id,
  cinema_id,
  file_title,
  row_number() over (
    partition by cinema_id, file_title
    order by (caption is not null) desc, (source_url is not null) desc, created_at, id
  ) as rn,
  bool_or(is_primary)         over (partition by cinema_id, file_title) as any_primary,
  bool_or(status = 'approved') over (partition by cinema_id, file_title) as any_approved
from public.cinema_images
where file_title is not null;

delete from public.cinema_images i
using cinema_image_dedup_plan p
where i.id = p.id and p.rn > 1;

update public.cinema_images i
set is_primary = i.is_primary or p.any_primary,
    status     = case when p.any_approved then 'approved' else i.status end
from cinema_image_dedup_plan p
where i.id = p.id
  and p.rn = 1
  and ((p.any_primary and not i.is_primary) or (p.any_approved and i.status <> 'approved'));

-- 4) One row per (cinema, file) -------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'cinema_images_cinema_id_file_title_key'
      and conrelid = 'public.cinema_images'::regclass
  ) then
    alter table public.cinema_images
      add constraint cinema_images_cinema_id_file_title_key unique (cinema_id, file_title);
  end if;
end $$;

comment on column public.cinema_images.file_title is
  'Commons file title without the "File:" prefix (spaces, first letter upper-case). Unique per cinema.';
comment on column public.cinema_images.author_override is
  'Manual author, set in the review view. The Commons re-fetch never touches it. Shown author = coalesce(author_override, author).';
comment on column public.cinema_images.low_res is
  'Long side under 1000 px. Never upscaled; the lightbox must show it at natural size.';
comment on column public.cinema_images.status is
  'pending | approved | rejected. Only approved rows may be shown.';
comment on column public.cinema_images.reviewed_at is
  'When a human approved or rejected this row. The tool never moves such a row back to pending.';
comment on column public.cinema_images.width is
  'Width of the stored 1600 px WebP variant (after orientation); the 800 px variant has the same aspect ratio.';
comment on column public.cinema_images.storage_key is
  'Key of the resized files in the ImageStore (local folder / Supabase Storage); the public URL is built from it.';

commit;

-- Sanity checks to run afterwards (expected values are from the data as of
-- 2026-12-04; a different count just means the table changed since):
--
--   select count(*) from cinema_images;                          -- 395 (736 - 341 merged duplicates)
--   select status, count(*) from cinema_images group by 1;       -- approved 322, pending 73, rejected 0
--   select count(*) from cinema_images where file_title is null; -- 0
--   select count(distinct cinema_id) from cinema_images where is_primary;  -- 350, one primary per cinema
