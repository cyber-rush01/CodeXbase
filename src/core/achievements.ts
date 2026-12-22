import type { LearnerStateSnapshot } from './types';

export type AchievementCategory = 'Topic Mastery' | 'Recent Activity';

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  earned: boolean;
  progressCurrent: number;
  progressTarget: number;
  progressLabel: string;
}

export interface AchievementsSummary {
  badges: AchievementBadge[];
  earnedCount: number;
  totalCount: number;
}

export function computeLearnerAchievements(
  learner: Pick<LearnerStateSnapshot, 'topicMastery' | 'recentActivity'>,
): AchievementsSummary {
  const topicMastery = learner.topicMastery ?? [];
  const recentActivity = learner.recentActivity ?? [];

  const attemptedTopicsCount = topicMastery.filter((t) => t.attemptsInWindow > 0).length;
  const level3TopicsCount = topicMastery.filter(
    (t) => t.attemptsInWindow > 0 && t.level === 3,
  ).length;
  const highAccuracyTopicsCount = topicMastery.filter(
    (t) => t.attemptsInWindow > 0 && t.accuracyPct >= 80,
  ).length;

  const totalRecentCount = recentActivity.length;
  const passedRecentCount = recentActivity.filter((item) => item.passed).length;
  const passedBossActivityCount = recentActivity.filter(
    (item) => item.kind === 'boss' && item.passed,
  ).length;

  const clampProgress = (current: number, target: number) =>
    Math.min(target, Math.max(0, current));

  const badges: AchievementBadge[] = [
    {
      id: 'activity-first-pass',
      title: 'First Verified Signal',
      description: 'Record at least 1 passing submission in Recent Activity.',
      category: 'Recent Activity',
      earned: passedRecentCount >= 1,
      progressCurrent: clampProgress(passedRecentCount, 1),
      progressTarget: 1,
      progressLabel: `${clampProgress(passedRecentCount, 1)} / 1 pass`,
    },
    {
      id: 'activity-five-runs',
      title: 'Arena Momentum',
      description: 'Log 5 total submissions or milestones in Recent Activity.',
      category: 'Recent Activity',
      earned: totalRecentCount >= 5,
      progressCurrent: clampProgress(totalRecentCount, 5),
      progressTarget: 5,
      progressLabel: `${clampProgress(totalRecentCount, 5)} / 5 events`,
    },
    {
      id: 'activity-boss-victor',
      title: 'Trial Victor',
      description: 'Clear a Boss Trial verified in Recent Activity.',
      category: 'Recent Activity',
      earned: passedBossActivityCount >= 1,
      progressCurrent: clampProgress(passedBossActivityCount, 1),
      progressTarget: 1,
      progressLabel: `${clampProgress(passedBossActivityCount, 1)} / 1 boss clear`,
    },
    {
      id: 'mastery-three-topics',
      title: 'Topic Explorer',
      description: 'Attempt challenges across at least 3 distinct Python topics.',
      category: 'Topic Mastery',
      earned: attemptedTopicsCount >= 3,
      progressCurrent: clampProgress(attemptedTopicsCount, 3),
      progressTarget: 3,
      progressLabel: `${clampProgress(attemptedTopicsCount, 3)} / 3 topics`,
    },
    {
      id: 'mastery-tier3-precision',
      title: 'Precision Calibration',
      description: 'Reach Mastery Level 3 (>= 80% rolling accuracy) on any topic.',
      category: 'Topic Mastery',
      earned: level3TopicsCount >= 1,
      progressCurrent: clampProgress(level3TopicsCount, 1),
      progressTarget: 1,
      progressLabel: `${clampProgress(level3TopicsCount, 1)} / 1 Level 3 topic`,
    },
    {
      id: 'mastery-realm-scholar',
      title: 'Storm Realm Scholar',
      description: 'Maintain >= 80% accuracy across at least 4 distinct topics.',
      category: 'Topic Mastery',
      earned: highAccuracyTopicsCount >= 4,
      progressCurrent: clampProgress(highAccuracyTopicsCount, 4),
      progressTarget: 4,
      progressLabel: `${clampProgress(highAccuracyTopicsCount, 4)} / 4 mastered`,
    },
  ];

  const earnedCount = badges.filter((b) => b.earned).length;

  return {
    badges,
    earnedCount,
    totalCount: badges.length,
  };
}
