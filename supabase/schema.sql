-- =============================================================================
-- CivicLens — Supabase Postgres Schema, Public View, RPCs, RLS & Storage Guide
-- CBSE Class 9 Science Exhibition 2026-27 (Viksit Bharat Theme)
-- =============================================================================
-- Run this script inside the Supabase SQL Editor after creating your project.
-- Remember: if Supabase env vars are not set, CivicLens automatically runs in
-- Local Safe Mode using localStorage + seedData.ts with zero setup needed.

-- 1. Extensions
create extension if not exists pgcrypto;

-- 2. Main Table: civic_reports
create table if not exists public.civic_reports (
  id uuid primary key default gen_random_uuid(),
  tracking_id text not null unique check (tracking_id ~ '^CL-2026-[A-Z0-9]{4}$'),
  title text not null check (char_length(trim(title)) between 4 and 140),
  description text not null check (char_length(trim(description)) between 10 and 2000),
  category text not null check (category in (
    'Damaged Roads',
    'Sanitation & Garbage',
    'Drainage & Waterlogging',
    'Streetlights & Safety',
    'Water Supply',
    'Public Facilities'
  )),
  severity text not null check (severity in ('Low', 'Medium', 'High')),
  locality text not null check (char_length(trim(locality)) >= 3),
  city text not null,
  state text not null,

  -- PRIVATE coordinates (visible ONLY to authenticated Admin Moderators)
  exact_lat double precision not null check (exact_lat between -90 and 90),
  exact_lng double precision not null check (exact_lng between -180 and 180),

  -- PUBLIC coordinates (deterministically generalized ~150-250m)
  public_lat double precision not null check (public_lat between -90 and 90),
  public_lng double precision not null check (public_lng between -180 and 180),

  -- Photographic evidence (EXIF-stripped JPEG URL/data URL; MUST be null when REJECTED)
  image_data text,
  exif_stripped boolean not null default true,

  -- Verification & progress lifecycle
  status text not null default 'PENDING_VERIFICATION'
    check (status in ('PENDING_VERIFICATION', 'APPROVED', 'REJECTED')),
  public_progress text not null default 'Reported & Verified'
    check (public_progress in ('Reported & Verified', 'Community Highlighted', 'Marked Resolved')),

  -- Advisory-only automated pre-screening (NEVER auto-publishes)
  ai_screening jsonb not null default jsonb_build_object(
    'verdict', 'NEEDS_REVIEW',
    'confidence', 0.5,
    'flags', jsonb_build_array(),
    'summary', 'Awaiting human moderator review.',
    'mode', 'FALLBACK_HEURISTIC'
  ),

  rejection_reason text,
  upvotes integer not null default 0 check (upvotes >= 0),
  audit_log jsonb not null default '[]'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint rejected_requires_purged_image
    check (status <> 'REJECTED' or image_data is null)
);

create index if not exists idx_civic_reports_status on public.civic_reports (status, created_at desc);
create index if not exists idx_civic_reports_tracking on public.civic_reports (tracking_id);

-- 3. Auto-update updated_at trigger
create or replace function public.set_civic_reports_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_civic_reports_updated_at on public.civic_reports;
create trigger trg_civic_reports_updated_at
  before update on public.civic_reports
  for each row execute function public.set_civic_reports_updated_at();

-- 4. Strictly Sanitized Public View (OMITS exact_lat, exact_lng, ai_screening, audit_log)
create or replace view public.public_civic_reports as
select
  id,
  tracking_id,
  title,
  description,
  category,
  severity,
  locality,
  city,
  state,
  public_lat,
  public_lng,
  image_data,
  exif_stripped,
  status,
  public_progress,
  upvotes,
  created_at,
  updated_at
from public.civic_reports
where status = 'APPROVED';

-- 5. Safe RPC: Lookup single report by Tracking ID (no exact coords, no unapproved image)
create or replace function public.get_report_by_tracking_id(p_tracking_id text)
returns table (
  tracking_id text,
  title text,
  category text,
  severity text,
  locality text,
  city text,
  state text,
  status text,
  public_progress text,
  image_data text,
  exif_stripped boolean,
  rejection_reason text,
  upvotes integer,
  timeline jsonb,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    r.tracking_id,
    case when r.status = 'APPROVED' then r.title else r.category || ' report' end as title,
    r.category,
    r.severity,
    r.locality,
    r.city,
    r.state,
    r.status,
    r.public_progress,
    case when r.status = 'APPROVED' then r.image_data else null end as image_data,
    r.exif_stripped,
    case when r.status = 'REJECTED' then r.rejection_reason else null end as rejection_reason,
    r.upvotes,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'timestamp', elem->>'timestamp',
            'action', elem->>'action',
            'actor', elem->>'actor'
          )
        )
        from jsonb_array_elements(r.audit_log) as elem
      ),
      '[]'::jsonb
    ) as timeline,
    r.created_at,
    r.updated_at
  from public.civic_reports r
  where upper(r.tracking_id) = upper(trim(p_tracking_id))
  limit 1;
$$;

-- 6. Safe RPC: Increment "Also Affected / Confirm Issue" on APPROVED reports only
create or replace function public.confirm_civic_issue(p_report_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  update public.civic_reports
  set upvotes = upvotes + 1
  where id = p_report_id
    and status = 'APPROVED'
  returning upvotes into new_count;

  if new_count is null then
    raise exception 'Approved report not found';
  end if;

  return new_count;
end;
$$;

-- 6b. Safe RPC: Public integer count of pending submissions (no rows, no PII, no photos)
create or replace function public.get_pending_review_count()
returns integer
language sql
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.civic_reports
  where status = 'PENDING_VERIFICATION';
$$;

-- 7. Row Level Security (RLS)
alter table public.civic_reports enable row level security;

-- Citizens can submit ONLY unapproved, EXIF-stripped reports (anonymous, zero PII)
drop policy if exists "Allow anonymous pending report submission" on public.civic_reports;
create policy "Allow anonymous pending report submission"
  on public.civic_reports
  for insert
  to anon, authenticated
  with check (
    status = 'PENDING_VERIFICATION'
    and exif_stripped = true
    and upvotes = 0
  );

-- Authenticated Admin Moderators can read and moderate all reports
-- (Assign app_metadata.role = 'admin' in Supabase Auth Dashboard for admin accounts)
drop policy if exists "Admins can read all reports" on public.civic_reports;
create policy "Admins can read all reports"
  on public.civic_reports
  for select
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update reports" on public.civic_reports;
create policy "Admins can update reports"
  on public.civic_reports
  for update
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can delete reports" on public.civic_reports;
create policy "Admins can delete reports"
  on public.civic_reports
  for delete
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Grant schema & object access strictly to the sanitized view and safe RPCs
grant usage on schema public to anon, authenticated;
-- Revoke direct anonymous SELECT on the base table so exact_lat/exact_lng never leak
revoke select on public.civic_reports from anon;
-- Explicitly grant read access only to the sanitized view and safe RPCs
grant select on public.public_civic_reports to anon, authenticated;
grant execute on function public.get_report_by_tracking_id(text) to anon, authenticated;
grant execute on function public.confirm_civic_issue(uuid) to anon, authenticated;
grant execute on function public.get_pending_review_count() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7b. IMPORTANT NOTE: Admin Console Operations & RLS Parity
-- -----------------------------------------------------------------------------
-- `src/lib/store.ts` initializes Supabase with NEXT_PUBLIC_SUPABASE_ANON_KEY.
-- Under the strict production RLS policies above:
--   * Public reads (`public_civic_reports`), `get_pending_review_count()`,
--     `get_report_by_tracking_id()`, `confirm_civic_issue()`, and anonymous
--     `createReport()` inserts work directly with the anon/publishable key.
--   * Admin actions (`getAllReportsForAdmin`, `approveReport`,
--     `rejectAndPurgeReport`, `updatePublicProgress`) REQUIRE an authenticated
--     Supabase Auth user with `raw_app_meta_data = '{"role":"admin"}'`.
--   * If no Supabase Auth admin session is signed in, `store.ts` gracefully
--     catches the RLS error (no crash!) and falls back to Local Safe Mode so
--     the exhibition demo always stays responsive.
--   * `resetDemoData()` resets the browser's Local Safe Mode store only — it
--     intentionally never wipes live Cloud Postgres rows.
--
-- To grant a Supabase Auth user moderator access:
--   1. Supabase Dashboard -> Authentication -> Users -> Add user
--   2. SQL Editor:
--      update auth.users
--      set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
--      where email = 'moderator@your-school.edu.in';

-- -----------------------------------------------------------------------------
-- 8. Storage Bucket Setup: civic-evidence
-- -----------------------------------------------------------------------------
-- Option A (Dashboard — recommended):
--   1. Open Supabase Dashboard -> Storage -> New Bucket
--   2. Name: civic-evidence
--   3. Toggle "Public bucket": ON (only approved image URLs are returned to public UI;
--      unapproved objects are purged permanently upon rejection)
--   4. Set File size limit: 2 MB (Canvas-compressed EXIF-stripped JPEGs are ~80-250 KB)
--   5. Allowed MIME types: image/jpeg
--
-- Option B (SQL — run in SQL Editor):
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('civic-evidence', 'civic-evidence', true, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "Allow anonymous EXIF-stripped JPEG uploads" on storage.objects;
create policy "Allow anonymous EXIF-stripped JPEG uploads"
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'civic-evidence' and lower(storage.extension(name)) = 'jpg');

drop policy if exists "Allow public read of civic-evidence" on storage.objects;
create policy "Allow public read of civic-evidence"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'civic-evidence');

drop policy if exists "Allow admins to permanently delete rejected evidence" on storage.objects;
create policy "Allow admins to permanently delete rejected evidence"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'civic-evidence'
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
