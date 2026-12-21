'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';

interface ThemeToggleProps {
  compact?: boolean;
  onDarkSurface?: boolean;
}

export function ThemeToggle({
  compact = false,
  onDarkSurface = false,
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle dark mode"
      aria-pressed={isDark}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`inline-flex items-center justify-center rounded-full border backdrop-blur-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 ${
        onDarkSurface
          ? 'border-white/20 bg-white/10 text-amber-300 hover:bg-white/20 focus-visible:ring-offset-[#132238]'
          : 'border-white/80 bg-white/80 text-slate-700 shadow-sm hover:bg-white hover:text-slate-900 dark:border-slate-700/80 dark:bg-slate-800/90 dark:text-amber-300 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-900'
      } ${compact ? 'h-8 w-8' : 'h-9 w-9'}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 transition-transform duration-300" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4 transition-transform duration-300" aria-hidden="true" />
      )}
    </button>
  );
}
