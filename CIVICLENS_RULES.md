# CivicLens — Engineering Rules & Architecture Specification

> **Single Source of Truth:** Every prompt, code edit, and PR in this workspace MUST follow this document strictly. Read it before touching application code. Any deviation requires explicit user approval.

**Project:** CivicLens — Citizen-centric civic awareness, issue reporting, and transparency MVP
**Context:** CBSE Class 9 Science Exhibition 2026–27 (*STEM for Science, Technology, and Innovation for a Sustainable and Viksit Bharat*)
**Core Product Triad:** **Evidence + Location + Community Awareness**

---

## 1. Tech Stack & Vercel Safety

- **Framework:** Next.js 15+ (App Router), TypeScript (`"strict": true`), Tailwind CSS, Lucide React (`lucide-react`).
- **Maps:** MapLibre GL JS (`maplibre-gl`) with free, zero-API-key **OpenFreeMap** vector styles (`liberty` & `dark`, fallback `fiord`) and **Esri World Imagery** + **Esri World Boundaries and Places** transparent labels for Satellite view.
  - Copy `maplibre-gl-worker.mjs` and `maplibre-gl-shared.mjs` into `public/maplibre/` via `scripts/copy-maplibre-worker.mjs` and load MapLibre exclusively through `src/lib/loadMapLibre.ts` (sets `setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')` before any map is created).
  - Load MapLibre **client-side only**: use `next/dynamic(..., { ssr: false })` or dynamic `import('maplibre-gl')` inside `useEffect`.
  - Import `maplibre-gl/dist/maplibre-gl.css` only in client map components.
  - Remember MapLibre strictly uses **`[lng, lat]`** coordinate order everywhere (markers, `flyTo`, `fitBounds`, GeoJSON circles, click handlers).
  - Render markers with inline SVG DOM elements matching the CivicLens status palette (avoid default raster icon asset paths).
  - Re-attach custom GeoJSON privacy layers inside `map.on('style.load', ...)` whenever styles change.
  - Clean up maps in the `useEffect` teardown (`map.remove()`) and guard against React Strict Mode double-initialization on the container element.
  - Use zero paid/billing-gated map APIs (no Google Maps, no Mapbox billing keys).
- **SSR & Hydration Safety (Zero Broken Builds):**
  - Keep `window`, `document`, `navigator`, and `localStorage` strictly inside `useEffect`, event handlers, or functions guarded by `typeof window !== 'undefined'`.
  - Use deterministic initial render states so server HTML matches first client paint; hydrate `localStorage`-backed state and status pills after mount.
- **Image Rendering Safety:**
  - Render user-uploaded, base64/data-URL, and Supabase Storage photos using standard `<img>` tags with explicit aspect/height containers and CSS `object-cover` / `object-contain` + `loading="lazy"`.
  - Reserve `next/image` strictly for bundled local static assets (if used at all) — never point `next/image` at unconfigured external domains.
- **Build & Deployment Hygiene:**
  - Keep all server routes stateless and serverless-compatible (no local filesystem writes at runtime).
  - Never expose server-only secrets with the `NEXT_PUBLIC_` prefix.

---

## 2. Dual-Mode Zero-Fail Data Architecture

The exhibition app MUST work cleanly on reliable cloud Wi-Fi, flaky school Wi-Fi, or fully offline.

### 2.1 Mode Detection & Timeout Contract

- **Cloud Mode (`cloud`):** Active when both `NEXT_PUBLIC_SUPABASE_URL` (valid `https://` URL) and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured in `.env.local` and reachable.
- **Exhibition Safe Mode (`local`):** Activated automatically when:
  1. Either Supabase env var is missing or blank, **OR**
  2. Any Supabase query, RPC, or storage operation fails or exceeds the **3,500 ms** timeout (`AbortController` / `Promise.race`).
- All data access flows through a single repository facade (`src/lib/repository/index.ts`). Components MUST NOT import `@supabase/supabase-js` or read `localStorage` directly.

### 2.2 Local Safe Mode Store

- Backed by versioned `localStorage` key (e.g., `civiclens_reports_v1`, `civiclens_upvotes_v1`).
- Pre-seeded on first client load with realistic Indian civic reports spanning multiple cities/localities (e.g., potholes, broken streetlights, garbage dumping, waterlogging, open drains, park/public toilet maintenance) and all statuses (`approved`, `in_progress`, `resolved`, `pending_review`, `rejected`).
- Seed images use lightweight, self-contained local assets under `public/seed/` (or inline SVG data URLs) so cards always render offline with zero broken requests.
- Wrap all `localStorage` writes in `try/catch`; handle `QuotaExceededError` gracefully by compressing stored images further or surfacing a non-crashing inline notice.

### 2.3 Failure Isolation & Status Indicator

- Unhandled runtime errors MUST never crash the page: provide route-level `src/app/error.tsx`, `src/app/global-error.tsx`, and typed repository responses (`{ data, error, mode }`).
- Persist the active data mode (`'cloud' | 'local'`) in a shared client context (`src/components/providers/DataModeProvider.tsx`).
- Display a subtle, persistent status pill in the global footer:
  - Trust Teal dot + **`Cloud Sync Active`** when operating against Supabase.
  - Warm Amber dot + **`Local Safe Mode`** when operating on the `localStorage` fallback.
- Provide a subtle retry trigger (re-check cloud connectivity) only when env vars are present and the app dropped into fallback due to network failure.

---

## 3. Core Privacy & Verification Principles (Non-Negotiable)

Every feature reinforces **Evidence + Location + Community Awareness** with privacy by design.

### 3.1 Zero-Identity Citizen Reporting
- Citizens submit reports, view the public feed/map, confirm awareness ("Verify / Support"), and track their report via `tracking_id` **without creating an account or entering PII**.
- Collect zero personal identifiers on `/report` (no name, email, phone number, government ID, or IP logging in app tables).

### 3.2 Mandatory Client-Side EXIF Stripping
- Every uploaded photo MUST pass through `src/lib/privacy/stripExif.ts` on the client **before** leaving the browser or entering `localStorage`:
  1. Validate file MIME type (`image/jpeg`, `image/png`, `image/webp`) and max raw file size (e.g., `10 MB`).
  2. Decode onto an off-screen HTML5 `<canvas>` (using `createImageBitmap` with `imageOrientation: 'from-image'` when supported, falling back to `<img>` decode so mobile portrait orientation is preserved).
  3. Downscale proportionally to max dimension `1280px` (to keep uploads fast and `localStorage` quota safe).
  4. Re-encode cleanly via `canvas.toBlob('image/jpeg', 0.8)` (or `0.72` in Local Safe Mode), destroying all EXIF, GPS, camera model, maker notes, and timestamp metadata.
  5. Mark `exif_stripped: true` on the report record.
- Never upload, serialize, or persist the original raw `File` or `Blob`.

### 3.3 Deterministic Coordinate Fuzzing (Private vs. Public Split)
- Citizens pick a pin on the map (or optionally use browser geolocation inside a click handler — never auto-prompt on load).
- Exact coordinates are stored strictly in private fields: **`exact_lat`**, **`exact_lng`**.
- Public coordinates are computed once via `src/lib/privacy/fuzzCoordinates.ts` and stored as **`public_lat`**, **`public_lng`**:
  - Offset distance **150 m to 250 m** derived deterministically from a hash of the report's `id` / `tracking_id` so:
    - Pins remain stable across page reloads (no jitter).
    - Exact home/shop addresses are never revealed publicly.
    - Repeated requests cannot average out the noise.
  - Formula:
    ```text
    u1, u2 ∈ [0, 1)  ← deterministic hash(seed)
    angle = u1 × 2π
    radius_m = 150 + u2 × 100
    public_lat = exact_lat + (radius_m × cos(angle)) / 111320
    public_lng = exact_lng + (radius_m × sin(angle)) / (111320 × cos(exact_lat × π / 180))
    ```
    Round `public_lat`/`public_lng` to 5 decimal places.
- Pair fuzzed coordinates with a human-readable `locality` label (e.g., *"Indiranagar 12th Main Area, Bengaluru"*).
- **Strict Projection Boundary:**
  - Public routes, public components, public maps, and public queries/views receive **only** `PublicCivicReport` (omits `exact_lat`, `exact_lng`, `admin_notes`, and `image_storage_path`).
  - Only the Admin Verification Console receives `exact_lat` and `exact_lng`.
  - In Supabase Cloud Mode, enforce this with a SQL view (`public_civic_reports`) and Row-Level Security (RLS) so `anon` callers can never query `exact_lat`, `exact_lng`, or unapproved rows.

### 3.4 Human-in-the-Loop Publishing Gate
- Every newly submitted report starts with `status = 'pending_review'`.
- Public feeds, maps, and statistics display **only** admin-approved statuses: `'approved'`, `'in_progress'`, `'resolved'`.
- Unapproved (`pending_review`) and rejected (`rejected`) reports appear exclusively inside `/admin` (or individually via exact `tracking_id` lookup on `/track`, returning minimal status fields only).

### 3.5 Assistive AI Screening (Never Auto-Publishes)
- Fields stored on every report:
  - `ai_screening_status`: `'not_screened' | 'clear' | 'flagged_blur' | 'flagged_irrelevant' | 'flagged_spam' | 'flagged_suspicious'`
  - `ai_confidence`: `number | null` (normalized `0.0` to `1.0`)
  - `ai_notes`: `string | null` (plain-English explanation, e.g., *"Low edge sharpness detected — possible motion blur. Human check required."*)
- Screening runs client-side (zero-cost deterministic image heuristics: Laplacian/edge-variance blur score, brightness/contrast sanity, resolution/aspect ratio, blank/solid-color spam check, and text-spam rules) with an optional server-side vision API adapter if explicitly configured via env vars.
- AI screening is **advisory only**: it highlights warnings and confidence in the Admin Verification Console, and MUST NEVER auto-approve, auto-publish, or auto-reject a report. Present results honestly as automated pre-screening (never fabricate claims of certainty or AI magic).

### 3.6 Permanent Evidence Deletion on Rejection
- When an Admin rejects a report (requiring a concise `rejection_reason`):
  1. **Cloud Mode:** Permanently delete the file at `image_storage_path` from the Supabase Storage bucket (`civic-evidence`).
  2. **Local Safe Mode:** Remove the image data URL from the stored object in `localStorage`.
  3. Update the report record with:
     - `status = 'rejected'`
     - `image_url = null`
     - `image_storage_path = null`
     - `exact_lat = null` and `exact_lng = null` (data minimization once rejected)
     - `reviewed_at = now`
     - `rejection_reason` preserved.
  4. Retain the minimal record (`tracking_id`, `status`, `category`, `locality`, `rejection_reason`, `created_at`, `reviewed_at`) so the citizen can confirm status via `/track`.

---

## 4. Visual Design Language (Authoritative Indian CivicTech)

Aim for calm, trustworthy, high-legibility public digital infrastructure — restrained, crisp, and civic. Avoid dark-mode neon gradients, heavy glassmorphism, sci-fi flourishes, and cluttered telemetry dashboards.

### 4.1 Color Tokens

| Role | Token / Hex | Usage |
| :--- | :--- | :--- |
| Canvas Background | `#F8FAFC` | Page background across all routes |
| Surface Card | `#FFFFFF` | Cards, panels, modals, nav bar |
| Hairline Border | `#E2E8F0` | Subtle card/divider/input borders |
| Primary Ink / Headings | `#0F172A` | Titles, high-contrast body headings |
| Civic Action Navy | `#1E3A5F` | Primary CTAs, brand mark, active nav, focus ring accents |
| Secondary / Muted Ink | `#475569` / `#64748B` | Body copy, metadata, captions (maintain WCAG AA ≥ 4.5:1) |
| Verified / Trust Teal | `#0D9488` (bg `#F0FDFA`, border `#99F6E4`) | Approved/verified states, EXIF-stripped badge, `Cloud Sync Active` |
| Pending / In-Review Amber | `#D97706` (bg `#FFFBEB`, border `#FDE68A`) | `pending_review`, `in_progress`, AI flags, `Local Safe Mode` |
| Urgent / Rejected Crimson | `#DC2626` (bg `#FEF2F2`, border `#FECACA`) | Urgent severity, `rejected` status, destructive confirm actions |

### 4.2 Typography, Components & Layout
- Use clean sans-serif typography (`Inter` or `Plus Jakarta Sans` with system sans-serif fallbacks). Use `tabular-nums` for Tracking IDs, metrics, dates, and coordinates.
- Status badges MUST combine color tint + border + Lucide icon + readable label (never color alone).
- Prefer crisp 1px `#E2E8F0` borders and `rounded-lg`/`rounded-xl` corners over heavy drop shadows.
- Use consistent 4px/8px spacing rhythm with generous whitespace.
- **Mobile-First:** Design for `360px–390px` judge smartphones (QR code scan) first, scaling cleanly up to `1280px–1440px` exhibition laptops. Ensure interactive controls have at least `44×44px` touch targets on mobile and zero horizontal scroll.

---

## 5. Canonical Data Schema & Security Contract

### 5.1 Enums

```ts
export type DataMode = 'cloud' | 'local';

export type ReportCategory =
  | 'road_pothole'
  | 'streetlight'
  | 'sanitation_waste'
  | 'water_drainage'
  | 'public_safety'
  | 'parks_property';

export type ReportSeverity = 'low' | 'medium' | 'high' | 'urgent';

export type ReportStatus =
  | 'pending_review'
  | 'approved'
  | 'in_progress'
  | 'resolved'
  | 'rejected';

export type AiScreeningStatus =
  | 'not_screened'
  | 'clear'
  | 'flagged_blur'
  | 'flagged_irrelevant'
  | 'flagged_spam'
  | 'flagged_suspicious';
```

### 5.2 Report Projections

- **`CivicReport` (Admin Console & Storage only):**
  `id`, `tracking_id`, `title`, `description`, `category`, `severity`, `status`, `locality`, `public_lat`, `public_lng`, `exact_lat` (`number | null`), `exact_lng` (`number | null`), `image_url` (`string | null`), `image_storage_path` (`string | null`), `exif_stripped` (`boolean`), `ai_screening_status`, `ai_confidence` (`number | null`), `ai_notes` (`string | null`), `support_count` (`number`), `admin_notes` (`string | null`), `rejection_reason` (`string | null`), `created_at`, `updated_at`, `reviewed_at` (`string | null`), `resolved_at` (`string | null`).
- **`PublicCivicReport` (Public Feed, Map & Detail):**
  Same public metadata **strictly excluding** `exact_lat`, `exact_lng`, `image_storage_path`, and `admin_notes`, and restricted to `status ∈ {'approved', 'in_progress', 'resolved'}`.
- **`TrackingStatusRecord` (`/track` lookup):**
  Minimal status payload: `tracking_id`, `category`, `locality`, `status`, `ai_screening_status`, `rejection_reason` (`string | null`), `created_at`, `reviewed_at`, `resolved_at`, `updated_at`.

### 5.3 Supabase Cloud Setup (`supabase/schema.sql`)
- Table: `public.civic_reports` matching `CivicReport`.
- Public View: `public.public_civic_reports` projecting only `PublicCivicReport` columns where `status IN ('approved', 'in_progress', 'resolved')`.
- RPC Function: `public.get_report_status(p_tracking_id text)` (`SECURITY DEFINER`) returning only `TrackingStatusRecord` for an exact tracking ID.
- RPC Function: `public.support_report(p_report_id uuid)` to increment `support_count` safely on approved reports.
- Storage Bucket: `civic-evidence` for EXIF-stripped JPEGs.
- RLS:
  - `anon` can `INSERT` only rows with `status = 'pending_review'` and `exif_stripped = true`.
  - `anon` has zero direct `SELECT` on `exact_lat`/`exact_lng` or unapproved rows.
  - `anon` has zero `UPDATE`/`DELETE` rights on `civic_reports`.
  - Admin mutations run through authenticated Supabase Admin sessions (or server-verified Route Handlers using server-side env credentials).
- **Exhibition Admin Access:** In Cloud Mode, `/admin` requires verified admin authentication (Supabase Auth or server-side `ADMIN_PASSCODE` verified via HttpOnly cookie — never embedded in client code). In Local Safe Mode, `/admin` exposes a clearly labeled demo exhibition passcode gate so judges can inspect the human-in-the-loop verification workflow offline.

### 5.4 Planned Routes

| Route | Audience | Purpose |
| :--- | :--- | :--- |
| `/` | Public | Overview hero, live civic impact summary, quick actions (`Report Issue`, `Explore Map`, `Track Status`), privacy explainer, and featured verified reports |
| `/explore` | Public | Filterable list + dynamic Leaflet map of **approved** reports using fuzzed coordinates (`public_lat`, `public_lng`) |
| `/report` | Public | Anonymous mobile-first report form: category, description, locality, client-side EXIF-stripping photo upload, live pre-screening preview, map pin picker, Tracking ID receipt |
| `/track` | Public | Tracking ID status lookup showing minimal lifecycle timeline (and rejection reason with evidence-deletion confirmation if rejected) |
| `/reports/[id]` | Public | Verified report detail view with fuzzed map pin, evidence photo, community "Confirm Issue" action, and privacy verification metadata |
| `/admin` | Admin | Verification Console: review queue, exact vs. public pin comparison map, AI screening advisory panel, Approve / Mark In Progress / Mark Resolved / Reject (with permanent image deletion) |
| `/about` | Public | Exhibition explainer: STEM & Viksit Bharat alignment, privacy-by-design architecture, and live EXIF-stripping & fuzzing overview |

---

## 6. Planned Folder Structure

```text
CivicLens/
├── CIVICLENS_RULES.md                 # This specification (read before every change)
├── .env.example                       # Documented Supabase & optional Admin/AI env vars
├── public/
│   └── seed/                          # Offline-safe civic placeholder images for Local Safe Mode
├── supabase/
│   └── schema.sql                     # Tables, public view, RPCs, RLS policies, storage bucket
└── src/
    ├── types/
    │   └── report.ts                  # CivicReport, PublicCivicReport, TrackingStatusRecord, enums
    ├── lib/
    │   ├── constants.ts               # Category labels, status configs, palette tokens, timeouts
    │   ├── tracking.ts                # Tracking ID generator (e.g., CL-2026-XXXX) & formatters
    │   ├── privacy/
    │   │   ├── stripExif.ts           # Client HTML5 Canvas EXIF stripper & resizer
    │   │   ├── fuzzCoordinates.ts     # Deterministic 150-250m coordinate offset helper
    │   │   └── projections.ts         # toPublicReport() / toTrackingRecord() strict strippers
    │   ├── ai/
    │   │   └── screenSubmission.ts    # Assistive blur/brightness/spam heuristic screener
    │   ├── supabase/
    │   │   └── client.ts              # Safe nullable Supabase browser client factory
    │   ├── repository/
    │   │   ├── index.ts               # Dual-mode facade with 3.5s timeout & automatic fallback
    │   │   ├── supabaseRepo.ts        # Cloud implementation (Supabase tables, view, RPC, storage)
    │   │   ├── localRepo.ts           # Exhibition Safe Mode localStorage implementation
    │   │   └── seedData.ts            # Realistic pre-seeded Indian civic reports
    │   └── validation.ts              # Input & file validation schemas
    ├── components/
    │   ├── providers/
    │   │   └── DataModeProvider.tsx   # Tracks 'cloud' | 'local' status & retry trigger
    │   ├── layout/
    │   │   ├── Navbar.tsx             # Responsive civic header & mobile drawer
    │   │   └── Footer.tsx             # Attribution + live Cloud Sync / Local Safe Mode pill
    │   ├── map/
    │   │   ├── PublicCivicMap.tsx     # Dynamic client-only Leaflet map (fuzzed pins only)
    │   │   ├── LocationPickerMap.tsx  # Interactive client-only pin picker for /report
    │   │   └── AdminCompareMap.tsx    # Exact vs. fuzzed pin comparison for /admin only
    │   ├── reports/
    │   │   ├── ReportCard.tsx         # Verified civic issue card (uses <img>, never exact coords)
    │   │   ├── StatusBadge.tsx        # Accessible icon + text status pill
    │   │   ├── AiScreeningBadge.tsx   # Advisory AI screening badge & notes display
    │   │   └── PhotoUploader.tsx      # Upload control running EXIF strip + preview + stats
    │   └── admin/
    │       └── AdminConsole.tsx       # Queue, detail drawer, approve/reject/status actions
    └── app/
        ├── layout.tsx                 # Root layout, metadata, DataModeProvider, Navbar, Footer
        ├── globals.css                # Tailwind directives & civic design tokens
        ├── error.tsx                  # Route-level graceful error fallback
        ├── global-error.tsx           # Root-level graceful error fallback
        ├── page.tsx                   # Landing page
        ├── explore/page.tsx           # Public map & filterable verified feed
        ├── report/page.tsx            # Anonymous civic report submission flow
        ├── track/page.tsx             # Tracking ID status lookup
        ├── reports/[id]/page.tsx      # Individual verified report view
        ├── admin/page.tsx             # Human Admin Verification Console
        └── about/page.tsx             # Privacy & exhibition methodology overview
```

---

## 7. Quality Checklist (Run After Every Step)

Before claiming any task or feature complete:

1. **TypeScript:** Run `npx tsc --noEmit` — zero errors.
2. **Build & SSR Safety:** Run `npm run build` at milestone completion — zero build/hydration errors, zero unguarded `window`/`document`/`localStorage` calls, zero static Leaflet imports.
3. **Images:** Confirm all uploaded/storage/data-URL photos render with `<img>` and clean CSS `object-fit` (zero unconfigured `next/image` external domains).
4. **No Dead UI:** Zero `TODO` placeholders, zero dead links, zero inert buttons. Every visible action works end-to-end.
5. **Privacy Audit:**
   - Raw photo bytes never leave the browser (EXIF stripped via Canvas first).
   - `exact_lat` / `exact_lng` never appear in public components, public queries, or `/explore` maps.
   - New submissions enter `pending_review` and stay hidden until Admin approval.
   - Rejecting a report permanently deletes the image (`image_url = null`, storage object removed) and preserves only the minimal Tracking ID record.
6. **Dual-Mode Check:** Confirm footer pill accurately shows `Cloud Sync Active` or `Local Safe Mode`, and app works with missing Supabase env vars without crashing.
7. **Responsive Check:** Confirm clean layout and readable tap targets on both mobile (`360px–390px`) and laptop (`1280px–1440px`) viewports.
8. **Version Control Checkpoint:** After all checks above pass, stage and commit the verified state on Git (`main` or the active feature branch) with a descriptive message, and tag milestone releases (e.g., `v0.1.0-rules`, `v0.2.0-scaffold`).

---

## 8. Version Control & Rollback Rules

- **Default Branch:** `main` holds only verified, working checkpoints (`npx tsc --noEmit` green; `npm run build` green at milestones).
- **Secrets Protection:** `.gitignore` MUST keep `.env`, `.env.local`, `.env*.local`, `node_modules/`, `.next/`, and `.vercel/` untracked. Only `.env.example` (blank placeholders) may be committed.
- **Commit Discipline:** Commit after every completed, verified step using concise conventional prefixes (`docs:`, `feat:`, `fix:`, `chore:`, `refactor:`). Create an annotated Git tag at every stable demo milestone (e.g., `git tag -a v0.2.0-scaffold -m "Verified Next.js scaffold"`).
- **Safe Experimentation:** Put risky refactors or experimental features on a separate branch (`git switch -c exp/<name>`) and merge back into `main` only after verification passes.
- **Quick Rollback:** Prefer non-destructive rollback commands:
  - Inspect history & tags: `git log --oneline --decorate -n 20` and `git tag -l`
  - Preview a past stable version safely: `git switch --detach <tag-or-commit>` (return with `git switch main`)
  - Undo the last commit cleanly on `main` without erasing history: `git revert <commit>`
  - Start a rescue branch from any stable tag: `git switch -c stable-restore <tag>`

