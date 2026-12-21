# CivicLens — Deployment & Exhibition Day Guide

This guide walks you from your local repository straight to a live Vercel deployment, an optional Supabase + Gemini cloud upgrade, printed 3D diorama QR codes, and a zero-Wi-Fi backup plan.

> **Important:** CivicLens runs smoothly out of the box in **Exhibition Safe Mode** (`localStorage` + 8 pre-seeded Indian civic reports + deterministic offline pre-screening) even with **zero** environment variables set.

---

## 1. Push to GitHub

1. Create a new **empty** repository on GitHub (recommended: **private** while developing, or public for your school showcase). Do not initialize it with a README or `.gitignore`.
2. From the project root (`CivicLens/`), link the remote and push both `main` and your release tags:

```bash
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git push -u origin main --tags
```

Double-check that `.env.local` is **never** pushed (it is ignored automatically by `.gitignore`). Only `.env.example` (blank placeholders) belongs in Git.

---

## 2. Deploy on Vercel in 3 Minutes

1. Sign in to [vercel.com](https://vercel.com) using your GitHub account.
2. Click **Add New… → Project** and import your `CivicLens` GitHub repository.
3. Keep the detected defaults:
   - **Framework Preset:** Next.js
   - **Root Directory:** `./`
   - **Build Command:** `npm run build`
4. Click **Deploy** (you do **not** need to add any environment variables yet!).
5. Within ~1–2 minutes your live `https://<project>.vercel.app` site will be online in **Local Safe Mode** — look for the amber **`Local Safe Mode`** pill in the footer.

Every route (`/`, `/report`, `/track`, `/issue/[trackingId]`, `/about`, `/admin`, `/admin/qr-sheet`) works immediately.

---

## 3. Optional Live Cloud Upgrade (Supabase + Gemini Vision)

Skip this if you want zero cloud dependencies. Follow it when you want shared live database syncing across phones and laptop, plus Gemini Vision pre-screening.

### Step A — Set up Supabase
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the entire contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
   - This creates the `civic_reports` table, sanitized `public_civic_reports` view, safe RPCs (`get_report_by_tracking_id`, `confirm_civic_issue`, `get_pending_review_count`), strict RLS policies, and the `civic-evidence` storage bucket + policies.
3. Copy your **Project URL** and **Anon / Publishable Key** from **Project Settings → API**.
4. *(Optional for Cloud Admin Console)* Under **Authentication → Users**, create a moderator account and grant `role = 'admin'` in SQL Editor:
   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'moderator@your-school.edu.in';
   ```
   > **RLS Safety Note:** Public reads, tracking lookups, issue confirmations, and anonymous report submissions work directly with the anon/publishable key. Admin moderation (`approveReport`, `rejectAndPurgeReport`, `updatePublicProgress`) enforces strict admin RLS in Cloud Mode; if no Supabase Auth admin session is present, CivicLens catches the error cleanly and falls back to **Local Safe Mode** without crashing.

### Step B — Add Environment Variables in Vercel
Open **Vercel → Project Settings → Environment Variables** and add:

| Variable | Value | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<your-ref>.supabase.co` | Enables Cloud Sync Mode |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `<your-anon-or-publishable-key>` | Public Supabase key (safe under RLS) |
| `GEMINI_API_KEY` | `<your-google-ai-studio-key>` | Optional server-only Gemini Vision pre-screening (never prefix with `NEXT_PUBLIC_`) |
| `NEXT_PUBLIC_ADMIN_PIN` | `2047` | Exhibition Moderator PIN (defaults to `2047` if omitted) |

Click **Deployments → Redeploy** so Vercel picks up the new variables. The footer pill will switch to teal **`Cloud Sync Active`** when reachable (and automatically drop back to **`Local Safe Mode`** after a 4-second timeout if Wi-Fi fails!).

---

## 4. Printing QR Codes for the 3D Diorama

1. Open **`<your-vercel-url>/admin/qr-sheet`** (or click **Print Diorama QR Sheet** inside `/admin`).
2. Confirm the **Base URL** input displays your live **`https://<project>.vercel.app`** URL (if printing from `localhost`, paste your deployed Vercel URL into the box before printing!).
3. Press **`Ctrl+P`** (or click **Print QR Cards**). The navbar, footer, and toolbar hide automatically for crisp A4 cut-out printing with dashed borders.
4. Cut along the dashed lines and attach each card to the matching location on your 3D neighbourhood model.

Test every printed QR card with a phone camera to verify it opens `/issue/CL-2026-RN01` (etc.) cleanly on mobile!

---

## 5. Exhibition Morning Zero-Wi-Fi Backup

If hall Wi-Fi drops completely during judging, run the pre-built production server directly on your exhibition laptop:

```bash
npm run build && npm start
```

Open **`http://localhost:3000`**.
- The footer shows **`Local Safe Mode`**.
- All 8 seed reports, inline SVG illustrations, pure SVG QR cards, HTML5 Canvas EXIF stripping, deterministic `~200m` coordinate fuzzing, offline `.civic-map-grid` fallback backgrounds, heuristic pre-screening, and Admin moderation work **100% offline**.
- Between judge visits, open **`/admin`** (default PIN: **`2047`**) and click **Reset Exhibition Demo Data → Confirm Reset** to restore the clean 8 seed reports in 2 seconds.

---

## Rollback to Any Stable Release Tag

View saved milestones:
```bash
git log --oneline --decorate -n 10
git tag -l
```

Safely preview or restore a stable release:
```bash
git switch --detach v1.0.0-exhibition-ready   # preview (return via: git switch main)
git switch -c stable-restore v0.5.0-admin-console  # branch from an earlier tag
```
