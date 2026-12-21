'use client';

import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ThemeToggle } from '@/components/ThemeToggle';
import { getPendingReviewCount } from '@/lib/store';

interface NavTab {
  id: string;
  href: string;
  label: string;
  matches: (pathname: string) => boolean;
  showBadge?: boolean;
}

const NAV_TABS: readonly NavTab[] = [
  {
    id: 'civic-nav-1',
    href: '/',
    label: 'Explore',
    matches: (p) => p === '/' || p.startsWith('/issue'),
  },
  {
    id: 'civic-nav-2',
    href: '/report',
    label: 'Report',
    matches: (p) => p.startsWith('/report'),
  },
  {
    id: 'civic-nav-3',
    href: '/track',
    label: 'Track',
    matches: (p) => p.startsWith('/track'),
  },
  {
    id: 'civic-nav-4',
    href: '/about',
    label: 'About',
    matches: (p) => p.startsWith('/about'),
  },
  {
    id: 'civic-nav-5',
    href: '/admin',
    label: 'Admin',
    matches: (p) => p.startsWith('/admin'),
    showBadge: true,
  },
];

function CivicLensLogo({ className = 'h-8 w-8 shrink-0' }: { className?: string }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br from-blue-500 via-teal-400 to-emerald-500 p-[1.5px] shadow-sm">
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${className} rounded-[8.5px]`}
      >
        <rect width="32" height="32" rx="8" fill="#1E3A5F" />
        <circle cx="16" cy="14" r="7.5" stroke="#FFFFFF" strokeWidth="2" />
        <path
          d="M16 25.5C16 25.5 22 20.4 22 14.2C22 10.7758 19.3137 8 16 8C12.6863 8 10 10.7758 10 14.2C10 20.4 16 25.5 16 25.5Z"
          stroke="#99F6E4"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="none"
          opacity="0.7"
        />
        <circle cx="16" cy="14" r="3" fill="#0D9488" />
      </svg>
    </span>
  );
}

export function Navbar() {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const [pendingCount, setPendingCount] = useState<number | null>(null);

  const matchedIndex = NAV_TABS.findIndex((tab) => tab.matches(pathname));
  const activeIndex = matchedIndex >= 0 ? matchedIndex : 0;

  useEffect(() => {
    let active = true;

    const refreshCount = () => {
      getPendingReviewCount()
        .then((count) => {
          if (active) setPendingCount(count);
        })
        .catch(() => {
          // Keep previous count silently if store check fails
        });
    };

    refreshCount();
    window.addEventListener('focus', refreshCount);
    window.addEventListener('storage', refreshCount);
    window.addEventListener('civiclens:reports-updated', refreshCount);

    return () => {
      active = false;
      window.removeEventListener('focus', refreshCount);
      window.removeEventListener('storage', refreshCount);
      window.removeEventListener('civiclens:reports-updated', refreshCount);
    };
  }, [pathname]);

  const handleSelect = (href: string) => {
    if (pathname !== href) {
      router.push(href);
    }
  };

  return (
    <>
      {/* Mobile slim non-sticky brand strip (scrolls away cleanly) */}
      <div className="flex items-center justify-between px-4 pb-1 pt-3 md:hidden print:hidden">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
        >
          <CivicLensLogo className="h-7 w-7 shrink-0" />
          <span className="text-sm font-bold tracking-tight text-civic-ink dark:text-slate-100">
            CivicLens
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>CBSE 2026–27</span>
          </span>
          <ThemeToggle compact />
        </div>
      </div>

      {/* Floating sticky dock (mobile: pill only; desktop: translucent symmetrical 3-col bar) */}
      <header className="sticky top-2.5 z-40 px-3 pb-2 pt-1 md:top-0 md:bg-[#e8ecf2]/80 md:px-0 md:py-0 md:backdrop-blur-md md:dark:bg-[#121722]/80 print:hidden">
        <div className="mx-auto max-w-7xl md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-4 md:px-6 md:py-3 lg:px-8">
          {/* Desktop Left: Clean Logo & Wordmark */}
          <Link
            href="/"
            className="hidden min-h-[40px] items-center gap-2.5 justify-self-start rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 md:inline-flex"
          >
            <CivicLensLogo className="h-8 w-8 shrink-0" />
            <span className="text-base font-bold tracking-tight text-civic-ink dark:text-slate-100">
              CivicLens
            </span>
          </Link>

          {/* Center (Desktop) / Full-width Floating Pill (Mobile): Glider Tabs */}
          <nav
            aria-label="Primary navigation"
            className="w-full md:w-auto md:justify-self-center"
          >
            <div className="civic-glider-tabs">
              {NAV_TABS.map((tab, idx) => {
                const checked = activeIndex === idx;
                return (
                  <Fragment key={tab.id}>
                    <input
                      id={tab.id}
                      type="radio"
                      name="civic-nav-tabs"
                      checked={checked}
                      onChange={() => handleSelect(tab.href)}
                      className="civic-glider-input"
                    />
                    <label
                      htmlFor={tab.id}
                      className="civic-glider-tab"
                      onClick={() => {
                        if (checked && pathname !== tab.href) {
                          router.push(tab.href);
                        }
                      }}
                    >
                      <span>{tab.label}</span>
                      {tab.showBadge &&
                        pendingCount !== null &&
                        pendingCount > 0 && (
                          <span
                            className="civic-glider-badge"
                            aria-label={`${pendingCount} pending human review`}
                          >
                            {pendingCount}
                          </span>
                        )}
                    </label>
                  </Fragment>
                );
              })}
              <span className="civic-glider" aria-hidden="true" />
            </div>
          </nav>

          {/* Desktop Right: Balancing Subtle Status Pill + Theme Toggle */}
          <div className="hidden items-center gap-2 justify-self-end md:flex">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-3 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm backdrop-blur-sm dark:border-slate-700/80 dark:bg-slate-800/85 dark:text-slate-200">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>Privacy-First Civic Map</span>
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>
    </>
  );
}
