import type { DifficultyTier, LanguageSlug } from './types';

export function formatDifficultyLabel(tier: DifficultyTier | number): string {
  if (tier <= 1) return 'Easy';
  if (tier === 2) return 'Medium';
  return 'Hard';
}

export function formatTrackSubject(language: LanguageSlug): string {
  switch (language) {
    case 'python':
      return 'Variables, loops, lists & functions';
    case 'sql':
      return 'Tables, filtering & data queries';
    case 'html_css':
      return 'Web pages, layouts & styling';
    case 'javascript':
      return 'Interactive web code & logic';
  }
}

export function formatStudentRankLabel(rankTitle: string): string {
  switch (rankTitle) {
    case 'Realm Initiate':
      return 'Beginner';
    case 'Circuit Apprentice':
      return 'Explorer';
    case 'Conduit Gladiator':
      return 'Challenger';
    case 'Storm Archon':
      return 'Master';
    default:
      return rankTitle;
  }
}

export interface RankStandingEntry {
  rank: number;
  username: string;
  xp: number;
  isCurrentUser?: boolean;
}

export function computeStandingAdvice(
  entries: RankStandingEntry[],
  currentUserRank: number | null,
): string {
  if (!currentUserRank || entries.length === 0) {
    return 'Solve your first lesson to appear on the class leaderboard.';
  }
  const current = entries.find((e) => e.isCurrentUser || e.rank === currentUserRank);
  if (!current) {
    return `You are ranked #${currentUserRank}. Solve lessons or challenges to move up.`;
  }
  if (current.rank === 1) {
    return 'You are in 1st Place! Keep solving lessons and challenges to stay ahead.';
  }
  const ahead = entries.find((e) => e.rank === current.rank - 1);
  if (!ahead) {
    return `You are #${current.rank}. Solve lessons or challenges to climb higher.`;
  }
  const diff = Math.max(0, ahead.xp - current.xp);
  if (diff === 0) {
    return `You are #${current.rank}, tied on XP with ${ahead.username}. Earn 1 more quest to pass them!`;
  }
  return `You are #${current.rank} — earn ${diff + 1} more XP to pass ${ahead.username}.`;
}
