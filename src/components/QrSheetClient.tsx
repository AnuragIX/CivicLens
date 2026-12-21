'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, Globe, MapPin, Printer, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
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

  const cleanBaseUrl = baseUrl.trim().replace(/\/+$/, '');

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:p-0">
      {/* Screen-only toolbar */}
      <div className="mb-6 space-y-4 rounded-xl border border-civic-border bg-civic-surface p-5 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-civic-muted hover:text-civic-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Admin Console</span>
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-civic-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print QR Cards (Ctrl+P)</span>
          </button>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-civic-ink">
            Printable Exhibition Diorama QR Sheet
          </h1>
          <p className="text-xs leading-relaxed text-civic-muted">
            Pure SVG QR codes generated locally (zero external network needed)
            for every currently <strong>APPROVED</strong> public issue. Cut
            along dashed borders to attach onto the 3D neighbourhood diorama.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label
            htmlFor="qr-base-url"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-civic-ink whitespace-nowrap"
          >
            <Globe className="h-4 w-4 text-civic-teal" aria-hidden="true" />
            <span>Base URL</span>
          </label>
          <input
            id="qr-base-url"
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://your-civiclens-app.vercel.app"
            className="min-h-[44px] flex-1 rounded-lg border border-civic-border bg-civic-canvas px-3.5 font-mono text-xs text-civic-ink focus:border-civic-navy focus:bg-civic-surface focus:outline-none focus:ring-2 focus:ring-civic-navy/15"
          />
        </div>
        <p className="text-[11px] text-civic-subtle">
          Tip: Paste your deployed Vercel URL above before printing from
          localhost so judges&apos; phones open the live web app directly.
        </p>
      </div>

      {/* Print-only subtle sheet header */}
      <div className="mb-4 hidden flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-2 text-xs text-slate-600 print:flex">
        <span className="font-bold text-slate-900">
          CivicLens — Exhibition Diorama QR Cut-Out Sheet (CBSE Class 9, 2026–27)
        </span>
        <span className="break-all font-mono">{cleanBaseUrl}</span>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-72 animate-pulse rounded-xl border border-civic-border bg-civic-surface"
            />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-xl border border-civic-border bg-civic-surface p-10 text-center text-sm text-civic-subtle">
          No approved public issues available to generate QR cards. Approve a
          report in the Admin Console first.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-4">
          {reports.map((report) => {
            const targetUrl = `${cleanBaseUrl}/issue/${encodeURIComponent(
              report.tracking_id
            )}`;
            return (
              <article
                key={report.id}
                className="flex break-inside-avoid flex-col items-center rounded-xl border-2 border-dashed border-slate-400 bg-white p-5 text-center print:rounded-lg print:p-4"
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
