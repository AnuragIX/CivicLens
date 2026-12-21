import Link from 'next/link';
import { ArrowLeft, Camera, MapPin, ShieldCheck } from 'lucide-react';

export default function ReportPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/"
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-civic-muted hover:text-civic-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Explore Issues</span>
      </Link>

      <div className="mt-4 rounded-xl border border-civic-border bg-civic-surface p-6 sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-civic-teal-border bg-civic-teal-bg px-3 py-1 text-xs font-semibold text-civic-teal">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Foundation Ready · Zero-PII Pipeline</span>
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-civic-ink">
          Anonymous Civic Issue Reporting
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-civic-muted">
          The privacy engine (<code className="font-mono text-xs text-civic-ink">src/lib/privacy.ts</code>) and dual-mode repository
          (<code className="font-mono text-xs text-civic-ink">src/lib/store.ts</code>) are active and verified. The full interactive
          report submission form with photo EXIF stripping and Leaflet pin picker
          will connect directly to this route.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-civic-border bg-civic-canvas p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-civic-ink">
              <Camera className="h-4 w-4 text-civic-teal" aria-hidden="true" />
              <span>HTML5 Canvas EXIF Stripper</span>
            </div>
            <p className="mt-1 text-xs text-civic-subtle">
              Redraws uploads at max 1200px JPEG (q=0.78) to remove GPS &amp; device tags.
            </p>
          </div>
          <div className="rounded-lg border border-civic-border bg-civic-canvas p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-civic-ink">
              <MapPin className="h-4 w-4 text-civic-teal" aria-hidden="true" />
              <span>Deterministic ~200m Offset</span>
            </div>
            <p className="mt-1 text-xs text-civic-subtle">
              Separates private <code className="font-mono text-[11px]">exact_lat/lng</code> from public neighborhood pins.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/track"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-civic-navy px-4 py-2 text-sm font-semibold text-white hover:bg-civic-navy-hover"
          >
            Test Tracking ID Lookup
          </Link>
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-civic-border px-4 py-2 text-sm font-medium text-civic-ink hover:bg-slate-50"
          >
            Open Admin Queue Overview
          </Link>
        </div>
      </div>
    </div>
  );
}
