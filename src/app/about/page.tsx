import {
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Info,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';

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
    <div className="mx-auto max-w-5xl px-3.5 py-5 sm:px-6 sm:py-12">
      {/* Intro */}
      <header className="civic-neu-card space-y-3 p-4 sm:p-8">
        <span className="civic-neu-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>CBSE Class 9 Science Exhibition 2026–27</span>
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-4xl">
          How It Works, Privacy &amp; Viksit Bharat 2047
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-base">
          CivicLens turns everyday citizen observation into calm, verifiable
          community awareness — demonstrating how responsible digital public
          infrastructure can align with{' '}
          <strong className="font-semibold text-civic-ink dark:text-slate-100">
            STEM for Science, Technology, and Innovation for a Sustainable and
            Viksit Bharat
          </strong>
          .
        </p>
      </header>

      {/* 4-Stage Trust Pipeline */}
      <section className="mt-10">
        <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
          The 4-Stage Trust Pipeline
        </h2>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
          Automated screening assists humans — it never auto-publishes or replaces
          human judgment.
        </p>

        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_PIPELINE.map((stage) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.step}
                className="civic-neu-card flex flex-col p-4 sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="civic-neu-inset flex h-10 w-10 items-center justify-center rounded-xl text-teal-700 dark:text-teal-400">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs font-bold tabular-nums text-slate-600 dark:text-slate-400">
                    {stage.step}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-bold text-civic-ink dark:text-slate-100">
                  {stage.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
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
          <Lock className="h-5 w-5 text-civic-navy dark:text-sky-400" aria-hidden="true" />
          <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
            Privacy Safeguards: Private vs. Public
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
          Every data field is separated intentionally so citizens can speak up
          without risking personal privacy.
        </p>

        <div className="civic-neu-card mt-5 overflow-hidden p-3 sm:p-6">
          <div className="civic-neu-inset overflow-x-auto p-1">
            <table className="min-w-full divide-y divide-slate-400/25 text-left text-sm dark:divide-slate-600/40">
              <thead className="text-xs uppercase tracking-wide text-slate-700 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3 font-semibold">Safeguard</th>
                  <th className="px-4 py-3 font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <EyeOff className="h-3.5 w-3.5 text-civic-navy dark:text-sky-400" aria-hidden="true" />
                      What Stays Private
                    </span>
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Eye className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                      What Goes Public
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-400/20 text-xs dark:divide-slate-600/30 sm:text-sm">
                {PRIVACY_COMPARISON.map((row) => (
                  <tr key={row.aspect} className="align-top">
                    <td className="px-4 py-3.5 font-semibold text-civic-ink dark:text-slate-100 sm:whitespace-nowrap">
                      {row.aspect}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                      {row.privateVal}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-teal-800 dark:text-teal-300">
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
        </div>
      </section>

      {/* STEM & Viksit Bharat 2047 */}
      <section className="civic-neu-card mt-12 p-4 sm:p-8">
        <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
          CBSE Exhibition &amp; Viksit Bharat 2047 Alignment
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          Strong public infrastructure grows faster when communities share clear,
          respectful, evidence-backed observations. CivicLens shows how Science,
          Technology, Engineering, Innovation, and Sustainability reinforce
          everyday civic stewardship.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STEM_PILLARS.map((item) => (
            <div
              key={item.tag}
              className="civic-neu-card-sm p-4"
            >
              <h3 className="text-xs font-bold uppercase tracking-wide text-civic-navy dark:text-sky-300">
                {item.tag}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {item.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="civic-neu-inset mt-6 flex items-start gap-3 p-4 text-xs leading-relaxed text-civic-ink dark:text-slate-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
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
      <section className="civic-neu-card mt-12 p-4 sm:p-8">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-civic-navy dark:text-sky-400" aria-hidden="true" />
          <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
            Exhibition Team Credits
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
          CBSE Class 9 Science Exhibition 2026–27 Project Team
        </p>

        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TEAM_MEMBERS.map((member) => (
            <li
              key={member.name}
              className="civic-neu-card-sm p-4"
            >
              <p className="text-sm font-bold text-civic-ink dark:text-slate-100">{member.name}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {member.role}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-7 flex flex-col gap-2.5 border-t border-slate-400/30 pt-5 dark:border-slate-600/40 sm:flex-row sm:flex-wrap sm:gap-3">
          <CivicButton
            href="/report"
            variant="emerald"
            size="md"
            icon={Plus}
            className="w-full sm:w-auto"
          >
            Report an Issue
          </CivicButton>
          <CivicButton
            href="/"
            variant="navy"
            size="md"
            icon={ArrowUpRight}
            iconRotate
            className="w-full sm:w-auto"
          >
            Explore Verified Public Map
          </CivicButton>
        </div>
      </section>
    </div>
  );
}
