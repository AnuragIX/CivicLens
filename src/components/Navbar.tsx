'use client';

import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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

function CivicLensLogo() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="h-7 w-7 shrink-0 md:h-8 md:w-8"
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
    <header className="sticky top-0 z-50 border-b border-civic-border bg-civic-surface/95 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 py-2 md:h-16 md:flex-row md:items-center md:justify-between md:gap-4 md:px-6 md:py-0 lg:px-8">
        {/* Row 1 (Mobile) / Left (Desktop): CivicLens Brand */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="flex min-h-[36px] items-center gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy focus-visible:ring-offset-2 md:min-h-[44px] md:gap-2.5"
          >
            <CivicLensLogo />
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-bold tracking-tight text-civic-ink md:text-base">
                CivicLens
              </span>
              <span className="hidden text-[11px] font-medium text-civic-subtle md:block">
                Verified Civic Awareness
              </span>
            </div>
          </Link>

          <span className="inline-flex items-center rounded-full border border-civic-teal-border bg-civic-teal-bg px-2.5 py-0.5 text-[10px] font-semibold text-teal-800 md:hidden">
            Verified Civic Awareness
          </span>
        </div>

        {/* Row 2 (Mobile) / Right (Desktop): Uiverse Sliding Radio Glider Tabs */}
        <nav aria-label="Primary navigation" className="w-full md:w-auto">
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
                      // Handle clicking the active section tab from nested routes (e.g. /issue/* -> / or /admin/qr-sheet -> /admin)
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
      </div>
    </header>
  );
}
