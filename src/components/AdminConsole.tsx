'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Lock,
  MapPin,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';
import {
  formatLocationLabel,
  formatTimestamp,
  getCategoryAccent,
  getProgressBadgeClasses,
  getSeverityBadgeClasses,
} from '@/lib/format';
import { formatConfidencePercent } from '@/lib/privacy';
import {
  approveReport,
  getAllReportsForAdmin,
  getLastAdminCloudError,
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
      classes:
        'border-civic-teal-border bg-civic-teal-bg text-civic-teal dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-300',
      icon: CheckCircle2,
    };
  }
  if (verdict === 'FLAGGED_SUSPICIOUS') {
    return {
      label: 'FLAGGED SUSPICIOUS',
      classes:
        'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-300',
      icon: ShieldAlert,
    };
  }
  return {
    label: 'NEEDS REVIEW',
    classes:
      'border-civic-amber-border bg-civic-amber-bg text-civic-amber dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-300',
    icon: AlertTriangle,
  };
}

function AuditTrailDrawer({ entries }: { entries: AuditLogEntry[] }) {
  return (
    <details className="group border-t border-slate-400/30 pt-3 dark:border-slate-600/40">
      <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between rounded-2xl px-2.5 text-xs font-semibold text-civic-navy hover:bg-slate-300/40 dark:text-sky-300 dark:hover:bg-slate-700/40">
        <span className="inline-flex items-center gap-1.5">
          <History className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" aria-hidden="true" />
          <span>Audit Trail ({entries.length})</span>
        </span>
        <ChevronDown
          className="h-4 w-4 text-slate-600 transition-transform group-open:rotate-180 dark:text-slate-400"
          aria-hidden="true"
        />
      </summary>
      <ol className="civic-neu-inset mt-2 space-y-2 p-3.5">
        {entries.map((entry, idx) => (
          <li
            key={`${entry.timestamp}-${idx}`}
            className="flex flex-col gap-0.5 border-b border-slate-400/25 pb-2 text-xs last:border-b-0 last:pb-0 dark:border-slate-600/40"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-civic-ink dark:text-slate-100">
                {entry.action}{' '}
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {entry.actor}
                </span>
              </span>
              <span className="font-mono text-[10px] tabular-nums text-slate-600 dark:text-slate-400">
                {formatTimestamp(entry.timestamp)}
              </span>
            </div>
            {entry.note && (
              <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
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
  const categoryAccent = getCategoryAccent(report.category);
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
    <article className="civic-neu-card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-400/30 pb-3 dark:border-slate-600/40">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="font-mono text-xs font-bold tabular-nums text-civic-navy dark:text-sky-300">
            {report.tracking_id}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${categoryAccent.badgeClasses}`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${categoryAccent.dotClass}`}
              aria-hidden="true"
            />
            <span>{report.category}</span>
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getSeverityBadgeClasses(report.severity)}`}
          >
            {report.severity} Priority
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-civic-amber-border bg-civic-amber-bg px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-300">
          <Clock className="h-3 w-3" aria-hidden="true" />
          <span>Pending Human Review</span>
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Private Evidence + Comparison Map */}
        <div className="space-y-4 lg:col-span-6">
          <div className="overflow-hidden rounded-[20px] border border-slate-300/70 bg-slate-200 shadow-inner dark:border-slate-700 dark:bg-slate-800">
            <div className="h-52 w-full overflow-hidden bg-slate-200 dark:bg-slate-800 sm:h-56">
              {report.image_data ? (
                <img
                  src={report.image_data}
                  alt={`Private moderation preview for ${report.tracking_id}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center px-4 text-center text-xs text-slate-600 dark:text-slate-400">
                  No photographic evidence attached
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-slate-300/70 bg-white/85 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/85">
              <span className="inline-flex items-center gap-1 rounded-full border border-civic-teal-border bg-civic-teal-bg px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/70 dark:text-teal-300">
                <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>EXIF Stripped on Device</span>
              </span>
              <span className="font-mono text-[10px] font-medium text-slate-600 dark:text-slate-400">
                Private queue preview
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-civic-ink dark:text-slate-100">{report.title}</h3>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {report.description}
            </p>
            <p className="flex items-center gap-1.5 pt-1 text-xs text-slate-600 dark:text-slate-400">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>
                {formatLocationLabel(report.locality, report.city, report.state)}
              </span>
            </p>
          </div>

          <div className="civic-neu-inset p-3.5">
            <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">
              Exact vs. Public Privacy Comparison
            </h4>
            {report.exact_lat !== null && report.exact_lng !== null ? (
              <AdminComparisonMap
                exactLat={report.exact_lat}
                exactLng={report.exact_lng}
                publicLat={report.public_lat}
                publicLng={report.public_lng}
                trackingId={report.tracking_id}
              />
            ) : (
              <p className="rounded-xl border border-civic-teal-border bg-civic-teal-bg px-3 py-4 text-center text-xs font-medium text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-300">
                Exact coordinates purged per data minimization policy.
              </p>
            )}
          </div>
        </div>

        {/* Right: Advisory AI Screening + Human Decision Controls */}
        <div className="flex flex-col gap-4 lg:col-span-6">
          <div className="civic-neu-inset p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-civic-ink dark:text-slate-100">
                <Sparkles className="h-3.5 w-3.5 text-civic-navy dark:text-sky-400" aria-hidden="true" />
                <span>Advisory AI Pre-Screening</span>
              </span>
              <span className="rounded-full bg-white/75 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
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
              <span className="rounded-full bg-white/75 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-civic-ink dark:bg-slate-800 dark:text-slate-200">
                Confidence: {confidenceText}
              </span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {report.ai_screening.summary}
            </p>

            {report.ai_screening.flags.length > 0 ? (
              <ul className="mt-3 space-y-1 rounded-2xl border border-slate-300/70 bg-white/60 p-3 text-xs text-civic-ink dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                {report.ai_screening.flags.map((flag, i) => (
                  <li key={`${flag}-${i}`} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-civic-crimson" aria-hidden="true" />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-2xl border border-civic-teal-border/70 bg-civic-teal-bg/80 px-3 py-2 text-xs font-medium text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-300">
                No automated warning flags raised.
              </p>
            )}

            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-civic-amber-border bg-civic-amber-bg px-3 py-2 text-[11px] leading-relaxed text-civic-ink dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-100">
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-civic-amber dark:text-amber-300"
                aria-hidden="true"
              />
              <span>
                AI pre-screening is advisory only. Automated checks never
                publish or reject reports without human moderator review.
              </span>
            </div>
          </div>

          {/* Approve & Publish box */}
          <div className="civic-neu-inset p-4 ring-1 ring-emerald-600/25 dark:ring-emerald-400/30">
            <label
              htmlFor={`note-${report.id}`}
              className="block text-xs font-bold text-civic-ink dark:text-slate-100"
            >
              Moderator Approval Note (Optional)
            </label>
            <input
              id={`note-${report.id}`}
              type="text"
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="e.g. Visible road hazard confirmed; safe for public map"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300/80 bg-white/85 px-3 text-xs text-civic-ink placeholder:text-slate-500 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-slate-700 dark:bg-slate-900/85 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            <CivicButton
              variant="emerald"
              size="md"
              icon={CheckCircle2}
              filled
              loading={busy}
              onClick={() => void onApprove(report.id, adminNote)}
              className="mt-3 w-full"
            >
              {busy ? 'Processing…' : 'Approve & Publish'}
            </CivicButton>
          </div>

          {/* Expandable Reject & Purge panel */}
          <div className="civic-neu-inset p-4 ring-1 ring-rose-500/25">
            <CivicButton
              variant="crimson"
              size="md"
              icon={Trash2}
              filled
              aria-expanded={rejectOpen}
              onClick={() => {
                setRejectOpen((prev) => !prev);
                setRejectError(null);
              }}
              className="w-full"
            >
              Reject &amp; Purge Evidence
            </CivicButton>

            {rejectOpen && (
              <div className="mt-3 space-y-3 border-t border-slate-400/30 pt-3 dark:border-slate-600/40">
                <p className="text-[11px] font-medium text-civic-ink dark:text-slate-200">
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
                            : 'border-civic-crimson-border bg-white/80 text-civic-crimson hover:bg-red-50 dark:border-red-500/40 dark:bg-slate-900/70 dark:text-red-300 dark:hover:bg-red-950/50'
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
                    className="min-h-[44px] w-full rounded-xl border border-civic-crimson-border bg-white/85 px-3 text-xs text-civic-ink placeholder:text-slate-500 focus:border-civic-crimson focus:outline-none focus:ring-2 focus:ring-civic-crimson/20 dark:border-red-500/40 dark:bg-slate-900/85 dark:text-slate-100 dark:placeholder:text-slate-400"
                  />
                </div>

                {rejectError && (
                  <p className="text-xs font-medium text-civic-crimson">
                    {rejectError}
                  </p>
                )}

                <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-2">
                  <CivicButton
                    variant="crimson"
                    size="md"
                    icon={Trash2}
                    filled
                    loading={busy}
                    onClick={() => void handleRejectSubmit()}
                    className="w-full sm:flex-1"
                  >
                    {busy ? 'Purging…' : 'Confirm Purge'}
                  </CivicButton>
                  <CivicButton
                    variant="slate"
                    size="md"
                    icon={X}
                    disabled={busy}
                    onClick={() => {
                      setRejectOpen(false);
                      setRejectError(null);
                    }}
                    className="w-full sm:w-auto"
                  >
                    Cancel
                  </CivicButton>
                </div>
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
  const [showPin, setShowPin] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const [reports, setReports] = useState<CivicReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'danger'; text: string } | null>(null);
  const [cloudWarning, setCloudWarning] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshingRef = useRef(false);
  const busyIdRef = useRef<string | null>(null);

  useEffect(() => {
    busyIdRef.current = busyId;
  }, [busyId]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth', { method: 'GET', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { authenticated: false }))
      .then((data: { authenticated?: boolean }) => {
        if (active && data.authenticated) {
          setUnlocked(true);
        }
      })
      .catch(() => {
        // Keep locked safely if auth check fails
      })
      .finally(() => {
        if (active) setHydrated(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const loadReports = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent === true;
    if (silent && (refreshingRef.current || busyIdRef.current !== null)) {
      return;
    }
    refreshingRef.current = true;
    if (silent) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const data = await getAllReportsForAdmin();
      setReports(data);
      setCloudWarning(getLastAdminCloudError());
    } finally {
      refreshingRef.current = false;
      if (silent) {
        setIsRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    void loadReports();

    const handleFocus = () => {
      void loadReports({ silent: true });
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadReports({ silent: true });
      }
    };
    const handleReportsUpdated = () => {
      void loadReports({ silent: true });
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('civiclens:reports-updated', handleReportsUpdated);

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadReports({ silent: true });
      }
    }, 30_000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('civiclens:reports-updated', handleReportsUpdated);
      clearInterval(intervalId);
    };
  }, [unlocked, loadReports]);

  const showToast = (kind: 'success' | 'danger', text: string) => {
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ kind, text });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
      toastTimerRef.current = null;
    }, 5000);
  };

  const handleUnlock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedPin = pinInput.trim();
    if (!cleanedPin) {
      setPinError('Please enter your moderator PIN.');
      return;
    }

    setPinBusy(true);
    setPinError(null);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: cleanedPin }),
      });

      if (res.ok) {
        setPinInput('');
        setUnlocked(true);
        return;
      }

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 429) {
        const retryAfter = res.headers.get('Retry-After');
        setPinError(
          retryAfter
            ? `Too many failed attempts. Please wait ${retryAfter} seconds and retry.`
            : data.error || 'Too many failed attempts. Please wait before trying again.'
        );
      } else {
        setPinError(data.error || 'Invalid moderator PIN.');
      }
    } catch {
      setPinError('Unable to reach authentication service. Please retry.');
    } finally {
      setPinBusy(false);
    }
  };

  const handleLock = async () => {
    try {
      await fetch('/api/admin/auth', { method: 'DELETE' });
    } catch {
      // Clear local UI state regardless
    }
    setUnlocked(false);
    setReports([]);
    setResetConfirmOpen(false);
    setToast(null);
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
        <div className="civic-neu-card h-72 animate-pulse" />
      </div>
    );
  }

  // PIN Gate Screen
  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md px-4 py-14 sm:py-20">
        <section className="civic-neu-card p-6 text-center sm:p-8">
          <div className="civic-neu-inset mx-auto flex h-12 w-12 items-center justify-center rounded-full text-civic-navy dark:text-sky-300">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </div>

          <h1 className="mt-4 text-xl font-bold text-civic-ink dark:text-slate-100">
            Admin Verification Console
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            Private moderation queue showing exact coordinates and unapproved
            photographic evidence.
          </p>

          <form onSubmit={(e) => void handleUnlock(e)} className="mt-6 space-y-4">
            <div className="relative">
              <label htmlFor="admin-pin-input" className="sr-only">
                Moderator access PIN
              </label>
              <input
                id="admin-pin-input"
                name="moderator_code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                spellCheck={false}
                maxLength={128}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError(null);
                }}
                placeholder="Enter moderator PIN"
                className={`civic-neu-inset min-h-[52px] w-full border-0 pl-4 pr-12 text-center font-mono text-sm tracking-wide text-civic-ink placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:text-slate-100 dark:placeholder:text-slate-400 ${
                  showPin ? '' : 'civic-pin-mask'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? 'Hide moderator PIN' : 'Show moderator PIN'}
                aria-pressed={showPin}
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-300/50 hover:text-civic-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy dark:text-slate-400 dark:hover:bg-slate-700/60 dark:hover:text-slate-100"
              >
                {showPin ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {pinError && (
              <p
                role="alert"
                className="rounded-2xl border border-civic-crimson-border bg-civic-crimson-bg px-3 py-2 text-xs font-medium text-civic-crimson dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-300"
              >
                {pinError}
              </p>
            )}

            <CivicButton
              type="submit"
              variant="navy"
              size="md"
              icon={Unlock}
              filled
              loading={pinBusy}
              className="w-full"
            >
              {pinBusy ? 'Verifying…' : 'Unlock Console'}
            </CivicButton>
          </form>

          <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
            Exhibition Moderator Access — Server-verified session cookie.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-8 lg:px-8">
      {/* Header & Utility Bar */}
      <header className="civic-neu-card flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="civic-neu-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-teal-800 dark:text-teal-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Human Verification Console · Unlocked</span>
          </span>
          <h1 className="mt-2 text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-2xl">
            Moderation &amp; Privacy Review Queue
          </h1>
          <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
            Review evidence, verify privacy offsets, and approve or purge reports.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <button
            type="button"
            disabled={loading || isRefreshing}
            onClick={() => void loadReports()}
            className="civic-neu-pill inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-civic-navy transition-colors hover:bg-slate-300/60 disabled:opacity-60 dark:text-sky-300 dark:hover:bg-slate-700/70 sm:w-auto"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading || isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{loading || isRefreshing ? 'Refreshing…' : 'Refresh Queue'}</span>
          </button>

          <CivicButton
            href="/admin/qr-sheet"
            variant="navy"
            size="sm"
            icon={Printer}
            className="w-full sm:w-auto"
          >
            Print Diorama QR Sheet
          </CivicButton>

          {!resetConfirmOpen ? (
            <CivicButton
              variant="amber"
              size="sm"
              icon={RotateCcw}
              onClick={() => setResetConfirmOpen(true)}
              className="w-full sm:w-auto"
            >
              Reset Exhibition Demo Data
            </CivicButton>
          ) : (
            <div className="civic-neu-inset flex flex-col gap-2 px-3 py-2.5 sm:inline-flex sm:flex-row sm:flex-wrap sm:items-center">
              <span className="text-[11px] font-bold text-civic-ink dark:text-slate-100">
                Restore 8 seeds?
              </span>
              <CivicButton
                variant="crimson"
                size="sm"
                icon={RotateCcw}
                filled
                onClick={() => void handleConfirmReset()}
                className="w-full sm:w-auto"
              >
                Confirm Reset
              </CivicButton>
              <CivicButton
                variant="slate"
                size="sm"
                icon={X}
                onClick={() => setResetConfirmOpen(false)}
                className="w-full sm:w-auto"
              >
                Cancel
              </CivicButton>
            </div>
          )}

          <CivicButton
            variant="slate"
            size="sm"
            icon={Lock}
            onClick={() => void handleLock()}
            className="w-full sm:w-auto"
          >
            Lock Console
          </CivicButton>
        </div>
      </header>

      {/* Live toast banner */}
      {toast && (
        <div
          role="status"
          className={`mt-5 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            toast.kind === 'danger'
              ? 'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson'
              : 'border-civic-teal-border bg-civic-teal-bg text-teal-800'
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
      <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="civic-neu-card-sm flex items-center gap-3 p-3.5 ring-1 ring-amber-500/25 dark:ring-amber-400/30">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300"
            aria-hidden="true"
          >
            <Clock className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <dt className="truncate text-xs font-semibold text-amber-800 dark:text-amber-300">
              Pending Review
            </dt>
            <dd className="text-xl font-bold leading-tight tabular-nums text-slate-900 dark:text-slate-100 sm:text-2xl">
              {loading ? '—' : pendingReports.length}
            </dd>
          </div>
        </div>
        <div className="civic-neu-card-sm flex items-center gap-3 p-3.5 ring-1 ring-emerald-500/25 dark:ring-emerald-400/30">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300"
            aria-hidden="true"
          >
            <CheckCircle2 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <dt className="truncate text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Approved &amp; Live
            </dt>
            <dd className="text-xl font-bold leading-tight tabular-nums text-slate-900 dark:text-slate-100 sm:text-2xl">
              {loading ? '—' : approvedReports.length}
            </dd>
          </div>
        </div>
        <div className="civic-neu-card-sm flex items-center gap-3 p-3.5 ring-1 ring-red-500/25 dark:ring-red-400/30">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-600/15 text-red-700 dark:bg-red-400/15 dark:text-red-300"
            aria-hidden="true"
          >
            <Trash2 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <dt className="truncate text-xs font-semibold text-red-700 dark:text-red-400">
              Rejected &amp; Purged
            </dt>
            <dd className="text-xl font-bold leading-tight tabular-nums text-slate-900 dark:text-slate-100 sm:text-2xl">
              {loading ? '—' : rejectedReports.length}
            </dd>
          </div>
        </div>
        <div className="civic-neu-card-sm flex items-center gap-3 p-3.5">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              aiFlaggedCount > 0
                ? 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300'
                : 'bg-slate-300/60 text-slate-700 dark:bg-slate-700/60 dark:text-slate-300'
            }`}
            aria-hidden="true"
          >
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <dt className="truncate text-xs font-semibold text-slate-700 dark:text-slate-300">
              AI-Flagged
            </dt>
            <dd className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold leading-tight tabular-nums text-slate-900 dark:text-slate-100 sm:text-2xl">
                {loading ? '—' : aiFlaggedCount}
              </span>
              <span className="text-[10px] text-slate-600 dark:text-slate-400 sm:text-[11px]">
                advisory
              </span>
            </dd>
          </div>
        </div>
      </dl>

      {/* Cloud fallback warning banner (non-401 error) */}
      {cloudWarning && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-civic-amber-border bg-civic-amber-bg px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{cloudWarning}</span>
        </div>
      )}

      {/* Queue Tabs */}
      <div
        role="tablist"
        aria-label="Moderation queue tabs"
        className="civic-neu-inset mt-5 flex flex-col gap-1.5 p-1.5 sm:flex-row sm:flex-wrap sm:gap-2"
      >
        {(
          [
            {
              id: 'pending',
              label: 'Pending Review',
              count: pendingReports.length,
              activeClass: 'bg-amber-600 text-white shadow-sm',
            },
            {
              id: 'approved',
              label: 'Approved & Live',
              count: approvedReports.length,
              activeClass: 'bg-emerald-600 text-white shadow-sm',
            },
            {
              id: 'rejected',
              label: 'Rejected & Purged',
              count: rejectedReports.length,
              activeClass: 'bg-red-600 text-white shadow-sm',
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
              className={`inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl px-4 text-xs font-semibold transition-all sm:w-auto sm:justify-start ${
                active
                  ? tab.activeClass
                  : 'text-slate-700 hover:text-civic-ink dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-white/75 text-civic-ink dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <section className="mt-6 space-y-6">
        {loading ? (
          <div className="civic-neu-card h-64 animate-pulse" />
        ) : activeTab === 'pending' ? (
          pendingReports.length === 0 ? (
            <div className="civic-neu-card p-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-teal-700" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-civic-ink">
                Queue is completely clear!
              </p>
              <p className="mt-1 text-xs text-slate-700">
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
            <div className="civic-neu-card p-10 text-center text-sm text-slate-700">
              No approved reports are live yet.
            </div>
          ) : (
            approvedReports.map((report) => (
              <article
                key={report.id}
                className="civic-neu-card p-4 sm:p-6"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex flex-col gap-4 sm:flex-row">
                    {report.image_data && (
                      <img
                        src={report.image_data}
                        alt={report.title}
                        className="h-24 w-full shrink-0 rounded-[16px] object-cover sm:w-36"
                      />
                    )}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="font-mono text-xs font-bold text-civic-navy dark:text-sky-300">
                          {report.tracking_id}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getProgressBadgeClasses(report.public_progress)}`}
                        >
                          {report.public_progress}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-civic-ink dark:text-slate-100">
                        {report.title}
                      </h3>
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        {report.category} ·{' '}
                        {formatLocationLabel(report.locality, report.city, report.state)}
                      </p>
                      <p className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                        Confirmations: {report.upvotes} · Public Pin:{' '}
                        {report.public_lat.toFixed(4)}°,{' '}
                        {report.public_lng.toFixed(4)}°
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 lg:items-end">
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
                            className={`min-h-[38px] rounded-full px-3 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'bg-teal-700 text-white shadow-sm'
                                : 'civic-neu-pill text-civic-ink hover:bg-slate-300/60'
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>

                    <CivicButton
                      href={`/issue/${encodeURIComponent(report.tracking_id)}`}
                      variant="teal"
                      size="sm"
                      icon={ExternalLink}
                      className="w-full sm:w-auto"
                    >
                      Open Public QR Page
                    </CivicButton>
                  </div>
                </div>

                <div className="mt-4">
                  <AuditTrailDrawer entries={report.audit_log} />
                </div>
              </article>
            ))
          )
        ) : rejectedReports.length === 0 ? (
          <div className="civic-neu-card p-10 text-center text-sm text-slate-700">
            No rejected reports recorded yet.
          </div>
        ) : (
          rejectedReports.map((report) => (
            <article
              key={report.id}
              className="civic-neu-card p-4 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="font-mono text-xs font-bold text-civic-navy dark:text-sky-300">
                      {report.tracking_id}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-civic-crimson-border bg-civic-crimson-bg px-2.5 py-0.5 text-[11px] font-semibold text-civic-crimson dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-300">
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      <span>Rejected</span>
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-civic-ink dark:text-slate-100">
                    {report.title}
                  </h3>
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    {report.category} ·{' '}
                    {formatLocationLabel(report.locality, report.city, report.state)}
                  </p>
                </div>

                <span
                  className={`inline-flex max-w-full items-center gap-1.5 break-words rounded-2xl border px-3 py-1.5 text-[11px] font-semibold sm:rounded-full sm:py-1 ${
                    report.image_data === null
                      ? 'border-civic-teal-border bg-civic-teal-bg text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/70 dark:text-teal-300'
                      : 'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-300'
                  }`}
                >
                  <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {report.image_data === null
                      ? report.exact_lat === null && report.exact_lng === null
                        ? 'Evidence & Exact Coords Purged (image_data: null)'
                        : 'Photo Evidence Permanently Deleted — image_data: null'
                      : 'Warning: image_data still present'}
                  </span>
                </span>
              </div>

              <div className="civic-neu-inset mt-3 px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                <strong className="font-semibold text-civic-ink dark:text-slate-100">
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
