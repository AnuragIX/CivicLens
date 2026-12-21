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
    href: '/explore',
    label: 'Explore',
    matches: (p) => p.startsWith('/explore') || p.startsWith('/issue'),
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
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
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
  );
}

export function Navbar() {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const [pendingCount, setPendingCount] = useState<number | null>(null);

  const matchedIndex = NAV_TABS.findIndex((tab) => tab.matches(pathname));
  const hasActiveTab = matchedIndex >= 0;
  const isLanding = pathname === '/';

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
      {/* Mobile slim non-sticky brand strip (seamless dark navy on /, soft grey on all other routes) */}
      <div
        className={`flex items-center justify-between px-4 pb-1.5 pt-3 md:hidden print:hidden ${
          isLanding ? 'bg-[#132238] dark:bg-[#0d1422]' : ''
        }`}
      >
        <Link
          href="/"
          className={`flex items-center gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 ${
            isLanding
              ? 'focus-visible:ring-offset-[#132238]'
              : 'dark:focus-visible:ring-offset-slate-900'
          }`}
        >
          <CivicLensLogo className="h-7 w-7 shrink-0" />
          <span
            className={`text-sm font-bold tracking-tight ${
              isLanding
                ? 'text-white'
                : 'text-civic-ink dark:text-slate-100'
            }`}
          >
            CivicLens
          </span>
        </Link>

        <div className="flex items-center gap-2">
          {!isLanding && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <span>CBSE 2026–27</span>
            </span>
          )}
          <ThemeToggle compact onDarkSurface={isLanding} />
        </div>
      </div>

      {/* Floating sticky dock (seamless dark navy bar on /, unchanged translucent bar on all other routes) */}
      <header
        className={`sticky z-40 print:hidden ${
          isLanding
            ? 'top-0 border-b border-white/10 bg-[#132238]/90 px-3 py-2 backdrop-blur-md dark:bg-[#0d1422]/90 md:px-0 md:py-0'
            : 'top-2.5 px-3 pb-2 pt-1 md:top-0 md:bg-[#e6e8ec]/85 md:px-0 md:py-0 md:backdrop-blur-md md:dark:bg-[#151922]/85'
        }`}
      >
        <div className="mx-auto max-w-7xl md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-4 md:px-6 md:py-3 lg:px-8">
          {/* Desktop Left: Clean Logo & Wordmark */}
          <Link
            href="/"
            className={`hidden min-h-[40px] items-center gap-2.5 justify-self-start rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 md:inline-flex ${
              isLanding
                ? 'focus-visible:ring-offset-[#132238]'
                : 'dark:focus-visible:ring-offset-slate-900'
            }`}
          >
            <CivicLensLogo className="h-8 w-8 shrink-0" />
            <span
              className={`text-base font-bold tracking-tight ${
                isLanding
                  ? 'text-white'
                  : 'text-civic-ink dark:text-slate-100'
              }`}
            >
              CivicLens
            </span>
          </Link>

          {/* Center (Desktop) / Full-width Floating Pill (Mobile): Glider Tabs */}
          <nav
            aria-label="Primary navigation"
            className="w-full md:w-auto md:justify-self-center"
          >
            <div
              className={`civic-glider-tabs ${
                isLanding ? 'civic-glider-tabs-hero' : ''
              }`}
            >
              {NAV_TABS.map((tab, idx) => {
                const checked = hasActiveTab && matchedIndex === idx;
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
              <span
                className={`civic-glider transition-opacity duration-200 ${
                  hasActiveTab ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
                aria-hidden="true"
              />
            </div>
          </nav>

          {/* Desktop Right: Balancing Subtle Status Pill + Theme Toggle */}
          <div className="hidden items-center gap-2 justify-self-end md:flex">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-sm ${
                isLanding
                  ? 'border-white/15 bg-white/10 text-slate-200'
                  : 'border-white/80 bg-white/75 text-slate-700 shadow-sm dark:border-slate-700/80 dark:bg-slate-800/85 dark:text-slate-200'
              }`}
            >
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>Privacy-First Civic Map</span>
            </span>
            <ThemeToggle onDarkSurface={isLanding} />
          </div>
        </div>
      </header>
    </>
  );
}
