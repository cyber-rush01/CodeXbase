import { CheckCircle2, Clock, Code2, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { LANGUAGE_TRACKS, MVP_RELICS } from '../core/curriculumData';
import { formatDifficultyLabel } from '../core/studentLabels';
import type {
  BossSessionRecord,
  LanguageSlug,
  LearnerStateSnapshot,
  SanitizedQuestion,
} from '../core/types';
import { api } from './api';
import {
  AnimatedRevealCard,
  CelebrationBurst,
  InlineSpinner,
  KineticGridBackdrop,
  PointerParallaxLayer,
  ScrambleText,
  SpotlightCard,
  Tilt3DCard,
  TiltRelicFrame,
} from './MotionPrimitives';
import { PromptText } from './PromptText';
import { RelicImage } from './RelicImage';

interface BossArenaViewProps {
  learner: LearnerStateSnapshot;
  onLearnerUpdated: (next: LearnerStateSnapshot) => void;
  onGoToVault: () => void;
}

function formatRemaining(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function BossArenaView({
  learner,
  onLearnerUpdated,
  onGoToVault,
}: BossArenaViewProps) {
  const reducedMotion = useReducedMotion();
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageSlug>('python');
  const [session, setSession] = useState<BossSessionRecord | null>(null);
  const [questions, setQuestions] = useState<SanitizedQuestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [startingSlug, setStartingSlug] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [verdict, setVerdict] = useState<{
    passed: boolean;
    verdict: string;
    reason?: string;
    relicMinted?: string;
    alreadyOwned?: boolean;
    auditHash?: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!session || verdict) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session, verdict]);

  const unlockedSet = useMemo(
    () => new Set(learner.unlockedRelics.map((r) => r.slug)),
    [learner.unlockedRelics],
  );

  const handleStartBoss = async (relicSlug: string) => {
    setStartingSlug(relicSlug);
    setErrorMsg(null);
    setVerdict(null);
    try {
      const res = await api.createBossSession(relicSlug, selectedLanguage);
      setSession(res.session);
      setQuestions(res.questions);
      setActiveIndex(0);
      const initialAnswers: Record<string, string> = {};
      for (const q of res.questions) {
        initialAnswers[q.id] = q.starterCode;
      }
      setAnswers(initialAnswers);
      setNowMs(Date.now());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start boss session.');
    } finally {
      setStartingSlug(null);
    }
  };

  const handleSubmitBoss = async () => {
    if (!session) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await api.submitBossSession(session.id, answers);
      onLearnerUpdated(res.snapshot);
      setVerdict({
        passed: res.passed,
        verdict: res.verdict,
        reason: res.reason,
        relicMinted: res.relicMinted,
        alreadyOwned: res.alreadyOwned,
        auditHash: res.auditHash,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission rejected.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeQuestion = questions[activeIndex] || null;
  const targetRelic = session
    ? MVP_RELICS.find((r) => r.slug === session.targetRelicSlug) || null
    : null;
  const remainingMs = session ? session.expiresAtMs - nowMs : 0;

  const activeTrack =
    LANGUAGE_TRACKS.find((t) => t.id === (session?.language || selectedLanguage)) || LANGUAGE_TRACKS[0];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8">
      <div className="group relative overflow-hidden rounded-xl border border-zinc-200 bg-white px-5 py-6 sm:px-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
        <PointerParallaxLayer strengthPx={10} className="pointer-events-none absolute inset-0">
          <KineticGridBackdrop />
        </PointerParallaxLayer>
        <div className="relative z-10">
          <p className="font-mono text-xs font-semibold text-[#D11936] dark:text-[#E84366]">
            30-Minute Test · Pass All 3 Questions to Win a 3D Trophy
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl text-balance dark:text-zinc-100">
            <ScrambleText text="Final Tests" />
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
            Pick a language and answer 3 coding questions without hints. Pass all 3 to unlock a spinning 3D Trophy!
          </p>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="mt-6 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-800/70 dark:bg-red-950/45 dark:text-red-200">
          {errorMsg}
        </div>
      )}

      <AnimatePresence mode="wait">
        {/* Test Selection Grid when no active session or after concluding */}
        {!session || verdict ? (
          <motion.div
            key="boss-selection"
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 space-y-6"
          >
            {verdict && (
              <section
                role="status"
                className={`relative overflow-hidden rounded-xl border p-6 ${
                  verdict.passed
                    ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800/70 dark:bg-emerald-950/35'
                    : 'border-red-300 bg-red-50/70 dark:border-red-800/70 dark:bg-red-950/35'
                }`}
              >
                {verdict.passed && <CelebrationBurst burstKey={verdict.auditHash || verdict.relicMinted || 'pass'} />}
                <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      {verdict.passed ? (
                        <ShieldCheck className="h-5 w-5 text-[#059669] dark:text-emerald-400" />
                      ) : (
                        <ShieldAlert className="h-5 w-5 text-red-600 dark:text-red-400" />
                      )}
                      <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                        {verdict.passed
                          ? `You Passed! ${verdict.relicMinted} Unlocked`
                          : verdict.reason === 'SESSION_EXPIRED'
                            ? 'Time Ran Out'
                            : 'Not Passed Yet — Try Again'}
                      </h2>
                    </div>
                    <p className="mt-1.5 text-sm text-zinc-700 dark:text-[#C8D5D6]">
                      {verdict.passed
                        ? verdict.alreadyOwned
                          ? 'Great job! All 3 answers passed (+150 XP).'
                          : 'Awesome! All 3 answers passed and your new 3D Trophy is now in your Trophy Room.'
                        : 'At least one of your 3 answers needs fixing. Double-check all 3 solutions and try a fresh test!'}
                    </p>
                  </div>

                  {verdict.passed && (
                    <button
                      type="button"
                      onClick={onGoToVault}
                      className="shrink-0 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#E11D48] transition-colors cursor-pointer"
                    >
                      View in 3D Trophy Room
                    </button>
                  )}
                </div>
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-5 py-4 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
              <div>
                <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-100">Choose Your Test Language</p>
                <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                  Pick which coding language your 3 test questions will come from.
                </p>
              </div>
              <div role="group" aria-label="Boss Trial Language" className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-[#020103]">
                {LANGUAGE_TRACKS.map((track) => {
                  const active = selectedLanguage === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedLanguage(track.id)}
                      className={`relative rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'text-[#D11936] dark:text-[#E84366]'
                          : 'text-zinc-600 hover:text-zinc-950 dark:text-[#C8D5D6] dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="boss-lang-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#340F15]"
                        />
                      )}
                      <span className="relative z-10">{track.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3">
              {MVP_RELICS.map((relic, idx) => {
                const isUnlocked = unlockedSet.has(relic.slug);
                const isTutorial = relic.bossPool === 'tutorial_boss';
                const poolDepthLabel =
                  selectedLanguage === 'python'
                    ? '8-Q Pool'
                    : '3-Q Language Pool';
                return (
                  <AnimatedRevealCard key={relic.slug} index={idx} className="h-full">
                    <Tilt3DCard maxTiltDeg={5} className="h-full">
                      <SpotlightCard
                        accent={isUnlocked ? 'emerald' : 'cobalt'}
                        className="h-full rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
                      >
                      <article className="flex h-full flex-col justify-between">
                        <div>
                          <TiltRelicFrame className="aspect-square w-full rounded-lg bg-[#09090B] dark:bg-[#020103]">
                            <RelicImage
                              src={relic.imageUrl}
                              alt={`${relic.name} abstract ${relic.form} relic`}
                              name={relic.name}
                            />
                          </TiltRelicFrame>
                          <p className="mt-4 text-xs text-zinc-500 dark:text-[#90A7A8]">
                            {isTutorial ? 'Starter Test' : 'Pro Test'} · {activeTrack.label}
                          </p>
                          <h3 className="mt-1 font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                            Win {relic.name}
                          </h3>
                          <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
                            {isTutorial
                              ? 'Pass 3 beginner-friendly test questions in 30 minutes to win this Trophy and unlock Lesson Hints.'
                              : 'Pass 3 medium-to-hard test questions in 30 minutes to add this rare 3D Trophy to your room.'}
                          </p>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-zinc-100 pt-4 dark:border-[#3F5859]/60">
                          <span className={`text-xs font-semibold ${isUnlocked ? 'text-[#059669] dark:text-emerald-400' : 'text-zinc-500 dark:text-[#90A7A8]'}`}>
                            {isUnlocked ? 'Won' : 'Locked'}
                          </span>
                          <button
                            type="button"
                            disabled={startingSlug === relic.slug}
                            onClick={() => handleStartBoss(relic.slug)}
                            className="tactile-press btn-sheen inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] cursor-pointer disabled:opacity-50"
                          >
                            {startingSlug === relic.slug && <InlineSpinner />}
                            {startingSlug === relic.slug
                              ? 'Preparing 3 Questions...'
                              : isUnlocked
                                ? `Retake (${activeTrack.shortLabel})`
                                : `Start Test (${activeTrack.shortLabel})`}
                          </button>
                        </div>
                      </article>
                      </SpotlightCard>
                    </Tilt3DCard>
                  </AnimatedRevealCard>
                );
              })}
            </div>
          </motion.div>
        ) : (
          /* Active 30-Minute Test Workspace */
          <motion.div
            key="boss-workspace"
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 space-y-5"
          >
            {/* Active Test Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-5 py-4 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
              <div>
                <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                  {activeTrack.label} Final Test
                </p>
                <h2 className="font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                  <ScrambleText text={`${targetRelic?.name || 'Trophy'} Test`} />
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-[#90A7A8]">
                  <Lock className="h-4 w-4 text-zinc-400 dark:text-[#90A7A8]" />
                  <span>Hints Turned Off During Test</span>
                </div>

                <div className="flex items-center gap-2 font-mono text-sm font-semibold text-zinc-950 tabular-nums dark:text-zinc-100">
                  <Clock className="h-4 w-4 text-[#FB374F]" />
                  <span>{formatRemaining(remainingMs)}</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSession(null);
                    setQuestions([]);
                  }}
                  className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#C8D5D6] dark:hover:bg-[#182528] cursor-pointer"
                >
                  Exit Test
                </button>
              </div>
            </div>

            {/* 3-Question Navigation & Active Editor */}
            <div className="grid gap-6 lg:grid-cols-12 items-start">
              <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-[#3F5859]/60 dark:bg-[#080D0F] lg:col-span-4">
                <h3 className="mb-3 border-b border-zinc-100 pb-2.5 font-display text-sm font-semibold text-zinc-950 dark:border-[#3F5859]/60 dark:text-zinc-100">
                  Your 3 {activeTrack.shortLabel} Questions
                </h3>
                <div className="space-y-1.5">
                  {questions.map((q, idx) => {
                    const isCurrent = idx === activeIndex;
                    const hasEdited =
                      (answers[q.id] || '').trim() !== q.starterCode.trim() &&
                      (answers[q.id] || '').trim().length > 0;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm cursor-pointer transition-colors ${
                          isCurrent
                            ? 'bg-[#D11936]/10 font-semibold text-[#D11936] dark:bg-[#340F15] dark:text-[#E84366]'
                            : 'text-zinc-700 hover:bg-zinc-50 dark:text-[#C8D5D6] dark:hover:bg-[#182528]'
                        }`}
                      >
                        <span className="truncate pr-2">
                          Q{idx + 1}. {q.title}
                        </span>
                        <span className="shrink-0 font-mono text-xs text-zinc-400 dark:text-[#90A7A8]">
                          {hasEdited ? (
                            <CheckCircle2 className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" />
                          ) : (
                            `Q${idx + 1}`
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-[#3F5859]/60">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitBoss}
                    className="tactile-press btn-sheen inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E11D48] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {submitting && <InlineSpinner className="h-4 w-4" />}
                    {submitting ? 'Checking All 3...' : 'Submit Final Test'}
                  </button>
                  <p className="mt-2 text-xs text-zinc-500 dark:text-[#90A7A8]">
                    Answer all 3 questions before clicking submit.
                  </p>
                </div>
              </div>

              {activeQuestion && (
                <div className="min-w-0 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] lg:col-span-8">
                  <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                    Question {activeIndex + 1} of 3 · {formatDifficultyLabel(activeQuestion.difficulty)}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold text-zinc-950 dark:text-zinc-100">
                    {activeQuestion.title}
                  </h3>
                  <PromptText
                    text={activeQuestion.prompt}
                    className="mt-3 text-sm leading-relaxed text-zinc-700 dark:text-[#C8D5D6]"
                  />
                  <div className="mt-4 overflow-x-auto rounded-lg bg-zinc-50 px-4 py-3 font-mono text-xs text-zinc-700 dark:bg-[#10181A] dark:text-[#C8D5D6]">
                    Sample: {activeQuestion.sampleCase}
                  </div>

                  <div className="mt-4">
                    <label
                      htmlFor="boss-code-editor"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-[#90A7A8]"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      {activeTrack.label} Solution ({activeQuestion.id})
                    </label>
                    <textarea
                      id="boss-code-editor"
                      rows={10}
                      spellCheck={false}
                      value={answers[activeQuestion.id] ?? activeQuestion.starterCode}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [activeQuestion.id]: e.target.value,
                        }))
                      }
                      className="code-editor w-full rounded-lg border border-zinc-700 bg-[#09090B] p-4 font-mono text-sm leading-relaxed text-zinc-100 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#020103] dark:focus:border-[#C02042]"
                    />
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
