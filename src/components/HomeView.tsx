import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Code2,
  Flag,
  Flame,
  HelpCircle,
  Zap,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ALL_CURRICULUM_QUESTIONS, LANGUAGE_TRACKS, MVP_RELICS } from '../core/curriculumData';
import { computeGuidedNextStep } from '../core/guidedNextStep';
import { buildLanguageRingMetrics } from '../core/languageMastery';
import { MOTION_EASE_OUT, MOTION_TIMING, computeStaggerDelay } from '../core/motionMath';
import { formatTrackSubject } from '../core/studentLabels';
import type { LanguageProgressStat, LanguageSlug, LearnerStateSnapshot } from '../core/types';
import {
  AnimatedCounter,
  AnimatedProgressBar,
  AnimatedRevealCard,
  BlinkingSquaresBackdrop,
  KineticGridBackdrop,
  MagneticWrapper,
  ParallaxLayer,
  ScrollRevealSection,
  SpotlightCard,
  TiltRelicFrame,
} from './MotionPrimitives';
import { GlobalTopChallengersWidget } from './GlobalTopChallengersWidget';
import { RelicImage } from './RelicImage';
import type { AppTab } from './TopNav';

interface HomeViewProps {
  learner: LearnerStateSnapshot;
  onStartMissions: (language?: LanguageSlug, questionId?: string) => void;
  onNavigateTab: (tab: AppTab) => void;
  onOpenHowToPlay?: () => void;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function HomeView({
  learner,
  onStartMissions,
  onNavigateTab,
  onOpenHowToPlay,
}: HomeViewProps) {
  const reducedMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const clearedSet = useMemo(
    () => new Set(learner.clearedQuestionIds),
    [learner.clearedQuestionIds],
  );

  const lessonQuestions = useMemo(
    () => ALL_CURRICULUM_QUESTIONS.filter((q) => q.pool === 'lesson'),
    [],
  );

  const languageStats: LanguageProgressStat[] = useMemo(() => {
    if (learner.languageStats && learner.languageStats.length > 0) {
      return learner.languageStats;
    }
    return LANGUAGE_TRACKS.map((track) => {
      const items = lessonQuestions.filter((q) => q.language === track.id);
      const streakInfo = learner.languageStreaks?.[track.id];
      return {
        language: track.id,
        label: track.label,
        shortLabel: track.shortLabel,
        realmName: track.realmName,
        totalLessons: items.length,
        clearedLessons: items.filter((q) => clearedSet.has(q.id)).length,
        dailyStreak: streakInfo?.dailyStreak ?? 0,
        lastActiveDate: streakInfo?.lastActiveDate ?? null,
      };
    });
  }, [learner.languageStats, learner.languageStreaks, lessonQuestions, clearedSet]);

  const trackMetrics = useMemo(
    () => buildLanguageRingMetrics(languageStats, learner.topicMastery, learner.languageStreaks),
    [languageStats, learner.topicMastery, learner.languageStreaks],
  );

  const guidance = useMemo(() => computeGuidedNextStep(learner), [learner]);
  const pathProgressPct = useMemo(
    () => Math.round((guidance.stepIndex / guidance.steps.length) * 100),
    [guidance.stepIndex, guidance.steps.length],
  );

  const totalCleared = trackMetrics.reduce((sum, m) => sum + m.clearedLessons, 0);
  const totalLessons = trackMetrics.reduce((sum, m) => sum + m.totalLessons, 0) || 40;
  const ownedRelicSlugs = useMemo(
    () => new Set(learner.unlockedRelics.map((r) => r.slug)),
    [learner.unlockedRelics],
  );

  const handlePrimaryAction = () => {
    if (guidance.primaryAction.kind === 'mission') {
      onStartMissions(guidance.primaryAction.language, guidance.primaryAction.questionId);
    } else {
      onNavigateTab(guidance.primaryAction.tab);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-12 space-y-14 sm:space-y-16">
      {/* Guided Hero: Clear Primary Action + Simple 3-Step Guide */}
      <section
        ref={heroRef}
        aria-labelledby="home-hero-heading"
        data-testid="home-hero"
        className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition-colors dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
      >
        <ParallaxLayer targetRef={heroRef} depth={0.28} rangePx={20} className="pointer-events-none absolute inset-0 opacity-55">
          <KineticGridBackdrop />
        </ParallaxLayer>
        <ParallaxLayer targetRef={heroRef} depth={-0.38} rangePx={22} className="pointer-events-none absolute inset-0 opacity-25">
          <BlinkingSquaresBackdrop />
        </ParallaxLayer>

        <div className="relative z-10 grid grid-cols-1 items-stretch lg:grid-cols-12">
          {/* Left: Single Clear Next Step */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: MOTION_TIMING.milestoneSec, ease: MOTION_EASE_OUT }}
            className="min-w-0 flex flex-col justify-between p-7 sm:p-10 lg:col-span-7 lg:p-12"
          >
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#D11936] dark:text-[#E84366]">
                {guidance.kicker}
              </p>
              <h1
                id="home-hero-heading"
                className="mt-3 max-w-2xl font-display text-[clamp(1.85rem,3.6vw,3.05rem)] font-bold leading-[1.08] tracking-tight text-zinc-950 text-balance dark:text-zinc-100"
              >
                {guidance.headline}
              </h1>
              <p className="mt-4 max-w-xl text-sm sm:text-base leading-relaxed text-zinc-600 dark:text-[#C8D5D6]">
                {guidance.description}
              </p>

              <p
                data-testid="guided-next-meta"
                className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs font-medium text-zinc-500 tabular-nums dark:text-[#90A7A8]"
              >
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {guidance.nextActivityMeta}
                </span>
                <span aria-hidden="true" className="text-zinc-300 dark:text-[#3F5859]">
                  ·
                </span>
                <span>{guidance.estimatedTimeLabel}</span>
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <MagneticWrapper pullPx={5}>
                  <button
                    type="button"
                    onClick={handlePrimaryAction}
                    data-testid="guided-primary-cta"
                    className="tactile-press btn-anticipation btn-sheen group/cta inline-flex items-center gap-2.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#E11D48] cursor-pointer whitespace-nowrap"
                  >
                    {guidance.primaryCtaLabel}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </MagneticWrapper>
                <button
                  type="button"
                  onClick={() => onNavigateTab('leaderboard')}
                  className="inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-zinc-700 transition-colors duration-150 hover:text-[#D11936] dark:text-[#C8D5D6] dark:hover:text-[#E84366] cursor-pointer whitespace-nowrap"
                >
                  See Who Is #1 on Leaderboard →
                </button>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-zinc-100 pt-5 text-xs text-zinc-600 tabular-nums dark:border-[#3F5859]/60 dark:text-[#90A7A8]">
              <span>
                Level{' '}
                <strong className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                  <AnimatedCounter value={learner.level} />
                </strong>
              </span>
              <span aria-hidden="true" className="text-zinc-300 dark:text-[#3F5859]">
                ·
              </span>
              <span>
                <strong className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                  <AnimatedCounter value={totalCleared} /> / {totalLessons}
                </strong>{' '}
                lessons done
              </span>
              <span aria-hidden="true" className="text-zinc-300 dark:text-[#3F5859]">
                ·
              </span>
              <span>
                <strong className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                  <AnimatedCounter value={learner.xp} /> XP
                </strong>
              </span>
              <span aria-hidden="true" className="text-zinc-300 dark:text-[#3F5859]">
                ·
              </span>
              <span className="inline-flex items-center gap-1">
                <Flame
                  className={`h-3.5 w-3.5 ${
                    learner.dailyStreak > 0
                      ? 'text-[#FB374F]'
                      : 'text-zinc-400 dark:text-[#90A7A8]'
                  }`}
                  aria-hidden="true"
                />
                <strong className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                  <AnimatedCounter value={learner.dailyStreak} />d
                </strong>{' '}
                streak
              </span>
            </div>
          </motion.div>

          {/* Right: Clean 3-Step Roadmap */}
          <div className="min-w-0 flex flex-col justify-between bg-[#09090B] dark:bg-[#020103] p-7 sm:p-8 text-zinc-100 lg:col-span-5 lg:border-l lg:border-zinc-800 dark:lg:border-[#3F5859]/60">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-zinc-200">
                  How Learning Works Here
                </h2>
                <div className="flex items-center gap-3 shrink-0">
                  {onOpenHowToPlay && (
                    <button
                      type="button"
                      onClick={onOpenHowToPlay}
                      className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-zinc-400 dark:text-[#90A7A8] hover:text-white transition-colors cursor-pointer"
                    >
                      <HelpCircle className="h-3 w-3 text-[#FB374F] dark:text-[#E84366]" aria-hidden="true" />
                      Full Guide
                    </button>
                  )}
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-[#FB374F] dark:text-[#E84366]">
                    Step {guidance.stepIndex} of {guidance.steps.length}
                  </span>
                </div>
              </div>

              <div className="mt-3">
                <AnimatedProgressBar
                  pct={pathProgressPct}
                  trackClassName="bg-[#202026] dark:bg-[#162224]"
                  barClassName="bg-[#E11D48] dark:bg-[#C02042]"
                  heightClassName="h-1.5"
                  ariaLabel="Guided learning path progress"
                />
              </div>

              <div className="mt-5 space-y-3">
                {guidance.steps.map((step, idx) => {
                  const isCurrent = step.status === 'current';
                  const isCompleted = step.status === 'completed';
                  return (
                    <motion.button
                      key={step.stepNumber}
                      type="button"
                      initial={reducedMotion ? false : { opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        duration: MOTION_TIMING.milestoneSec,
                        delay: reducedMotion ? 0 : computeStaggerDelay(idx, 0.055, 3),
                        ease: MOTION_EASE_OUT,
                      }}
                      onClick={() =>
                        step.targetTab === 'missions'
                          ? onStartMissions('python')
                          : onNavigateTab(step.targetTab)
                      }
                      className={`tactile-press btn-anticipation group/step flex w-full origin-left items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left cursor-pointer ${
                        isCurrent
                          ? 'border-[#E11D48]/75 bg-[#191116] dark:border-[#C02042]/80 dark:bg-[#340F15]/85'
                          : 'border-zinc-800/90 bg-[#121216] hover:border-zinc-700 hover:bg-[#18181E] dark:border-[#3F5859]/50 dark:bg-[#080D0F] dark:hover:border-[#3F5859] dark:hover:bg-[#162224]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className={`font-mono text-xs font-semibold ${
                            isCompleted
                              ? 'text-emerald-400'
                              : isCurrent
                                ? 'text-[#FB374F] dark:text-[#E84366]'
                                : 'text-zinc-200'
                          }`}
                        >
                          {step.stepNumber}. {step.title}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400 dark:text-[#90A7A8]">
                          {step.description}
                        </p>
                      </div>

                      <span className="shrink-0 text-xs font-semibold">
                        {isCompleted ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-label="Completed" />
                        ) : isCurrent ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#FB374F]">
                            Now
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5 text-zinc-500 group-hover/step:text-zinc-200" aria-hidden="true" />
                        )}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/90 pt-4 text-xs">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigateTab('python-lab')}
                  className="tactile-press font-semibold text-zinc-200 transition-colors duration-150 hover:text-white cursor-pointer"
                >
                  Python Practice Lab
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('adaptive')}
                  className="tactile-press font-medium text-zinc-400 transition-colors duration-150 hover:text-zinc-100 cursor-pointer"
                >
                  Smart Practice
                </button>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('ctf')}
                className="tactile-press btn-anticipation inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#FB374F] hover:text-white cursor-pointer"
              >
                Try 10 Coding Challenges
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Clean 4-Language Selector */}
      <section id="tracks-section" aria-labelledby="home-tracks-heading" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="home-tracks-heading" className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-100">
              Choose a Coding Language
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-[#90A7A8]">
              Every subject starts with easy beginner lessons and step-by-step hints.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('dashboard')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer whitespace-nowrap"
          >
            View My Progress
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {trackMetrics.map((metric, idx) => {
            const displayName = metric.language === 'javascript' ? 'JavaScript (JS)' : metric.label;
            return (
              <AnimatedRevealCard key={metric.language} index={idx}>
                <SpotlightCard
                  accent={metric.language === 'sql' || metric.language === 'javascript' ? 'amber' : 'cobalt'}
                  className="h-full rounded-xl border border-zinc-200 bg-white transition-colors hover:border-zinc-300 dark:border-[#3F5859]/60 dark:bg-[#080D0F] dark:hover:border-[#90A7A8]/70"
                >
                  <button
                    type="button"
                    onClick={() => onStartMissions(metric.language)}
                    className="flex h-full w-full flex-col justify-between p-6 text-left cursor-pointer"
                  >
                    <div>
                      <h3 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                        {displayName}
                      </h3>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-[#90A7A8]">
                        {formatTrackSubject(metric.language)}
                      </p>

                      <div className="mt-5 space-y-1.5">
                        <AnimatedProgressBar
                          pct={metric.completionPct}
                          ariaLabel={`${displayName} progress`}
                        />
                        <div className="flex items-center justify-between text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                          <span className="font-mono">
                            {metric.clearedLessons}/{metric.totalLessons} done
                          </span>
                          <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-200">
                            {metric.completionPct}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3.5 text-xs dark:border-[#3F5859]/60">
                      <span className="inline-flex items-center gap-1 font-mono text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                        <Flame
                          className={`h-3.5 w-3.5 ${
                            metric.dailyStreak > 0
                              ? 'text-[#FB374F]'
                              : 'text-zinc-400 dark:text-[#90A7A8]'
                          }`}
                          aria-hidden="true"
                        />
                        {metric.dailyStreak}d
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#D11936] dark:text-[#E84366] whitespace-nowrap">
                        {metric.clearedLessons === 0 ? `Start ${metric.shortLabel}` : `Continue ${metric.shortLabel}`}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </button>
                </SpotlightCard>
              </AnimatedRevealCard>
            );
          })}
        </div>
      </section>

      {/* Section 3: Top 5 Students Leaderboard Preview */}
      <GlobalTopChallengersWidget
        currentLearnerXp={learner.xp}
        onNavigateTab={onNavigateTab}
      />

      {/* Section 4: Today's Bonus Question & 3D Trophies */}
      <ScrollRevealSection>
        <section className="grid gap-8 lg:grid-cols-12 items-stretch">
          {learner.dailyChallenge && (
            <SpotlightCard
              accent={learner.dailyChallenge.completed ? 'emerald' : 'cobalt'}
              className="min-w-0 flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 lg:col-span-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
            >
              <div className="flex h-full flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-[#90A7A8]">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#D11936] dark:text-[#E84366]">
                      <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                      Today&apos;s Bonus Question
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{learner.dailyChallenge.languageLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                      {formatCountdown(learner.dailyChallenge.resetsAtMs - nowMs)}
                    </span>
                  </div>

                  <h2 className="mt-3 font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                    {learner.dailyChallenge.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-[#C8D5D6]">
                    Answer today&apos;s {learner.dailyChallenge.topic} question to earn{' '}
                    <strong className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                      +{learner.dailyChallenge.bonusXp} Bonus XP
                    </strong>
                    .
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4 dark:border-[#3F5859]/60">
                  {learner.dailyChallenge.completed ? (
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#059669] dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Done Today
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#D11936] dark:text-[#E84366]">
                      <Award className="h-4 w-4" aria-hidden="true" />
                      +{learner.dailyChallenge.bonusXp} Bonus XP
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onStartMissions(
                        learner.dailyChallenge!.language,
                        learner.dailyChallenge!.questionId,
                      )
                    }
                    className="tactile-press btn-sheen group/dc inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] cursor-pointer whitespace-nowrap"
                  >
                    {learner.dailyChallenge.completed ? 'Review Question' : 'Answer Now'}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/dc:translate-x-0.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </SpotlightCard>
          )}

          <div
            className={`min-w-0 flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 transition-colors dark:border-[#3F5859]/60 dark:bg-[#080D0F] ${
              learner.dailyChallenge ? 'lg:col-span-7' : 'lg:col-span-12'
            }`}
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-[#3F5859]/60">
                <div>
                  <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                    3D Trophies &amp; Extra Challenges
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#90A7A8]">
                    Pass a 3-question Final Test to win these spinning 3D Trophies.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('relics')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer whitespace-nowrap"
                >
                  Open 3D Trophies
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 grid gap-5 grid-cols-1 sm:grid-cols-3">
                {MVP_RELICS.map((relic, idx) => {
                  const owned = ownedRelicSlugs.has(relic.slug);
                  return (
                    <button
                      key={relic.slug}
                      type="button"
                      onClick={() => onNavigateTab(owned ? 'relics' : 'boss')}
                      className="group/relic flex flex-col text-left cursor-pointer rounded-xl p-1 transition-colors hover:bg-zinc-50 dark:hover:bg-[#22222A]"
                    >
                      <TiltRelicFrame
                        ambientFloat
                        floatPhase={idx * 1.4}
                        className="aspect-square w-full overflow-hidden rounded-lg bg-[#09090B] dark:bg-[#020103]"
                      >
                        <RelicImage
                          src={relic.imageUrl}
                          alt={`${relic.name} 3D trophy`}
                          name={relic.name}
                          muted={!owned}
                        />
                      </TiltRelicFrame>
                      <div className="mt-2.5 flex items-center justify-between gap-2 px-0.5">
                        <p className="font-display text-sm font-bold text-zinc-950 group-hover/relic:text-[#D11936] dark:text-zinc-100 dark:group-hover/relic:text-[#FB374F]">
                          {relic.name}
                        </p>
                        <span
                          className={`font-mono text-[10px] font-semibold ${
                            owned
                              ? 'text-[#059669] dark:text-emerald-400'
                              : 'text-zinc-500 dark:text-[#90A7A8]'
                          }`}
                        >
                          {owned ? 'WON' : 'LOCKED'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4 text-xs dark:border-[#3F5859]/60">
              <div className="flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => onNavigateTab('ctf')}
                  className="inline-flex items-center gap-1.5 font-semibold text-zinc-700 hover:text-[#D11936] dark:text-[#C8D5D6] dark:hover:text-[#E84366] cursor-pointer whitespace-nowrap"
                >
                  <Flag className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                  Coding Challenges ({learner.ctfFlagsCaptured ?? 0}/{learner.ctfTotalFlags ?? 10})
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('python-lab')}
                  className="inline-flex items-center gap-1.5 font-semibold text-zinc-700 hover:text-[#D11936] dark:text-[#C8D5D6] dark:hover:text-[#E84366] cursor-pointer whitespace-nowrap"
                >
                  <Code2 className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                  Python Practice Lab
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('adaptive')}
                  className="inline-flex items-center gap-1.5 font-semibold text-zinc-700 hover:text-[#D11936] dark:text-[#C8D5D6] dark:hover:text-[#E84366] cursor-pointer whitespace-nowrap"
                >
                  <Code2 className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                  Smart Practice
                </button>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('boss')}
                className="font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer whitespace-nowrap"
              >
                Take a Final Test →
              </button>
            </div>
          </div>
        </section>
      </ScrollRevealSection>
    </div>
  );
}
