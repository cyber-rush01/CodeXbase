import { ArrowRight, Flame } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { buildLanguageRingMetrics, RING_RADIUS } from '../core/languageMastery';
import type {
  LanguageProgressStat,
  LanguageSlug,
  LanguageStreakInfo,
  TopicMastery,
} from '../core/types';
import { SpotlightCard } from './MotionPrimitives';

interface LanguageMasteryRingsProps {
  languageStats: LanguageProgressStat[];
  topicMastery: TopicMastery[];
  languageStreaks?: Partial<Record<LanguageSlug, LanguageStreakInfo>>;
  onPracticeTracks: () => void;
  onPracticeLanguage?: (language: LanguageSlug) => void;
}

export function LanguageMasteryRings({
  languageStats,
  topicMastery,
  languageStreaks,
  onPracticeTracks,
  onPracticeLanguage,
}: LanguageMasteryRingsProps) {
  const reducedMotion = useReducedMotion();
  const rings = buildLanguageRingMetrics(languageStats, topicMastery, languageStreaks);
  const totalCleared = rings.reduce((sum, r) => sum + r.clearedLessons, 0);
  const totalLessons = rings.reduce((sum, r) => sum + r.totalLessons, 0);

  return (
    <section
      aria-labelledby="language-tracks-heading"
      data-testid="language-mastery-rings"
      className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 transition-colors dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-[#3F5859]/60">
        <div>
          <h2 id="language-tracks-heading" className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
            4-Language Mastery Indicators
          </h2>
          <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
            Circular completion progress across Python, SQL, HTML &amp; CSS, and JS ({totalCleared} of {totalLessons} quests cleared).
          </p>
        </div>
        <button
          type="button"
          onClick={onPracticeTracks}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer"
        >
          Practice Tracks
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-5 grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {rings.map((ring, index) => {
          const isMastered = ring.completionPct >= 100;
          const displayName = ring.language === 'javascript' ? 'JS' : ring.label;
          return (
            <motion.div
              key={ring.language}
              initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                duration: 0.36,
                delay: reducedMotion ? 0 : index * 0.06,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="h-full"
            >
              <SpotlightCard
                accent={isMastered ? 'emerald' : 'cobalt'}
                className="group/card flex h-full flex-col rounded-xl border border-zinc-200 bg-zinc-50 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-zinc-300 dark:border-[#3F5859]/60 dark:bg-[#10181A] dark:hover:border-[#90A7A8]/70"
              >
                <button
                  type="button"
                  data-testid={`mastery-ring-card-${ring.language}`}
                  onClick={() => (onPracticeLanguage ? onPracticeLanguage(ring.language) : onPracticeTracks())}
                  aria-label={`${displayName} mastery ${ring.completionPct}%, ${ring.clearedLessons} of ${ring.totalLessons} quests cleared, ${ring.dailyStreak} day streak. Open ${displayName} missions`}
                  className="flex h-full w-full flex-col justify-between rounded-xl p-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      data-testid={`mastery-ring-visual-${ring.language}`}
                      className="relative h-20 w-20 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.09] group-focus-within/card:scale-[1.09]"
                    >
                      <span
                        aria-hidden="true"
                        className="mastery-ring-halo pointer-events-none absolute inset-0 rounded-full border-2"
                        style={{
                          borderColor: ring.strokeColor,
                        }}
                      />
                      <svg
                        viewBox="0 0 104 104"
                        className="relative z-10 h-20 w-20 -rotate-90"
                        role="img"
                        aria-label={`${ring.shortLabel} completion ${ring.completionPct}% (${ring.clearedLessons} of ${ring.totalLessons} quests)`}
                      >
                        <circle
                          cx="52"
                          cy="52"
                          r={RING_RADIUS}
                          fill="none"
                          stroke="currentColor"
                          className="text-zinc-200 dark:text-[#3F5859]"
                          strokeWidth="8"
                        />
                        <motion.circle
                          cx="52"
                          cy="52"
                          r={RING_RADIUS}
                          fill="none"
                          stroke={ring.strokeColor}
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={ring.circumference}
                          initial={
                            reducedMotion
                              ? { strokeDashoffset: ring.strokeDashoffset }
                              : { strokeDashoffset: ring.circumference }
                          }
                          animate={{ strokeDashoffset: ring.strokeDashoffset }}
                          transition={{
                            duration: 0.72,
                            delay: reducedMotion ? 0 : 0.1 + index * 0.06,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                        />
                      </svg>
                      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-105 group-focus-within/card:scale-105">
                        <span className="font-mono text-sm font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
                          {ring.completionPct}%
                        </span>
                        <span className="font-mono text-[10px] font-medium text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                          {ring.clearedLessons}/{ring.totalLessons}
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-sm font-bold text-zinc-950 whitespace-nowrap truncate transition-colors duration-150 group-hover/card:text-[#D11936] dark:text-zinc-100 dark:group-hover/card:text-[#FB374F]">
                        {displayName}
                      </h3>
                      <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-[#90A7A8]">
                        {ring.realmName}
                      </p>
                      <span
                        className={`mt-1.5 inline-block rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          isMastered
                            ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400'
                            : ring.completionPct > 0
                              ? 'bg-rose-50 text-[#D11936] dark:bg-[#340F15] dark:text-[#E84366]'
                              : 'bg-zinc-200/70 text-zinc-600 dark:bg-[#10181A] dark:text-[#90A7A8]'
                        }`}
                      >
                        {ring.tierLabel}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3.5 space-y-1.5 border-t border-zinc-200/70 pt-2.5 text-[11px] text-zinc-600 dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
                    <div className="flex items-center justify-between">
                      <span>Completed</span>
                      <span className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                        {ring.clearedLessons} / {ring.totalLessons}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Accuracy</span>
                      <span className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                        {ring.rollingAccuracyPct !== null ? `${ring.rollingAccuracyPct}%` : '—'}
                      </span>
                    </div>
                    <div
                      data-testid={`language-streak-${ring.language}`}
                      className="flex items-center justify-between"
                    >
                      <span>Daily Streak</span>
                      <span
                        className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums ${
                          ring.dailyStreak > 0
                            ? 'text-[#D11936] dark:text-[#E84366]'
                            : 'text-zinc-500 dark:text-[#90A7A8]'
                        }`}
                      >
                        <Flame
                          className={`h-3 w-3 ${
                            ring.dailyStreak > 0
                              ? 'text-[#D11936] dark:text-[#E84366]'
                              : 'text-zinc-400 dark:text-[#90A7A8]'
                          }`}
                          aria-hidden="true"
                        />
                        {ring.dailyStreak} {ring.dailyStreak === 1 ? 'day' : 'days'}
                      </span>
                    </div>
                  </div>
                </button>
              </SpotlightCard>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
