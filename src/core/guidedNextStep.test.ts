import assert from 'node:assert/strict';
import test from 'node:test';
import { computeGuidedNextStep } from './guidedNextStep';
import type { LearnerStateSnapshot } from './types';

function makeSnapshot(overrides: Partial<LearnerStateSnapshot> = {}): LearnerStateSnapshot {
  return {
    userId: 'u1',
    username: 'Tester',
    rankTitle: 'Realm Initiate',
    focusRealm: 'Full-Stack 4-Language Track',
    bio: '',
    dailyGoalQuests: 3,
    xp: 0,
    level: 1,
    nextLevelXpThreshold: 250,
    xpToNextLevel: 250,
    dailyStreak: 0,
    lastActiveDate: null,
    languageStreaks: {
      python: { dailyStreak: 0, lastActiveDate: null },
      sql: { dailyStreak: 0, lastActiveDate: null },
      html_css: { dailyStreak: 0, lastActiveDate: null },
      javascript: { dailyStreak: 0, lastActiveDate: null },
    },
    todayCompletedCount: 0,
    bossPassesCount: 0,
    dailyMilestoneTarget: 3,
    dailyMilestoneBonusXp: 100,
    dailyMilestoneMet: false,
    dailyMilestoneAwarded: false,
    dailyMilestoneClaimedDate: null,
    dailyChallenge: null,
    clearedQuestionIds: [],
    unlockedRelics: [],
    auditLedger: [],
    topicMastery: [],
    languageStats: [],
    recentAttemptsCount: 0,
    recentActivity: [],
    ctfFlagsCaptured: 0,
    ctfTotalFlags: 10,
    capturedFlagIds: [],
    ...overrides,
  };
}

test('computeGuidedNextStep guides brand-new learners straight to their first Python quest', () => {
  const rec = computeGuidedNextStep(makeSnapshot());
  assert.equal(rec.stepIndex, 1);
  assert.equal(rec.primaryCtaLabel, 'Start First Python Quest');
  assert.equal(rec.featuredRelicSlug, 'storm-core');
  assert.ok(rec.estimatedTimeLabel.includes('~2 min'));
  assert.ok(rec.nextActivityMeta.includes('Python'));
  assert.deepEqual(rec.primaryAction, {
    kind: 'mission',
    language: 'python',
    questionId: 'PY-LQ-01',
  });
  assert.equal(rec.steps[0].status, 'current');
  assert.equal(rec.steps[1].status, 'upcoming');
  assert.equal(rec.steps[2].status, 'upcoming');
});

test('computeGuidedNextStep advances to Step 2 Daily Challenge once 5 starter quests are cleared', () => {
  const rec = computeGuidedNextStep(
    makeSnapshot({
      clearedQuestionIds: ['PY-LQ-01', 'PY-LQ-02', 'PY-LQ-03', 'PY-LQ-04', 'PY-LQ-05'],
      dailyChallenge: {
        dateKey: '2026-11-19',
        questionId: 'SQL-LQ-01',
        title: 'Query Active Conduits',
        language: 'sql',
        languageLabel: 'SQL',
        topic: 'SELECT Filtering',
        difficulty: 1,
        bonusXp: 75,
        completed: false,
        resetsAtMs: Date.now() + 3600_000,
      },
    }),
  );
  assert.equal(rec.stepIndex, 2);
  assert.equal(rec.featuredRelicSlug, 'tide-prism');
  assert.equal(rec.steps[0].status, 'completed');
  assert.equal(rec.steps[1].status, 'current');
  assert.deepEqual(rec.primaryAction, {
    kind: 'mission',
    language: 'sql',
    questionId: 'SQL-LQ-01',
  });
});

test('computeGuidedNextStep advances to Step 3 Boss/Relic Vault after arena progress', () => {
  const rec = computeGuidedNextStep(
    makeSnapshot({
      clearedQuestionIds: ['PY-LQ-01', 'PY-LQ-02', 'PY-LQ-03', 'PY-LQ-04', 'PY-LQ-05'],
      ctfFlagsCaptured: 2,
      unlockedRelics: [],
    }),
  );
  assert.equal(rec.stepIndex, 3);
  assert.equal(rec.featuredRelicSlug, 'ember-gear');
  assert.equal(rec.primaryCtaLabel, 'Enter Boss Arena');
  assert.deepEqual(rec.primaryAction, { kind: 'tab', tab: 'boss' });
});
