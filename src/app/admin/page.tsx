'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RotateCcw, ShieldCheck } from 'lucide-react';
import { getAllReportsForAdmin, resetDemoData } from '@/lib/store';
import type { CivicReport } from '@/lib/types';

export default function AdminPage() {
  const [reports, setReports] = useState<CivicReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const loadQueue = async () => {
    setLoading(true);
    try {
      const data = await getAllReportsForAdmin();
      setReports(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadQueue();
  }, []);

  const handleReset = async () => {
    const fresh = await resetDemoData();
    setReports(fresh);
    setNotice('Demo dataset restored to the 8 clean seed reports.');
  };

  const pending = reports.filter((r) => r.status === 'PENDING_VERIFICATION').length;
  const approved = reports.filter((r) => r.status === 'APPROVED').length;
  const rejected = reports.filter((r) => r.status === 'REJECTED').length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-civic-border bg-civic-surface px-3 py-1 text-xs font-semibold text-civic-navy">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Admin Verification Queue Overview</span>
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-civic-ink">
            Moderation Store Health
          </h1>
          <p className="mt-1 text-sm text-civic-muted">
            Foundation queue wired to{' '}
            <code className="font-mono text-xs text-civic-ink">getAllReportsForAdmin()</code>{' '}
            and{' '}
            <code className="font-mono text-xs text-civic-ink">resetDemoData()</code>.
            Interactive review, approval, and evidence purge controls mount here next.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleReset()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-civic-border bg-civic-surface px-4 py-2 text-sm font-semibold text-civic-ink transition-colors hover:bg-slate-50"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset Demo Data</span>
        </button>
      </div>

      {notice && (
        <div className="mt-4 rounded-lg border border-civic-teal-border bg-civic-teal-bg px-4 py-3 text-xs font-medium text-civic-teal">
          {notice}
        </div>
      )}

      <div className="mt-6 grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-civic-amber-border bg-civic-amber-bg p-4">
          <div className="text-xs font-medium text-civic-amber">Pending Review</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-civic-ink">
            {loading ? '—' : pending}
          </div>
        </div>
        <div className="rounded-xl border border-civic-teal-border bg-civic-teal-bg p-4">
          <div className="text-xs font-medium text-civic-teal">Approved Public</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-civic-ink">
            {loading ? '—' : approved}
          </div>
        </div>
        <div className="rounded-xl border border-civic-crimson-border bg-civic-crimson-bg p-4">
          <div className="text-xs font-medium text-civic-crimson">Rejected &amp; Purged</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-civic-ink">
            {loading ? '—' : rejected}
          </div>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border border-civic-border bg-civic-surface">
        <table className="min-w-full divide-y divide-civic-border text-left text-xs">
          <thead className="bg-civic-canvas text-civic-subtle">
            <tr>
              <th className="px-4 py-3 font-semibold">Tracking ID</th>
              <th className="px-4 py-3 font-semibold">Issue</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">AI Advisory</th>
              <th className="px-4 py-3 font-semibold">Evidence</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-civic-border">
            {reports.map((report) => (
              <tr key={report.id}>
                <td className="px-4 py-3 font-mono font-semibold text-civic-navy">
                  {report.tracking_id}
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium text-civic-ink">{report.title}</div>
                  <div className="text-civic-subtle">{report.locality}</div>
                </td>
                <td className="px-4 py-3 font-medium text-civic-muted">
                  {report.status.replaceAll('_', ' ')}
                </td>
                <td className="px-4 py-3 font-mono text-civic-subtle">
                  {report.ai_screening.verdict} (
                  {Math.round(report.ai_screening.confidence * 100)}%)
                </td>
                <td className="px-4 py-3 text-civic-muted">
                  {report.image_data ? 'Attached (EXIF stripped)' : 'Purged / None'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center text-sm font-medium text-civic-navy hover:underline"
        >
          View public approved feed →
        </Link>
      </div>
    </div>
  );
}
