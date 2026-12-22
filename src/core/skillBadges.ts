import { ALL_CURRICULUM_QUESTIONS, LANGUAGE_TRACKS } from './curriculumData';
import type { LanguageSlug } from './types';

export type SkillBadgeTier = 'bronze' | 'silver' | 'gold';

export interface SkillBadgeDefinition {
  id: string;
  language: LanguageSlug;
  tier: SkillBadgeTier;
  title: string;
  requiredCount: number;
  description: string;
}

export interface ComputedSkillBadge extends SkillBadgeDefinition {
  earned: boolean;
  currentCount: number;
  remainingCount: number;
  progressPct: number;
}

export interface LanguageSkillBadgeGroup {
  language: LanguageSlug;
  label: string;
  shortLabel: string;
  completedQuestionsCount: number;
  totalQuestionsCount: number;
  earnedCount: number;
  highestTierEarned: SkillBadgeTier | null;
  nextBadge: ComputedSkillBadge | null;
  badges: ComputedSkillBadge[];
}

export interface SkillBadgesSummary {
  groups: LanguageSkillBadgeGroup[];
  earnedCount: number;
  totalCount: number;
}

export const SKILL_BADGE_DEFINITIONS: SkillBadgeDefinition[] = [
  // Python
  {
    id: 'py-bronze',
    language: 'python',
    tier: 'bronze',
    title: 'Python Starter',
    requiredCount: 3,
    description: 'Complete 3 Python questions.',
  },
  {
    id: 'py-silver',
    language: 'python',
    tier: 'silver',
    title: 'Python Builder',
    requiredCount: 8,
    description: 'Complete 8 Python questions.',
  },
  {
    id: 'py-gold',
    language: 'python',
    tier: 'gold',
    title: 'Python Master',
    requiredCount: 14,
    description: 'Complete 14 Python questions.',
  },
  // SQL
  {
    id: 'sql-bronze',
    language: 'sql',
    tier: 'bronze',
    title: 'SQL Starter',
    requiredCount: 2,
    description: 'Complete 2 SQL questions.',
  },
  {
    id: 'sql-silver',
    language: 'sql',
    tier: 'silver',
    title: 'SQL Explorer',
    requiredCount: 5,
    description: 'Complete 5 SQL questions.',
  },
  {
    id: 'sql-gold',
    language: 'sql',
    tier: 'gold',
    title: 'SQL Master',
    requiredCount: 8,
    description: 'Complete 8 SQL questions.',
  },
  // HTML & CSS
  {
    id: 'html-bronze',
    language: 'html_css',
    tier: 'bronze',
    title: 'Web Starter',
    requiredCount: 2,
    description: 'Complete 2 HTML & CSS questions.',
  },
  {
    id: 'html-silver',
    language: 'html_css',
    tier: 'silver',
    title: 'Layout Designer',
    requiredCount: 5,
    description: 'Complete 5 HTML & CSS questions.',
  },
  {
    id: 'html-gold',
    language: 'html_css',
    tier: 'gold',
    title: 'Web Design Pro',
    requiredCount: 8,
    description: 'Complete 8 HTML & CSS questions.',
  },
  // JavaScript
  {
    id: 'js-bronze',
    language: 'javascript',
    tier: 'bronze',
    title: 'JS Starter',
    requiredCount: 2,
    description: 'Complete 2 JavaScript questions.',
  },
  {
    id: 'js-silver',
    language: 'javascript',
    tier: 'silver',
    title: 'JS Logic Builder',
    requiredCount: 5,
    description: 'Complete 5 JavaScript questions.',
  },
  {
    id: 'js-gold',
    language: 'javascript',
    tier: 'gold',
    title: 'JavaScript Pro',
    requiredCount: 8,
    description: 'Complete 8 JavaScript questions.',
  },
];

export function countCompletedQuestionsByLanguage(
  clearedQuestionIds: string[],
): Record<LanguageSlug, number> {
  const counts: Record<LanguageSlug, number> = {
    python: 0,
    sql: 0,
    html_css: 0,
    javascript: 0,
  };
  const clearedSet = new Set(clearedQuestionIds);
  for (const question of ALL_CURRICULUM_QUESTIONS) {
    if (clearedSet.has(question.id)) {
      counts[question.language] += 1;
    }
  }
  return counts;
}

export function computeSkillBadgesFromCounts(
  completedCounts: Record<LanguageSlug, number>,
): SkillBadgesSummary {
  const totalQuestionsByLang: Record<LanguageSlug, number> = {
    python: 0,
    sql: 0,
    html_css: 0,
    javascript: 0,
  };
  for (const q of ALL_CURRICULUM_QUESTIONS) {
    totalQuestionsByLang[q.language] += 1;
  }

  let totalEarned = 0;
  let totalBadges = 0;

  const groups: LanguageSkillBadgeGroup[] = LANGUAGE_TRACKS.map((track) => {
    const completed = Math.max(0, completedCounts[track.id] ?? 0);
    const defs = SKILL_BADGE_DEFINITIONS.filter((d) => d.language === track.id);

    const badges: ComputedSkillBadge[] = defs.map((def) => {
      const earned = completed >= def.requiredCount;
      const clampedCurrent = Math.min(completed, def.requiredCount);
      const remainingCount = Math.max(0, def.requiredCount - completed);
      const progressPct = Math.min(
        100,
        Math.round((clampedCurrent / Math.max(1, def.requiredCount)) * 100),
      );
      return {
        ...def,
        earned,
        currentCount: clampedCurrent,
        remainingCount,
        progressPct,
      };
    });

    const earnedBadges = badges.filter((b) => b.earned);
    const highestTierEarned =
      earnedBadges.length > 0 ? earnedBadges[earnedBadges.length - 1].tier : null;
    const nextBadge = badges.find((b) => !b.earned) ?? null;

    totalEarned += earnedBadges.length;
    totalBadges += badges.length;

    return {
      language: track.id,
      label: track.label,
      shortLabel: track.shortLabel,
      completedQuestionsCount: completed,
      totalQuestionsCount: totalQuestionsByLang[track.id],
      earnedCount: earnedBadges.length,
      highestTierEarned,
      nextBadge,
      badges,
    };
  });

  return {
    groups,
    earnedCount: totalEarned,
    totalCount: totalBadges,
  };
}

export function computeLearnerSkillBadges(
  clearedQuestionIds: string[],
): SkillBadgesSummary {
  return computeSkillBadgesFromCounts(
    countCompletedQuestionsByLanguage(clearedQuestionIds),
  );
}
