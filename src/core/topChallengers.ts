import { computeRankTitle } from './rankProgression';
import type { GlobalChallengerEntry, GlobalTopChallengersResponse } from './types';

export interface RawGlobalChallengerRow {
  userId: string;
  username: string;
  xp: number;
  relicCount?: number;
}

/**
 * Computes the Global Top Challengers ranking sorted by XP descending.
 * Tiebreakers: relicCount descending, then username ascending.
 * Excludes all sensitive fields (email, credentials) from returned entries.
 */
export function buildGlobalTopChallengers(
  rows: RawGlobalChallengerRow[],
  currentUserId: string,
  limit = 5,
): GlobalTopChallengersResponse {
  const safeLimit = Math.max(1, Math.min(20, Math.floor(Number.isFinite(limit) ? limit : 5)));

  const sorted = [...rows].sort((a, b) => {
    const xpDiff = (b.xp || 0) - (a.xp || 0);
    if (xpDiff !== 0) return xpDiff;
    const relicDiff = (b.relicCount ?? 0) - (a.relicCount ?? 0);
    if (relicDiff !== 0) return relicDiff;
    return a.username.localeCompare(b.username);
  });

  const ranked: GlobalChallengerEntry[] = sorted.map((row, idx) => {
    const rank = idx + 1;
    const xp = Math.max(0, Math.floor(Number.isFinite(row.xp) ? row.xp : 0));
    const level = Math.max(1, Math.floor(xp / 250) + 1);
    const relicCount = Math.max(0, Math.floor(row.relicCount ?? 0));
    return {
      rank,
      userId: row.userId,
      username: row.username,
      rankTitle: computeRankTitle(level, relicCount),
      level,
      xp,
      relicCount,
      isCurrentUser: row.userId === currentUserId,
      isTopRanked: rank === 1,
    };
  });

  const currentUserEntry = ranked.find((entry) => entry.isCurrentUser) ?? null;

  return {
    topChallengers: ranked.slice(0, safeLimit),
    currentUserRank: currentUserEntry ? currentUserEntry.rank : null,
    totalPlayers: ranked.length,
  };
}
