import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCtfLeaderboard } from './ctfLeaderboard';

test('buildCtfLeaderboard ranks by flagsCaptured desc, xp desc, earliest capture asc, then username', () => {
  const result = buildCtfLeaderboard(
    [
      {
        userId: 'u_demo',
        username: 'Storm Gladiator',
        xp: 450,
        flagsCaptured: 4,
        lastCaptureAtMs: 5000,
      },
      {
        userId: 'u_aria',
        username: 'Aria Chen',
        xp: 1200,
        flagsCaptured: 7,
        lastCaptureAtMs: 4000,
      },
      {
        userId: 'u_marcus',
        username: 'Marcus Vance',
        xp: 900,
        flagsCaptured: 4,
        lastCaptureAtMs: 3000,
      },
      {
        userId: 'u_soren',
        username: 'Soren Lindqvist',
        xp: 900,
        flagsCaptured: 4,
        lastCaptureAtMs: 2000,
      },
    ],
    'u_demo',
    10,
  );

  assert.equal(result.totalFlags, 10);
  assert.equal(result.leader?.userId, 'u_aria');
  assert.equal(result.leader?.rank, 1);
  assert.equal(result.leader?.isLeader, true);
  assert.equal(result.currentUserRank, 4);

  assert.deepEqual(
    result.entries.map((e) => ({
      rank: e.rank,
      userId: e.userId,
      flagsCaptured: e.flagsCaptured,
      isCurrentUser: e.isCurrentUser,
      isLeader: e.isLeader,
    })),
    [
      { rank: 1, userId: 'u_aria', flagsCaptured: 7, isCurrentUser: false, isLeader: true },
      { rank: 2, userId: 'u_soren', flagsCaptured: 4, isCurrentUser: false, isLeader: false },
      { rank: 3, userId: 'u_marcus', flagsCaptured: 4, isCurrentUser: false, isLeader: false },
      { rank: 4, userId: 'u_demo', flagsCaptured: 4, isCurrentUser: true, isLeader: false },
    ],
  );
});

test('buildCtfLeaderboard handles empty input cleanly', () => {
  const empty = buildCtfLeaderboard([], 'u_none', 10);
  assert.equal(empty.leader, null);
  assert.equal(empty.currentUserRank, null);
  assert.deepEqual(empty.entries, []);
});
