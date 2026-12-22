import { ArrowRight, CheckCircle2, Lock, Medal } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  computeLearnerSkillBadges,
  type ComputedSkillBadge,
  type SkillBadgeTier,
} from '../core/skillBadges';
import { formatTrackSubject } from '../core/studentLabels';
import type { LanguageSlug } from '../core/types';
import {
  AnimatedProgressBar,
  AnimatedRevealCard,
  ScrollRevealSection,
  SpotlightCard,
} from './MotionPrimitives';

interface SkillBadgesSectionProps {
  clearedQuestionIds: string[];
  onPracticeLanguage?: (language: LanguageSlug) => void;
}

const TIER_STYLES: Record<
  SkillBadgeTier,
  {
    label: string;
    cardEarned: string;
    medalBg: string;
    medalRing: string;
    medalIcon: string;
    labelText: string;
  }
> = {
  bronze: {
    label: 'Bronze',
    cardEarned:
      'border-amber-300/80 bg-amber-50/70 dark:border-amber-700/60 dark:bg-amber-950/30',
    medalBg:
      'bg-gradient-to-br from-amber-600 to-orange-800 text-amber-50 shadow-sm',
    medalRing: 'ring-2 ring-amber-400/40 dark:ring-amber-600/40',
    medalIcon: 'text-amber-100',
    labelText: 'text-amber-800 dark:text-amber-300',
  },
  silver: {
    label: 'Silver',
    cardEarned:
      'border-slate-300 bg-slate-100/80 dark:border-slate-600/70 dark:bg-slate-800/45',
    medalBg:
      'bg-gradient-to-br from-slate-300 to-slate-500 text-slate-950 shadow-sm',
    medalRing: 'ring-2 ring-slate-300/60 dark:ring-slate-400/40',
    medalIcon: 'text-slate-900',
    labelText: 'text-slate-700 dark:text-slate-200',
  },
  gold: {
    label: 'Gold',
    cardEarned:
      'border-yellow-400/80 bg-yellow-50/75 dark:border-yellow-600/60 dark:bg-yellow-950/30',
    medalBg:
      'bg-gradient-to-br from-yellow-300 via-amber-400 to-yellow-600 text-amber-950 shadow-sm',
    medalRing: 'ring-2 ring-yellow-400/50 dark:ring-yellow-500/40',
    medalIcon: 'text-amber-950',
    labelText: 'text-yellow-800 dark:text-yellow-300',
  },
};

function LanguageGlyphSvg({
  language,
  className = 'h-4 w-4',
}: {
  language: LanguageSlug;
  className?: string;
}) {
  if (language === 'python') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M8 6H14C15.66 6 17 7.34 17 9V11H9C7.34 11 6 12.34 6 14V16H5C3.9 16 3 15.1 3 14V10C3 7.79 4.79 6 7 6H8Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M16 18H10C8.34 18 7 16.66 7 15V13H15C16.66 13 18 11.66 18 10V8H19C20.1 8 21 8.9 21 10V14C21 16.21 19.21 18 17 18H16Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (language === 'sql') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <ellipse cx="12" cy="6" rx="7.5" ry="3" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M4.5 6V12C4.5 13.66 7.86 15 12 15C16.14 15 19.5 13.66 19.5 12V6"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M4.5 12V18C4.5 19.66 7.86 21 12 21C16.14 21 19.5 19.66 19.5 18V12"
          stroke="currentColor"
          strokeWidth="1.8"
        />
      </svg>
    );
  }
  if (language === 'html_css') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M8.5 8L4.5 12L8.5 16M15.5 8L19.5 12L15.5 16M13.5 6L10.5 18"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M13 3L5 14H12L11 21L19 10H12L13 3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SkillBadgeEmblem({ badge }: { badge: ComputedSkillBadge }) {
  const style = TIER_STYLES[badge.tier];
  return (
    <div
      data-testid={`skill-badge-${badge.id}`}
      data-earned={badge.earned ? 'true' : 'false'}
      className={`flex flex-col items-center rounded-xl border p-3 text-center transition-colors ${
        badge.earned
          ? style.cardEarned
          : 'border-dashed border-zinc-200 bg-white/60 dark:border-[#3F5859] dark:bg-[#080D0F]'
      }`}
    >
      <div
        className={`relative flex h-11 w-11 items-center justify-center rounded-full ${
          badge.earned
            ? `${style.medalBg} ${style.medalRing}`
            : 'border border-zinc-200 bg-zinc-100 text-zinc-400 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#90A7A8]'
        }`}
      >
        <LanguageGlyphSvg
          language={badge.language}
          className={`h-5 w-5 ${badge.earned ? style.medalIcon : ''}`}
        />
        {badge.earned ? (
          <CheckCircle2
            className="absolute -right-0.5 -bottom-0.5 h-4 w-4 rounded-full bg-white text-[#059669] dark:bg-[#05090A] dark:text-emerald-400"
            aria-hidden="true"
          />
        ) : (
          <Lock
            className="absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-full bg-white p-0.5 text-zinc-400 dark:bg-[#05090A] dark:text-[#90A7A8]"
            aria-hidden="true"
          />
        )}
      </div>

      <p
        className={`mt-2 text-xs font-bold leading-tight ${
          badge.earned ? 'text-zinc-950 dark:text-zinc-100' : 'text-zinc-700 dark:text-[#C8D5D6]'
        }`}
      >
        {badge.title}
      </p>
      <p
        className={`mt-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${
          badge.earned ? style.labelText : 'text-zinc-500 dark:text-[#90A7A8]'
        }`}
      >
        {style.label} · {badge.currentCount}/{badge.requiredCount} Qs
      </p>
    </div>
  );
}

export function SkillBadgesSection({
  clearedQuestionIds,
  onPracticeLanguage,
}: SkillBadgesSectionProps) {
  const [selectedLang, setSelectedLang] = useState<LanguageSlug | 'all'>('all');

  const summary = useMemo(
    () => computeLearnerSkillBadges(clearedQuestionIds),
    [clearedQuestionIds],
  );

  const visibleGroups =
    selectedLang === 'all'
      ? summary.groups
      : summary.groups.filter((g) => g.language === selectedLang);

  return (
    <ScrollRevealSection delay={0.03}>
      <section
        aria-labelledby="skill-badges-heading"
        data-testid="dashboard-skill-badges"
        className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
      >
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-zinc-100 pb-4 lg:flex-row lg:items-center lg:justify-between dark:border-[#3F5859]/60">
          <div className="flex items-start gap-2.5">
            <Medal
              className="mt-0.5 h-5 w-5 shrink-0 text-[#D11936] dark:text-[#E84366]"
              aria-hidden="true"
            />
            <div>
              <h2
                id="skill-badges-heading"
                className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100"
              >
                Skill Badges by Language
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#90A7A8]">
                Complete questions in Python, SQL, HTML &amp; CSS, and JavaScript to unlock Bronze, Silver, and Gold badges.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Filter skill badges by language"
              className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-[#10181A]"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'python', label: 'Python' },
                  { id: 'sql', label: 'SQL' },
                  { id: 'html_css', label: 'HTML & CSS' },
                  { id: 'javascript', label: 'JS' },
                ] as const
              ).map((opt) => {
                const active = selectedLang === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedLang(opt.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#D11936] shadow-xs dark:bg-[#05090A] dark:text-[#E84366]'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-[#C8D5D6] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <span
              data-testid="skill-badges-earned-count"
              className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-xs font-semibold text-zinc-800 tabular-nums dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200"
            >
              {summary.earnedCount} / {summary.totalCount} Badges
            </span>
          </div>
        </div>

        {/* Language Badge Cards */}
        <div
          className={`mt-5 grid gap-4 ${
            visibleGroups.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
          }`}
        >
          {visibleGroups.map((group, idx) => {
            const nextTarget = group.nextBadge?.requiredCount ?? group.badges[group.badges.length - 1].requiredCount;
            const barPct = Math.min(
              100,
              Math.round((group.completedQuestionsCount / Math.max(1, nextTarget)) * 100),
            );

            return (
              <AnimatedRevealCard key={group.language} index={idx}>
                <SpotlightCard
                  accent={group.highestTierEarned ? 'emerald' : 'cobalt'}
                  className="flex h-full flex-col justify-between rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 sm:p-5 dark:border-[#3F5859]/60 dark:bg-[#0C1315]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-[#D11936] dark:border-[#3F5859] dark:bg-[#05090A] dark:text-[#E84366]">
                          <LanguageGlyphSvg language={group.language} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                            {group.label}
                          </h3>
                          <p className="truncate text-xs text-zinc-500 dark:text-[#90A7A8]">
                            {formatTrackSubject(group.language)}
                          </p>
                        </div>
                      </div>

                      <span className="shrink-0 font-mono text-xs font-semibold text-zinc-700 tabular-nums dark:text-[#C8D5D6]">
                        {group.completedQuestionsCount} solved
                      </span>
                    </div>

                    {/* 3 Visual Medal Badges */}
                    <div className="mt-4 grid grid-cols-3 gap-2.5">
                      {group.badges.map((badge) => (
                        <SkillBadgeEmblem key={badge.id} badge={badge} />
                      ))}
                    </div>
                  </div>

                  {/* Next Badge Progress & Action */}
                  <div className="mt-4 border-t border-zinc-200/80 pt-3.5 dark:border-[#3F5859]/60">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-zinc-600 dark:text-[#90A7A8]">
                        {group.nextBadge ? (
                          <>
                            Solve{' '}
                            <strong className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                              {group.nextBadge.remainingCount} more
                            </strong>{' '}
                            for {group.nextBadge.title}
                          </>
                        ) : (
                          <span className="font-semibold text-[#059669] dark:text-emerald-400">
                            All 3 {group.shortLabel} badges earned!
                          </span>
                        )}
                      </span>

                      {onPracticeLanguage && (
                        <button
                          type="button"
                          onClick={() => onPracticeLanguage(group.language)}
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer"
                        >
                          Practice {group.shortLabel}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2">
                      <AnimatedProgressBar
                        pct={group.completedQuestionsCount > 0 ? Math.max(4, barPct) : 0}
                        heightClassName="h-2"
                        ariaLabel={`${group.label} skill badge progress`}
                        barClassName={
                          group.nextBadge === null
                            ? 'bg-[#059669] dark:bg-emerald-500'
                            : 'bg-[#D11936] dark:bg-[#C02042]'
                        }
                      />
                    </div>
                  </div>
                </SpotlightCard>
              </AnimatedRevealCard>
            );
          })}
        </div>
      </section>
    </ScrollRevealSection>
  );
}
