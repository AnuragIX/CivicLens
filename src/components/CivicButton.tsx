import Link from 'next/link';
import type { MouseEventHandler, ReactNode } from 'react';
import { ArrowUpRight, Loader2, type LucideIcon } from 'lucide-react';

export type CivicButtonVariant =
  | 'emerald'
  | 'teal'
  | 'navy'
  | 'amber'
  | 'crimson'
  | 'slate';

export type CivicButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_SWEEP_CLASSES: Record<CivicButtonVariant, string> = {
  emerald: 'before:bg-emerald-600 focus-visible:ring-emerald-600',
  teal: 'before:bg-teal-600 focus-visible:ring-teal-600',
  navy: 'before:bg-slate-800 focus-visible:ring-slate-800',
  amber: 'before:bg-amber-600 focus-visible:ring-amber-600',
  crimson: 'before:bg-red-600 focus-visible:ring-red-600',
  slate: 'before:bg-slate-600 focus-visible:ring-slate-600',
};

const VARIANT_ACTIVE_CLASSES: Record<CivicButtonVariant, string> = {
  emerald: 'border-emerald-600 bg-emerald-600 text-gray-50',
  teal: 'border-teal-600 bg-teal-600 text-gray-50',
  navy: 'border-slate-800 bg-slate-800 text-gray-50',
  amber: 'border-amber-600 bg-amber-600 text-gray-50',
  crimson: 'border-red-600 bg-red-600 text-gray-50',
  slate: 'border-slate-600 bg-slate-600 text-gray-50',
};

const SIZE_CLASSES: Record<CivicButtonSize, string> = {
  lg: 'min-h-[48px] px-5 py-2.5 text-base gap-3',
  md: 'min-h-[44px] px-4 py-2 text-sm gap-2.5',
  sm: 'min-h-[42px] px-3.5 py-1.5 text-xs sm:text-sm gap-2',
};

const BADGE_SIZE_CLASSES: Record<CivicButtonSize, string> = {
  lg: 'h-8 w-8',
  md: 'h-7 w-7',
  sm: 'h-6 w-6',
};

const ICON_SIZE_CLASSES: Record<CivicButtonSize, string> = {
  lg: 'h-4 w-4',
  md: 'h-3.5 w-3.5',
  sm: 'h-3.5 w-3.5',
};

interface CivicButtonProps {
  children: ReactNode;
  variant?: CivicButtonVariant;
  size?: CivicButtonSize;
  icon?: LucideIcon;
  iconRotate?: boolean;
  href?: string;
  type?: 'button' | 'submit' | 'reset';
  onClick?: MouseEventHandler<HTMLButtonElement | HTMLAnchorElement>;
  disabled?: boolean;
  loading?: boolean;
  /** Keeps the filled color active (e.g., Confirmed / active filter drawer) */
  filled?: boolean;
  className?: string;
  title?: string;
  'aria-label'?: string;
  'aria-pressed'?: boolean;
  'aria-expanded'?: boolean;
}

export function CivicButton({
  children,
  variant = 'navy',
  size = 'md',
  icon: Icon = ArrowUpRight,
  iconRotate = false,
  href,
  type = 'button',
  onClick,
  disabled = false,
  loading = false,
  filled = false,
  className = '',
  title,
  'aria-label': ariaLabel,
  'aria-pressed': ariaPressed,
  'aria-expanded': ariaExpanded,
}: CivicButtonProps) {
  const isDisabled = disabled || loading;
  const isFilledEmerald = filled && variant === 'emerald';

  const baseClasses = [
    'group relative z-10 inline-flex items-center justify-center overflow-hidden rounded-full border-2 font-semibold shadow-md backdrop-blur-md transition-colors duration-300',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900',
    'before:content-[\'\'] before:absolute before:top-1/2 before:-translate-y-1/2 before:-left-full before:aspect-square before:w-full before:rounded-full before:-z-10 before:transition-all before:duration-700',
    isFilledEmerald
      ? 'border-emerald-500/80 bg-emerald-600 text-white shadow-emerald-900/15 hover:text-white focus-visible:text-white dark:border-emerald-400/70 dark:bg-emerald-600 dark:text-white dark:hover:text-white hover:before:left-0 hover:before:scale-150 focus-visible:before:left-0 focus-visible:before:scale-150'
      : filled
        ? VARIANT_ACTIVE_CLASSES[variant]
        : 'border-gray-50 bg-gray-50 text-slate-900 hover:text-gray-50 focus-visible:text-gray-50 dark:border-slate-600/80 dark:bg-[#242c3d] dark:text-slate-100 dark:hover:text-white hover:before:left-0 hover:before:scale-150 focus-visible:before:left-0 focus-visible:before:scale-150',
    isFilledEmerald
      ? 'before:bg-emerald-700 focus-visible:ring-emerald-600 dark:focus-visible:ring-emerald-400'
      : VARIANT_SWEEP_CLASSES[variant],
    SIZE_CLASSES[size],
    isDisabled ? 'pointer-events-none opacity-60' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const badgeClasses = [
    'flex shrink-0 items-center justify-center rounded-full border transition-all duration-300 ease-linear',
    isFilledEmerald
      ? 'border-white/90 bg-white/15 text-white group-hover:border-white group-hover:bg-white group-hover:text-emerald-700'
      : filled
        ? 'border-transparent bg-gray-50 text-slate-900'
        : 'border-slate-700 bg-transparent text-slate-800 group-hover:border-transparent group-hover:bg-gray-50 group-hover:text-slate-900 dark:border-slate-400 dark:text-slate-200 dark:group-hover:border-transparent dark:group-hover:bg-white dark:group-hover:text-slate-900',
    BADGE_SIZE_CLASSES[size],
    !loading && iconRotate ? 'rotate-0 group-hover:rotate-45' : '',
    !loading && !iconRotate ? 'group-hover:scale-110' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        {children}
      </span>
      <span className={badgeClasses} aria-hidden="true">
        {loading ? (
          <Loader2 className={`${ICON_SIZE_CLASSES[size]} animate-spin`} />
        ) : (
          <Icon className={ICON_SIZE_CLASSES[size]} />
        )}
      </span>
    </>
  );

  if (href && !isDisabled) {
    return (
      <Link
        href={href}
        onClick={onClick}
        title={title}
        aria-label={ariaLabel}
        className={baseClasses}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isDisabled}
      title={title}
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      aria-expanded={ariaExpanded}
      className={baseClasses}
    >
      {content}
    </button>
  );
}
