import assert from 'node:assert/strict';
import test from 'node:test';
import { computeRankProgression, computeRankTitle, RANK_TIERS } from './rankProgression';

test('computeRankTitle maps levels and relic counts to the 4 ordered ranks', () => {
  assert.equal(RANK_TIERS.length, 4);
  assert.equal(computeRankTitle(1, 0), 'Realm Initiate');
  assert.equal(computeRankTitle(2, 0), 'Circuit Apprentice');
  assert.equal(computeRankTitle(3, 0), 'Conduit Gladiator');
  assert.equal(computeRankTitle(4, 0), 'Conduit Gladiator');
  assert.equal(computeRankTitle(5, 0), 'Storm Archon');

  // Relic fast-track promotions
  assert.equal(computeRankTitle(1, 1), 'Conduit Gladiator');
  assert.equal(computeRankTitle(2, 3), 'Storm Archon');
});

test('computeRankProgression calculates accurate XP progress toward the next rank', () => {
  // Fresh learner at 0 XP -> Realm Initiate -> 250 XP needed for Circuit Apprentice
  const r0 = computeRankProgression(0, 1, 0);
  assert.equal(r0.currentRank.title, 'Realm Initiate');
  assert.equal(r0.nextRank?.title, 'Circuit Apprentice');
  assert.equal(r0.progressPct, 0);
  assert.equal(r0.xpRemainingToNextRank, 250);
  assert.equal(r0.isMaxRank, false);

  // Mid-way through Realm Initiate (125 / 250 = 50%)
  const rMid1 = computeRankProgression(125, 1, 0);
  assert.equal(rMid1.progressPct, 50);
  assert.equal(rMid1.xpInCurrentRank, 125);
  assert.equal(rMid1.xpSpanForNextRank, 250);
  assert.equal(rMid1.xpRemainingToNextRank, 125);

  // Circuit Apprentice at 350 XP -> 100 / 250 into tier toward Conduit Gladiator (500 XP)
  const r2 = computeRankProgression(350, 2, 0);
  assert.equal(r2.currentRank.title, 'Circuit Apprentice');
  assert.equal(r2.nextRank?.title, 'Conduit Gladiator');
  assert.equal(r2.xpFloor, 250);
  assert.equal(r2.xpTarget, 500);
  assert.equal(r2.xpInCurrentRank, 100);
  assert.equal(r2.xpSpanForNextRank, 250);
  assert.equal(r2.xpRemainingToNextRank, 150);
  assert.equal(r2.progressPct, 40);
  assert.equal(r2.tiers[0].status, 'completed');
  assert.equal(r2.tiers[1].status, 'current');
  assert.equal(r2.tiers[2].status, 'locked');

  // Conduit Gladiator at 750 XP -> 250 / 500 toward Storm Archon (1000 XP)
  const r3 = computeRankProgression(750, 4, 1);
  assert.equal(r3.currentRank.title, 'Conduit Gladiator');
  assert.equal(r3.nextRank?.title, 'Storm Archon');
  assert.equal(r3.progressPct, 50);
  assert.equal(r3.xpRemainingToNextRank, 250);

  // Max rank Storm Archon
  const rMax = computeRankProgression(1250, 6, 3);
  assert.equal(rMax.currentRank.title, 'Storm Archon');
  assert.equal(rMax.nextRank, null);
  assert.equal(rMax.isMaxRank, true);
  assert.equal(rMax.progressPct, 100);
  assert.equal(rMax.xpRemainingToNextRank, 0);
  assert.equal(rMax.tiers.every((t) => t.status === 'completed' || t.status === 'current'), true);
});

test('computeRankProgression handles early Relic promotion when XP is below rank floor', () => {
  // Unlocked 1 Relic at 300 XP (Level 2) -> Conduit Gladiator early via Relic
  const early = computeRankProgression(300, 2, 1);
  assert.equal(early.currentRank.title, 'Conduit Gladiator');
  assert.equal(early.nextRank?.title, 'Storm Archon');
  assert.equal(early.unlockedViaRelic, true);
  assert.equal(early.xpFloor, 0);
  assert.equal(early.xpTarget, 1000);
  assert.equal(early.xpInCurrentRank, 300);
  assert.equal(early.xpRemainingToNextRank, 700);
  assert.equal(early.progressPct, 30);
});
