import type {
  LanguageProgressStat,
  LanguageSlug,
  LanguageStreakInfo,
  TopicMastery,
} from './types';

export type MasteryTierLabel = 'Not Started' | 'Initiated' | 'Proficient' | 'Mastered';

export interface LanguageRingMetric {
  language: LanguageSlug;
  label: string;
  shortLabel: string;
  realmName: string;
  clearedLessons: number;
  totalLessons: number;
  completionPct: number;
  tierLabel: MasteryTierLabel;
  strokeColor: string;
  trackColor: string;
  circumference: number;
  strokeDashoffset: number;
  attemptedTopics: number;
  totalTopics: number;
  rollingAccuracyPct: number | null;
  dailyStreak: number;
  lastActiveDate: string | null;
}

const LANGUAGE_STROKE_COLORS: Record<LanguageSlug, string> = {
  python: '#C02042',
  sql: '#90A7A8',
  html_css: '#90132F',
  javascript: '#3F5859',
};

export const RING_RADIUS = 42;
export const RING_CIRCUMFERENCE = Number((2 * Math.PI * RING_RADIUS).toFixed(2));

export function classifyMasteryTier(completionPct: number): MasteryTierLabel {
  if (completionPct >= 100) return 'Mastered';
  if (completionPct >= 50) return 'Proficient';
  if (completionPct > 0) return 'Initiated';
  return 'Not Started';
}

export function buildLanguageRingMetrics(
  languageStats: LanguageProgressStat[],
  topicMastery: TopicMastery[] = [],
  languageStreaks?: Partial<Record<LanguageSlug, LanguageStreakInfo>>,
): LanguageRingMetric[] {
  return languageStats.map((stat) => {
    const safeTotal = Math.max(1, stat.totalLessons);
    const clampedCleared = Math.max(0, Math.min(stat.clearedLessons, stat.totalLessons));
    const completionPct =
      stat.totalLessons > 0 ? Math.round((clampedCleared / safeTotal) * 100) : 0;
    const tierLabel = classifyMasteryTier(completionPct);

    const progressFraction = completionPct / 100;
    const strokeDashoffset = Number(
      (RING_CIRCUMFERENCE * (1 - progressFraction)).toFixed(2),
    );

    const langTopics = topicMastery.filter((t) => t.language === stat.language);
    const attempted = langTopics.filter((t) => t.attemptsInWindow > 0);
    const totalAttempts = attempted.reduce((sum, t) => sum + t.attemptsInWindow, 0);
    const totalCorrect = attempted.reduce((sum, t) => sum + t.correctInWindow, 0);
    const rollingAccuracyPct =
      totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;

    const streakFallback = languageStreaks?.[stat.language];
    const dailyStreak =
      typeof stat.dailyStreak === 'number'
        ? stat.dailyStreak
        : streakFallback?.dailyStreak ?? 0;
    const lastActiveDate =
      stat.lastActiveDate !== undefined
        ? stat.lastActiveDate
        : streakFallback?.lastActiveDate ?? null;

    return {
      language: stat.language,
      label: stat.label,
      shortLabel: stat.shortLabel,
      realmName: stat.realmName,
      clearedLessons: clampedCleared,
      totalLessons: stat.totalLessons,
      completionPct,
      tierLabel,
      strokeColor:
        completionPct >= 100 ? '#059669' : LANGUAGE_STROKE_COLORS[stat.language] || '#C02042',
      trackColor: '#3F5859',
      circumference: RING_CIRCUMFERENCE,
      strokeDashoffset,
      attemptedTopics: attempted.length,
      totalTopics: langTopics.length,
      rollingAccuracyPct,
      dailyStreak,
      lastActiveDate,
    };
  });
}

export interface LanguageMasteryChartDatum {
  language: LanguageSlug;
  displayName: string;
  realmName: string;
  clearedLessons: number;
  totalLessons: number;
  progressPct: number;
  fillColor: string;
  dailyStreak: number;
}

const CHART_DISPLAY_NAMES: Record<LanguageSlug, string> = {
  python: 'Python',
  sql: 'SQL',
  html_css: 'HTML/CSS',
  javascript: 'JavaScript',
};

export function buildLanguageMasteryChartData(
  languageStats: LanguageProgressStat[],
): LanguageMasteryChartDatum[] {
  return languageStats.map((stat) => {
    const safeTotal = Math.max(1, stat.totalLessons);
    const clampedCleared = Math.max(0, Math.min(stat.clearedLessons, stat.totalLessons));
    const progressPct =
      stat.totalLessons > 0 ? Math.round((clampedCleared / safeTotal) * 100) : 0;

    return {
      language: stat.language,
      displayName: CHART_DISPLAY_NAMES[stat.language] || stat.label,
      realmName: stat.realmName,
      clearedLessons: clampedCleared,
      totalLessons: stat.totalLessons,
      progressPct,
      fillColor:
        progressPct >= 100 ? '#059669' : LANGUAGE_STROKE_COLORS[stat.language] || '#C02042',
      dailyStreak: typeof stat.dailyStreak === 'number' ? stat.dailyStreak : 0,
    };
  });
}
