import { ArrowRight, Code2, Play } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { LANGUAGE_TRACKS } from '../core/curriculumData';
import { formatDifficultyLabel } from '../core/studentLabels';
import type {
  DifficultyTier,
  LanguageSlug,
  LearnerStateSnapshot,
  PersonalizedQuestionRecommendation,
  SanitizedQuestion,
  TopicMastery,
  UserSkillProfile,
} from '../core/types';
import { api } from './api';
import {
  AnimatedProgressBar,
  AnimatedRevealCard,
  CodeXShimmerSkeleton,
  InlineSpinner,
} from './MotionPrimitives';
import { PromptText } from './PromptText';

interface AdaptiveViewProps {
  onLearnerUpdated: (next: LearnerStateSnapshot) => void;
}

const SHORT_LABEL_MAP: Record<LanguageSlug, string> = {
  python: 'Python',
  sql: 'SQL',
  html_css: 'HTML & CSS',
  javascript: 'JS',
};

const FULL_LABEL_MAP: Record<LanguageSlug, string> = {
  python: 'Python',
  sql: 'SQL',
  html_css: 'HTML & CSS',
  javascript: 'JavaScript',
};

export function AdaptiveView({ onLearnerUpdated }: AdaptiveViewProps) {
  const reducedMotion = useReducedMotion();
  const [languageFilter, setLanguageFilter] = useState<LanguageSlug | 'all'>('all');
  const [question, setQuestion] = useState<SanitizedQuestion | null>(null);
  const [selectedTopic, setSelectedTopic] = useState('');
  const [targetLevel, setTargetLevel] = useState<DifficultyTier>(1);
  const [reason, setReason] = useState('');
  const [mastery, setMastery] = useState<TopicMastery[]>([]);
  const [skillProfile, setSkillProfile] = useState<UserSkillProfile | null>(null);
  const [personalizedQueue, setPersonalizedQueue] = useState<PersonalizedQuestionRecommendation[]>([]);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    passed: boolean;
    message: string;
    editorial?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadRecommendation = async (
    excludeId?: string,
    lang: LanguageSlug | 'all' = languageFilter,
  ) => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await api.getNextAdaptive(excludeId, lang);
      setQuestion(res.question);
      setSelectedTopic(res.selectedTopic);
      setTargetLevel(res.targetLevel);
      setReason(res.reason);
      setMastery(res.topicMastery);
      setSkillProfile(res.skillProfile);
      setPersonalizedQueue(res.personalizedQueue || []);
      setCode(res.question.starterCode);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecommendation(undefined, 'all');
  }, []);

  const handleSelectLanguage = (nextLang: LanguageSlug | 'all') => {
    setLanguageFilter(nextLang);
    loadRecommendation(undefined, nextLang);
  };

  const handleSubmit = async () => {
    if (!question) return;
    setSubmitting(true);
    try {
      const res = await api.submitMissionOrPractice(question.id, code);
      onLearnerUpdated(res.snapshot);
      setMastery(
        languageFilter === 'all'
          ? res.snapshot.topicMastery
          : res.snapshot.topicMastery.filter((t) => t.language === languageFilter),
      );
      if (res.snapshot.skillProfile) {
        setSkillProfile(res.snapshot.skillProfile);
      }
      if (res.snapshot.personalizedQueue) {
        setPersonalizedQueue(res.snapshot.personalizedQueue);
      }
      setFeedback({
        passed: res.passed,
        message: res.message,
        editorial: res.editorial,
      });
    } catch (err) {
      setFeedback({
        passed: false,
        message: err instanceof Error ? err.message : 'Unable to grade practice attempt.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectQueuedQuestion = (item: PersonalizedQuestionRecommendation) => {
    setQuestion(item.question);
    setSelectedTopic(item.question.topic);
    setTargetLevel(item.topicLevel);
    setReason(item.matchReason);
    setCode(item.question.starterCode);
    setFeedback(null);
  };

  const questionLangLabel = question ? FULL_LABEL_MAP[question.language] : 'Code';

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10 space-y-8">
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-6 lg:flex-row lg:items-end lg:justify-between dark:border-[#3F5859]/60">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D11936] dark:text-[#E84366]">
            Personal Practice · Focus on Weak Topics
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl text-balance dark:text-zinc-100">
            Smart Practice
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
            Practice questions picked just for you based on your recent answers across Python, SQL, HTML &amp; CSS, and JavaScript. Focuses on topics where you need a boost.
          </p>
        </div>

        <div
          role="group"
          aria-label="Adaptive Language Filter"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-100 p-1 self-start lg:self-auto dark:bg-[#10181A]"
        >
          <button
            type="button"
            aria-pressed={languageFilter === 'all'}
            onClick={() => handleSelectLanguage('all')}
            className={`relative rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              languageFilter === 'all'
                ? 'text-[#D11936] dark:text-[#E84366]'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-[#C8D5D6] dark:hover:text-white'
            }`}
          >
            {languageFilter === 'all' && (
              <motion.span
                layoutId="adaptive-lang-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#05090A]"
              />
            )}
            <span className="relative z-10">All Languages</span>
          </button>
          {LANGUAGE_TRACKS.map((track) => {
            const active = languageFilter === track.id;
            return (
              <button
                key={track.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectLanguage(track.id)}
                className={`relative rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'text-[#D11936] dark:text-[#E84366]'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-[#C8D5D6] dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="adaptive-lang-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#05090A]"
                  />
                )}
                <span className="relative z-10">{track.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {skillProfile && (
        <div className="grid gap-4 sm:grid-cols-3">
          <AnimatedRevealCard index={0}>
            <div className="rounded-xl border border-zinc-200 bg-white px-5 py-4 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
              <p className="text-xs font-medium text-zinc-500 dark:text-[#90A7A8]">Your Skill Level</p>
              <p className="mt-1 font-mono text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {skillProfile.skillLabel}
              </p>
            </div>
          </AnimatedRevealCard>
          <AnimatedRevealCard index={1}>
            <div className="rounded-xl border border-zinc-200 bg-white px-5 py-4 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
              <p className="text-xs font-medium text-zinc-500 dark:text-[#90A7A8]">Recent Accuracy</p>
              <p className="mt-1 font-mono text-sm font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                {skillProfile.totalAttempts > 0
                  ? `${skillProfile.overallAccuracyPct}% (${skillProfile.totalPassed}/${skillProfile.totalAttempts})`
                  : 'Just Getting Started'}
              </p>
            </div>
          </AnimatedRevealCard>
          <AnimatedRevealCard index={2}>
            <div className="rounded-xl border border-zinc-200 bg-white px-5 py-4 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
              <p className="text-xs font-medium text-zinc-500 dark:text-[#90A7A8]">Topic to Improve</p>
              <p className="mt-1 font-mono text-sm font-bold text-[#D11936] truncate dark:text-[#E84366]">
                {skillProfile.weakestTopic && skillProfile.weakestTopic.accuracyPct < 80
                  ? `${SHORT_LABEL_MAP[skillProfile.weakestTopic.language]} · ${skillProfile.weakestTopic.topic}`
                  : question
                    ? `${SHORT_LABEL_MAP[question.language]} · ${selectedTopic}`
                    : selectedTopic || 'All Topics'}
              </p>
            </div>
          </AnimatedRevealCard>
        </div>
      )}

      {personalizedQueue.length > 1 && (
        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
          <div className="flex items-center justify-between gap-2 pb-3">
            <h2 className="font-display text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-[#90A7A8]">
              Recommended Practice Questions ({personalizedQueue.length} Ready)
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {personalizedQueue.slice(0, 6).map((item) => {
              const isCurrent = question?.id === item.question.id;
              return (
                <button
                  key={item.question.id}
                  type="button"
                  onClick={() => handleSelectQueuedQuestion(item)}
                  className={`rounded-lg border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                    isCurrent
                      ? 'border-[#D11936] bg-[#D11936]/5 dark:border-[#C02042] dark:bg-[#340F15]/80'
                      : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-[#3F5859]/60 dark:bg-[#10181A] dark:hover:border-[#90A7A8]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="font-semibold text-[#D11936] dark:text-[#E84366]">
                      {SHORT_LABEL_MAP[item.question.language]} · {formatDifficultyLabel(item.question.difficulty)}
                    </span>
                    <span className="text-zinc-500 dark:text-[#90A7A8]">{item.question.topic}</span>
                  </div>
                  <p className="mt-1.5 truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.question.title}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-7 lg:grid-cols-12 items-start">
        {/* Topic Mastery Table */}
        <aside className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] lg:col-span-5">
          <h2 className="border-b border-zinc-100 pb-3 font-display text-sm font-semibold text-zinc-900 dark:border-[#3F5859]/60 dark:text-zinc-100">
            Your Topic Progress
          </h2>
          <div className="mt-3 divide-y divide-zinc-100 dark:divide-[#3F5859]/45">
            {mastery.map((item) => (
              <div key={item.topic} className="py-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-zinc-900 truncate dark:text-zinc-100">
                    <span className="mr-1.5 font-mono text-[11px] font-semibold text-[#D11936] dark:text-[#E84366]">
                      {SHORT_LABEL_MAP[item.language]}
                    </span>
                    {item.topic}
                  </span>
                  <span className="shrink-0 font-mono text-zinc-600 tabular-nums dark:text-[#90A7A8]">
                    Level {item.level} · {item.accuracyPct}% ({item.correctInWindow}/{item.attemptsInWindow})
                  </span>
                </div>
                <div className="mt-2">
                  <AnimatedProgressBar
                    pct={Math.max(item.attemptsInWindow > 0 ? item.accuracyPct : 4, 4)}
                    barClassName={
                      item.level === 3
                        ? 'bg-[#059669] dark:bg-emerald-500'
                        : item.level === 2
                          ? 'bg-[#D11936] dark:bg-[#C02042]'
                          : 'bg-zinc-500 dark:bg-zinc-400'
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Adaptive Challenge Runner */}
        <main className="min-w-0 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F] lg:col-span-7">
          {loading || !question ? (
            <CodeXShimmerSkeleton variant="workspace" />
          ) : (
            <motion.div
              key={question.id}
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-4 dark:border-[#3F5859]/60">
                <div className="min-w-0">
                  <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                    {questionLangLabel} · Topic: {selectedTopic} · Level {targetLevel}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-zinc-900 dark:text-zinc-100">
                    {question.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => loadRecommendation(question.id, languageFilter)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer"
                >
                  Skip to Another
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <p className="mt-3 text-xs font-medium text-[#D11936] dark:text-[#E84366]">{reason}</p>
              <PromptText
                text={question.prompt}
                className="mt-3 text-sm leading-relaxed text-zinc-700 dark:text-[#C8D5D6]"
              />
              <div className="mt-4 overflow-x-auto rounded-lg bg-zinc-100 px-4 py-3 font-mono text-xs text-zinc-700 dark:bg-[#10181A] dark:text-[#C8D5D6]">
                Example: {question.sampleCase}
              </div>

              <div className="mt-4">
                <label
                  htmlFor="adaptive-code-editor"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-[#90A7A8]"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  Your {questionLangLabel} Code
                </label>
                <textarea
                  id="adaptive-code-editor"
                  rows={8}
                  spellCheck={false}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="code-editor w-full rounded-lg border border-zinc-800 bg-[#09090B] p-4 font-mono text-sm leading-relaxed text-zinc-100 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#020103] dark:focus:border-[#C02042]"
                />
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="tactile-press btn-sheen w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B91530] dark:hover:bg-[#90132F] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting ? <InlineSpinner className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {submitting ? 'Checking...' : 'Check My Code'}
                </button>
              </div>

              <AnimatePresence initial={false}>
                {feedback && (
                  <motion.div
                    initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                    role="status"
                    className={`mt-4 rounded-lg border p-4 ${
                      feedback.passed
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : 'border-red-300 bg-red-50 text-red-950 dark:border-red-800/70 dark:bg-red-950/40 dark:text-red-200'
                    }`}
                  >
                    <p className="text-sm font-semibold">
                      {feedback.passed ? 'Passed · ' : 'Failed · '}
                      {feedback.message}
                    </p>
                    {feedback.editorial && (
                      <p className="mt-1.5 text-xs leading-relaxed text-emerald-900 dark:text-emerald-300">
                        {feedback.editorial}
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </main>
      </div>
    </div>
  );
}
