'use client';

import dynamic from 'next/dynamic';
import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Construction,
  Copy,
  Droplets,
  Info,
  Lightbulb,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Waves,
} from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';
import {
  DEFAULT_RANGIA_COORDS,
  getCategoryAccent,
  getSeverityBadgeClasses,
} from '@/lib/format';
import {
  generateUuid,
  stripImageExifAndCompress,
  type StrippedImageResult,
} from '@/lib/privacy';
import { createReport, hasCloudCredentials } from '@/lib/store';
import {
  REPORT_CATEGORIES,
  REPORT_SEVERITIES,
  type AiScreeningResult,
  type CivicReport,
  type ReportCategory,
  type ReportSeverity,
  type StorageMode,
} from '@/lib/types';

const LocationPicker = dynamic(
  () => import('@/components/LocationPicker').then((mod) => mod.LocationPicker),
  {
    ssr: false,
    loading: () => (
      <div className="civic-map-grid flex h-[360px] items-center justify-center rounded-xl border border-civic-border text-xs font-medium text-civic-subtle">
        Loading privacy-aware location picker…
      </div>
    ),
  }
);

const CATEGORY_ICONS: Record<ReportCategory, typeof Construction> = {
  'Damaged Roads': Construction,
  'Sanitation & Garbage': Trash2,
  'Drainage & Waterlogging': Waves,
  'Streetlights & Safety': Lightbulb,
  'Water Supply': Droplets,
  'Public Facilities': Building2,
};

const SEVERITY_DESCRIPTIONS: Record<ReportSeverity, string> = {
  Low: 'Minor inconvenience with low immediate safety risk.',
  Medium: 'Noticeable disruption affecting daily neighborhood use.',
  High: 'Serious hazard or major public infrastructure breakdown.',
};

const STEPS = [
  { num: 1, label: 'Problem' },
  { num: 2, label: 'Evidence' },
  { num: 3, label: 'Location' },
  { num: 4, label: 'Review' },
] as const;

const SUBMIT_STAGES = [
  'Verifying EXIF-free image...',
  'Running advisory AI pre-screening...',
  'Saving privately to Human Verification Queue...',
] as const;

function formatKB(kb: number): string {
  if (kb >= 1024) {
    return `${(kb / 1024).toFixed(2)} MB`;
  }
  return `${Math.round(kb)} KB`;
}

function makePreviewSeed(): string {
  return `preview-${generateUuid().slice(0, 8)}`;
}

export function ReportWizard() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 1 fields
  const [category, setCategory] = useState<ReportCategory>('Damaged Roads');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<ReportSeverity>('Medium');

  // Step 2 fields
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [processingImage, setProcessingImage] = useState(false);
  const [imageResult, setImageResult] = useState<StrippedImageResult | null>(null);

  // Step 3 fields
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: DEFAULT_RANGIA_COORDS.lat,
    lng: DEFAULT_RANGIA_COORDS.lng,
  });
  const [previewSeed, setPreviewSeed] = useState<string>(() => makePreviewSeed());
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Assam');

  // Step 4 submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitStage, setSubmitStage] = useState(0);
  const [receipt, setReceipt] = useState<CivicReport | null>(null);
  const [syncDestination, setSyncDestination] = useState<StorageMode | null>(null);
  const [cloudSubmitFailed, setCloudSubmitFailed] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const lastScreeningRef = useRef<AiScreeningResult | null>(null);

  const handleImageFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }

    setProcessingImage(true);
    try {
      const cleaned = await stripImageExifAndCompress(file);
      setImageResult(cleaned);
    } catch (err) {
      setImageResult(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not process this photograph. Please try another JPG, PNG, or WebP image.'
      );
    } finally {
      setProcessingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    void handleImageFile(file);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    void handleImageFile(file);
  };

  const validateStep = (targetStep: 1 | 2 | 3): boolean => {
    setErrorMsg(null);
    if (targetStep === 1) {
      const t = title.trim();
      const d = description.trim();
      if (t.length < 8) {
        setErrorMsg('Please enter an issue title of at least 8 characters.');
        return false;
      }
      if (t.length > 100) {
        setErrorMsg('Issue title must be 100 characters or fewer.');
        return false;
      }
      if (d.length < 20) {
        setErrorMsg(
          'Please describe the civic issue in at least 20 characters (include a nearby landmark if possible).'
        );
        return false;
      }
      if (d.length > 600) {
        setErrorMsg('Description must be 600 characters or fewer.');
        return false;
      }
      return true;
    }

    if (targetStep === 2) {
      if (!imageResult) {
        setErrorMsg(
          'Please attach a photograph so moderators can verify the condition. EXIF metadata is stripped automatically inside your browser.'
        );
        return false;
      }
      return true;
    }

    if (targetStep === 3) {
      if (locality.trim().length < 3) {
        setErrorMsg('Please enter a Locality or Nearest Landmark (min 3 characters).');
        return false;
      }
      if (city.trim().length < 2) {
        setErrorMsg('Please enter your City or Town.');
        return false;
      }
      if (stateName.trim().length < 2) {
        setErrorMsg('Please enter the State name.');
        return false;
      }
      return true;
    }

    return true;
  };

  const goNext = () => {
    if (step === 1 && validateStep(1)) setStep(2);
    else if (step === 2 && validateStep(2)) setStep(3);
    else if (step === 3 && validateStep(3)) setStep(4);
  };

  const goBack = () => {
    setErrorMsg(null);
    setCloudSubmitFailed(false);
    setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : 1));
  };

  const runFinalSubmit = async (allowLocalFallback = false) => {
    if (submitting) return;
    if (!validateStep(1)) {
      setStep(1);
      return;
    }
    if (!validateStep(2)) {
      setStep(2);
      return;
    }
    if (!validateStep(3)) {
      setStep(3);
      return;
    }
    if (!imageResult) return;

    setSubmitting(true);
    setErrorMsg(null);
    if (allowLocalFallback) {
      setCloudSubmitFailed(false);
    }

    try {
      let screening: AiScreeningResult = lastScreeningRef.current ?? {
        verdict: 'NEEDS_REVIEW',
        confidence: 0.5,
        flags: ['Automated screening unreachable'],
        summary:
          'Pre-screening could not be reached; queued safely for mandatory human moderator verification.',
        mode: 'FALLBACK_HEURISTIC',
      };

      if (!allowLocalFallback || !lastScreeningRef.current) {
        // Stage 1: Confirm client-side EXIF-stripped output
        setSubmitStage(0);
        await new Promise((resolve) => setTimeout(resolve, 350));

        // Stage 2: Call advisory pre-screening API route (never auto-publishes)
        setSubmitStage(1);
        try {
          const response = await fetch('/api/screen-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageDataUrl: imageResult.dataUrl,
              title: title.trim(),
              category,
              description: description.trim(),
              locality: locality.trim(),
            }),
          });
          if (response.ok) {
            screening = (await response.json()) as AiScreeningResult;
            lastScreeningRef.current = screening;
          }
        } catch {
          // Keep safe fallback screening if browser is completely offline
        }
      }

      // Stage 3: Save privately into PENDING_VERIFICATION queue
      setSubmitStage(2);
      const result = await createReport(
        {
          title: title.trim(),
          description: description.trim(),
          category,
          severity,
          locality: locality.trim(),
          city: city.trim(),
          state: stateName.trim(),
          exact_lat: coords.lat,
          exact_lng: coords.lng,
          image_data: imageResult.dataUrl,
          exif_stripped: imageResult.exifStripped,
          ai_screening: screening,
        },
        { allowLocalFallback }
      );

      setCloudSubmitFailed(false);
      setSyncDestination(result.syncedTo);
      setReceipt(result.report);
    } catch (err) {
      if (!allowLocalFallback && hasCloudCredentials()) {
        setCloudSubmitFailed(true);
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not save your report. Please retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyTrackingId = async () => {
    if (!receipt || typeof window === 'undefined') return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(receipt.tracking_id);
      } else {
        const input = document.createElement('input');
        input.value = receipt.tracking_id;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2200);
    } catch {
      setCopiedId(false);
    }
  };

  const resetWizard = () => {
    setStep(1);
    setErrorMsg(null);
    setCategory('Damaged Roads');
    setTitle('');
    setDescription('');
    setSeverity('Medium');
    setImageResult(null);
    setCoords({
      lat: DEFAULT_RANGIA_COORDS.lat,
      lng: DEFAULT_RANGIA_COORDS.lng,
    });
    setPreviewSeed(makePreviewSeed());
    setLocality('');
    setCity('');
    setStateName('Assam');
    setReceipt(null);
    setSyncDestination(null);
    setCloudSubmitFailed(false);
    lastScreeningRef.current = null;
    setCopiedId(false);
    setSubmitStage(0);
  };

  if (receipt) {
    return (
      <div className="mx-auto max-w-2xl px-3.5 py-5 sm:px-6 sm:py-12">
        <section className="civic-neu-card p-4 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-civic-teal-border bg-civic-teal-bg text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/70 dark:text-teal-300">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
            Report Submitted Privately
          </h1>

          <div className="mt-3 flex flex-col items-center gap-1.5">
            {syncDestination === 'CLOUD_SUPABASE' ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1 text-xs font-semibold text-white">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Synced to Cloud Review Queue</span>
                </span>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Moderators on any device can now review and verify this report.
                </p>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-3.5 py-1 text-xs font-semibold text-white">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Saved on This Device Only (Local Safe Mode)</span>
                </span>
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  Stored in this browser&apos;s local storage — it will not appear on another device&apos;s Admin Console.
                </p>
              </>
            )}
          </div>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            Queued for Human Verification. Your report and photo remain private
            until reviewed by a moderator.
          </p>

          <div className="civic-neu-inset mx-auto mt-6 max-w-sm p-5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Your Anonymous Tracking ID
            </span>
            <div className="mt-2 font-mono text-3xl font-bold tracking-wider tabular-nums text-civic-navy dark:text-sky-300">
              {receipt.tracking_id}
            </div>
            <div className="mt-4 flex justify-center">
              <CivicButton
                variant="slate"
                size="sm"
                icon={copiedId ? Check : Copy}
                filled={copiedId}
                onClick={() => void handleCopyTrackingId()}
              >
                {copiedId ? 'Copied!' : 'Copy Tracking ID'}
              </CivicButton>
            </div>
          </div>

          <div className="civic-neu-inset mx-auto mt-5 flex max-w-md items-start gap-2.5 p-3.5 text-left text-xs text-teal-800 dark:text-teal-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Zero account details were collected, EXIF metadata was stripped
              before saving, and public views will use a generalized ~200m zone
              if approved.
            </span>
          </div>

          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <CivicButton
              href={`/track?id=${encodeURIComponent(receipt.tracking_id)}`}
              variant="teal"
              size="md"
              icon={Search}
              className="w-full sm:w-auto"
            >
              Track This Submission
            </CivicButton>
            <CivicButton
              variant="emerald"
              size="md"
              icon={Plus}
              onClick={resetWizard}
              className="w-full sm:w-auto"
            >
              Submit Another Report
            </CivicButton>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-3.5 py-5 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CivicButton href="/explore" variant="slate" size="sm" icon={ArrowLeft}>
          Back to Explore
        </CivicButton>
        <span className="civic-neu-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Zero Sign-In · Anonymous</span>
        </span>
      </div>

      <header className="mt-3 space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-3xl">
          Report a Civic Issue
        </h1>
        <p className="text-sm text-civic-muted dark:text-slate-300">
          4 quick anonymous steps — held privately until human review.
        </p>
      </header>

      {/* 4-Step Progress Stepper: compact pill on mobile, solid bar + pills on md+ */}
      <div className="mt-5 space-y-2 md:hidden" aria-live="polite">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
            Step {step} of {STEPS.length} — {STEPS[step - 1]?.label}
          </span>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-civic-subtle dark:text-slate-400">
            {Math.round((step / STEPS.length) * 100)}%
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-300/60 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300"
            style={{ width: `${(step / STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      <nav aria-label="Reporting steps" className="mt-6 hidden md:block">
        <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-slate-300/60 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300"
            style={{ width: `${((step - 1) / (STEPS.length - 1)) * 100}%` }}
          />
        </div>
        <ol className="grid grid-cols-4 gap-3">
          {STEPS.map((item) => {
            const isCurrent = step === item.num;
            const isDone = step > item.num;
            return (
              <li
                key={item.num}
                className={`rounded-2xl px-3 py-2.5 text-center transition-colors ${
                  isCurrent
                    ? 'bg-teal-600 text-white shadow-sm'
                    : isDone
                      ? 'civic-neu-inset text-emerald-700 ring-1 ring-emerald-500/35 dark:text-emerald-300'
                      : 'civic-neu-card-sm text-slate-600 dark:text-slate-400'
                }`}
              >
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold">
                  {isDone ? (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  ) : (
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] ${
                        isCurrent
                          ? 'bg-white/25 text-white'
                          : 'bg-slate-300/60 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {item.num}
                    </span>
                  )}
                  <span>{item.label}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Active Step Card */}
      <section className="civic-neu-card mt-5 p-4 sm:mt-6 sm:p-7">
        {errorMsg && (
          <div
            role="alert"
            className="mb-5 space-y-3 rounded-lg border border-civic-crimson-border bg-civic-crimson-bg px-4 py-3 text-xs font-medium text-civic-crimson dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-300"
          >
            <p>{errorMsg}</p>
            {step === 4 && cloudSubmitFailed && (
              <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void runFinalSubmit(false)}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                >
                  Retry Cloud Submission
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void runFinalSubmit(true)}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-full border border-amber-500/50 bg-white px-4 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-50 disabled:opacity-60 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-slate-800"
                >
                  Save on This Device Only (Offline Demo)
                </button>
              </div>
            )}
          </div>
        )}

        {/* STEP 1: Identify the Civic Problem */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-civic-ink dark:text-slate-100">
                1. Identify the Civic Problem
              </h2>
              <p className="mt-1 text-xs text-civic-subtle dark:text-slate-400">
                Choose the best category and summarize what needs attention.
              </p>
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border border-civic-amber-border bg-civic-amber-bg p-3.5 text-xs leading-relaxed text-civic-ink dark:border-amber-500/40 dark:bg-amber-950/45 dark:text-amber-100">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-civic-amber dark:text-amber-300" aria-hidden="true" />
              <span>
                Document public infrastructure conditions only — avoid capturing
                faces, personal details, or vehicle number plates.
              </span>
            </div>

            <fieldset>
              <legend className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-civic-subtle dark:text-slate-300">
                Category
              </legend>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5">
                {REPORT_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat];
                  const accent = getCategoryAccent(cat);
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      aria-pressed={active}
                      className={`flex min-h-[86px] flex-col items-start justify-between rounded-[20px] p-3 text-left transition-all sm:p-3.5 ${
                        active
                          ? `civic-neu-inset ${accent.selectedClasses}`
                          : 'civic-neu-card-sm text-slate-700 hover:-translate-y-0.5 hover:text-civic-ink dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                          active ? accent.selectedIconTileClasses : accent.iconTileClasses
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="mt-2 text-xs font-semibold leading-snug">
                        {cat}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="issue-title"
                  className="text-xs font-semibold uppercase tracking-wide text-civic-subtle dark:text-slate-300"
                >
                  Issue Title *
                </label>
                <span className="font-mono text-[11px] tabular-nums text-civic-subtle dark:text-slate-400">
                  {title.length}/100
                </span>
              </div>
              <input
                id="issue-title"
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Deep potholes near school crossing gate"
                className="civic-neu-inset min-h-[44px] w-full border-0 px-4 text-sm text-civic-ink placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="issue-description"
                  className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300"
                >
                  Detailed Description *
                </label>
                <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                  {description.length}/600
                </span>
              </div>
              <textarea
                id="issue-description"
                rows={4}
                maxLength={600}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the condition, approximate scale, and a nearby public landmark (no personal names or phone numbers)."
                className="civic-neu-inset w-full border-0 px-4 py-3 text-sm leading-relaxed text-civic-ink placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:text-slate-100 dark:placeholder:text-slate-400"
              />
            </div>

            <fieldset>
              <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                Severity Level
              </legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {REPORT_SEVERITIES.map((sev) => {
                  const active = severity === sev;
                  return (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setSeverity(sev)}
                      aria-pressed={active}
                      className={`p-3.5 text-left transition-all ${
                        active
                          ? 'civic-neu-inset ring-2 ring-civic-navy dark:ring-teal-400'
                          : 'civic-neu-card-sm'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getSeverityBadgeClasses(sev)}`}
                      >
                        {sev}
                      </span>
                      <p className="mt-2 text-[11px] leading-snug text-slate-700 dark:text-slate-300">
                        {SEVERITY_DESCRIPTIONS[sev]}
                      </p>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        )}

        {/* STEP 2: Upload Photographic Evidence */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-civic-ink dark:text-slate-100">
                2. Upload Photographic Evidence
              </h2>
              <p className="mt-1 text-xs text-civic-subtle dark:text-slate-400">
                GPS &amp; camera metadata are stripped right in your browser.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={onFileChange}
              className="sr-only"
              id="civic-photo-upload"
            />

            {!imageResult ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={`civic-neu-inset flex flex-col items-center justify-center border-2 border-dashed px-6 py-12 text-center transition-colors ${
                  dragging
                    ? 'border-civic-teal bg-civic-teal-bg/60'
                    : 'border-slate-400/70'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-300 bg-white/80 text-civic-navy dark:border-slate-600 dark:bg-slate-800 dark:text-teal-300">
                  {processingImage ? (
                    <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                  ) : (
                    <Camera className="h-6 w-6" aria-hidden="true" />
                  )}
                </div>

                <p className="mt-3 text-sm font-semibold text-civic-ink dark:text-slate-100">
                  {processingImage
                    ? 'Stripping EXIF metadata on your device…'
                    : 'Drag & drop a photo, or tap to capture/upload'}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Supports JPG, PNG, or WebP (max 12 MB). Resized to max 1200px.
                </p>

                <div className="mt-5">
                  <CivicButton
                    variant="teal"
                    size="md"
                    icon={Upload}
                    loading={processingImage}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Choose Photo / Camera
                  </CivicButton>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="overflow-hidden rounded-[22px] bg-slate-200 shadow-inner">
                  <img
                    src={imageResult.dataUrl}
                    alt="EXIF-stripped civic evidence preview"
                    className="max-h-[360px] w-full object-cover"
                  />
                </div>

                {/* Live Privacy Shield Confirmation Card */}
                <div className="rounded-[20px] border border-emerald-500/60 bg-emerald-50/75 p-4 dark:border-emerald-500/40 dark:bg-emerald-950/35">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                        EXIF Metadata Stripped — GPS &amp; Device Info Removed
                      </p>
                      <p className="font-mono text-xs tabular-nums text-emerald-800 dark:text-emerald-300">
                        Size:{' '}
                        <strong>{formatKB(imageResult.originalSizeKB)}</strong>{' '}
                        →{' '}
                        <strong>{formatKB(imageResult.cleanedSizeKB)}</strong>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
                  <CivicButton
                    variant="teal"
                    size="sm"
                    icon={Camera}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full sm:w-auto"
                  >
                    Retake / Replace Photo
                  </CivicButton>
                  <CivicButton
                    variant="crimson"
                    size="sm"
                    icon={Trash2}
                    onClick={() => setImageResult(null)}
                    className="w-full sm:w-auto"
                  >
                    Remove Photo
                  </CivicButton>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Pin Location & Locality */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-civic-ink dark:text-slate-100">
                3. Pin Location &amp; Locality
              </h2>
              <p className="mt-1 text-xs text-civic-subtle dark:text-slate-400">
                Your pin stays private; only the teal ~200m zone goes public.
              </p>
            </div>

            <LocationPicker
              lat={coords.lat}
              lng={coords.lng}
              previewSeed={previewSeed}
              onChange={setCoords}
            />

            <div className="grid gap-4 pt-2 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="issue-locality"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-civic-subtle dark:text-slate-300"
                >
                  Locality / Nearest Landmark *
                </label>
                <input
                  id="issue-locality"
                  type="text"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g. Near Station Road Crossing"
                  className="civic-neu-inset min-h-[44px] w-full border-0 px-4 text-sm text-civic-ink placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:text-slate-100 dark:placeholder:text-slate-400"
                />
              </div>

              <div>
                <label
                  htmlFor="issue-city"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300"
                >
                  City / Town *
                </label>
                <input
                  id="issue-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Rangia"
                  className="civic-neu-inset min-h-[44px] w-full border-0 px-4 text-sm text-civic-ink placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:text-slate-100 dark:placeholder:text-slate-400"
                />
              </div>

              <div>
                <label
                  htmlFor="issue-state"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300"
                >
                  State *
                </label>
                <input
                  id="issue-state"
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="Assam"
                  className="civic-neu-inset min-h-[44px] w-full border-0 px-4 text-sm text-civic-ink placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:text-slate-100 dark:placeholder:text-slate-400"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Review, AI Pre-Screen & Submit */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-civic-ink dark:text-slate-100">
                4. Review &amp; Submit
              </h2>
              <p className="mt-1 text-xs text-civic-subtle dark:text-slate-400">
                Quick final check before entering the private moderation queue.
              </p>
            </div>

            <div className="civic-neu-inset p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row">
                {imageResult && (
                  <img
                    src={imageResult.dataUrl}
                    alt="Cleaned report thumbnail"
                    className="h-32 w-full shrink-0 rounded-[16px] object-cover sm:h-28 sm:w-40"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="civic-neu-pill rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-civic-navy dark:text-sky-300">
                      {category}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getSeverityBadgeClasses(severity)}`}
                    >
                      {severity} Priority
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-civic-ink dark:text-slate-100">{title}</h3>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {description}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                    <span>
                      {locality}, {city}, {stateName}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-400/30 pt-3.5 sm:flex-row sm:flex-wrap">
                <CivicButton
                  variant="amber"
                  size="sm"
                  icon={Pencil}
                  disabled={submitting}
                  onClick={() => setStep(1)}
                  className="w-full sm:w-auto"
                >
                  Edit details
                </CivicButton>
                <CivicButton
                  variant="amber"
                  size="sm"
                  icon={Camera}
                  disabled={submitting}
                  onClick={() => setStep(2)}
                  className="w-full sm:w-auto"
                >
                  Edit photo
                </CivicButton>
                <CivicButton
                  variant="amber"
                  size="sm"
                  icon={MapPin}
                  disabled={submitting}
                  onClick={() => setStep(3)}
                  className="w-full sm:w-auto"
                >
                  Edit location
                </CivicButton>
              </div>
            </div>

            <div className="civic-neu-inset flex items-start gap-2.5 p-3.5 text-xs text-teal-800 dark:text-teal-300">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                No account required; exact coordinates hidden from public. Your
                report will start as{' '}
                <strong className="font-semibold">PENDING VERIFICATION</strong>{' '}
                and will not appear publicly until a human moderator approves it.
              </span>
            </div>

            {submitting && (
              <div
                role="status"
                aria-live="polite"
                className="civic-neu-inset p-4"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-civic-navy dark:text-sky-300">
                  <Sparkles className="h-4 w-4 text-civic-teal dark:text-teal-300" aria-hidden="true" />
                  <span>Processing private submission…</span>
                </div>
                <ol className="mt-3 space-y-2">
                  {SUBMIT_STAGES.map((label, idx) => {
                    const active = idx === submitStage;
                    const done = idx < submitStage;
                    return (
                      <li
                        key={label}
                        className={`flex items-center gap-2 text-xs ${
                          done
                            ? 'font-medium text-civic-teal dark:text-teal-300'
                            : active
                              ? 'font-semibold text-civic-ink dark:text-slate-100'
                              : 'text-civic-subtle dark:text-slate-400'
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : active ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-civic-navy dark:text-sky-300" aria-hidden="true" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true" />
                        )}
                        <span>{label}</span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </div>
        )}

        {/* Navigation footer (stacked full-width buttons on mobile, row on sm+) */}
        <div className="mt-7 flex flex-col-reverse gap-2.5 border-t border-slate-400/30 pt-5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          {step > 1 ? (
            <CivicButton
              variant="slate"
              size="md"
              icon={ArrowLeft}
              disabled={submitting}
              onClick={goBack}
              className="w-full sm:w-auto"
            >
              Back
            </CivicButton>
          ) : (
            <span className="hidden sm:inline" />
          )}

          {step < 4 ? (
            <CivicButton
              variant="navy"
              size="md"
              icon={ArrowRight}
              filled
              onClick={goNext}
              className="w-full sm:w-auto"
            >
              Next Step
            </CivicButton>
          ) : (
            <CivicButton
              variant="emerald"
              size="lg"
              icon={ShieldCheck}
              filled
              loading={submitting}
              onClick={() => void runFinalSubmit(false)}
              className="w-full sm:w-auto"
            >
              {submitting
                ? 'Submitting…'
                : cloudSubmitFailed
                  ? 'Retry Cloud Submission'
                  : 'Submit Report for Verification'}
            </CivicButton>
          )}
        </div>
      </section>
    </div>
  );
}
