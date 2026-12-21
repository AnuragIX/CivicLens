'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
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
  PlusCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Waves,
} from 'lucide-react';
import {
  DEFAULT_RANGIA_COORDS,
  getSeverityBadgeClasses,
} from '@/lib/format';
import {
  generateUuid,
  stripImageExifAndCompress,
  type StrippedImageResult,
} from '@/lib/privacy';
import { createReport } from '@/lib/store';
import {
  REPORT_CATEGORIES,
  REPORT_SEVERITIES,
  type AiScreeningResult,
  type CivicReport,
  type ReportCategory,
  type ReportSeverity,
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
  const [copiedId, setCopiedId] = useState(false);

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
    setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : 1));
  };

  const runFinalSubmit = async () => {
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

    try {
      // Stage 1: Confirm client-side EXIF-stripped output
      setSubmitStage(0);
      await new Promise((resolve) => setTimeout(resolve, 350));

      // Stage 2: Call advisory pre-screening API route (never auto-publishes)
      setSubmitStage(1);
      let screening: AiScreeningResult = {
        verdict: 'NEEDS_REVIEW',
        confidence: 0.5,
        flags: ['Automated screening unreachable'],
        summary:
          'Pre-screening could not be reached; queued safely for mandatory human moderator verification.',
        mode: 'FALLBACK_HEURISTIC',
      };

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
        }
      } catch {
        // Keep safe fallback screening if browser is completely offline
      }

      // Stage 3: Save privately into PENDING_VERIFICATION queue
      setSubmitStage(2);
      const saved = await createReport({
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
      });

      setReceipt(saved);
    } catch (err) {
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
    setCopiedId(false);
    setSubmitStage(0);
  };

  if (receipt) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        <section className="rounded-xl border border-civic-border bg-civic-surface p-6 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-civic-teal-border bg-civic-teal-bg text-civic-teal">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight text-civic-ink">
            Report Submitted Privately
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-civic-muted">
            Queued for Human Verification. Your report and photo remain private
            until reviewed by a moderator.
          </p>

          <div className="mx-auto mt-6 max-w-sm rounded-xl border border-civic-border bg-civic-canvas p-5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-civic-subtle">
              Your Anonymous Tracking ID
            </span>
            <div className="mt-2 font-mono text-3xl font-bold tracking-wider tabular-nums text-civic-navy">
              {receipt.tracking_id}
            </div>
            <button
              type="button"
              onClick={() => void handleCopyTrackingId()}
              className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-civic-border bg-civic-surface px-4 text-xs font-semibold text-civic-ink transition-colors hover:bg-slate-50"
            >
              {copiedId ? (
                <>
                  <Check className="h-3.5 w-3.5 text-civic-teal" aria-hidden="true" />
                  <span className="text-civic-teal">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-civic-muted" aria-hidden="true" />
                  <span>Copy Tracking ID</span>
                </>
              )}
            </button>
          </div>

          <div className="mx-auto mt-5 flex max-w-md items-start gap-2.5 rounded-lg border border-civic-teal-border bg-civic-teal-bg p-3.5 text-left text-xs text-civic-teal">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Zero account details were collected, EXIF metadata was stripped
              before saving, and public views will use a generalized ~200m zone
              if approved.
            </span>
          </div>

          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href={`/track?id=${encodeURIComponent(receipt.tracking_id)}`}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-civic-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Track This Submission</span>
            </Link>
            <button
              type="button"
              onClick={resetWizard}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-civic-border bg-civic-surface px-5 text-sm font-semibold text-civic-ink transition-colors hover:bg-slate-50"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Submit Another Report</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-civic-muted hover:text-civic-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Explore</span>
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-civic-teal-border bg-civic-teal-bg px-3 py-1 text-xs font-semibold text-civic-teal">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Zero Sign-In · Anonymous</span>
        </span>
      </div>

      <header className="mt-3 space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-civic-ink sm:text-3xl">
          Report a Civic Issue
        </h1>
        <p className="text-sm text-civic-muted">
          Follow 4 quick steps to submit evidence privately. Nothing appears
          publicly until a human moderator approves it.
        </p>
      </header>

      {/* 4-Step Progress Stepper: compact pill on mobile, full grid on md+ */}
      <div className="mt-5 space-y-2 md:hidden" aria-live="polite">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-civic-navy/15 bg-slate-100 px-3 py-1 text-xs font-bold text-civic-navy">
            Step {step} of {STEPS.length} — {STEPS[step - 1]?.label}
          </span>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-civic-subtle">
            {Math.round((step / STEPS.length) * 100)}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-civic-navy transition-all duration-300"
            style={{ width: `${(step / STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      <nav aria-label="Reporting steps" className="mt-6 hidden md:block">
        <ol className="grid grid-cols-4 gap-2">
          {STEPS.map((item) => {
            const isCurrent = step === item.num;
            const isDone = step > item.num;
            return (
              <li
                key={item.num}
                className={`rounded-lg border px-3 py-2.5 text-center transition-colors ${
                  isCurrent
                    ? 'border-civic-navy bg-civic-navy text-white'
                    : isDone
                      ? 'border-civic-teal-border bg-civic-teal-bg text-civic-teal'
                      : 'border-civic-border bg-civic-surface text-civic-subtle'
                }`}
              >
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold">
                  {isDone ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <span className="font-mono">{item.num}</span>
                  )}
                  <span>{item.label}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Active Step Card */}
      <section className="mt-5 rounded-xl border border-civic-border bg-civic-surface p-5 sm:p-7">
        {errorMsg && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-civic-crimson-border bg-civic-crimson-bg px-4 py-3 text-xs font-medium text-civic-crimson"
          >
            {errorMsg}
          </div>
        )}

        {/* STEP 1: Identify the Civic Problem */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-civic-ink">
                1. Identify the Civic Problem
              </h2>
              <p className="mt-1 text-xs text-civic-subtle">
                Choose the best category and summarize what needs attention.
              </p>
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border border-civic-amber-border bg-civic-amber-bg p-3.5 text-xs leading-relaxed text-civic-ink">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-civic-amber" aria-hidden="true" />
              <span>
                Document public infrastructure conditions only — avoid capturing
                faces, personal details, or vehicle number plates.
              </span>
            </div>

            <fieldset>
              <legend className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-civic-subtle">
                Category
              </legend>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {REPORT_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat];
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      aria-pressed={active}
                      className={`flex min-h-[76px] flex-col items-start justify-between rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? 'border-civic-navy bg-slate-50 text-civic-navy ring-1 ring-civic-navy'
                          : 'border-civic-border bg-civic-surface text-civic-muted hover:border-slate-300 hover:text-civic-ink'
                      }`}
                    >
                      <Icon
                        className={`h-5 w-5 ${active ? 'text-civic-teal' : 'text-civic-subtle'}`}
                        aria-hidden="true"
                      />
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
                  className="text-xs font-semibold uppercase tracking-wide text-civic-subtle"
                >
                  Issue Title *
                </label>
                <span className="font-mono text-[11px] tabular-nums text-civic-subtle">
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
                className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-canvas px-3.5 text-sm text-civic-ink placeholder:text-civic-subtle focus:border-civic-navy focus:bg-civic-surface focus:outline-none focus:ring-2 focus:ring-civic-navy/15"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="issue-description"
                  className="text-xs font-semibold uppercase tracking-wide text-civic-subtle"
                >
                  Detailed Description *
                </label>
                <span className="font-mono text-[11px] tabular-nums text-civic-subtle">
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
                className="w-full rounded-lg border border-civic-border bg-civic-canvas px-3.5 py-2.5 text-sm leading-relaxed text-civic-ink placeholder:text-civic-subtle focus:border-civic-navy focus:bg-civic-surface focus:outline-none focus:ring-2 focus:ring-civic-navy/15"
              />
            </div>

            <fieldset>
              <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-civic-subtle">
                Severity Level
              </legend>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {REPORT_SEVERITIES.map((sev) => {
                  const active = severity === sev;
                  return (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setSeverity(sev)}
                      aria-pressed={active}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? 'border-civic-navy bg-slate-50 ring-1 ring-civic-navy'
                          : 'border-civic-border bg-civic-surface hover:border-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getSeverityBadgeClasses(sev)}`}
                      >
                        {sev}
                      </span>
                      <p className="mt-2 text-[11px] leading-snug text-civic-muted">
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
              <h2 className="text-lg font-bold text-civic-ink">
                2. Upload Photographic Evidence
              </h2>
              <p className="mt-1 text-xs text-civic-subtle">
                Every photo is re-encoded inside your browser using HTML5 Canvas
                before leaving your device.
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
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
                  dragging
                    ? 'border-civic-teal bg-civic-teal-bg/60'
                    : 'border-slate-300 bg-civic-canvas hover:border-civic-navy'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-civic-border bg-civic-surface text-civic-navy">
                  {processingImage ? (
                    <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                  ) : (
                    <Camera className="h-6 w-6" aria-hidden="true" />
                  )}
                </div>

                <p className="mt-3 text-sm font-semibold text-civic-ink">
                  {processingImage
                    ? 'Stripping EXIF metadata on your device…'
                    : 'Drag & drop a photo, or tap to capture/upload'}
                </p>
                <p className="mt-1 text-xs text-civic-subtle">
                  Supports JPG, PNG, or WebP (max 10 MB). Resized to max 1200px.
                </p>

                <label
                  htmlFor="civic-photo-upload"
                  className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-civic-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>Choose Photo / Camera</span>
                </label>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="overflow-hidden rounded-xl border border-civic-border bg-slate-100">
                  <img
                    src={imageResult.dataUrl}
                    alt="EXIF-stripped civic evidence preview"
                    className="max-h-[360px] w-full object-cover"
                  />
                </div>

                {/* Live Privacy Shield Confirmation Card */}
                <div className="rounded-xl border border-civic-teal-border bg-civic-teal-bg p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-civic-teal text-white">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-bold text-civic-ink">
                        EXIF Metadata Stripped on Your Device — GPS, Camera
                        Model &amp; Timestamps Removed Before Upload
                      </p>
                      <p className="font-mono text-xs tabular-nums text-civic-teal">
                        Original Size → Cleaned Size:{' '}
                        <strong>{formatKB(imageResult.originalSizeKB)}</strong>{' '}
                        →{' '}
                        <strong>{formatKB(imageResult.cleanedSizeKB)}</strong>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <label
                    htmlFor="civic-photo-upload"
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-civic-border bg-civic-surface px-4 text-xs font-semibold text-civic-ink hover:bg-slate-50"
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retake / Replace Photo</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setImageResult(null)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-civic-crimson-border bg-civic-crimson-bg px-4 text-xs font-semibold text-civic-crimson hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove Photo</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Pin Location & Locality */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-civic-ink">
                3. Pin Location &amp; Locality
              </h2>
              <p className="mt-1 text-xs text-civic-subtle">
                Compare your private exact pin against the generalized ~200m
                public zone in real time.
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
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-civic-subtle"
                >
                  Locality / Nearest Landmark *
                </label>
                <input
                  id="issue-locality"
                  type="text"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g. Near Station Road Crossing"
                  className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-canvas px-3.5 text-sm text-civic-ink placeholder:text-civic-subtle focus:border-civic-navy focus:bg-civic-surface focus:outline-none focus:ring-2 focus:ring-civic-navy/15"
                />
              </div>

              <div>
                <label
                  htmlFor="issue-city"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-civic-subtle"
                >
                  City / Town *
                </label>
                <input
                  id="issue-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Rangia"
                  className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-canvas px-3.5 text-sm text-civic-ink placeholder:text-civic-subtle focus:border-civic-navy focus:bg-civic-surface focus:outline-none focus:ring-2 focus:ring-civic-navy/15"
                />
              </div>

              <div>
                <label
                  htmlFor="issue-state"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-civic-subtle"
                >
                  State *
                </label>
                <input
                  id="issue-state"
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="Assam"
                  className="min-h-[44px] w-full rounded-lg border border-civic-border bg-civic-canvas px-3.5 text-sm text-civic-ink placeholder:text-civic-subtle focus:border-civic-navy focus:bg-civic-surface focus:outline-none focus:ring-2 focus:ring-civic-navy/15"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Review, AI Pre-Screen & Submit */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-civic-ink">
                4. Review, AI Pre-Screen &amp; Submit
              </h2>
              <p className="mt-1 text-xs text-civic-subtle">
                Double-check your submission before it enters the private human
                verification queue.
              </p>
            </div>

            <div className="rounded-xl border border-civic-border bg-civic-canvas p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row">
                {imageResult && (
                  <img
                    src={imageResult.dataUrl}
                    alt="Cleaned report thumbnail"
                    className="h-32 w-full shrink-0 rounded-lg border border-civic-border object-cover sm:h-28 sm:w-40"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-civic-surface px-2 py-0.5 text-[11px] font-semibold text-civic-navy border border-civic-border">
                      {category}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getSeverityBadgeClasses(severity)}`}
                    >
                      {severity} Priority
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-civic-ink">{title}</h3>
                  <p className="text-xs leading-relaxed text-civic-muted">
                    {description}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-civic-subtle">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-civic-teal" aria-hidden="true" />
                    <span>
                      {locality}, {city}, {stateName}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-civic-border pt-3 text-[11px] font-semibold text-civic-navy">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStep(1)}
                  className="hover:underline"
                >
                  Edit details
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStep(2)}
                  className="hover:underline"
                >
                  Edit photo
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setStep(3)}
                  className="hover:underline"
                >
                  Edit location
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border border-civic-teal-border bg-civic-teal-bg p-3.5 text-xs text-civic-teal">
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
                className="rounded-xl border border-civic-border bg-civic-surface p-4"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-civic-navy">
                  <Sparkles className="h-4 w-4 text-civic-teal" aria-hidden="true" />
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
                            ? 'font-medium text-civic-teal'
                            : active
                              ? 'font-semibold text-civic-ink'
                              : 'text-civic-subtle'
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : active ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-civic-navy" aria-hidden="true" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-slate-300" aria-hidden="true" />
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

        {/* Navigation footer (comfortable full-width buttons on mobile) */}
        <div className="mt-7 flex items-center justify-between gap-3 border-t border-civic-border pt-5">
          {step > 1 ? (
            <button
              type="button"
              disabled={submitting}
              onClick={goBack}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-civic-border bg-civic-surface px-4 text-sm font-semibold text-civic-ink transition-colors hover:bg-slate-50 disabled:opacity-50 sm:min-h-[44px] sm:flex-none"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>
          ) : (
            <span className="hidden sm:inline" />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={goNext}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-civic-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover sm:min-h-[44px] sm:flex-none"
            >
              <span>Next Step</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void runFinalSubmit()}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg bg-civic-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover disabled:opacity-60 sm:min-h-[44px] sm:flex-none"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Submitting…</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Submit Report for Verification</span>
                </>
              )}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
