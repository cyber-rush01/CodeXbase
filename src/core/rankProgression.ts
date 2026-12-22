export type RankAccent = 'slate' | 'sky' | 'amber' | 'emerald';

export interface RankTierDefinition {
  rankNumber: 1 | 2 | 3 | 4;
  roman: 'I' | 'II' | 'III' | 'IV';
  title: string;
  minXp: number;
  minLevel: number;
  minRelics: number;
  accent: RankAccent;
  description: string;
  unlockRequirementLabel: string;
}

export type RankTierStatus = 'completed' | 'current' | 'locked';

export interface RankTierProgressItem extends RankTierDefinition {
  status: RankTierStatus;
}

export interface RankProgressionSummary {
  currentRank: RankTierDefinition;
  nextRank: RankTierDefinition | null;
  isMaxRank: boolean;
  xp: number;
  level: number;
  relicCount: number;
  unlockedViaRelic: boolean;
  xpFloor: number;
  xpTarget: number;
  xpInCurrentRank: number;
  xpSpanForNextRank: number;
  xpRemainingToNextRank: number;
  progressPct: number;
  tiers: RankTierProgressItem[];
}

export const RANK_TIERS: readonly RankTierDefinition[] = [
  {
    rankNumber: 1,
    roman: 'I',
    title: 'Realm Initiate',
    minXp: 0,
    minLevel: 1,
    minRelics: 0,
    accent: 'slate',
    description: 'Entry rank for starting foundational coding missions across all 4 language tracks.',
    unlockRequirementLabel: '0 XP · Starting Rank',
  },
  {
    rankNumber: 2,
    roman: 'II',
    title: 'Circuit Apprentice',
    minXp: 250,
    minLevel: 2,
    minRelics: 0,
    accent: 'sky',
    description: 'Awarded after reaching Level 2 with steady progress in fundamentals and queries.',
    unlockRequirementLabel: '250 XP · Level 2',
  },
  {
    rankNumber: 3,
    roman: 'III',
    title: 'Conduit Gladiator',
    minXp: 500,
    minLevel: 3,
    minRelics: 1,
    accent: 'amber',
    description: 'Earned at Level 3 or by forging your first Relic in a verified Boss Trial.',
    unlockRequirementLabel: '500 XP or 1 Relic',
  },
  {
    rankNumber: 4,
    roman: 'IV',
    title: 'Storm Archon',
    minXp: 1000,
    minLevel: 5,
    minRelics: 3,
    accent: 'emerald',
    description: 'Apex mastery rank unlocked at Level 5 or upon collecting all 3 Realm Relics.',
    unlockRequirementLabel: '1,000 XP or 3 Relics',
  },
] as const;

export function computeRankTitle(level: number, relicCount: number): string {
  if (relicCount >= 3 || level >= 5) return 'Storm Archon';
  if (relicCount >= 1 || level >= 3) return 'Conduit Gladiator';
  if (level >= 2) return 'Circuit Apprentice';
  return 'Realm Initiate';
}

export function computeRankProgression(
  xpInput: number,
  levelInput: number,
  relicCountInput: number,
): RankProgressionSummary {
  const xp = Math.max(0, Math.floor(Number.isFinite(xpInput) ? xpInput : 0));
  const level = Math.max(1, Math.floor(Number.isFinite(levelInput) ? levelInput : 1));
  const relicCount = Math.max(0, Math.floor(Number.isFinite(relicCountInput) ? relicCountInput : 0));

  const activeTitle = computeRankTitle(level, relicCount);
  const currentIndex = Math.max(
    0,
    RANK_TIERS.findIndex((tier) => tier.title === activeTitle),
  );
  const currentRank = RANK_TIERS[currentIndex];
  const nextRank = currentIndex < RANK_TIERS.length - 1 ? RANK_TIERS[currentIndex + 1] : null;
  const isMaxRank = nextRank === null;

  const unlockedViaRelic = xp < currentRank.minXp && currentIndex > 0;

  let xpFloor = currentRank.minXp;
  let xpTarget = currentRank.minXp;
  let xpInCurrentRank = 0;
  let xpSpanForNextRank = 0;
  let xpRemainingToNextRank = 0;
  let progressPct = 100;

  if (nextRank) {
    xpFloor = unlockedViaRelic ? 0 : currentRank.minXp;
    xpTarget = nextRank.minXp;
    xpSpanForNextRank = Math.max(1, xpTarget - xpFloor);
    xpInCurrentRank = Math.max(0, Math.min(xpSpanForNextRank, xp - xpFloor));
    xpRemainingToNextRank = Math.max(0, xpTarget - xp);
    progressPct = Math.max(0, Math.min(100, Math.round((xpInCurrentRank / xpSpanForNextRank) * 100)));
  } else {
    xpFloor = currentRank.minXp;
    xpTarget = currentRank.minXp;
    xpInCurrentRank = Math.max(0, xp - currentRank.minXp);
    xpSpanForNextRank = 0;
    xpRemainingToNextRank = 0;
    progressPct = 100;
  }

  const tiers: RankTierProgressItem[] = RANK_TIERS.map((tier, idx) => ({
    ...tier,
    status: idx < currentIndex ? 'completed' : idx === currentIndex ? 'current' : 'locked',
  }));

  return {
    currentRank,
    nextRank,
    isMaxRank,
    xp,
    level,
    relicCount,
    unlockedViaRelic,
    xpFloor,
    xpTarget,
    xpInCurrentRank,
    xpSpanForNextRank,
    xpRemainingToNextRank,
    progressPct,
    tiers,
  };
}
