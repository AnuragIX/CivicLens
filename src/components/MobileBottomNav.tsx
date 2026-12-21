'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Compass, Info, PlusCircle, Search } from 'lucide-react';

export function MobileBottomNav() {
  const pathname = usePathname();

  const isExplore = pathname === '/' || pathname.startsWith('/issue/');
  const isReport = pathname.startsWith('/report');
  const isTrack = pathname.startsWith('/track');
  const isAbout = pathname.startsWith('/about');

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-civic-border bg-white/95 backdrop-blur-md md:hidden print:hidden">
      <nav
        aria-label="Mobile quick navigation"
        className="mx-auto grid max-w-md grid-cols-4 items-center px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <Link
          href="/"
          className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold transition-colors ${
            isExplore
              ? 'text-civic-navy'
              : 'text-civic-subtle hover:text-civic-ink'
          }`}
        >
          <span
            className={`flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
              isExplore ? 'bg-slate-100 text-civic-navy' : ''
            }`}
          >
            <Compass className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span>Explore</span>
        </Link>

        <Link
          href="/report"
          className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold transition-colors"
        >
          <span
            className={`flex h-8 w-14 items-center justify-center rounded-full shadow-sm transition-colors ${
              isReport
                ? 'bg-civic-teal text-white'
                : 'bg-civic-navy text-white hover:bg-civic-navy-hover'
            }`}
          >
            <PlusCircle className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span className={isReport ? 'text-civic-teal' : 'text-civic-navy'}>
            Report
          </span>
        </Link>

        <Link
          href="/track"
          className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold transition-colors ${
            isTrack
              ? 'text-civic-navy'
              : 'text-civic-subtle hover:text-civic-ink'
          }`}
        >
          <span
            className={`flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
              isTrack ? 'bg-slate-100 text-civic-navy' : ''
            }`}
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span>Track</span>
        </Link>

        <Link
          href="/about"
          className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold transition-colors ${
            isAbout
              ? 'text-civic-navy'
              : 'text-civic-subtle hover:text-civic-ink'
          }`}
        >
          <span
            className={`flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
              isAbout ? 'bg-slate-100 text-civic-navy' : ''
            }`}
          >
            <Info className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span>About</span>
        </Link>
      </nav>
    </div>
  );
}
