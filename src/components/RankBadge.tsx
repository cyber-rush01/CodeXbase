import { motion, useReducedMotion } from 'motion/react';
import type { RankAccent, RankTierDefinition } from '../core/rankProgression';
import { RANK_TIERS } from '../core/rankProgression';
import { formatStudentRankLabel } from '../core/studentLabels';

interface RankBadgeProps {
  rankTitle: string;
  variant?: 'compact' | 'featured';
  className?: string;
}

const ACCENT_STYLES: Record<
  RankAccent,
  {
    container: string;
    crestBg: string;
    crestIcon: string;
    tierText: string;
    titleText: string;
  }
> = {
  slate: {
    container:
      'border-zinc-200 bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A]',
    crestBg:
      'border-zinc-200 bg-white text-zinc-700 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#F4F7F7]',
    crestIcon: 'text-zinc-700 dark:text-[#F4F7F7]',
    tierText: 'text-zinc-500 dark:text-[#90A7A8]',
    titleText: 'text-zinc-950 dark:text-zinc-100',
  },
  sky: {
    container:
      'border-rose-200 bg-rose-50/70 dark:border-[#90132F] dark:bg-[#340F15]',
    crestBg:
      'border-rose-200 bg-white text-[#D11936] dark:border-[#90132F] dark:bg-[#340F15] dark:text-[#E84366]',
    crestIcon: 'text-[#D11936] dark:text-[#E84366]',
    tierText: 'text-[#D11936] dark:text-[#E84366]',
    titleText: 'text-zinc-950 dark:text-zinc-100',
  },
  amber: {
    container:
      'border-zinc-300 bg-zinc-100/90 dark:border-[#3F5859] dark:bg-[#10181A]',
    crestBg:
      'border-zinc-300 bg-white text-zinc-800 dark:border-[#3F5859] dark:bg-[#162224] dark:text-[#F4F7F7]',
    crestIcon: 'text-zinc-800 dark:text-[#F4F7F7]',
    tierText: 'text-zinc-600 dark:text-[#C8D5D6]',
    titleText: 'text-zinc-950 dark:text-zinc-100',
  },
  emerald: {
    container:
      'border-emerald-200 bg-emerald-50/80 dark:border-emerald-800/70 dark:bg-emerald-950/45',
    crestBg:
      'border-emerald-200 bg-white text-[#059669] dark:border-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
    crestIcon: 'text-[#059669] dark:text-emerald-300',
    tierText: 'text-[#059669] dark:text-emerald-300',
    titleText: 'text-zinc-950 dark:text-zinc-100',
  },
};

export function RankCrestSvg({
  rankNumber,
  className = 'h-5 w-5',
}: {
  rankNumber: RankTierDefinition['rankNumber'];
  className?: string;
}) {
  if (rankNumber === 1) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 3L19 7V13C19 16.9 16 19.9 12 21C8 19.9 5 16.9 5 13V7L12 3Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M12 8.5L14.8 12L12 15.5L9.2 12L12 8.5Z"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (rankNumber === 2) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 2.5L20 7V13.5C20 17.5 16.5 20.5 12 21.5C7.5 20.5 4 17.5 4 13.5V7L12 2.5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 13.5L12 10L15.5 13.5M8.5 10L12 6.5L15.5 10"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (rankNumber === 3) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 2L19.5 6.3V13.5C19.5 17.6 16.3 20.6 12 21.8C7.7 20.6 4.5 17.6 4.5 13.5V6.3L12 2Z"
          fill="currentColor"
          fillOpacity="0.14"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M7.8 14.5L9.2 9.5L12 11.8L14.8 9.5L16.2 14.5H7.8Z"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2L19.8 6.5V13.6C19.8 17.8 16.5 20.8 12 22C7.5 20.8 4.2 17.8 4.2 13.6V6.5L12 2Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M12 6.2L13.7 10.1L17.8 10.6L14.7 13.4L15.5 17.5L12 15.4L8.5 17.5L9.3 13.4L6.2 10.6L10.3 10.1L12 6.2Z"
        fill="currentColor"
        fillOpacity="0.32"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RankBadge({
  rankTitle,
  variant = 'featured',
  className = '',
}: RankBadgeProps) {
  const reducedMotion = useReducedMotion();
  const tier = RANK_TIERS.find((t) => t.title === rankTitle) ?? RANK_TIERS[0];
  const palette = ACCENT_STYLES[tier.accent];

  if (variant === 'compact') {
    return (
      <span
        data-testid="navbar-rank-badge"
        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold whitespace-nowrap ${palette.container} ${palette.titleText} ${className}`}
      >
        <RankCrestSvg rankNumber={tier.rankNumber} className={`h-3.5 w-3.5 shrink-0 ${palette.crestIcon}`} />
        <span>{formatStudentRankLabel(tier.title)}</span>
      </span>
    );
  }

  return (
    <motion.div
      data-testid="dashboard-rank-badge"
      whileHover={reducedMotion ? undefined : { y: -2, scale: 1.01 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={`inline-flex items-center gap-3.5 rounded-xl border px-4 py-3 ${palette.container} ${className}`}
    >
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border shadow-xs ${palette.crestBg}`}
      >
        <RankCrestSvg rankNumber={tier.rankNumber} className="h-6 w-6" />
      </div>
      <div className="min-w-0">
        <p className={`font-mono text-[11px] font-semibold tracking-wide uppercase ${palette.tierText}`}>
          Rank {tier.rankNumber} of 4 · Current Badge
        </p>
        <p className={`mt-0.5 font-display text-lg font-bold tracking-tight ${palette.titleText}`}>
          {formatStudentRankLabel(tier.title)}
        </p>
      </div>
    </motion.div>
  );
}
