'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, PlusCircle, ShieldCheck, X } from 'lucide-react';

const NAV_LINKS = [
  { href: '/', label: 'Explore Issues' },
  { href: '/track', label: 'Track Status' },
  { href: '/about', label: 'How It Works & Privacy' },
] as const;

function CivicLensLogo() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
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
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-civic-border bg-civic-surface/95 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex min-h-[44px] items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy focus-visible:ring-offset-2 rounded-lg"
        >
          <CivicLensLogo />
          <div className="flex flex-col leading-tight">
            <span className="text-base font-bold tracking-tight text-civic-ink">
              CivicLens
            </span>
            <span className="text-[11px] font-medium text-civic-subtle">
              Verified Civic Awareness
            </span>
          </div>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy ${
                  active
                    ? 'bg-slate-100 text-civic-navy'
                    : 'text-civic-muted hover:bg-slate-50 hover:text-civic-ink'
                }`}
              >
                {link.label}
              </Link>
            );
          })}

          <Link
            href="/admin"
            className={`ml-1 inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy ${
              isActive('/admin')
                ? 'border-civic-navy bg-slate-100 text-civic-navy'
                : 'border-civic-border text-civic-muted hover:border-slate-300 hover:bg-slate-50 hover:text-civic-ink'
            }`}
          >
            <ShieldCheck className="h-4 w-4 text-civic-navy" aria-hidden="true" />
            <span>Admin Review</span>
          </Link>

          <Link
            href="/report"
            className="ml-2 inline-flex items-center gap-1.5 rounded-lg bg-civic-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy focus-visible:ring-offset-2"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Report an Issue</span>
          </Link>
        </nav>

        {/* Mobile quick admin shield + menu trigger */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/admin"
            onClick={() => setMobileOpen(false)}
            aria-label="Admin Verification Console"
            className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy ${
              isActive('/admin')
                ? 'border-civic-navy bg-slate-100 text-civic-navy'
                : 'border-civic-border text-civic-navy hover:bg-slate-50'
            }`}
          >
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-civic-border text-civic-ink transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-civic-navy"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          className="border-t border-civic-border bg-civic-surface px-4 pb-4 pt-2 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-slate-100 text-civic-navy'
                      : 'text-civic-muted hover:bg-slate-50 hover:text-civic-ink'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}

            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className={`flex min-h-[44px] items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors ${
                isActive('/admin')
                  ? 'border-civic-navy bg-slate-100 text-civic-navy'
                  : 'border-civic-border text-civic-muted hover:bg-slate-50 hover:text-civic-ink'
              }`}
            >
              <ShieldCheck className="h-4 w-4 text-civic-navy" aria-hidden="true" />
              <span>Admin Review</span>
            </Link>

            <Link
              href="/report"
              onClick={() => setMobileOpen(false)}
              className="mt-2 flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-civic-navy px-4 text-sm font-semibold text-white transition-colors hover:bg-civic-navy-hover"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Report an Issue</span>
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
