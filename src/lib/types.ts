export type ReportCategory =
  | 'Damaged Roads'
  | 'Sanitation & Garbage'
  | 'Drainage & Waterlogging'
  | 'Streetlights & Safety'
  | 'Water Supply'
  | 'Public Facilities';

export type ReportSeverity = 'Low' | 'Medium' | 'High';

export type ReportStatus = 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED';

export type PublicProgress =
  | 'Reported & Verified'
  | 'Community Highlighted'
  | 'Marked Resolved';

export type AiVerdict = 'LIKELY_VALID' | 'NEEDS_REVIEW' | 'FLAGGED_SUSPICIOUS';

export type AiScreeningMode = 'GEMINI_VISION' | 'FALLBACK_HEURISTIC';

export type AuditActor = 'Citizen' | 'AI Screener' | 'Admin Moderator';

export type StorageMode = 'CLOUD_SUPABASE' | 'LOCAL_SAFE_MODE';

export interface AiScreeningResult {
  verdict: AiVerdict;
  /** Normalized confidence score between 0.0 and 1.0 */
  confidence: number;
  flags: string[];
  summary: string;
  mode: AiScreeningMode;
}

export interface AuditLogEntry {
  timestamp: string;
  action: string;
  actor: AuditActor;
  note: string;
}

export interface CivicReport {
  id: string;
  /** Format: CL-2026-XXXX (uppercase alphanumeric) */
  tracking_id: string;
  title: string;
  description: string;
  category: ReportCategory;
  severity: ReportSeverity;
  locality: string;
  city: string;
  state: string;
  /** PRIVATE — visible only inside the Admin Verification Console; null after rejection purge */
  exact_lat: number | null;
  /** PRIVATE — visible only inside the Admin Verification Console; null after rejection purge */
  exact_lng: number | null;
  /** PUBLIC — deterministically generalized ~150-250m from exact location */
  public_lat: number;
  /** PUBLIC — deterministically generalized ~150-250m from exact location */
  public_lng: number;
  /** Compressed EXIF-stripped URL or base64 data URL; MUST be null when rejected */
  image_data: string | null;
  exif_stripped: boolean;
  status: ReportStatus;
  public_progress: PublicProgress;
  ai_screening: AiScreeningResult;
  rejection_reason: string | null;
  /** Labeled "Confirmations / Also Affected" in citizen UI */
  upvotes: number;
  audit_log: AuditLogEntry[];
  created_at: string;
  updated_at: string;
}

/**
 * Strictly sanitized projection for public UI components.
 * Omits private exact coordinates and internal moderation/AI metadata.
 */
export type PublicCivicReport = Omit<
  CivicReport,
  'exact_lat' | 'exact_lng' | 'ai_screening' | 'rejection_reason' | 'audit_log'
>;

export interface PublicTimelineEntry {
  timestamp: string;
  action: string;
  actor: AuditActor;
}

/**
 * Minimal status projection returned by Tracking ID lookup.
 * Never exposes exact coordinates or unapproved photographic evidence.
 */
export interface TrackingReportSummary {
  tracking_id: string;
  title: string;
  category: ReportCategory;
  severity: ReportSeverity;
  locality: string;
  city: string;
  state: string;
  status: ReportStatus;
  public_progress: PublicProgress;
  image_data: string | null;
  exif_stripped: boolean;
  rejection_reason: string | null;
  upvotes: number;
  timeline: PublicTimelineEntry[];
  created_at: string;
  updated_at: string;
}

export interface CreateReportInput {
  title: string;
  description: string;
  category: ReportCategory;
  severity: ReportSeverity;
  locality: string;
  city: string;
  state: string;
  exact_lat: number;
  exact_lng: number;
  image_data: string | null;
  exif_stripped: boolean;
  ai_screening?: AiScreeningResult;
}

export const REPORT_CATEGORIES: readonly ReportCategory[] = [
  'Damaged Roads',
  'Sanitation & Garbage',
  'Drainage & Waterlogging',
  'Streetlights & Safety',
  'Water Supply',
  'Public Facilities',
] as const;

export const REPORT_SEVERITIES: readonly ReportSeverity[] = [
  'Low',
  'Medium',
  'High',
] as const;

export const PUBLIC_PROGRESS_OPTIONS: readonly PublicProgress[] = [
  'Reported & Verified',
  'Community Highlighted',
  'Marked Resolved',
] as const;

export interface CreateReportOptions {
  /** Explicitly save only to browser localStorage (offline exhibition backup). */
  allowLocalFallback?: boolean;
}

export interface CreateReportResult {
  report: CivicReport;
  syncedTo: StorageMode;
}

/** Network timeout in milliseconds for cloud reads */
export const SUPABASE_TIMEOUT_MS = 8000;

/** Network timeout in milliseconds for mobile photo submissions & admin mutations */
export const SUPABASE_SUBMIT_TIMEOUT_MS = 15000;
