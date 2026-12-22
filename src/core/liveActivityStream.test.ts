import assert from 'node:assert/strict';
import test from 'node:test';
import type { AdminActivityRecord } from './types';
import {
  computeLiveStreamStats,
  filterLiveActivityEvents,
  formatActivityKindBadge,
  formatRelativeActivityTime,
  mergeLiveEvents,
} from './liveActivityStream';

function makeEvent(overrides: Partial<AdminActivityRecord> & { id: string }): AdminActivityRecord {
  return {
    userId: 'usr_1',
    username: 'Maya Patel',
    email: 'maya@example.com',
    userRole: 'learner',
    source: 'user_activity',
    label: 'Python Lesson #1',
    kind: 'mission',
    passed: true,
    timestampMs: 1_700_000_000_000,
    ...overrides,
  };
}

test('filterLiveActivityEvents excludes admin audit events and separates submissions from boss clears', () => {
  const events: AdminActivityRecord[] = [
    makeEvent({ id: 'a1', kind: 'mission', passed: true }),
    makeEvent({ id: 'a2', kind: 'boss', passed: true }),
    makeEvent({ id: 'a3', kind: 'boss', passed: false }),
    makeEvent({ id: 'a4', kind: 'milestone', passed: true }),
    makeEvent({ id: 'a5', source: 'admin_audit', kind: 'admin', passed: true }),
  ];

  assert.deepEqual(
    filterLiveActivityEvents(events, 'all').map((e) => e.id),
    ['a1', 'a2', 'a3', 'a4'],
  );
  assert.deepEqual(
    filterLiveActivityEvents(events, 'submissions').map((e) => e.id),
    ['a1', 'a2', 'a3'],
  );
  assert.deepEqual(
    filterLiveActivityEvents(events, 'boss_clears').map((e) => e.id),
    ['a2'],
  );
});

test('computeLiveStreamStats calculates submission totals, boss clears, CTF captures, and pass rate', () => {
  const events: AdminActivityRecord[] = [
    makeEvent({ id: 'e1', kind: 'mission', passed: true }),
    makeEvent({ id: 'e2', kind: 'adaptive', passed: false }),
    makeEvent({ id: 'e3', kind: 'boss', passed: true }),
    makeEvent({ id: 'e4', kind: 'ctf', passed: true }),
    makeEvent({ id: 'e5', kind: 'milestone', passed: true }),
    makeEvent({ id: 'e6', source: 'admin_audit', kind: 'admin', passed: true }),
  ];

  assert.deepEqual(computeLiveStreamStats(events), {
    totalLearnerEvents: 5,
    totalSubmissions: 4,
    passedSubmissions: 3,
    failedSubmissions: 1,
    bossClears: 1,
    ctfCaptures: 1,
    passRatePct: 75,
  });
});

test('mergeLiveEvents deduplicates, tracks newly arrived IDs, sorts newest-first, and enforces cap', () => {
  const initial = mergeLiveEvents(
    [],
    [
      makeEvent({ id: 'e1', timestampMs: 100 }),
      makeEvent({ id: 'e2', timestampMs: 200 }),
    ],
    2,
    true,
  );
  assert.equal(initial.newIds.size, 0);
  assert.deepEqual(
    initial.items.map((e) => e.id),
    ['e2', 'e1'],
  );

  const updated = mergeLiveEvents(
    initial.items,
    [
      makeEvent({ id: 'e2', timestampMs: 200 }),
      makeEvent({ id: 'e3', timestampMs: 300 }),
    ],
    2,
    false,
  );
  assert.deepEqual(Array.from(updated.newIds), ['e3']);
  assert.deepEqual(
    updated.items.map((e) => e.id),
    ['e3', 'e2'],
  );
});

test('formatRelativeActivityTime and formatActivityKindBadge produce clear labels', () => {
  const now = 1_700_000_100_000;
  assert.equal(formatRelativeActivityTime(now - 3_000, now), 'just now');
  assert.equal(formatRelativeActivityTime(now - 24_000, now), '24s ago');
  assert.equal(formatRelativeActivityTime(now - 5 * 60_000, now), '5m ago');
  assert.equal(formatRelativeActivityTime(now - 3 * 3600_000, now), '3h ago');

  assert.equal(
    formatActivityKindBadge(makeEvent({ id: 'b1', kind: 'boss', passed: true })),
    'Boss Trial Clear',
  );
  assert.equal(
    formatActivityKindBadge(makeEvent({ id: 'b2', kind: 'boss', passed: false })),
    'Boss Trial',
  );
  assert.equal(
    formatActivityKindBadge(makeEvent({ id: 'c1', kind: 'ctf', passed: true })),
    'Challenge Clear',
  );
  assert.equal(
    formatActivityKindBadge(makeEvent({ id: 'm1', kind: 'mission', passed: true })),
    'Lesson',
  );
});
