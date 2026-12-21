'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Ensures the Landing Page (/) renders truly full-bleed edge-to-edge while
 * every other route retains its existing layout wrapper untouched.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const isLanding = pathname === '/';

  return (
    <main className={isLanding ? 'w-full flex-1 overflow-x-clip' : 'flex-1'}>
      {children}
    </main>
  );
}
