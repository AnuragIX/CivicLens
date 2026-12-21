import type { PublicProgress, ReportCategory, ReportSeverity } from '@/lib/types';

export interface CategoryAccent {
  badgeClasses: string;
  dotClass: string;
  iconTileClasses: string;
  selectedClasses: string;
}

const CATEGORY_ACCENTS: Record<ReportCategory, CategoryAccent> = {
  'Damaged Roads': {
    badgeClasses:
      'border-amber-300/90 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-300',
    dotClass: 'bg-amber-500',
    iconTileClasses: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm',
    selectedClasses:
      'ring-2 ring-amber-500 bg-amber-50/70 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-400',
  },
  'Sanitation & Garbage': {
    badgeClasses:
      'border-emerald-300/90 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-300',
    dotClass: 'bg-emerald-500',
    iconTileClasses: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm',
    selectedClasses:
      'ring-2 ring-emerald-500 bg-emerald-50/70 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-400',
  },
  'Drainage & Waterlogging': {
    badgeClasses:
      'border-sky-300/90 bg-sky-50 text-sky-800 dark:border-sky-500/40 dark:bg-sky-950/60 dark:text-sky-300',
    dotClass: 'bg-sky-500',
    iconTileClasses: 'bg-gradient-to-br from-sky-500 to-cyan-600 text-white shadow-sm',
    selectedClasses:
      'ring-2 ring-sky-500 bg-sky-50/70 text-sky-900 dark:bg-sky-950/40 dark:text-sky-200 dark:ring-sky-400',
  },
  'Streetlights & Safety': {
    badgeClasses:
      'border-indigo-300/90 bg-indigo-50 text-indigo-800 dark:border-indigo-500/40 dark:bg-indigo-950/60 dark:text-indigo-300',
    dotClass: 'bg-indigo-500',
    iconTileClasses: 'bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-sm',
    selectedClasses:
      'ring-2 ring-indigo-500 bg-indigo-50/70 text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200 dark:ring-indigo-400',
  },
  'Water Supply': {
    badgeClasses:
      'border-blue-300/90 bg-blue-50 text-blue-800 dark:border-blue-500/40 dark:bg-blue-950/60 dark:text-blue-300',
    dotClass: 'bg-blue-500',
    iconTileClasses: 'bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm',
    selectedClasses:
      'ring-2 ring-blue-500 bg-blue-50/70 text-blue-900 dark:bg-blue-950/40 dark:text-blue-200 dark:ring-blue-400',
  },
  'Public Facilities': {
    badgeClasses:
      'border-violet-300/90 bg-violet-50 text-violet-800 dark:border-violet-500/40 dark:bg-violet-950/60 dark:text-violet-300',
    dotClass: 'bg-violet-500',
    iconTileClasses: 'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-sm',
    selectedClasses:
      'ring-2 ring-violet-500 bg-violet-50/70 text-violet-900 dark:bg-violet-950/40 dark:text-violet-200 dark:ring-violet-400',
  },
};

export function getCategoryAccent(category: ReportCategory): CategoryAccent {
  return CATEGORY_ACCENTS[category];
}

export const DEFAULT_RANGIA_COORDS = {
  lat: 26.4408,
  lng: 91.6152,
} as const;

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Joins locality, city, and state without repeating city/state names that
 * already appear inside the locality string (case-insensitive).
 */
export function formatLocationLabel(
  locality: string,
  city?: string | null,
  state?: string | null
): string {
  const cleanLocality = locality.trim().replace(/,+$/, '');
  const cleanCity = city?.trim() ?? '';
  const cleanState = state?.trim() ?? '';

  const lowerLocality = cleanLocality.toLowerCase();
  const parts: string[] = [];
  if (cleanLocality) parts.push(cleanLocality);
  if (cleanCity && !lowerLocality.includes(cleanCity.toLowerCase())) {
    parts.push(cleanCity);
  }
  if (cleanState && !lowerLocality.includes(cleanState.toLowerCase())) {
    parts.push(cleanState);
  }

  return parts.join(', ');
}

export function getSeverityColorHex(severity: ReportSeverity): string {
  if (severity === 'High') return '#DC2626';
  if (severity === 'Medium') return '#D97706';
  return '#0D9488';
}

export function getSeverityBadgeClasses(severity: ReportSeverity): string {
  if (severity === 'High') {
    return 'border-civic-crimson-border bg-civic-crimson-bg text-civic-crimson dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-300';
  }
  if (severity === 'Medium') {
    return 'border-civic-amber-border bg-civic-amber-bg text-civic-amber dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-300';
  }
  return 'border-civic-teal-border bg-civic-teal-bg text-civic-teal dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-300';
}

export function getProgressBadgeClasses(progress: PublicProgress): string {
  if (progress === 'Marked Resolved') {
    return 'border-civic-teal-border bg-civic-teal-bg text-civic-teal dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-300';
  }
  if (progress === 'Community Highlighted') {
    return 'border-civic-amber-border bg-civic-amber-bg text-civic-amber dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-300';
  }
  return 'border-civic-border bg-slate-50 text-civic-navy dark:border-slate-600/70 dark:bg-slate-800/80 dark:text-sky-300';
}

export function formatReportDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function formatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export function formatRelativeDate(iso: string): string {
  const dateMs = new Date(iso).getTime();
  if (!Number.isFinite(dateMs)) return formatReportDate(iso);

  const diffMs = Date.now() - dateMs;
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 30) return `${diffDays} days ago`;

  return formatReportDate(iso);
}

export function buildPinSvgMarkup(colorHex: string, size = 30): string {
  const height = Math.round((size * 38) / 30);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${height}" viewBox="0 0 30 38" fill="none">
    <path d="M15 1.5C7.82 1.5 2 7.32 2 14.5C2 23.65 13.07 34.48 14.43 35.78C14.75 36.08 15.25 36.08 15.57 35.78C16.93 34.48 28 23.65 28 14.5C28 7.32 22.18 1.5 15 1.5Z" fill="${colorHex}" stroke="#FFFFFF" stroke-width="2.5"/>
    <circle cx="15" cy="14.5" r="5" fill="#FFFFFF"/>
  </svg>`;
}

export function buildAnimatedPinHtml(
  colorHex: string,
  size = 30,
  options?: { pulse?: boolean; active?: boolean }
): string {
  const pulse = options?.pulse ?? false;
  const active = options?.active ?? false;
  const height = Math.round((size * 38) / 30);
  const pulseMarkup = pulse
    ? `<span class="civic-pin-pulse" style="border-color:${colorHex}; background-color:${colorHex}26;"></span>`
    : '';
  return `<div class="civic-pin-wrap ${active ? 'civic-pin-active' : ''}" style="width:${size}px; height:${height}px;">
    ${pulseMarkup}
    <div class="civic-pin-svg">${buildPinSvgMarkup(colorHex, size)}</div>
  </div>`;
}
