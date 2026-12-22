-- =============================================================================
-- CivicLens — Hardened Supabase Postgres Schema, Public View, RPCs & Storage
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

  -- PRIVATE coordinates (visible ONLY to server-side service_role Admin API; NULL when REJECTED)
  exact_lat double precision check (exact_lat is null or exact_lat between -90 and 90),
  exact_lng double precision check (exact_lng is null or exact_lng between -180 and 180),

  -- PUBLIC coordinates (deterministically generalized ~90-160m inside ~200m circle)
  public_lat double precision not null check (public_lat between -90 and 90),
  public_lng double precision not null check (public_lng between -180 and 180),

  -- Photographic evidence (EXIF-stripped JPEG/PNG/WebP URL or data URL; NULL when REJECTED)
  image_data text check (
    image_data is null or (
      char_length(image_data) <= 2000000
      and (
        image_data ~ '^data:image/(jpeg|png|webp);base64,'
        or image_data ~ '^https://'
      )
    )
  ),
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
    check (status <> 'REJECTED' or image_data is null),
  constraint active_requires_exact_coords
    check (status = 'REJECTED' or (exact_lat is not null and exact_lng is not null))
);

create index if not exists idx_civic_reports_status on public.civic_reports (status, created_at desc);
create index if not exists idx_civic_reports_tracking on public.civic_reports (tracking_id);

-- 3. Auto-update updated_at trigger
create or replace function public.set_civic_reports_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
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
set search_path = public, pg_temp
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
set search_path = public, pg_temp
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
set search_path = public, pg_temp
as $$
  select count(*)::integer
  from public.civic_reports
  where status = 'PENDING_VERIFICATION';
$$;

-- 7. Strict Row Level Security (RLS)
alter table public.civic_reports enable row level security;

-- Revoke ALL direct read/write/delete privileges on raw base table from anon & authenticated
-- (Server-side Admin API routes use SUPABASE_SERVICE_ROLE_KEY behind signed httpOnly session cookie.)
revoke select, update, delete on public.civic_reports from anon, authenticated;

-- Citizens can submit ONLY unapproved, EXIF-stripped reports with valid coordinates
drop policy if exists "Allow anonymous pending report submission" on public.civic_reports;
create policy "Allow anonymous pending report submission"
  on public.civic_reports
  for insert
  to anon, authenticated
  with check (
    status = 'PENDING_VERIFICATION'
    and public_progress = 'Reported & Verified'
    and exif_stripped = true
    and upvotes = 0
    and rejection_reason is null
    and exact_lat between -90 and 90
    and exact_lng between -180 and 180
    and public_lat between -90 and 90
    and public_lng between -180 and 180
    and (
      image_data is null or (
        char_length(image_data) <= 2000000
        and image_data ~ '^data:image/(jpeg|png|webp);base64,'
      )
    )
  );

-- Remove legacy broad client-side policies if present
drop policy if exists "Admins can read all reports" on public.civic_reports;
drop policy if exists "Admins can update reports" on public.civic_reports;
drop policy if exists "Admins can delete reports" on public.civic_reports;

-- Grant access strictly to INSERT on base table (policy-restricted), sanitized view & safe RPCs
grant usage on schema public to anon, authenticated;
grant insert on public.civic_reports to anon, authenticated;
grant select on public.public_civic_reports to anon, authenticated;
grant execute on function public.get_report_by_tracking_id(text) to anon, authenticated;
grant execute on function public.confirm_civic_issue(uuid) to anon, authenticated;
grant execute on function public.get_pending_review_count() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7b. Architecture Note: Server-Side Admin API & Service Role Key
-- -----------------------------------------------------------------------------
--   * Browser callers using NEXT_PUBLIC_SUPABASE_ANON_KEY can ONLY:
--       1. Read sanitized approved rows via public.public_civic_reports
--       2. Read pending integer count via get_pending_review_count()
--       3. Look up minimal status via get_report_by_tracking_id()
--       4. Confirm approved issues via confirm_civic_issue()
--       5. Insert new PENDING_VERIFICATION EXIF-stripped submissions
--   * Admin moderation reads/approvals/rejections/progress updates execute
--     exclusively via Next.js server routes (/api/admin/reports*) after
--     verifying the signed httpOnly civiclens_admin_session cookie, using
--     server-only SUPABASE_SERVICE_ROLE_KEY (never exposed to browser code!).
--   * Without SUPABASE_SERVICE_ROLE_KEY, CivicLens seamlessly operates in
--     offline-safe Local Safe Mode after the server confirms the admin cookie.

-- -----------------------------------------------------------------------------
-- 8. Hardened Storage Bucket Setup: civic-evidence
-- -----------------------------------------------------------------------------
-- Explicitly allows ONLY raster images (jpeg/png/webp) up to 2 MB.
-- SVG uploads (image/svg+xml) are strictly disallowed to prevent stored XSS.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'civic-evidence',
  'civic-evidence',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Unapproved images are kept privately in civic_reports until human approval,
-- then uploaded exclusively by server-side service_role using random UUID keys.
drop policy if exists "Allow anonymous EXIF-stripped JPEG uploads" on storage.objects;
drop policy if exists "Allow anonymous EXIF-stripped raster uploads" on storage.objects;
create policy "Allow server-side approved raster uploads"
  on storage.objects for insert to service_role
  with check (
    bucket_id = 'civic-evidence'
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

drop policy if exists "Allow public read of civic-evidence" on storage.objects;
create policy "Allow public read of civic-evidence"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'civic-evidence');

drop policy if exists "Allow admins to permanently delete rejected evidence" on storage.objects;
create policy "Allow admins to permanently delete rejected evidence"
  on storage.objects for delete to service_role
  using (bucket_id = 'civic-evidence');
