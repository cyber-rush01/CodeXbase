import { ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { computeRankProgression } from '../core/rankProgression';
import { formatStudentRankLabel } from '../core/studentLabels';
import type { LearnerStateSnapshot } from '../core/types';
import { AnimatedCounter, AnimatedProgressBar } from './MotionPrimitives';
import { RankBadge, RankCrestSvg } from './RankBadge';
import type { AppTab } from './TopNav';

interface RankProgressionSectionProps {
  learner: LearnerStateSnapshot;
  onNavigateTab: (tab: AppTab) => void;
}

export function RankProgressionSection({
  learner,
  onNavigateTab,
}: RankProgressionSectionProps) {
  const rankInfo = computeRankProgression(
    learner.xp,
    learner.level,
    learner.unlockedRelics.length,
  );

  const barPct = rankInfo.isMaxRank
    ? 100
    : rankInfo.xpInCurrentRank > 0
      ? Math.max(4, rankInfo.progressPct)
      : 0;

  return (
    <section
      id="rank-progression"
      aria-labelledby="rank-progression-heading"
      data-testid="rank-progression-section"
      className="scroll-mt-28 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
    >
      {/* Header Row: Section Title + Current Visual Rank Badge */}
      <div className="flex flex-col gap-4 border-b border-zinc-100 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#3F5859]/60">
        <div className="min-w-0">
          <h2
            id="rank-progression-heading"
            className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-100"
          >
            Your Student Level &amp; Rank
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
            Earn XP by finishing lessons and challenges, or win 3D trophies in Final Tests to rank up faster.
          </p>
        </div>

        <RankBadge
          rankTitle={rankInfo.currentRank.title}
          variant="featured"
          className="self-start sm:self-auto shrink-0"
        />
      </div>

      {/* XP Progress Bar Toward Next Rank */}
      <div className="mt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
          {rankInfo.nextRank ? (
            <span className="font-medium text-zinc-700 dark:text-[#C8D5D6]">
              XP Progress toward{' '}
              <strong className="font-semibold text-zinc-950 dark:text-zinc-100">
                Rank {rankInfo.nextRank.roman} · {formatStudentRankLabel(rankInfo.nextRank.title)}
              </strong>
            </span>
          ) : (
            <span className="font-semibold text-[#059669] dark:text-emerald-400">
              Top Rank Reached · {formatStudentRankLabel(rankInfo.currentRank.title)}
            </span>
          )}

          <span
            data-testid="rank-xp-readout"
            className="font-mono font-semibold text-zinc-950 tabular-nums dark:text-zinc-100"
          >
            {rankInfo.nextRank ? (
              <>
                <AnimatedCounter value={rankInfo.xp} /> / {rankInfo.xpTarget} XP ({rankInfo.progressPct}%)
              </>
            ) : (
              <>
                <AnimatedCounter value={rankInfo.xp} /> XP · 100%
              </>
            )}
          </span>
        </div>

        <div className="mt-2.5">
          <AnimatedProgressBar
            pct={barPct}
            heightClassName="h-2.5"
            ariaLabel={
              rankInfo.nextRank
                ? `XP progress toward ${formatStudentRankLabel(rankInfo.nextRank.title)}`
                : 'Rank progression complete'
            }
            barClassName={
              rankInfo.isMaxRank
                ? 'bg-[#059669] dark:bg-emerald-500'
                : 'bg-[#D11936] dark:bg-[#C02042]'
            }
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-[#90A7A8]">
          {rankInfo.nextRank ? (
            <span>
              <strong className="font-mono font-semibold text-zinc-950 tabular-nums dark:text-zinc-100">
                {rankInfo.xpRemainingToNextRank} XP
              </strong>{' '}
              more to unlock {formatStudentRankLabel(rankInfo.nextRank.title)}
              {rankInfo.nextRank.minRelics > 0 && (
                <>
                  {' '}
                  · or win {rankInfo.nextRank.minRelics}{' '}
                  {rankInfo.nextRank.minRelics === 1 ? '3D Trophy' : '3D Trophies'} in Final Tests
                </>
              )}
              {rankInfo.unlockedViaRelic && ' (unlocked early via Trophy)'}
            </span>
          ) : (
            <span>All 4 student coding ranks unlocked!</span>
          )}

          <button
            type="button"
            onClick={() =>
              onNavigateTab(
                rankInfo.nextRank && rankInfo.nextRank.minRelics > rankInfo.relicCount
                  ? 'boss'
                  : 'missions',
              )
            }
            className="inline-flex items-center gap-1 font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer"
          >
            Earn More XP
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 4-Tier Rank Milestone Ladder */}
      <div className="mt-5 grid gap-3 border-t border-zinc-100 pt-5 sm:grid-cols-2 lg:grid-cols-4 dark:border-[#3F5859]/60">
        {rankInfo.tiers.map((tier) => {
          const isCurrent = tier.status === 'current';
          const isCompleted = tier.status === 'completed';

          return (
            <div
              key={tier.rankNumber}
              data-testid={`rank-tier-${tier.rankNumber}`}
              className={`flex flex-col justify-between rounded-lg border p-3.5 transition-colors ${
                isCurrent
                  ? 'border-[#D11936]/50 bg-rose-50/70 dark:border-[#90132F] dark:bg-[#340F15]'
                  : isCompleted
                    ? 'border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-800/60 dark:bg-emerald-950/20'
                    : 'border-zinc-200/80 bg-zinc-50/70 dark:border-[#3F5859]/60 dark:bg-[#10181A]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase ${
                      isCurrent
                        ? 'text-[#D11936] dark:text-[#E84366]'
                        : isCompleted
                          ? 'text-[#059669] dark:text-emerald-400'
                          : 'text-zinc-500 dark:text-[#90A7A8]'
                    }`}
                  >
                    <RankCrestSvg rankNumber={tier.rankNumber} className="h-4 w-4" />
                    Rank {tier.roman}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${
                      isCurrent
                        ? 'text-[#D11936] dark:text-[#E84366]'
                        : isCompleted
                          ? 'text-[#059669] dark:text-emerald-400'
                          : 'text-zinc-400 dark:text-[#90A7A8]'
                    }`}
                  >
                    {isCurrent ? (
                      'Current'
                    ) : isCompleted ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Unlocked
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Locked
                      </>
                    )}
                  </span>
                </div>

                <h3 className="mt-2 font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                  {formatStudentRankLabel(tier.title)}
                </h3>
              </div>

              <p className="mt-2 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                {tier.unlockRequirementLabel}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
