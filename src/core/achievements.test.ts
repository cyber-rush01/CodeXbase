import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLearnerAchievements } from './achievements';
import type { LanguageSlug, LearnerActivityItem, TopicMastery } from './types';

function makeTopic(
  topic: string,
  attemptsInWindow: number,
  accuracyPct: number,
  level: 1 | 2 | 3,
  language: LanguageSlug = 'python',
): TopicMastery {
  return {
    topic,
    language,
    attemptsInWindow,
    correctInWindow: Math.round((attemptsInWindow * accuracyPct) / 100),
    accuracyPct,
    level,
  };
}

function makeActivity(
  id: string,
  kind: LearnerActivityItem['kind'],
  passed: boolean,
): LearnerActivityItem {
  return {
    id,
    label: `Event ${id}`,
    kind,
    passed,
    timestampMs: 1_700_000_000_000,
  };
}

test('computeLearnerAchievements returns 0 earned on fresh learner snapshot', () => {
  const result = computeLearnerAchievements({
    topicMastery: [
      makeTopic('Variables & Casting', 0, 0, 1),
      makeTopic('Loops', 0, 0, 1),
    ],
    recentActivity: [],
  });

  assert.equal(result.totalCount, 6);
  assert.equal(result.earnedCount, 0);
  assert.equal(result.badges.every((b) => !b.earned), true);
});

test('computeLearnerAchievements unlocks Recent Activity badges from passed and total activity counts', () => {
  const result = computeLearnerAchievements({
    topicMastery: [],
    recentActivity: [
      makeActivity('1', 'mission', true),
      makeActivity('2', 'adaptive', false),
      makeActivity('3', 'mission', true),
      makeActivity('4', 'boss', true),
      makeActivity('5', 'milestone', true),
    ],
  });

  const byId = new Map(result.badges.map((b) => [b.id, b]));
  assert.equal(byId.get('activity-first-pass')?.earned, true);
  assert.equal(byId.get('activity-five-runs')?.earned, true);
  assert.equal(byId.get('activity-boss-victor')?.earned, true);
  assert.equal(byId.get('mastery-three-topics')?.earned, false);
  assert.equal(result.earnedCount, 3);
});

test('computeLearnerAchievements unlocks Topic Mastery badges from attempted, Level 3, and >=80% topics', () => {
  const result = computeLearnerAchievements({
    topicMastery: [
      makeTopic('Variables & Casting', 2, 100, 3),
      makeTopic('Strings & F-Strings', 2, 100, 3),
      makeTopic('Lists & Slicing', 2, 85, 3),
      makeTopic('Loops & Ranges', 1, 100, 3),
      makeTopic('Dictionaries', 1, 50, 2),
      makeTopic('Recursion', 0, 0, 1),
    ],
    recentActivity: [makeActivity('1', 'mission', true)],
  });

  const byId = new Map(result.badges.map((b) => [b.id, b]));
  assert.equal(byId.get('mastery-three-topics')?.earned, true);
  assert.equal(byId.get('mastery-tier3-precision')?.earned, true);
  assert.equal(byId.get('mastery-realm-scholar')?.earned, true);
  assert.equal(byId.get('activity-first-pass')?.earned, true);
  assert.equal(byId.get('activity-five-runs')?.earned, false);
  assert.equal(result.earnedCount, 4);
});
