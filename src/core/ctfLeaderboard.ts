import { computeRankTitle } from './rankProgression';
import type { CtfLeaderboardEntry, CtfLeaderboardResponse } from './types';

export interface RawCtfLeaderboardRow {
  userId: string;
  username: string;
  xp: number;
  relicCount?: number;
  flagsCaptured: number;
  lastCaptureAtMs: number | null;
}

/**
 * Ranks learners for the CTF Arena leaderboard.
 * Priority:
 *  1) flagsCaptured descending
 *  2) xp descending
 *  3) earliest lastCaptureAtMs ascending (first to reach the count wins ties)
 *  4) username ascending (deterministic alphabetical tiebreaker)
 */
export function buildCtfLeaderboard(
  rows: RawCtfLeaderboardRow[],
  currentUserId: string,
  totalFlags = 10,
): CtfLeaderboardResponse {
  const sorted = [...rows].sort((a, b) => {
    if (b.flagsCaptured !== a.flagsCaptured) {
      return b.flagsCaptured - a.flagsCaptured;
    }
    if (b.xp !== a.xp) {
      return b.xp - a.xp;
    }
    const aTime = a.lastCaptureAtMs ?? Number.MAX_SAFE_INTEGER;
    const bTime = b.lastCaptureAtMs ?? Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) {
      return aTime - bTime;
    }
    return a.username.localeCompare(b.username);
  });

  const entries: CtfLeaderboardEntry[] = sorted.map((row, idx) => {
    const rank = idx + 1;
    const level = Math.max(1, Math.floor(Math.max(0, row.xp) / 250) + 1);
    return {
      rank,
      userId: row.userId,
      username: row.username,
      rankTitle: computeRankTitle(level, row.relicCount ?? 0),
      flagsCaptured: row.flagsCaptured,
      totalFlags,
      xp: row.xp,
      lastCaptureAtMs: row.lastCaptureAtMs,
      isCurrentUser: row.userId === currentUserId,
      isLeader: rank === 1,
    };
  });

  const currentUserEntry = entries.find((e) => e.isCurrentUser) ?? null;

  return {
    totalFlags,
    leader: entries[0] ?? null,
    currentUserRank: currentUserEntry ? currentUserEntry.rank : null,
    entries,
  };
}
