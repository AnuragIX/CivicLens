import Link from 'next/link';
import {
  Camera,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Info,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';

const TRUST_PIPELINE = [
  {
    step: '01',
    icon: Camera,
    title: 'Observe',
    body: 'Citizens document public infrastructure issues—potholes, broken streetlights, clogged drains, waste spillover, or leaking water points—with zero sign-up.',
  },
  {
    step: '02',
    icon: EyeOff,
    title: 'Client EXIF Strip & AI Pre-Screen',
    body: 'Photos are redrawn on an HTML5 Canvas to erase GPS and camera metadata inside the browser. Automated screening flags blur or spam to assist moderators.',
  },
  {
    step: '03',
    icon: ShieldCheck,
    title: 'Human Verification',
    body: 'Every submission stays private until a human moderator checks authenticity. Rejected reports permanently purge their image while preserving Tracking ID status.',
  },
  {
    step: '04',
    icon: Compass,
    title: 'Public Discovery',
    body: 'Approved reports appear on the public map using deterministically generalized ~200m zones so communities can confirm shared impact safely.',
  },
] as const;

const PRIVACY_COMPARISON = [
  {
    aspect: 'Reporter Identity',
    privateVal: 'Zero name, phone, email, or login collected',
    publicVal: 'Always anonymous — only a Tracking ID (CL-2026-XXXX)',
  },
  {
    aspect: 'Photo Metadata (EXIF)',
    privateVal: 'Destroyed inside browser via HTML5 Canvas re-encoding',
    publicVal: 'Clean JPEG pixel data only (no GPS, device, or time tags)',
  },
  {
    aspect: 'Issue Coordinates',
    privateVal: 'Exact pin (exact_lat / exact_lng) restricted to Admin Console',
    publicVal: 'Deterministic ~150–250m offset zone + locality label',
  },
  {
    aspect: 'Unapproved Submissions',
    privateVal: 'Held in private moderation queue with advisory AI flags',
    publicVal: 'Completely hidden until human approval',
  },
  {
    aspect: 'Rejected Evidence',
    privateVal: 'Image file permanently deleted (image_data set to null)',
    publicVal: 'Never published; Tracking ID shows rejection reason only',
  },
] as const;

const STEM_PILLARS = [
  {
    tag: 'Science',
    detail: 'Structured field observation, evidence validation, and hygienic urban awareness.',
  },
  {
    tag: 'Technology',
    detail: 'Browser-side Canvas metadata sanitization, deterministic spatial fuzzing, and offline-safe storage.',
  },
  {
    tag: 'Engineering',
    detail: 'Resilient dual-mode architecture (Supabase Cloud + localStorage Safe Mode) built to survive weak Wi-Fi.',
  },
  {
    tag: 'Innovation',
    detail: 'Privacy-preserving QR-to-map transparency linking physical exhibition models to live civic records.',
  },
  {
    tag: 'Sustainability',
    detail: 'Supports cleaner streets, safer commutes, water conservation, and participatory Viksit Bharat 2047 towns.',
  },
] as const;

const TEAM_MEMBERS = [
  {
    name: 'Anurag Riyan Ahmed',
    role: 'Lead Developer & Planner',
  },
  {
    name: 'Parismita Mazumdar',
    role: 'Team Leader: Artist, Model Maker, Writer & Presenter',
  },
  {
    name: 'Richa Boro',
    role: 'Artist, Model Maker, Writer & Presenter',
  },
  {
    name: 'Solomon Haokip',
    role: 'Bug Tester, Writer & Presenter',
  },
  {
    name: 'Jugami Narzary',
    role: 'Researcher, Website Tester & Presenter',
  },
] as const;

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Intro */}
      <header className="space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-civic-teal-border bg-civic-teal-bg px-3 py-1 text-xs font-semibold text-civic-teal">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>CBSE Class 9 Science Exhibition 2026–27</span>
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-civic-ink sm:text-4xl">
          How It Works, Privacy &amp; Viksit Bharat 2047
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-civic-muted sm:text-base">
          CivicLens turns everyday citizen observation into calm, verifiable
          community awareness — demonstrating how responsible digital public
          infrastructure can align with{' '}
          <strong className="font-semibold text-civic-ink">
            STEM for Science, Technology, and Innovation for a Sustainable and
            Viksit Bharat
          </strong>
          .
        </p>
      </header>

      {/* 4-Stage Trust Pipeline */}
      <section className="mt-10">
        <h2 className="text-xl font-bold tracking-tight text-civic-ink">
          The 4-Stage Trust Pipeline
        </h2>
        <p className="mt-1 text-sm text-civic-subtle">
          Automated screening assists humans — it never auto-publishes or replaces
          human judgment.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_PIPELINE.map((stage) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.step}
                className="flex flex-col rounded-xl border border-civic-border bg-civic-surface p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-civic-teal-border bg-civic-teal-bg text-civic-teal">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-bold tabular-nums text-civic-subtle">
                    {stage.step}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-bold text-civic-ink">
                  {stage.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-civic-muted">
                  {stage.body}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Privacy Safeguards Comparison Table */}
      <section className="mt-12">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-civic-navy" aria-hidden="true" />
          <h2 className="text-xl font-bold tracking-tight text-civic-ink">
            Privacy Safeguards: Private vs. Public
          </h2>
        </div>
        <p className="mt-1 text-sm text-civic-subtle">
          Every data field is separated intentionally so citizens can speak up
          without risking personal privacy.
        </p>

        <div className="mt-4 overflow-x-auto rounded-xl border border-civic-border bg-civic-surface">
          <table className="min-w-full divide-y divide-civic-border text-left text-sm">
            <thead className="bg-civic-canvas text-xs uppercase tracking-wide text-civic-subtle">
              <tr>
                <th className="px-4 py-3 font-semibold">Safeguard</th>
                <th className="px-4 py-3 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <EyeOff className="h-3.5 w-3.5 text-civic-navy" aria-hidden="true" />
                    What Stays Private
                  </span>
                </th>
                <th className="px-4 py-3 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5 text-civic-teal" aria-hidden="true" />
                    What Goes Public
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-civic-border text-xs sm:text-sm">
              {PRIVACY_COMPARISON.map((row) => (
                <tr key={row.aspect} className="align-top">
                  <td className="px-4 py-3.5 font-semibold text-civic-ink sm:whitespace-nowrap">
                    {row.aspect}
                  </td>
                  <td className="px-4 py-3.5 text-civic-muted">
                    {row.privateVal}
                  </td>
                  <td className="px-4 py-3.5 font-medium text-civic-teal">
                    <span className="inline-flex items-start gap-1.5">
                      <CheckCircle2
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{row.publicVal}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* STEM & Viksit Bharat 2047 */}
      <section className="mt-12 rounded-xl border border-civic-border bg-civic-surface p-6 sm:p-8">
        <h2 className="text-xl font-bold tracking-tight text-civic-ink">
          CBSE Exhibition &amp; Viksit Bharat 2047 Alignment
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-civic-muted">
          Strong public infrastructure grows faster when communities share clear,
          respectful, evidence-backed observations. CivicLens shows how Science,
          Technology, Engineering, Innovation, and Sustainability reinforce
          everyday civic stewardship.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STEM_PILLARS.map((item) => (
            <div
              key={item.tag}
              className="rounded-lg border border-civic-border bg-civic-canvas p-4"
            >
              <h3 className="text-xs font-bold uppercase tracking-wide text-civic-navy">
                {item.tag}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-civic-muted">
                {item.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-lg border border-civic-amber-border bg-civic-amber-bg p-4 text-xs leading-relaxed text-civic-ink">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-civic-amber" aria-hidden="true" />
          <p>
            <strong className="font-semibold">Complementary Role:</strong>{' '}
            CivicLens is a citizen awareness and educational MVP designed to{' '}
            <strong className="font-semibold">
              complement existing official government grievance portals
            </strong>
            , rather than replace them. Always use official municipal helplines
            and emergency services for urgent safety hazards.
          </p>
        </div>
      </section>

      {/* Team Credits */}
      <section className="mt-12 rounded-xl border border-civic-border bg-civic-surface p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-civic-navy" aria-hidden="true" />
          <h2 className="text-xl font-bold tracking-tight text-civic-ink">
            Exhibition Team Credits
          </h2>
        </div>
        <p className="mt-1 text-sm text-civic-subtle">
          CBSE Class 9 Science Exhibition 2026–27 Project Team
        </p>

        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TEAM_MEMBERS.map((member) => (
            <li
              key={member.name}
              className="rounded-lg border border-civic-border bg-civic-canvas p-4"
            >
              <p className="text-sm font-bold text-civic-ink">{member.name}</p>
              <p className="mt-1 text-xs leading-relaxed text-civic-muted">
                {member.role}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-civic-border pt-5">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-civic-navy px-4 text-xs font-semibold text-white hover:bg-civic-navy-hover"
          >
            Explore Verified Public Map
          </Link>
          <Link
            href="/track"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-civic-border bg-civic-surface px-4 text-xs font-semibold text-civic-ink hover:bg-slate-50"
          >
            Test Tracking ID Lookup
          </Link>
        </div>
      </section>
    </div>
  );
}
