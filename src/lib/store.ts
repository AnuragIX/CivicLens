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
  SUPABASE_SUBMIT_TIMEOUT_MS,
  SUPABASE_TIMEOUT_MS,
  type CivicReport,
  type CreateReportInput,
  type CreateReportOptions,
  type CreateReportResult,
  type PublicCivicReport,
  type PublicProgress,
  type StorageMode,
  type TrackingReportSummary,
} from '@/lib/types';

const LOCAL_REPORTS_KEY = 'civiclens_reports_v1';
const SESSION_CONFIRMED_KEY = 'civiclens_confirmed_session_v1';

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
let lastAdminCloudError: string | null = null;
const modeListeners = new Set<() => void>();

export function getLastAdminCloudError(): string | null {
  return lastAdminCloudError;
}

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

function restoreCloudMode(): void {
  if (HAS_CLOUD_CONFIG && fallbackActive) {
    fallbackActive = false;
    notifyModeListeners();
  }
}

async function fetchWithAbortTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = SUPABASE_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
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
        restoreCloudMode();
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
        restoreCloudMode();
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
 * Routes through the server-authenticated /api/admin/reports endpoint (requiring signed
 * httpOnly cookie) in Cloud Mode, falling back seamlessly to Local Safe Mode.
 */
export async function getAllReportsForAdmin(): Promise<CivicReport[]> {
  lastAdminCloudError = null;
  if (isBrowser()) {
    try {
      const response = await fetchWithAbortTimeout(
        '/api/admin/reports',
        { method: 'GET', cache: 'no-store' },
        SUPABASE_TIMEOUT_MS
      );
      if (response.status === 401) {
        return [];
      }
      if (response.ok) {
        const data = (await response.json()) as {
          cloudConfigured?: boolean;
          error?: string;
          reports?: CivicReport[];
        };
        if (data.cloudConfigured && Array.isArray(data.reports)) {
          restoreCloudMode();
          return data.reports;
        }
        if (data.error) {
          lastAdminCloudError =
            'Cloud admin query is currently unavailable — showing Local Safe Mode dataset.';
        }
      } else {
        lastAdminCloudError = `Admin cloud endpoint returned HTTP ${response.status} — showing Local Safe Mode dataset.`;
      }
    } catch (err) {
      lastAdminCloudError =
        'Unable to reach cloud admin endpoint — showing Local Safe Mode dataset.';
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
      restoreCloudMode();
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
 * Always attempts the server-side cloud endpoint when cloud credentials are configured,
 * never silently falling back to localStorage unless allowLocalFallback is explicitly true.
 */
export async function createReport(
  input: CreateReportInput,
  options?: CreateReportOptions
): Promise<CreateReportResult> {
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

  const storedImageData: string | null = input.image_data;
  const allowLocalFallback = options?.allowLocalFallback === true;

  // Always attempt server-side Cloud submission when configured (even if an earlier read fell back)
  if (isBrowser() && HAS_CLOUD_CONFIG && !allowLocalFallback) {
    let response: Response;
    try {
      response = await fetchWithAbortTimeout(
        '/api/reports',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: input.title.trim(),
            description: input.description.trim(),
            category: input.category,
            severity: input.severity,
            locality: input.locality.trim(),
            city: input.city.trim(),
            state: input.state.trim(),
            exact_lat: input.exact_lat,
            exact_lng: input.exact_lng,
            image_data: storedImageData,
            exif_stripped: input.exif_stripped,
            ai_screening: aiScreening,
          }),
        },
        SUPABASE_SUBMIT_TIMEOUT_MS
      );
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(
          'Upload timed out on a slow connection. Tap Retry to send to the cloud review queue.'
        );
      }
      throw new Error(
        'Could not reach the cloud review queue. Check your connection and tap Retry.'
      );
    }

    if (!response.ok) {
      const errData = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      throw new Error(
        errData.error ||
          `Cloud server returned HTTP ${response.status}. Please retry.`
      );
    }

    const data = (await response.json().catch(() => ({}))) as {
      cloudConfigured?: boolean;
      tracking_id?: string;
    };

    if (!data.cloudConfigured) {
      throw new Error(
        'Cloud database sync is not configured on the server (missing SUPABASE_SERVICE_ROLE_KEY).'
      );
    }

    if (!data.tracking_id) {
      throw new Error(
        'Cloud server did not return a Tracking ID. Please retry.'
      );
    }

    restoreCloudMode();
    const serverFuzzed = generalizeCoordinates(
      input.exact_lat,
      input.exact_lng,
      data.tracking_id
    );
    const cloudReceipt: CivicReport = {
      id,
      tracking_id: data.tracking_id,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      severity: input.severity,
      locality: input.locality.trim(),
      city: input.city.trim(),
      state: input.state.trim(),
      exact_lat: null,
      exact_lng: null,
      public_lat: serverFuzzed.public_lat,
      public_lng: serverFuzzed.public_lng,
      image_data: null,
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
          note: 'Held in private review queue; public coordinates generalized server-side.',
        },
      ],
      created_at: now,
      updated_at: now,
    };
    notifyReportsUpdated();
    return { report: cloudReceipt, syncedTo: 'CLOUD_SUPABASE' };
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

  const current = readLocalReports();
  const updated = [newReport, ...current];
  writeLocalReports(updated);
  notifyReportsUpdated();
  return { report: newReport, syncedTo: 'LOCAL_SAFE_MODE' };
}

/** Approves a report for public awareness map & feed with an Admin audit note. */
export async function approveReport(
  id: string,
  adminNote: string
): Promise<CivicReport | null> {
  const now = new Date().toISOString();
  const note = adminNote.trim() || 'Verified by human moderator for public awareness.';

  if (isBrowser()) {
    try {
      const response = await fetchWithAbortTimeout(
        `/api/admin/reports/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'approve', note }),
        },
        SUPABASE_SUBMIT_TIMEOUT_MS
      );
      if (response.status === 401) return null;
      if (response.ok) {
        const data = (await response.json()) as {
          cloudConfigured?: boolean;
          report?: CivicReport;
        };
        if (data.cloudConfigured && data.report) {
          restoreCloudMode();
          notifyReportsUpdated();
          return data.report;
        }
      }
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

  if (isBrowser()) {
    try {
      const response = await fetchWithAbortTimeout(
        `/api/admin/reports/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'progress', progress, note: auditNote }),
        },
        SUPABASE_SUBMIT_TIMEOUT_MS
      );
      if (response.status === 401) return null;
      if (response.ok) {
        const data = (await response.json()) as {
          cloudConfigured?: boolean;
          report?: CivicReport;
        };
        if (data.cloudConfigured && data.report) {
          restoreCloudMode();
          notifyReportsUpdated();
          return data.report;
        }
      }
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
  notifyReportsUpdated();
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

  if (isBrowser()) {
    try {
      const response = await fetchWithAbortTimeout(
        `/api/admin/reports/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'reject', reason: cleanReason }),
        },
        SUPABASE_SUBMIT_TIMEOUT_MS
      );
      if (response.status === 401) return null;
      if (response.ok) {
        const data = (await response.json()) as {
          cloudConfigured?: boolean;
          report?: CivicReport;
        };
        if (data.cloudConfigured && data.report) {
          restoreCloudMode();
          notifyReportsUpdated();
          return data.report;
        }
      }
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
    exact_lat: null, // Data minimization: purge exact doorstep coords on reject
    exact_lng: null,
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
        restoreCloudMode();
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
  if (isBrowser()) {
    try {
      await withTimeout(fetch('/api/admin/reset', { method: 'POST' }));
    } catch {
      // Safe offline fallback: always allow resetting local demo store
    }
  }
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
