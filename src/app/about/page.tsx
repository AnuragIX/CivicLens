import {
  ArrowUpRight,
  Bug,
  Camera,
  CheckCircle2,
  Compass,
  Cpu,
  Crown,
  Eye,
  EyeOff,
  FlaskConical,
  Info,
  Leaf,
  Lightbulb,
  Lock,
  Palette,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import { CivicButton } from '@/components/CivicButton';

const TRUST_PIPELINE = [
  {
    step: '01',
    icon: Camera,
    tileClass: 'bg-gradient-to-br from-blue-500 to-indigo-600',
    numClass: 'text-blue-700 dark:text-sky-400',
    title: 'Observe',
    body: 'Citizens document public infrastructure issues with zero account or sign-up.',
  },
  {
    step: '02',
    icon: EyeOff,
    tileClass: 'bg-gradient-to-br from-violet-500 to-indigo-600',
    numClass: 'text-violet-700 dark:text-violet-400',
    title: 'EXIF Strip & Pre-Screen',
    body: 'Canvas strips GPS and device metadata locally; advisory AI flags blur or spam.',
  },
  {
    step: '03',
    icon: ShieldCheck,
    tileClass: 'bg-gradient-to-br from-emerald-500 to-teal-600',
    numClass: 'text-emerald-700 dark:text-emerald-400',
    title: 'Human Verification',
    body: 'Reports stay private until reviewed. Rejected photos are permanently deleted.',
  },
  {
    step: '04',
    icon: Compass,
    tileClass: 'bg-gradient-to-br from-teal-500 to-cyan-600',
    numClass: 'text-teal-700 dark:text-teal-300',
    title: 'Public Discovery',
    body: 'Approved reports appear on the map inside generalized ~200m neighborhood zones.',
  },
] as const;

const PRIVACY_COMPARISON = [
  {
    aspect: 'Reporter Identity',
    privateVal: 'Zero name, phone, email, or login collected',
    publicVal: 'Anonymous Tracking ID (CL-2026-XXXX) only',
  },
  {
    aspect: 'Photo Metadata (EXIF)',
    privateVal: 'Stripped locally via HTML5 Canvas re-encoding',
    publicVal: 'Clean JPEG pixels only — no GPS or device tags',
  },
  {
    aspect: 'Issue Coordinates',
    privateVal: 'Exact pin restricted to Admin Console',
    publicVal: 'Deterministic ~90–160m offset inside ~200m zone',
  },
  {
    aspect: 'Unapproved Submissions',
    privateVal: 'Held privately with advisory AI flags',
    publicVal: 'Hidden until human moderator approval',
  },
  {
    aspect: 'Rejected Evidence',
    privateVal: 'Image permanently purged (image_data: null)',
    publicVal: 'Tracking ID shows rejection reason only',
  },
] as const;

const STEM_PILLARS = [
  {
    tag: 'Science',
    icon: FlaskConical,
    tileClass: 'bg-gradient-to-br from-sky-500 to-cyan-600',
    accentClass: 'text-sky-700 dark:text-sky-300',
    detail: 'Structured field observation and evidence-backed urban awareness.',
  },
  {
    tag: 'Technology',
    icon: Cpu,
    tileClass: 'bg-gradient-to-br from-indigo-500 to-violet-600',
    accentClass: 'text-indigo-700 dark:text-indigo-300',
    detail: 'Local Canvas EXIF removal, spatial fuzzing, and offline-safe storage.',
  },
  {
    tag: 'Engineering',
    icon: Wrench,
    tileClass: 'bg-gradient-to-br from-blue-500 to-indigo-600',
    accentClass: 'text-blue-700 dark:text-sky-300',
    detail: 'Dual-mode Supabase + localStorage architecture built for weak Wi-Fi.',
  },
  {
    tag: 'Innovation',
    icon: Lightbulb,
    tileClass: 'bg-gradient-to-br from-amber-500 to-orange-500',
    accentClass: 'text-amber-700 dark:text-amber-300',
    detail: 'QR-to-map transparency linking physical diorama models to live data.',
  },
  {
    tag: 'Sustainability',
    icon: Leaf,
    tileClass: 'bg-gradient-to-br from-emerald-500 to-teal-600',
    accentClass: 'text-emerald-700 dark:text-emerald-300',
    detail: 'Cleaner streets, safer commutes, and participatory Viksit Bharat 2047 towns.',
  },
] as const;

const TEAM_MEMBERS = [
  {
    name: 'Anurag Riyan Ahmed',
    role: 'Lead Developer & Planner',
    badge: 'Lead Developer',
    icon: Cpu,
    tileClass: 'bg-gradient-to-br from-blue-500 to-indigo-600',
    pillClass:
      'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-500/40 dark:bg-blue-950/60 dark:text-blue-300',
  },
  {
    name: 'Parismita Mazumdar',
    role: 'Team Leader: Artist, Model Maker, Writer & Presenter',
    badge: 'Team Leader',
    icon: Crown,
    tileClass: 'bg-gradient-to-br from-violet-500 to-purple-600',
    pillClass:
      'border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-500/40 dark:bg-violet-950/60 dark:text-violet-300',
  },
  {
    name: 'Richa Boro',
    role: 'Artist, Model Maker, Writer & Presenter',
    badge: 'Artist & Model',
    icon: Palette,
    tileClass: 'bg-gradient-to-br from-rose-500 to-pink-600',
    pillClass:
      'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-300',
  },
  {
    name: 'Solomon Haokip',
    role: 'Bug Tester, Writer & Presenter',
    badge: 'QA & Writer',
    icon: Bug,
    tileClass: 'bg-gradient-to-br from-amber-500 to-orange-500',
    pillClass:
      'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-300',
  },
  {
    name: 'Jugami Narzary',
    role: 'Researcher, Website Tester & Presenter',
    badge: 'Researcher',
    icon: Search,
    tileClass: 'bg-gradient-to-br from-teal-500 to-cyan-600',
    pillClass:
      'border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-300',
  },
] as const;

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-3.5 py-5 sm:px-6 sm:py-10">
      {/* Intro */}
      <header className="civic-neu-card overflow-hidden p-4 sm:p-7">
        <div
          className="mb-4 h-1.5 w-full rounded-full bg-gradient-to-r from-amber-500 via-sky-500 to-emerald-500"
          aria-hidden="true"
        />
        <span className="civic-neu-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-teal-800 dark:text-teal-300">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>CBSE Class 9 Science Exhibition 2026–27</span>
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-civic-ink dark:text-slate-100 sm:text-4xl">
          How It Works, Privacy &amp;{' '}
          <span className="civic-gradient-text">Viksit Bharat 2047</span>
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-base">
          CivicLens turns everyday observation into verifiable civic awareness —
          built for{' '}
          <strong className="font-semibold text-civic-ink dark:text-slate-100">
            STEM for a Sustainable and Viksit Bharat
          </strong>
          .
        </p>
      </header>

      {/* 4-Stage Trust Pipeline */}
      <section className="mt-8 sm:mt-10">
        <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
          The 4-Stage Trust Pipeline
        </h2>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
          AI screening only assists — human moderators make every final decision.
        </p>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_PIPELINE.map((stage) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.step}
                className="civic-neu-card flex flex-col p-4 sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm ${stage.tileClass}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${stage.numClass}`}
                  >
                    {stage.step}
                  </span>
                </div>
                <h3 className="mt-3.5 text-sm font-bold text-civic-ink dark:text-slate-100">
                  {stage.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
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
      <section className="civic-neu-card mt-10 p-4 sm:p-7">
        <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
          CBSE Exhibition &amp; Viksit Bharat 2047 Alignment
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          Evidence-backed citizen awareness strengthens everyday civic stewardship across 5 STEM pillars.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STEM_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.tag}
                className="civic-neu-card-sm flex items-start gap-3 p-4"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${item.tileClass}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3
                    className={`text-xs font-bold uppercase tracking-wide ${item.accentClass}`}
                  >
                    {item.tag}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {item.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="civic-neu-inset mt-5 flex items-start gap-3 p-3.5 text-xs leading-relaxed text-civic-ink dark:text-slate-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <p>
            <strong className="font-semibold">Complementary Role:</strong>{' '}
            CivicLens complements official government grievance portals — always
            use municipal helplines for urgent safety emergencies.
          </p>
        </div>
      </section>

      {/* Team Credits */}
      <section className="civic-neu-card mt-10 p-4 sm:p-7">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-blue-600 dark:text-sky-400" aria-hidden="true" />
          <h2 className="text-xl font-bold tracking-tight text-civic-ink dark:text-slate-100">
            Exhibition Team Credits
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
          CBSE Class 9 Science Exhibition 2026–27 Project Team
        </p>

        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TEAM_MEMBERS.map((member) => {
            const Icon = member.icon;
            return (
              <li
                key={member.name}
                className="civic-neu-card-sm flex items-start gap-3 p-4"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${member.tileClass}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-civic-ink dark:text-slate-100">
                    {member.name}
                  </p>
                  <span
                    className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${member.pillClass}`}
                  >
                    {member.badge}
                  </span>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {member.role}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 flex flex-col gap-2.5 border-t border-slate-400/30 pt-5 dark:border-slate-600/40 sm:flex-row sm:flex-wrap sm:gap-3">
          <CivicButton
            href="/report"
            variant="emerald"
            size="md"
            icon={Plus}
            filled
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
