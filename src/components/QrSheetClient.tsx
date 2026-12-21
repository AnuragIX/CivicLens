'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, Globe, MapPin, Printer, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { CivicButton } from '@/components/CivicButton';
import { getPublicApprovedReports } from '@/lib/store';
import type { PublicCivicReport } from '@/lib/types';

function MiniCivicLensMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="#1E3A5F" />
      <circle cx="16" cy="14" r="7.5" stroke="#FFFFFF" strokeWidth="2.2" />
      <circle cx="16" cy="14" r="3.2" fill="#0D9488" />
    </svg>
  );
}

function validateQrBaseUrl(raw: string): { validUrl: string | null; error: string | null } {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return { validUrl: null, error: 'Base URL is required.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return { validUrl: `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, ''), error: null };
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return { validUrl: `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, ''), error: null };
    }
    return {
      validUrl: null,
      error: 'Base URL must use https:// (or http://localhost / http://127.0.0.1 for local testing).',
    };
  } catch {
    return {
      validUrl: null,
      error: 'Please enter a valid URL starting with https:// or http://localhost.',
    };
  }
}

export function QrSheetClient() {
  const [reports, setReports] = useState<PublicCivicReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [baseUrl, setBaseUrl] = useState('https://civiclens.vercel.app');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      setBaseUrl(window.location.origin);
    }

    let active = true;
    getPublicApprovedReports()
      .then((data) => {
        if (active) {
          setReports(data.filter((item) => item.status === 'APPROVED'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const { validUrl: validatedBaseUrl, error: baseUrlError } =
    validateQrBaseUrl(baseUrl);
  const cleanBaseUrl = validatedBaseUrl ?? '';

  return (
    <div className="mx-auto max-w-6xl px-3.5 py-5 sm:px-6 sm:py-8 print:max-w-none print:p-0">
      {/* Screen-only toolbar (neumorphic on screen, hidden when printing) */}
      <div className="civic-neu-card mb-6 space-y-4 p-4 sm:p-6 print:hidden">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
          <CivicButton
            href="/admin"
            variant="slate"
            size="sm"
            icon={ArrowLeft}
            className="w-full sm:w-auto"
          >
            Back to Admin Console
          </CivicButton>

          <CivicButton
            variant="navy"
            size="md"
            icon={Printer}
            disabled={!validatedBaseUrl}
            onClick={() => window.print()}
            className="w-full sm:w-auto"
          >
            Print QR Cards (Ctrl+P)
          </CivicButton>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
            Printable Exhibition Diorama QR Sheet
          </h1>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            Pure SVG QR codes generated locally (zero external network needed)
            for every currently <strong>APPROVED</strong> public issue. Cut
            along dashed borders to attach onto the 3D neighbourhood diorama.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label
            htmlFor="qr-base-url"
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-civic-ink dark:text-slate-100"
          >
            <Globe className="h-4 w-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <span>Base URL</span>
          </label>
          <input
            id="qr-base-url"
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://your-civiclens-app.vercel.app"
            className="civic-neu-inset min-h-[44px] flex-1 border-0 px-4 font-mono text-xs text-civic-ink focus:outline-none focus:ring-2 focus:ring-civic-navy/25 dark:text-slate-100"
          />
        </div>
        {baseUrlError ? (
          <p
            role="alert"
            className="rounded-xl border border-civic-crimson-border bg-civic-crimson-bg px-3 py-2 text-xs font-medium text-civic-crimson dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-300"
          >
            {baseUrlError}
          </p>
        ) : (
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            Tip: Paste your deployed Vercel URL above before printing from
            localhost so judges&apos; phones open the live web app directly.
          </p>
        )}
      </div>

      {/* Print-only subtle sheet header */}
      <div className="mb-4 hidden flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-2 text-xs text-slate-600 print:flex">
        <span className="font-bold text-slate-900">
          CivicLens — Exhibition Diorama QR Cut-Out Sheet (CBSE Class 9, 2026–27)
        </span>
        <span className="break-all font-mono">{cleanBaseUrl}</span>
      </div>

      {!validatedBaseUrl ? (
        <div className="civic-neu-card p-8 text-center text-sm text-slate-700 dark:text-slate-300">
          QR codes are paused until a safe Base URL (https:// or http://localhost) is entered.
        </div>
      ) : loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="civic-neu-card h-72 animate-pulse" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <div className="civic-neu-card p-10 text-center text-sm text-slate-700">
          No approved public issues available to generate QR cards. Approve a
          report in the Admin Console first.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-4">
          {reports.map((report) => {
            const targetUrl = `${cleanBaseUrl}/issue/${encodeURIComponent(
              report.tracking_id
            )}`;
            return (
              <article
                key={report.id}
                className="flex break-inside-avoid flex-col items-center rounded-2xl border-2 border-dashed border-slate-400 bg-white p-5 text-center shadow-sm print:rounded-lg print:bg-white print:p-4 print:shadow-none"
              >
                <div className="flex w-full items-center justify-between border-b border-slate-200 pb-2.5">
                  <div className="flex items-center gap-1.5">
                    <MiniCivicLensMark />
                    <span className="text-xs font-bold tracking-tight text-[#0F172A]">
                      CivicLens
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-2 py-0.5 text-[10px] font-semibold text-[#0D9488]">
                    <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>Verified</span>
                  </span>
                </div>

                <div className="my-4 rounded-lg border border-slate-200 bg-white p-2">
                  <QRCodeSVG
                    value={targetUrl}
                    size={152}
                    level="M"
                    fgColor="#0F172A"
                    bgColor="#FFFFFF"
                  />
                </div>

                <div className="font-mono text-sm font-bold tracking-wider text-[#1E3A5F]">
                  {report.tracking_id}
                </div>

                <h2 className="mt-1.5 line-clamp-2 text-sm font-bold leading-snug text-[#0F172A]">
                  {report.title}
                </h2>

                <div className="mt-1 text-[11px] font-semibold text-[#1E3A5F]">
                  {report.category}
                </div>

                <div className="mt-1 flex items-center justify-center gap-1 text-[11px] text-[#475569]">
                  <MapPin className="h-3 w-3 shrink-0 text-[#0D9488]" aria-hidden="true" />
                  <span>{report.locality}</span>
                </div>

                <p className="mt-3 w-full border-t border-slate-200 pt-2 text-[10px] text-[#64748B]">
                  Scan to view EXIF-stripped evidence &amp; ~200m public zone
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
