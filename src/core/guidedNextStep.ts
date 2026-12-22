import type { RelicSlug } from '../three/glassCubePresets';
import type { LanguageSlug, LearnerStateSnapshot } from './types';

export interface GuidedStepItem {
  stepNumber: string;
  title: string;
  description: string;
  status: 'completed' | 'current' | 'upcoming';
  targetTab: 'missions' | 'adaptive' | 'ctf' | 'boss' | 'relics';
}

export interface GuidedRecommendation {
  stepIndex: 1 | 2 | 3;
  kicker: string;
  headline: string;
  description: string;
  primaryCtaLabel: string;
  estimatedTimeLabel: string;
  nextActivityMeta: string;
  featuredRelicSlug: RelicSlug;
  primaryAction:
    | { kind: 'mission'; language: LanguageSlug; questionId?: string }
    | { kind: 'tab'; tab: 'ctf' | 'boss' | 'relics' };
  steps: GuidedStepItem[];
}

export function computeGuidedNextStep(learner: LearnerStateSnapshot): GuidedRecommendation {
  const clearedLessons = learner.clearedQuestionIds.length;
  const flagsCaptured = learner.ctfFlagsCaptured ?? 0;
  const relicsOwned = learner.unlockedRelics.length;
  const dailyIncomplete = Boolean(learner.dailyChallenge && !learner.dailyChallenge.completed);

  const basicsDone = clearedLessons >= 5;
  const arenaStarted = flagsCaptured > 0 || relicsOwned > 0 || clearedLessons >= 15;
  const masteryDone = flagsCaptured >= 10 && relicsOwned >= 3;

  let stepIndex: 1 | 2 | 3 = 1;
  if (basicsDone && !arenaStarted) {
    stepIndex = 2;
  } else if (arenaStarted) {
    stepIndex = 3;
  }

  const steps: GuidedStepItem[] = [
    {
      stepNumber: '01',
      title: 'Learn the Basics',
      description: 'Start with easy Python, SQL, HTML & CSS, or JS lessons.',
      status: basicsDone ? 'completed' : 'current',
      targetTab: 'missions',
    },
    {
      stepNumber: '02',
      title: 'Daily Practice & Points',
      description: 'Answer today’s bonus question (+75 XP) and practice topics.',
      status: arenaStarted ? 'completed' : stepIndex === 2 ? 'current' : 'upcoming',
      targetTab: 'adaptive',
    },
    {
      stepNumber: '03',
      title: 'Challenges & 3D Trophies',
      description: 'Solve 10 coding puzzles and pass a Final Test to win 3D Trophies.',
      status: masteryDone ? 'completed' : stepIndex === 3 ? 'current' : 'upcoming',
      targetTab: relicsOwned < 3 ? 'boss' : 'relics',
    },
  ];

  if (stepIndex === 1) {
    return {
      stepIndex: 1,
      kicker: 'Start Here · Step 1 of 3',
      headline:
        clearedLessons === 0
          ? 'Try your very first coding lesson.'
          : `Great start! ${clearedLessons} of 5 beginner lessons done.`,
      description:
        'Open the Python code editor, finish one short question, and earn your first XP points on the leaderboard.',
      primaryCtaLabel: clearedLessons === 0 ? 'Start First Python Quest' : 'Continue Beginner Lessons',
      estimatedTimeLabel: '~2 min · Instant check',
      nextActivityMeta: clearedLessons === 0 ? 'Python · Lesson #1 · +50 XP' : `Python · ${5 - clearedLessons} left in Step 1`,
      featuredRelicSlug: 'storm-core',
      primaryAction: {
        kind: 'mission',
        language: 'python',
        questionId: clearedLessons === 0 ? 'PY-LQ-01' : undefined,
      },
      steps,
    };
  }

  if (stepIndex === 2) {
    if (dailyIncomplete && learner.dailyChallenge) {
      return {
        stepIndex: 2,
        kicker: 'Next Up · Step 2 of 3',
        headline: `Solve today's ${learner.dailyChallenge.languageLabel} bonus question for +${learner.dailyChallenge.bonusXp} XP.`,
        description:
          'You already know the basics! Grab today’s bonus points to move up the leaderboard, or try a harder Coding Challenge.',
        primaryCtaLabel: "Solve Today's Question",
        estimatedTimeLabel: `~3 min · +${learner.dailyChallenge.bonusXp} Bonus XP`,
        nextActivityMeta: `${learner.dailyChallenge.languageLabel} · ${learner.dailyChallenge.topic}`,
        featuredRelicSlug: 'tide-prism',
        primaryAction: {
          kind: 'mission',
          language: learner.dailyChallenge.language,
          questionId: learner.dailyChallenge.questionId,
        },
        steps,
      };
    }

    return {
      stepIndex: 2,
      kicker: 'Next Up · Step 2 of 3',
      headline: 'Try a Coding Challenge or take a Final Test.',
      description:
        'Ready for a test? Solve one of the 10 coding puzzles or pass a 3-question Final Test to win your first 3D Trophy.',
      primaryCtaLabel: 'Open Coding Challenges',
      estimatedTimeLabel: '~5 min · Fun puzzles',
      nextActivityMeta: `Challenges · ${flagsCaptured}/10 Solved`,
      featuredRelicSlug: 'tide-prism',
      primaryAction: { kind: 'tab', tab: 'ctf' },
      steps,
    };
  }

  if (relicsOwned < 3) {
    return {
      stepIndex: 3,
      kicker: 'Next Up · Step 3 of 3',
      headline: `Win 3D Trophy ${relicsOwned + 1} of 3 in Final Tests.`,
      description:
        'Pass a 3-question test without hints to unlock a spinning 3D Trophy in your collection.',
      primaryCtaLabel: 'Enter Boss Arena',
      estimatedTimeLabel: '~5 min · 3-question test',
      nextActivityMeta: `Final Tests · ${relicsOwned}/3 Trophies Won`,
      featuredRelicSlug: 'ember-gear',
      primaryAction: { kind: 'tab', tab: 'boss' },
      steps,
    };
  }

  return {
    stepIndex: 3,
    kicker: 'All Trophies Won · Step 3 of 3',
    headline:
      flagsCaptured < 10
        ? `Solve the last ${10 - flagsCaptured} challenge puzzles.`
        : 'Amazing! All 3 Trophies and 10 Challenge Puzzles completed.',
    description:
      flagsCaptured < 10
        ? 'You unlocked all three 3D Trophies! Finish the remaining challenge puzzles to reach #1 on the leaderboard.'
        : 'View your 3D Trophies or keep your streak alive with Smart Practice.',
    primaryCtaLabel: flagsCaptured < 10 ? 'Continue Challenges' : 'Open 3D Trophies',
    estimatedTimeLabel: flagsCaptured < 10 ? '~5 min · Challenge puzzles' : 'Interactive 3D View',
    nextActivityMeta: flagsCaptured < 10 ? `Challenges · ${flagsCaptured}/10 Solved` : 'Trophies · 3/3 Won',
    featuredRelicSlug: 'ember-gear',
    primaryAction: { kind: 'tab', tab: flagsCaptured < 10 ? 'ctf' : 'relics' },
    steps,
  };
}
