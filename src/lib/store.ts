import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  generateTrackingId,
  generateUuid,
  generalizeCoordinates,
  toPublicReport,
  toTrackingSummary,
} from '@/lib/privacy';
import { createSeedReports } from '@/lib/seedData';
import {
  SUPABASE_TIMEOUT_MS,
  type CivicReport,
  type CreateReportInput,
  type PublicCivicReport,
  type PublicProgress,
  type StorageMode,
  type TrackingReportSummary,
} from '@/lib/types';

const LOCAL_REPORTS_KEY = 'civiclens_reports_v1';
const SESSION_CONFIRMED_KEY = 'civiclens_confirmed_session_v1';
const EVIDENCE_BUCKET = 'civic-evidence';

// Static env reads so Next.js cleanly inlines public variables at build time
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

function isValidSupabaseUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:') return true;
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

const HAS_CLOUD_CONFIG =
  isValidSupabaseUrl(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 0;

let supabaseClient: SupabaseClient | null = null;
let fallbackActive = !HAS_CLOUD_CONFIG;
let memoryReportsCache: CivicReport[] | null = null;
const modeListeners = new Set<() => void>();

function notifyModeListeners(): void {
  modeListeners.forEach((listener) => listener());
}

function notifyReportsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('civiclens:reports-updated'));
  }
}

export function subscribeStorageMode(listener: () => void): () => void {
  modeListeners.add(listener);
  return () => {
    modeListeners.delete(listener);
  };
}

export function hasCloudCredentials(): boolean {
  return HAS_CLOUD_CONFIG;
}

export function getStorageMode(): StorageMode {
  return HAS_CLOUD_CONFIG && !fallbackActive ? 'CLOUD_SUPABASE' : 'LOCAL_SAFE_MODE';
}

export function retryCloudMode(): StorageMode {
  if (HAS_CLOUD_CONFIG) {
    fallbackActive = false;
    notifyModeListeners();
  }
  return getStorageMode();
}

function activateFallback(reason: string): void {
  if (!fallbackActive) {
    fallbackActive = true;
    console.warn(`[CivicLens] Switching to Local Safe Mode: ${reason}`);
    notifyModeListeners();
  }
}

function getSupabaseClient(): SupabaseClient | null {
  if (!HAS_CLOUD_CONFIG || fallbackActive) return null;
  if (!supabaseClient) {
    supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return supabaseClient;
}

async function withTimeout<T>(promise: PromiseLike<T>, ms = SUPABASE_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Cloud request timed out after ${ms}ms`));
        }, ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function cloneReports(reports: CivicReport[]): CivicReport[] {
  return reports.map((report) => ({
    ...report,
    ai_screening: {
      ...report.ai_screening,
      flags: [...report.ai_screening.flags],
    },
    audit_log: report.audit_log.map((entry) => ({ ...entry })),
  }));
}

function readLocalReports(): CivicReport[] {
  if (!isBrowser()) {
    if (!memoryReportsCache) {
      memoryReportsCache = createSeedReports();
    }
    return cloneReports(memoryReportsCache);
  }

  try {
    const raw = window.localStorage.getItem(LOCAL_REPORTS_KEY);
    if (!raw) {
      const seeded = createSeedReports();
      writeLocalReports(seeded);
      return cloneReports(seeded);
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      const seeded = createSeedReports();
      writeLocalReports(seeded);
      return cloneReports(seeded);
    }
    return parsed as CivicReport[];
  } catch (err) {
    console.warn('[CivicLens] Failed to read localStorage, using seed reports.', err);
    const seeded = createSeedReports();
    memoryReportsCache = seeded;
    return cloneReports(seeded);
  }
}

function writeLocalReports(reports: CivicReport[]): void {
  memoryReportsCache = cloneReports(reports);
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify(reports));
  } catch (err) {
    console.warn(
      '[CivicLens] localStorage quota reached; keeping latest data in session memory.',
      err
    );
  }
}

function readSessionConfirmedIds(): Set<string> {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') {
    return new Set();
  }
  try {
    const raw = window.sessionStorage.getItem(SESSION_CONFIRMED_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

function markSessionConfirmed(id: string): void {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') {
    return;
  }
  try {
    const ids = readSessionConfirmedIds();
    ids.add(id);
    window.sessionStorage.setItem(SESSION_CONFIRMED_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage restriction errors gracefully
  }
}

export function hasConfirmedIssueInSession(id: string): boolean {
  return readSessionConfirmedIds().has(id);
}

function sortByNewest<T extends { created_at: string }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/data:([^;]+);base64/);
    if (!mimeMatch) return null;
    const mime = mimeMatch[1] ?? 'image/jpeg';
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

function extractStoragePathFromUrl(imageUrl: string | null): string | null {
  if (!imageUrl || imageUrl.startsWith('data:')) return null;
  const marker = `/object/public/${EVIDENCE_BUCKET}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;
  const path = imageUrl.slice(idx + marker.length).split('?')[0];
  return path ? decodeURIComponent(path) : null;
}

function normalizeRowToPublic(row: Record<string, unknown>): PublicCivicReport {
  return {
    id: String(row.id ?? ''),
    tracking_id: String(row.tracking_id ?? ''),
    title: String(row.title ?? ''),
    description: String(row.description ?? ''),
    category: row.category as PublicCivicReport['category'],
    severity: row.severity as PublicCivicReport['severity'],
    locality: String(row.locality ?? ''),
    city: String(row.city ?? ''),
    state: String(row.state ?? ''),
    public_lat: Number(row.public_lat ?? 0),
    public_lng: Number(row.public_lng ?? 0),
    image_data:
      row.status === 'APPROVED' && typeof row.image_data === 'string'
        ? row.image_data
        : null,
    exif_stripped: Boolean(row.exif_stripped),
    status: row.status as PublicCivicReport['status'],
    public_progress: row.public_progress as PublicCivicReport['public_progress'],
    upvotes: Number(row.upvotes ?? 0),
    created_at: String(row.created_at ?? new Date().toISOString()),
    updated_at: String(row.updated_at ?? new Date().toISOString()),
  };
}

/**
 * Returns ONLY admin-approved public reports through the sanitized PublicCivicReport projection.
 * Private coordinates (exact_lat, exact_lng) and internal moderation flags are never returned.
 */
export async function getPublicApprovedReports(): Promise<PublicCivicReport[]> {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await withTimeout(
        client
          .from('public_civic_reports')
          .select(
            'id, tracking_id, title, description, category, severity, locality, city, state, public_lat, public_lng, image_data, exif_stripped, status, public_progress, upvotes, created_at, updated_at'
          )
          .order('created_at', { ascending: false })
      );
      if (error) throw error;
      if (Array.isArray(data)) {
        return data.map((row) =>
          normalizeRowToPublic(row as Record<string, unknown>)
        );
      }
    } catch (err) {
      activateFallback(
        err instanceof Error ? err.message : 'Unable to fetch public reports'
      );
    }
  }

  return sortByNewest(readLocalReports())
    .filter((report) => report.status === 'APPROVED')
    .map(toPublicReport);
}

/**
 * Returns ONLY the integer count of pending reports for the public stat strip.
 * Never returns pending report rows, photos, titles, or private coordinates.
 */
export async function getPendingReviewCount(): Promise<number> {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await withTimeout(
        client.rpc('get_pending_review_count')
      );
      if (error) throw error;
      if (typeof data === 'number' && Number.isFinite(data)) {
        return Math.max(0, data);
      }
    } catch (err) {
      activateFallback(
        err instanceof Error ? err.message : 'Unable to fetch pending review count'
      );
    }
  }

  return readLocalReports().filter(
    (report) => report.status === 'PENDING_VERIFICATION'
  ).length;
}

/**
 * Returns full report records including private coordinates and AI screening details.
 * Intended strictly for the Admin Verification Console.
 */
export async function getAllReportsForAdmin(): Promise<CivicReport[]> {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await withTimeout(
        client
          .from('civic_reports')
          .select('*')
          .order('created_at', { ascending: false })
      );
      if (error) throw error;
      if (Array.isArray(data)) {
        return data as CivicReport[];
      }
    } catch (err) {
      activateFallback(
        err instanceof Error ? err.message : 'Unable to load admin queue'
      );
    }
  }

  return sortByNewest(readLocalReports());
}

/**
 * Looks up a single report by Tracking ID and returns sanitized status metadata only.
 * Unapproved and rejected reports never expose image_data or exact coordinates.
 */
export async function getReportByTrackingId(
  trackingId: string
): Promise<TrackingReportSummary | null> {
  const normalized = trackingId.trim().toUpperCase();
  if (!normalized) return null;

  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await withTimeout(
        client.rpc('get_report_by_tracking_id', { p_tracking_id: normalized })
      );
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row || typeof row !== 'object') return null;
      const record = row as Record<string, unknown>;
      return {
        tracking_id: String(record.tracking_id ?? normalized),
        title: String(record.title ?? ''),
        category: record.category as TrackingReportSummary['category'],
        severity: record.severity as TrackingReportSummary['severity'],
        locality: String(record.locality ?? ''),
        city: String(record.city ?? ''),
        state: String(record.state ?? ''),
        status: record.status as TrackingReportSummary['status'],
        public_progress: record.public_progress as TrackingReportSummary['public_progress'],
        image_data:
          record.status === 'APPROVED' && typeof record.image_data === 'string'
            ? record.image_data
            : null,
        exif_stripped: Boolean(record.exif_stripped),
        rejection_reason:
          record.status === 'REJECTED' && typeof record.rejection_reason === 'string'
            ? record.rejection_reason
            : null,
        upvotes: Number(record.upvotes ?? 0),
        timeline: Array.isArray(record.timeline)
          ? (record.timeline as TrackingReportSummary['timeline'])
          : [],
        created_at: String(record.created_at ?? new Date().toISOString()),
        updated_at: String(record.updated_at ?? new Date().toISOString()),
      };
    } catch (err) {
      activateFallback(
        err instanceof Error ? err.message : 'Unable to look up tracking ID'
      );
    }
  }

  const found = readLocalReports().find(
    (report) => report.tracking_id.toUpperCase() === normalized
  );
  return found ? toTrackingSummary(found) : null;
}

/**
 * Creates a new anonymous civic report in PENDING_VERIFICATION state.
 * Always computes deterministic ~150-250m fuzzed public coordinates.
 */
export async function createReport(input: CreateReportInput): Promise<CivicReport> {
  const now = new Date().toISOString();
  const id = generateUuid();
  const tracking_id = generateTrackingId();
  const { public_lat, public_lng } = generalizeCoordinates(
    input.exact_lat,
    input.exact_lng,
    tracking_id
  );

  const aiScreening = input.ai_screening ?? {
    verdict: 'NEEDS_REVIEW' as const,
    confidence: 0.5,
    flags: [],
    summary:
      'Automated pre-screening pending; human moderator review required before publishing.',
    mode: 'FALLBACK_HEURISTIC' as const,
  };

  let storedImageData: string | null = input.image_data;
  const client = getSupabaseClient();

  if (client && storedImageData && storedImageData.startsWith('data:image/')) {
    try {
      const blob = dataUrlToBlob(storedImageData);
      if (blob) {
        const objectPath = `${tracking_id.toLowerCase()}-${Date.now()}.jpg`;
        const { error: uploadError } = await withTimeout(
          client.storage.from(EVIDENCE_BUCKET).upload(objectPath, blob, {
            contentType: 'image/jpeg',
            upsert: false,
          })
        );
        if (!uploadError) {
          const { data: urlData } = client.storage
            .from(EVIDENCE_BUCKET)
            .getPublicUrl(objectPath);
          storedImageData = urlData.publicUrl;
        } else {
          console.warn(
            '[CivicLens] Storage bucket upload skipped; storing EXIF-stripped data URL.',
            uploadError.message
          );
        }
      }
    } catch (err) {
      activateFallback(
        err instanceof Error ? err.message : 'Evidence upload timed out'
      );
    }
  }

  const newReport: CivicReport = {
    id,
    tracking_id,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    severity: input.severity,
    locality: input.locality.trim(),
    city: input.city.trim(),
    state: input.state.trim(),
    exact_lat: input.exact_lat,
    exact_lng: input.exact_lng,
    public_lat,
    public_lng,
    image_data: storedImageData,
    exif_stripped: input.exif_stripped,
    status: 'PENDING_VERIFICATION',
    public_progress: 'Reported & Verified',
    ai_screening: aiScreening,
    rejection_reason: null,
    upvotes: 0,
    audit_log: [
      {
        timestamp: now,
        action: 'Report submitted anonymously (EXIF stripped)',
        actor: 'Citizen',
        note: 'Held in private review queue; public coordinates generalized.',
      },
      {
        timestamp: now,
        action: 'Automated pre-screening completed',
        actor: 'AI Screener',
        note: `Advisory verdict: ${aiScreening.verdict} (${Math.round(aiScreening.confidence * 100)}% confidence).`,
      },
    ],
    created_at: now,
    updated_at: now,
  };

  const activeClient = getSupabaseClient();
  if (activeClient) {
    try {
      const { error } = await withTimeout(
        activeClient.from('civic_reports').insert({
          id: newReport.id,
          tracking_id: newReport.tracking_id,
          title: newReport.title,
          description: newReport.description,
          category: newReport.category,
          severity: newReport.severity,
          locality: newReport.locality,
          city: newReport.city,
          state: newReport.state,
          exact_lat: newReport.exact_lat,
          exact_lng: newReport.exact_lng,
          public_lat: newReport.public_lat,
          public_lng: newReport.public_lng,
          image_data: newReport.image_data,
          exif_stripped: newReport.exif_stripped,
          status: 'PENDING_VERIFICATION',
          public_progress: 'Reported & Verified',
          ai_screening: newReport.ai_screening,
          rejection_reason: null,
          upvotes: 0,
          audit_log: newReport.audit_log,
          created_at: newReport.created_at,
          updated_at: newReport.updated_at,
        })
      );
      if (error) throw error;
      notifyReportsUpdated();
      return newReport;
    } catch (err) {
      activateFallback(
        err instanceof Error ? err.message : 'Unable to save report to cloud'
      );
    }
  }

  const current = readLocalReports();
  const updated = [newReport, ...current];
  writeLocalReports(updated);
  notifyReportsUpdated();
  return newReport;
}

/** Approves a report for public awareness map & feed with an Admin audit note. */
export async function approveReport(
  id: string,
  adminNote: string
): Promise<CivicReport | null> {
  const now = new Date().toISOString();
  const note = adminNote.trim() || 'Verified by human moderator for public awareness.';
  const client = getSupabaseClient();

  if (client) {
    try {
      const { data: existing, error: fetchError } = await withTimeout(
        client.from('civic_reports').select('*').eq('id', id).maybeSingle()
      );
      if (fetchError) throw fetchError;
      if (!existing) return null;

      const currentReport = existing as CivicReport;
      const nextLog = [
        ...currentReport.audit_log,
        {
          timestamp: now,
          action: 'Approved for public awareness map',
          actor: 'Admin Moderator' as const,
          note,
        },
      ];

      const { data: updated, error: updateError } = await withTimeout(
        client
          .from('civic_reports')
          .update({
            status: 'APPROVED',
            rejection_reason: null,
            audit_log: nextLog,
            updated_at: now,
          })
          .eq('id', id)
          .select('*')
          .single()
      );
      if (updateError) throw updateError;
      notifyReportsUpdated();
      return updated as CivicReport;
    } catch (err) {
      activateFallback(
        err instanceof Error ? err.message : 'Unable to approve report in cloud'
      );
    }
  }

  const reports = readLocalReports();
  const index = reports.findIndex((report) => report.id === id);
  if (index === -1) return null;

  const target = reports[index];
  if (!target) return null;

  const updatedReport: CivicReport = {
    ...target,
    status: 'APPROVED',
    rejection_reason: null,
    audit_log: [
      ...target.audit_log,
      {
        timestamp: now,
        action: 'Approved for public awareness map',
        actor: 'Admin Moderator',
        note,
      },
    ],
    updated_at: now,
  };
  reports[index] = updatedReport;
  writeLocalReports(reports);
  notifyReportsUpdated();
  return updatedReport;
}

/**
 * Updates the public progress stage of an APPROVED report and logs the moderator action.
 */
export async function updatePublicProgress(
  id: string,
  progress: PublicProgress,
  note?: string
): Promise<CivicReport | null> {
  const now = new Date().toISOString();
  const auditNote =
    note?.trim() || `Public progress stage updated to "${progress}".`;
  const client = getSupabaseClient();

  if (client) {
    try {
      const { data: existing, error: fetchError } = await withTimeout(
        client.from('civic_reports').select('*').eq('id', id).maybeSingle()
      );
      if (fetchError) throw fetchError;
      if (!existing) return null;

      const currentReport = existing as CivicReport;
      if (currentReport.status !== 'APPROVED') return null;

      const nextLog = [
        ...currentReport.audit_log,
        {
          timestamp: now,
          action: `Progress updated to ${progress}`,
          actor: 'Admin Moderator' as const,
          note: auditNote,
        },
      ];

      const { data: updated, error: updateError } = await withTimeout(
        client
          .from('civic_reports')
          .update({
            public_progress: progress,
            audit_log: nextLog,
            updated_at: now,
          })
          .eq('id', id)
          .select('*')
          .single()
      );
      if (updateError) throw updateError;
      return updated as CivicReport;
    } catch (err) {
      activateFallback(
        err instanceof Error
          ? err.message
          : 'Unable to update public progress in cloud'
      );
    }
  }

  const reports = readLocalReports();
  const index = reports.findIndex(
    (report) => report.id === id && report.status === 'APPROVED'
  );
  if (index === -1) return null;

  const target = reports[index];
  if (!target) return null;

  const updatedReport: CivicReport = {
    ...target,
    public_progress: progress,
    audit_log: [
      ...target.audit_log,
      {
        timestamp: now,
        action: `Progress updated to ${progress}`,
        actor: 'Admin Moderator',
        note: auditNote,
      },
    ],
    updated_at: now,
  };
  reports[index] = updatedReport;
  writeLocalReports(reports);
  return updatedReport;
}

/**
 * Rejects a report and permanently deletes its photographic evidence.
 * Sets image_data = null and removes the object from Supabase Storage when applicable.
 */
export async function rejectAndPurgeReport(
  id: string,
  reason: string
): Promise<CivicReport | null> {
  const now = new Date().toISOString();
  const cleanReason =
    reason.trim() ||
    'Insufficient or unverifiable evidence — purged per privacy policy.';
  const client = getSupabaseClient();

  if (client) {
    try {
      const { data: existing, error: fetchError } = await withTimeout(
        client.from('civic_reports').select('*').eq('id', id).maybeSingle()
      );
      if (fetchError) throw fetchError;
      if (!existing) return null;

      const currentReport = existing as CivicReport;
      const storagePath = extractStoragePathFromUrl(currentReport.image_data);
      if (storagePath) {
        try {
          await withTimeout(
            client.storage.from(EVIDENCE_BUCKET).remove([storagePath])
          );
        } catch (storageErr) {
          console.warn(
            '[CivicLens] Evidence object deletion warning:',
            storageErr
          );
        }
      }

      const nextLog = [
        ...currentReport.audit_log,
        {
          timestamp: now,
          action: 'Rejected and evidence permanently purged',
          actor: 'Admin Moderator' as const,
          note: cleanReason,
        },
      ];

      const { data: updated, error: updateError } = await withTimeout(
        client
          .from('civic_reports')
          .update({
            status: 'REJECTED',
            image_data: null,
            rejection_reason: cleanReason,
            audit_log: nextLog,
            updated_at: now,
          })
          .eq('id', id)
          .select('*')
          .single()
      );
      if (updateError) throw updateError;
      notifyReportsUpdated();
      return updated as CivicReport;
    } catch (err) {
      activateFallback(
        err instanceof Error ? err.message : 'Unable to reject report in cloud'
      );
    }
  }

  const reports = readLocalReports();
  const index = reports.findIndex((report) => report.id === id);
  if (index === -1) return null;

  const target = reports[index];
  if (!target) return null;

  const updatedReport: CivicReport = {
    ...target,
    status: 'REJECTED',
    image_data: null, // Permanent evidence purge
    rejection_reason: cleanReason,
    audit_log: [
      ...target.audit_log,
      {
        timestamp: now,
        action: 'Rejected and evidence permanently purged',
        actor: 'Admin Moderator',
        note: cleanReason,
      },
    ],
    updated_at: now,
  };
  reports[index] = updatedReport;
  writeLocalReports(reports);
  notifyReportsUpdated();
  return updatedReport;
}

/**
 * Increments "Confirmations / Also Affected" once per browser session for an approved report.
 */
export async function confirmIssue(
  id: string
): Promise<{ upvotes: number; alreadyConfirmed: boolean } | null> {
  const alreadyConfirmed = hasConfirmedIssueInSession(id);
  const client = getSupabaseClient();

  if (alreadyConfirmed) {
    if (client) {
      try {
        const { data } = await withTimeout(
          client
            .from('public_civic_reports')
            .select('upvotes')
            .eq('id', id)
            .maybeSingle()
        );
        if (data && typeof data.upvotes === 'number') {
          return { upvotes: data.upvotes, alreadyConfirmed: true };
        }
      } catch {
        // Fall through to local read
      }
    }
    const existing = readLocalReports().find((report) => report.id === id);
    return existing ? { upvotes: existing.upvotes, alreadyConfirmed: true } : null;
  }

  if (client) {
    try {
      const { data, error } = await withTimeout(
        client.rpc('confirm_civic_issue', { p_report_id: id })
      );
      if (error) throw error;
      if (typeof data === 'number') {
        markSessionConfirmed(id);
        return { upvotes: data, alreadyConfirmed: false };
      }
    } catch (err) {
      activateFallback(
        err instanceof Error ? err.message : 'Unable to confirm issue in cloud'
      );
    }
  }

  const reports = readLocalReports();
  const index = reports.findIndex(
    (report) => report.id === id && report.status === 'APPROVED'
  );
  if (index === -1) return null;

  const target = reports[index];
  if (!target) return null;

  const nextCount = target.upvotes + 1;
  reports[index] = {
    ...target,
    upvotes: nextCount,
    updated_at: new Date().toISOString(),
  };
  writeLocalReports(reports);
  markSessionConfirmed(id);
  return { upvotes: nextCount, alreadyConfirmed: false };
}

/**
 * Restores the clean 8 pre-seeded exhibition reports in Local Safe Mode
 * and clears session confirmation markers for fresh live demos.
 */
export async function resetDemoData(): Promise<CivicReport[]> {
  const freshSeed = createSeedReports();
  writeLocalReports(freshSeed);
  notifyReportsUpdated();
  if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
    try {
      window.sessionStorage.removeItem(SESSION_CONFIRMED_KEY);
    } catch {
      // Ignore storage restriction errors
    }
  }
  return cloneReports(freshSeed);
}
