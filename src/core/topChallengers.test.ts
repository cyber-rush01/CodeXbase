import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGlobalTopChallengers } from './topChallengers';

test('buildGlobalTopChallengers returns top 5 players ordered by XP descending with deterministic tiebreakers', () => {
  const result = buildGlobalTopChallengers(
    [
      { userId: 'u6', username: 'Storm Gladiator', xp: 100, relicCount: 0 },
      { userId: 'u1', username: 'Aria Chen', xp: 1420, relicCount: 2 },
      { userId: 'u4', username: 'Devon Park', xp: 640, relicCount: 1 },
      { userId: 'u2', username: 'Elena Rostova', xp: 1150, relicCount: 2 },
      { userId: 'u3', username: 'Marcus Vance', xp: 860, relicCount: 1 },
      { userId: 'u5', username: 'Soren Lindqvist', xp: 490, relicCount: 0 },
    ],
    'u6',
    5,
  );

  assert.equal(result.totalPlayers, 6);
  assert.equal(result.currentUserRank, 6);
  assert.equal(result.topChallengers.length, 5);
  assert.deepEqual(
    result.topChallengers.map((e) => ({ rank: e.rank, username: e.username, xp: e.xp })),
    [
      { rank: 1, username: 'Aria Chen', xp: 1420 },
      { rank: 2, username: 'Elena Rostova', xp: 1150 },
      { rank: 3, username: 'Marcus Vance', xp: 860 },
      { rank: 4, username: 'Devon Park', xp: 640 },
      { rank: 5, username: 'Soren Lindqvist', xp: 490 },
    ],
  );
  assert.equal(result.topChallengers[0]?.isTopRanked, true);
  assert.equal(result.topChallengers[1]?.isTopRanked, false);
});

test('buildGlobalTopChallengers breaks XP ties using relicCount desc then username asc', () => {
  const result = buildGlobalTopChallengers(
    [
      { userId: 'a', username: 'Zed', xp: 500, relicCount: 1 },
      { userId: 'b', username: 'Amy', xp: 500, relicCount: 0 },
      { userId: 'c', username: 'Bram', xp: 500, relicCount: 1 },
    ],
    'b',
    5,
  );

  assert.deepEqual(
    result.topChallengers.map((e) => e.userId),
    ['c', 'a', 'b'],
  );
  assert.equal(result.currentUserRank, 3);
});
