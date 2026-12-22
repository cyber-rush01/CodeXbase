import {
  ArrowRight,
  Award,
  BookOpen,
  Compass,
  Flag,
  HelpCircle,
  SlidersHorizontal,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect } from 'react';
import {
  HOW_TO_PLAY_GOALS,
  HOW_TO_PLAY_SECTIONS,
  type GuideTargetTab,
} from '../core/howToPlayGuide';
import { MOTION_EASE_OUT, MOTION_TIMING } from '../core/motionMath';

interface HowToPlayModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: GuideTargetTab) => void;
}

function renderSectionIcon(id: string) {
  switch (id) {
    case 'lessons':
      return <BookOpen className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />;
    case 'challenges':
      return <Flag className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />;
    case 'leaderboard':
      return <Trophy className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />;
    case 'smart-practice':
      return (
        <SlidersHorizontal
          className="h-4 w-4 text-[#D11936] dark:text-[#E84366]"
          aria-hidden="true"
        />
      );
    case 'final-tests':
      return <Award className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />;
    case 'my-progress':
      return <User className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />;
    default:
      return <Compass className="h-4 w-4 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />;
  }
}

export function HowToPlayModal({
  isOpen,
  onClose,
  onNavigateTab,
}: HowToPlayModalProps) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="how-to-play-heading"
          data-testid="how-to-play-modal"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 p-3 sm:p-6 backdrop-blur-xs"
        >
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: MOTION_TIMING.frequentSec, ease: MOTION_EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-[#3F5859]/60 dark:bg-[#05090A]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4 sm:px-6 dark:border-[#3F5859]/60">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#D11936] dark:text-[#E84366]">
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Quick Guide
                </p>
                <h2
                  id="how-to-play-heading"
                  className="mt-1 font-display text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl dark:text-zinc-100"
                >
                  How to Play &amp; Use CodeXbase
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-zinc-600 dark:text-[#90A7A8]">
                  Learn coding step by step, collect XP points, and see if you can reach 1st Place.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close How to Play guide"
                data-testid="close-how-to-play-btn"
                className="rounded-lg border border-zinc-200 p-2 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:border-[#3F5859] dark:text-[#90A7A8] dark:hover:bg-[#182528] dark:hover:text-white cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto px-5 py-4 sm:px-6 sm:py-5 space-y-5">
              {/* 3-Step Objectives Strip */}
              <div className="grid gap-3 sm:grid-cols-3">
                {HOW_TO_PLAY_GOALS.map((goal) => (
                  <div
                    key={goal.stepNumber}
                    className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-[#3F5859]/60 dark:bg-[#0C1315]"
                  >
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D11936] dark:text-[#E84366]">
                      Goal {goal.stepNumber}
                    </p>
                    <p className="mt-0.5 font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                      {goal.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
                      {goal.detail}
                    </p>
                  </div>
                ))}
              </div>

              {/* 6 Main Platform Sections */}
              <div>
                <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#90A7A8]">
                  What Each Section Does (Click Any Card to Jump There)
                </h3>
                <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                  {HOW_TO_PLAY_SECTIONS.map((section) => (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => {
                        onNavigateTab(section.tab);
                        onClose();
                      }}
                      data-testid={`guide-card-${section.id}`}
                      className="group flex h-full flex-col justify-between rounded-xl border border-zinc-200 bg-white p-3.5 text-left transition-colors hover:border-[#D11936]/50 hover:bg-rose-50/30 dark:border-[#3F5859]/60 dark:bg-[#080D0F] dark:hover:border-[#E11D48]/50 dark:hover:bg-[#1E1920] cursor-pointer"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                            {renderSectionIcon(section.id)}
                            {section.title}
                          </span>
                          <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-600 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-[#C8D5D6]">
                            {section.badgeText}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
                          {section.summary}
                        </p>
                      </div>

                      <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#D11936] group-hover:translate-x-0.5 transition-transform dark:text-[#E84366]">
                        {section.actionLabel}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-5 py-3.5 sm:px-6 dark:border-[#3F5859]/55 dark:bg-[#05090A]">
              <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                Tip: Hover over any top menu tab anytime for a quick reminder.
              </p>
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    onNavigateTab('missions');
                    onClose();
                  }}
                  className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528] cursor-pointer"
                >
                  Start First Lesson
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="tactile-press btn-sheen rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] cursor-pointer"
                >
                  Got It
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
