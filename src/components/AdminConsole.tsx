'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  EyeOff,
  History,
  KeyRound,
  Lock,
  MapPin,
  Printer,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  formatTimestamp,
  getProgressBadgeClasses,
  getSeverityBadgeClasses,
} from '@/lib/format';
import { formatConfidencePercent } from '@/lib/privacy';
import {
  approveReport,
  getAllReportsForAdmin,
  rejectAndPurgeReport,
  resetDemoData,
  updatePublicProgress,
} from '@/lib/store';
import {
  PUBLIC_PROGRESS_OPTIONS,
  type AiVerdict,
  type AuditLogEntry,
  type CivicReport,
  type PublicProgress,
} from '@/lib/types';

const AdminComparisonMap = dynamic(
  () =>
    import('@/components/AdminComparisonMap').then(
      (mod) => mod.AdminComparisonMap
    ),
  {
    ssr: false,
    loading: () => (
      <div className="civic-map-grid flex h-56 items-center justify-center rounded-xl border border-civic-border text-xs text-civic-subtle">
        Loading exact vs. public comparison map…
      </div>
    ),
  }
);

const ADMIN_UNLOCK_KEY = 'civiclens_admin_unlocked_v1';
const EXPECTED_PIN = process.env.NEXT_PUBLIC_ADMIN_PIN?.trim() || '2047';
const IS_FOUR_DIGIT_PIN = /^\d{4}$/.test(EXPECTED_PIN);

const REJECTION_QUICK_PICKS = [
  'Blurry / unclear photographic evidence',
  'Not a public civic infrastructure issue',
  'Duplicate of an existing verified report',
  'Suspected manipulated, stock, or AI-generated image',
  'Contains identifiable private individuals or license plates',
] as const;

type AdminTab = 'pending' | 'approved' | 'rejected';

function getAiVerdictMeta(verdict: AiVerdict): {
  label: string;
  classes: string;
  icon: typeof CheckCircle2;
} {
  if (verdict === 'LIKELY_VALID') {
    return {
      label: 'LIKELY VALID',
      classes: 'border-civic-teal-border bg-civic-teal-bg text-civic-teal',
      icon: CheckCircle2,
    };
  }
  if (verdict === 'FLAGGED_SUSPICIOUS') {
    return {
      label: 'FLAGGED SUSPICIOUS',
      classes:
        'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson',
      icon: ShieldAlert,
    };
  }
  return {
    label: 'NEEDS REVIEW',
    classes: 'border-civic-amber-border bg-civic-amber-bg text-civic-amber',
    icon: AlertTriangle,
  };
}

function AuditTrailDrawer({ entries }: { entries: AuditLogEntry[] }) {
  return (
    <details className="group border-t border-civic-border pt-3">
      <summary className="flex min-h-[36px] cursor-pointer list-none items-center justify-between rounded-lg px-2 text-xs font-semibold text-civic-navy hover:bg-slate-50">
        <span className="inline-flex items-center gap-1.5">
          <History className="h-3.5 w-3.5 text-civic-muted" aria-hidden="true" />
          <span>Audit Trail ({entries.length})</span>
        </span>
        <ChevronDown
          className="h-4 w-4 text-civic-subtle transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <ol className="mt-2 space-y-2 rounded-lg border border-civic-border bg-civic-canvas p-3">
        {entries.map((entry, idx) => (
          <li
            key={`${entry.timestamp}-${idx}`}
            className="flex flex-col gap-0.5 border-b border-civic-border pb-2 text-xs last:border-b-0 last:pb-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-civic-ink">
                {entry.action}{' '}
                <span className="rounded bg-civic-surface px-1.5 py-0.5 text-[10px] font-medium text-civic-subtle border border-civic-border">
                  {entry.actor}
                </span>
              </span>
              <span className="font-mono text-[10px] tabular-nums text-civic-subtle">
                {formatTimestamp(entry.timestamp)}
              </span>
            </div>
            {entry.note && (
              <p className="text-[11px] leading-relaxed text-civic-muted">
                {entry.note}
              </p>
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}

interface PendingReviewCardProps {
  report: CivicReport;
  busy: boolean;
  onApprove: (id: string, note: string) => Promise<void>;
  onReject: (id: string, reason: string) => Promise<void>;
}

function PendingReviewCard({
  report,
  busy,
  onApprove,
  onReject,
}: PendingReviewCardProps) {
  const [adminNote, setAdminNote] = useState('');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  const aiMeta = getAiVerdictMeta(report.ai_screening.verdict);
  const VerdictIcon = aiMeta.icon;
  const confidenceText = formatConfidencePercent(report.ai_screening.confidence);
  const modeLabel =
    report.ai_screening.mode === 'GEMINI_VISION'
      ? 'Gemini Vision'
      : 'Offline Fallback';

  const handleRejectSubmit = async () => {
    const cleaned = rejectionReason.trim();
    if (cleaned.length < 5) {
      setRejectError('Please select a quick-pick chip or enter a rejection reason.');
      return;
    }
    setRejectError(null);
    await onReject(report.id, cleaned);
  };

  return (
    <article className="rounded-xl border border-civic-border bg-civic-surface p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-civic-border pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-bold tabular-nums text-civic-navy">
            {report.tracking_id}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-civic-navy">
            {report.category}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getSeverityBadgeClasses(report.severity)}`}
          >
            {report.severity} Priority
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-civic-amber-border bg-civic-amber-bg px-2.5 py-0.5 text-[11px] font-semibold text-civic-amber">
          <Clock className="h-3 w-3" aria-hidden="true" />
          <span>Pending Human Review</span>
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Private Evidence + Comparison Map */}
        <div className="space-y-4 lg:col-span-6">
          <div className="relative overflow-hidden rounded-xl border border-civic-border bg-slate-100">
            {report.image_data ? (
              <img
                src={report.image_data}
                alt={`Private moderation preview for ${report.tracking_id}`}
                className="max-h-72 w-full object-cover"
              />
            ) : (
              <div className="flex h-48 items-center justify-center text-xs text-civic-subtle">
                No photographic evidence attached
              </div>
            )}
            <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border border-civic-teal-border bg-civic-teal-bg/95 px-2.5 py-0.5 text-[11px] font-semibold text-civic-teal">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              <span>EXIF Stripped on Device</span>
            </span>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-civic-ink">{report.title}</h3>
            <p className="text-sm leading-relaxed text-civic-muted">
              {report.description}
            </p>
            <p className="flex items-center gap-1.5 pt-1 text-xs text-civic-subtle">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-civic-teal" aria-hidden="true" />
              <span>
                {report.locality} ({report.city}, {report.state})
              </span>
            </p>
          </div>

          <div>
            <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-civic-subtle">
              Exact vs. Public Privacy Comparison
            </h4>
            <AdminComparisonMap
              exactLat={report.exact_lat}
              exactLng={report.exact_lng}
              publicLat={report.public_lat}
              publicLng={report.public_lng}
              trackingId={report.tracking_id}
            />
          </div>
        </div>

        {/* Right: Advisory AI Screening + Human Decision Controls */}
        <div className="flex flex-col gap-4 lg:col-span-6">
          <div className="rounded-xl border border-civic-border bg-civic-canvas p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-civic-ink">
                <Sparkles className="h-3.5 w-3.5 text-civic-navy" aria-hidden="true" />
                <span>Advisory AI Pre-Screening</span>
              </span>
              <span className="rounded-full border border-civic-border bg-civic-surface px-2.5 py-0.5 text-[10px] font-semibold text-civic-muted">
                {modeLabel}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${aiMeta.classes}`}
              >
                <VerdictIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{aiMeta.label}</span>
              </span>
              <span className="rounded-full border border-civic-border bg-civic-surface px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-civic-ink">
                Confidence: {confidenceText}
              </span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-civic-muted">
              {report.ai_screening.summary}
            </p>

            {report.ai_screening.flags.length > 0 ? (
              <ul className="mt-3 space-y-1 rounded-lg border border-civic-border bg-civic-surface p-3 text-xs text-civic-ink">
                {report.ai_screening.flags.map((flag, i) => (
                  <li key={`${flag}-${i}`} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-civic-crimson" aria-hidden="true" />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-lg border border-civic-teal-border/60 bg-civic-teal-bg/60 px-3 py-2 text-xs font-medium text-civic-teal">
                No automated warning flags raised.
              </p>
            )}

            <div className="mt-3 flex items-start gap-2 rounded-lg border border-civic-amber-border bg-civic-amber-bg px-3 py-2 text-[11px] leading-relaxed text-civic-ink">
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-civic-amber"
                aria-hidden="true"
              />
              <span>
                AI pre-screening is advisory only. Automated checks never
                publish or reject reports without human moderator review.
              </span>
            </div>
          </div>

          {/* Approve & Publish box */}
          <div className="rounded-xl border border-civic-teal-border bg-civic-teal-bg/40 p-4">
            <label
              htmlFor={`note-${report.id}`}
              className="block text-xs font-semibold text-civic-ink"
            >
              Moderator Approval Note (Optional)
            </label>
            <input
              id={`note-${report.id}`}
              type="text"
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="e.g. Visible road hazard confirmed; safe for public map"
              className="mt-1.5 min-h-[42px] w-full rounded-lg border border-civic-border bg-civic-surface px-3 text-xs text-civic-ink placeholder:text-civic-subtle focus:border-civic-teal focus:outline-none focus:ring-2 focus:ring-civic-teal/20"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void onApprove(report.id, adminNote)}
              className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-civic-teal px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{busy ? 'Processing…' : 'Approve & Publish'}</span>
            </button>
          </div>

          {/* Expandable Reject & Purge panel */}
          <div className="rounded-xl border border-civic-crimson-border/80 bg-civic-crimson-bg/40 p-4">
            <button
              type="button"
              onClick={() => {
                setRejectOpen((prev) => !prev);
                setRejectError(null);
              }}
              aria-expanded={rejectOpen}
              className="inline-flex min-h-[40px] w-full items-center justify-between text-sm font-semibold text-civic-crimson"
            >
              <span className="inline-flex items-center gap-2">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Reject &amp; Purge Evidence</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${rejectOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {rejectOpen && (
              <div className="mt-3 space-y-3 border-t border-civic-crimson-border/60 pt-3">
                <p className="text-[11px] font-medium text-civic-ink">
                  Select a quick-pick reason or write your own. Rejecting{' '}
                  <strong>permanently deletes the photo</strong> (
                  <code className="font-mono">image_data = null</code>).
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {REJECTION_QUICK_PICKS.map((chip) => {
                    const active = rejectionReason === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setRejectionReason(chip);
                          setRejectError(null);
                        }}
                        className={`rounded-full border px-2.5 py-1 text-left text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-civic-crimson bg-civic-crimson text-white'
                            : 'border-civic-crimson-border bg-civic-surface text-civic-crimson hover:bg-red-50'
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label
                    htmlFor={`reject-reason-${report.id}`}
                    className="sr-only"
                  >
                    Rejection reason
                  </label>
                  <input
                    id={`reject-reason-${report.id}`}
                    type="text"
                    value={rejectionReason}
                    onChange={(e) => {
                      setRejectionReason(e.target.value);
                      setRejectError(null);
                    }}
                    placeholder="Enter reason for rejection & evidence purge…"
                    className="min-h-[42px] w-full rounded-lg border border-civic-crimson-border bg-civic-surface px-3 text-xs text-civic-ink placeholder:text-civic-subtle focus:border-civic-crimson focus:outline-none focus:ring-2 focus:ring-civic-crimson/20"
                  />
                </div>

                {rejectError && (
                  <p className="text-xs font-medium text-civic-crimson">
                    {rejectError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRejectSubmit()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-civic-crimson px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {busy ? 'Purging…' : 'Confirm Reject & Permanently Purge'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5">
        <AuditTrailDrawer entries={report.audit_log} />
      </div>
    </article>
  );
}

export function AdminConsole() {
  const [hydrated, setHydrated] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [reports, setReports] = useState<CivicReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'danger'; text: string } | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  useEffect(() => {
    setHydrated(true);
    try {
      if (window.sessionStorage.getItem(ADMIN_UNLOCK_KEY) === 'true') {
        setUnlocked(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAllReportsForAdmin();
      setReports(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (unlocked) {
      void loadReports();
    }
  }, [unlocked, loadReports]);

  const showToast = (kind: 'success' | 'danger', text: string) => {
    setToast({ kind, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  const handleUnlock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pinInput.trim() === EXPECTED_PIN) {
      setPinError(null);
      setPinInput('');
      setUnlocked(true);
      try {
        window.sessionStorage.setItem(ADMIN_UNLOCK_KEY, 'true');
      } catch {
        // Ignore storage restriction
      }
    } else {
      setPinError('Incorrect 4-digit moderator PIN. Please try again.');
    }
  };

  const handleLock = () => {
    setUnlocked(false);
    setReports([]);
    setResetConfirmOpen(false);
    setToast(null);
    try {
      window.sessionStorage.removeItem(ADMIN_UNLOCK_KEY);
    } catch {
      // Ignore storage restriction
    }
  };

  const handleApprove = async (id: string, note: string) => {
    setBusyId(id);
    try {
      const updated = await approveReport(id, note);
      if (updated) {
        setReports((prev) =>
          prev.map((item) => (item.id === id ? updated : item))
        );
        showToast(
          'success',
          `${updated.tracking_id} approved and published using generalized ~200m coordinates.`
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string, reason: string) => {
    setBusyId(id);
    try {
      const updated = await rejectAndPurgeReport(id, reason);
      if (updated) {
        setReports((prev) =>
          prev.map((item) => (item.id === id ? updated : item))
        );
        showToast(
          'danger',
          `${updated.tracking_id} rejected. Photographic evidence permanently purged (image_data: null).`
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleProgressChange = async (id: string, progress: PublicProgress) => {
    setBusyId(id);
    try {
      const updated = await updatePublicProgress(id, progress);
      if (updated) {
        setReports((prev) =>
          prev.map((item) => (item.id === id ? updated : item))
        );
        showToast(
          'success',
          `${updated.tracking_id} progress updated to "${progress}".`
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReset = async () => {
    const fresh = await resetDemoData();
    setReports(fresh);
    setResetConfirmOpen(false);
    setActiveTab('pending');
    showToast(
      'success',
      'Exhibition demo dataset reset to the 8 clean seed reports.'
    );
  };

  const pendingReports = useMemo(
    () => reports.filter((r) => r.status === 'PENDING_VERIFICATION'),
    [reports]
  );
  const approvedReports = useMemo(
    () => reports.filter((r) => r.status === 'APPROVED'),
    [reports]
  );
  const rejectedReports = useMemo(
    () => reports.filter((r) => r.status === 'REJECTED'),
    [reports]
  );
  const aiFlaggedCount = useMemo(
    () =>
      reports.filter(
        (r) =>
          r.ai_screening.verdict === 'FLAGGED_SUSPICIOUS' ||
          (r.status === 'PENDING_VERIFICATION' &&
            r.ai_screening.verdict === 'NEEDS_REVIEW')
      ).length,
    [reports]
  );

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-md px-4 py-20">
        <div className="h-72 animate-pulse rounded-xl border border-civic-border bg-civic-surface" />
      </div>
    );
  }

  // PIN Gate Screen
  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:py-20">
        <section className="rounded-xl border border-civic-border bg-civic-surface p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-civic-border bg-civic-canvas text-civic-navy">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </div>

          <h1 className="mt-4 text-xl font-bold text-civic-ink">
            Admin Verification Console
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-civic-muted">
            Private moderation queue showing exact coordinates and unapproved
            photographic evidence.
          </p>

          <form onSubmit={handleUnlock} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-pin-input" className="sr-only">
                4-digit Moderator PIN
              </label>
              <input
                id="admin-pin-input"
                type="password"
                inputMode={IS_FOUR_DIGIT_PIN ? 'numeric' : 'text'}
                pattern={IS_FOUR_DIGIT_PIN ? '[0-9]*' : undefined}
                maxLength={IS_FOUR_DIGIT_PIN ? 4 : 64}
                autoComplete="off"
                value={pinInput}
                onChange={(e) => {
                  const val = IS_FOUR_DIGIT_PIN
                    ? e.target.value.replace(/\D/g, '').slice(0, 4)
                    : e.target.value;
                  setPinInput(val);
                  setPinError(null);
                }}
                placeholder={IS_FOUR_DIGIT_PIN ? '••••' : 'Enter team passcode'}
                className={`min-h-[52px] w-full rounded-lg border border-civic-border bg-civic-canvas px-4 text-center font-mono text-civic-ink placeholder:text-slate-300 focus:border-civic-navy focus:bg-civic-surface focus:outline-none focus:ring-2 focus:ring-civic-navy/15 ${
                  IS_FOUR_DIGIT_PIN ? 'text-2xl tracking-[0.5em]' : 'text-sm tracking-normal'
                }`}
              />
            </div>

            {pinError && (
              <p
                role="alert"
                className="rounded-lg border border-civic-crimson-border bg-civic-crimson-bg px-3 py-2 text-xs font-medium text-civic-crimson"
              >
                {pinError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-civic-navy px-4 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Unlock Console</span>
            </button>
          </form>

          <p className="mt-4 text-xs text-civic-subtle">
            Exhibition Moderator Access — Enter 4-digit team PIN.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Header & Utility Bar */}
      <header className="flex flex-col gap-4 rounded-xl border border-civic-border bg-civic-surface p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-civic-teal-border bg-civic-teal-bg px-2.5 py-0.5 text-[11px] font-semibold text-civic-teal">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Human Verification Console · Unlocked</span>
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-civic-ink">
            Moderation &amp; Privacy Review Queue
          </h1>
          <p className="mt-0.5 text-xs text-civic-muted">
            Inspect evidence, compare exact vs. generalized coordinates, and
            approve or permanently purge submissions.
          </p>
        </div>

      <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/qr-sheet"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-civic-navy bg-civic-navy px-3.5 text-xs font-semibold text-white transition-colors hover:bg-civic-navy-hover"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print Diorama QR Sheet</span>
          </Link>

          {!resetConfirmOpen ? (
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-civic-border bg-civic-surface px-3.5 text-xs font-semibold text-civic-ink transition-colors hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Exhibition Demo Data</span>
            </button>
          ) : (
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-civic-amber-border bg-civic-amber-bg px-2.5 py-1.5">
              <span className="text-[11px] font-semibold text-civic-ink">
                Restore 8 seeds?
              </span>
              <button
                type="button"
                onClick={() => void handleConfirmReset()}
                className="min-h-[36px] rounded-md bg-civic-crimson px-2.5 text-[11px] font-semibold text-white hover:bg-red-700"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="min-h-[36px] rounded-md border border-civic-border bg-civic-surface px-2.5 text-[11px] font-medium text-civic-ink hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleLock}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-civic-border bg-civic-canvas px-3.5 text-xs font-semibold text-civic-muted transition-colors hover:bg-slate-100 hover:text-civic-ink"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lock Console</span>
          </button>
        </div>
      </header>

      {/* Live toast banner */}
      {toast && (
        <div
          role="status"
          className={`mt-4 flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-semibold ${
            toast.kind === 'danger'
              ? 'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson'
              : 'border-civic-teal-border bg-civic-teal-bg text-civic-teal'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[11px] underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Live Summary Strip */}
      <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-civic-amber-border bg-civic-amber-bg p-4">
          <dt className="text-xs font-semibold text-civic-amber">
            Pending Review
          </dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums text-civic-ink">
            {loading ? '—' : pendingReports.length}
          </dd>
        </div>
        <div className="rounded-xl border border-civic-teal-border bg-civic-teal-bg p-4">
          <dt className="text-xs font-semibold text-civic-teal">
            Approved &amp; Live
          </dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums text-civic-ink">
            {loading ? '—' : approvedReports.length}
          </dd>
        </div>
        <div className="rounded-xl border border-civic-crimson-border bg-civic-crimson-bg p-4">
          <dt className="text-xs font-semibold text-civic-crimson">
            Rejected &amp; Purged
          </dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums text-civic-ink">
            {loading ? '—' : rejectedReports.length}
          </dd>
        </div>
        <div className="rounded-xl border border-civic-border bg-civic-surface p-4">
          <dt className="text-xs font-semibold text-civic-navy">AI-Flagged</dt>
          <dd className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-civic-ink">
              {loading ? '—' : aiFlaggedCount}
            </span>
            <span className="text-[11px] text-civic-subtle">advisory flags</span>
          </dd>
        </div>
      </dl>

      {/* Queue Tabs */}
      <div
        role="tablist"
        aria-label="Moderation queue tabs"
        className="mt-6 flex flex-wrap gap-2 border-b border-civic-border pb-3"
      >
        {(
          [
            {
              id: 'pending',
              label: 'Pending Review',
              count: pendingReports.length,
            },
            {
              id: 'approved',
              label: 'Approved & Live',
              count: approvedReports.length,
            },
            {
              id: 'rejected',
              label: 'Rejected & Purged',
              count: rejectedReports.length,
            },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors ${
                active
                  ? 'border-civic-navy bg-civic-navy text-white'
                  : 'border-civic-border bg-civic-surface text-civic-muted hover:border-slate-300 hover:text-civic-ink'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-civic-ink'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <section className="mt-5 space-y-5">
        {loading ? (
          <div className="h-64 animate-pulse rounded-xl border border-civic-border bg-civic-surface" />
        ) : activeTab === 'pending' ? (
          pendingReports.length === 0 ? (
            <div className="rounded-xl border border-civic-border bg-civic-surface p-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-civic-teal" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-civic-ink">
                Queue is completely clear!
              </p>
              <p className="mt-1 text-xs text-civic-subtle">
                Every pending citizen submission has been reviewed by a human
                moderator. Submit a test report on /report or reset demo data.
              </p>
            </div>
          ) : (
            pendingReports.map((report) => (
              <PendingReviewCard
                key={report.id}
                report={report}
                busy={busyId === report.id}
                onApprove={handleApprove}
                onReject={handleReject}
              />
            ))
          )
        ) : activeTab === 'approved' ? (
          approvedReports.length === 0 ? (
            <div className="rounded-xl border border-civic-border bg-civic-surface p-10 text-center text-sm text-civic-subtle">
              No approved reports are live yet.
            </div>
          ) : (
            approvedReports.map((report) => (
              <article
                key={report.id}
                className="rounded-xl border border-civic-border bg-civic-surface p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex flex-col gap-4 sm:flex-row">
                    {report.image_data && (
                      <img
                        src={report.image_data}
                        alt={report.title}
                        className="h-24 w-full shrink-0 rounded-lg border border-civic-border object-cover sm:w-36"
                      />
                    )}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-civic-navy">
                          {report.tracking_id}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getProgressBadgeClasses(report.public_progress)}`}
                        >
                          {report.public_progress}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-civic-ink">
                        {report.title}
                      </h3>
                      <p className="text-xs text-civic-muted">
                        {report.category} · {report.locality}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-civic-subtle">
                        Confirmations: {report.upvotes} · Public Pin:{' '}
                        {report.public_lat.toFixed(4)}°,{' '}
                        {report.public_lng.toFixed(4)}°
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 lg:items-end">
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Update progress for ${report.tracking_id}`}>
                      {PUBLIC_PROGRESS_OPTIONS.map((option) => {
                        const active = report.public_progress === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            disabled={active || busyId === report.id}
                            onClick={() =>
                              void handleProgressChange(report.id, option)
                            }
                            aria-pressed={active}
                            className={`min-h-[36px] rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'border-civic-teal bg-civic-teal text-white'
                                : 'border-civic-border bg-civic-canvas text-civic-muted hover:border-civic-navy hover:text-civic-ink'
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>

                    <Link
                      href={`/issue/${encodeURIComponent(report.tracking_id)}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-civic-border bg-civic-surface px-3.5 text-xs font-semibold text-civic-navy hover:bg-slate-50"
                    >
                      <span>Open Public QR Page</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                <div className="mt-4">
                  <AuditTrailDrawer entries={report.audit_log} />
                </div>
              </article>
            ))
          )
        ) : rejectedReports.length === 0 ? (
          <div className="rounded-xl border border-civic-border bg-civic-surface p-10 text-center text-sm text-civic-subtle">
            No rejected reports recorded yet.
          </div>
        ) : (
          rejectedReports.map((report) => (
            <article
              key={report.id}
              className="rounded-xl border border-civic-border bg-civic-surface p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-civic-navy">
                      {report.tracking_id}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-civic-crimson-border bg-civic-crimson-bg px-2.5 py-0.5 text-[11px] font-semibold text-civic-crimson">
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      <span>Rejected</span>
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-civic-ink">
                    {report.title}
                  </h3>
                  <p className="text-xs text-civic-muted">
                    {report.category} · {report.locality}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                    report.image_data === null
                      ? 'border-civic-teal-border bg-civic-teal-bg text-civic-teal'
                      : 'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson'
                  }`}
                >
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {report.image_data === null
                      ? 'Photo Evidence Permanently Deleted — image_data: null'
                      : 'Warning: image_data still present'}
                  </span>
                </span>
              </div>

              <div className="mt-3 rounded-lg border border-civic-border bg-civic-canvas px-3.5 py-2.5 text-xs text-civic-muted">
                <strong className="font-semibold text-civic-ink">
                  Rejection Reason:
                </strong>{' '}
                {report.rejection_reason ?? 'No reason recorded'}
              </div>

              <div className="mt-4">
                <AuditTrailDrawer entries={report.audit_log} />
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
