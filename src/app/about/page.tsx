import { CheckCircle2, EyeOff, Lock, MapPin, ShieldCheck, Trash2 } from 'lucide-react';

const PILLARS = [
  {
    icon: EyeOff,
    title: 'Client-Side EXIF Stripping',
    body: 'Uploaded photos are redrawn on an HTML5 Canvas at max 1200px width (JPEG q=0.78) in the browser before storage, removing GPS tags, camera model, and capture timestamps.',
  },
  {
    icon: MapPin,
    title: 'Deterministic Coordinate Fuzzing',
    body: 'Exact pins stay strictly inside the private Admin Verification Console. Public maps receive deterministic 150–250m offset coordinates tied to a readable neighborhood locality.',
  },
  {
    icon: CheckCircle2,
    title: 'Human-in-the-Loop Publishing',
    body: 'Automated screening assists moderators by highlighting blur, vague descriptions, or test spam, but never auto-publishes. Every public record requires human approval.',
  },
  {
    icon: Trash2,
    title: 'Permanent Purge on Rejection',
    body: 'When a moderator rejects a submission, its photographic evidence is permanently deleted (image_data set to null), retaining only minimal Tracking ID status metadata.',
  },
] as const;

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-civic-teal-border bg-civic-teal-bg px-3 py-1 text-xs font-semibold text-civic-teal">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>CBSE Class 9 Science Exhibition 2026–27</span>
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-civic-ink sm:text-3xl">
          How CivicLens Protects Citizens &amp; Public Trust
        </h1>
        <p className="text-sm leading-relaxed text-civic-muted sm:text-base">
          Built under the theme{' '}
          <strong className="font-semibold text-civic-ink">
            STEM for Science, Technology, and Innovation for a Sustainable and
            Viksit Bharat
          </strong>
          , CivicLens turns smartphone evidence into calm, accountable civic
          awareness without exposing who submitted a report.
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className="rounded-xl border border-civic-border bg-civic-surface p-5"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-civic-teal-border bg-civic-teal-bg text-civic-teal">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-3 text-base font-semibold text-civic-ink">
                {pillar.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-civic-muted">
                {pillar.body}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-8 rounded-xl border border-civic-border bg-civic-surface p-6">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-civic-navy" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-civic-ink">
              Dual-Mode Exhibition Reliability
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-civic-muted">
              CivicLens uses Supabase (Postgres + Row Level Security + Storage)
              when cloud credentials are available, and seamlessly falls back to a
              pre-seeded browser <code className="font-mono text-xs">localStorage</code>{' '}
              store after a 4-second timeout if Wi-Fi drops. Check the footer pill
              anytime to confirm whether{' '}
              <strong className="font-medium text-civic-ink">Cloud Sync Active</strong>{' '}
              or{' '}
              <strong className="font-medium text-civic-ink">Local Safe Mode</strong>{' '}
              is running.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
