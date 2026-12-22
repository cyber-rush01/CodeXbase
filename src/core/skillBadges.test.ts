import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_CURRICULUM_QUESTIONS } from './curriculumData.ts';
import {
  computeLearnerSkillBadges,
  computeSkillBadgesFromCounts,
  countCompletedQuestionsByLanguage,
} from './skillBadges.ts';

test('computeSkillBadgesFromCounts starts with 0 earned badges for a brand-new student', () => {
  const summary = computeSkillBadgesFromCounts({
    python: 0,
    sql: 0,
    html_css: 0,
    javascript: 0,
  });

  assert.equal(summary.earnedCount, 0);
  assert.equal(summary.totalCount, 12);
  assert.equal(summary.groups.length, 4);
  for (const group of summary.groups) {
    assert.equal(group.earnedCount, 0);
    assert.equal(group.highestTierEarned, null);
    assert.equal(group.nextBadge?.tier, 'bronze');
  }
});

test('computeSkillBadgesFromCounts unlocks Bronze, Silver, and Gold tiers at exact thresholds', () => {
  const summary = computeSkillBadgesFromCounts({
    python: 8,
    sql: 2,
    html_css: 8,
    javascript: 1,
  });

  const py = summary.groups.find((g) => g.language === 'python')!;
  assert.equal(py.earnedCount, 2);
  assert.equal(py.highestTierEarned, 'silver');
  assert.equal(py.nextBadge?.id, 'py-gold');
  assert.equal(py.nextBadge?.remainingCount, 6);

  const sql = summary.groups.find((g) => g.language === 'sql')!;
  assert.equal(sql.earnedCount, 1);
  assert.equal(sql.highestTierEarned, 'bronze');
  assert.equal(sql.nextBadge?.remainingCount, 3);

  const html = summary.groups.find((g) => g.language === 'html_css')!;
  assert.equal(html.earnedCount, 3);
  assert.equal(html.highestTierEarned, 'gold');
  assert.equal(html.nextBadge, null);

  const js = summary.groups.find((g) => g.language === 'javascript')!;
  assert.equal(js.earnedCount, 0);
  assert.equal(js.highestTierEarned, null);
  assert.equal(js.nextBadge?.remainingCount, 1);

  assert.equal(summary.earnedCount, 6);
});

test('countCompletedQuestionsByLanguage & computeLearnerSkillBadges count unique cleared IDs per language', () => {
  const pyIds = ALL_CURRICULUM_QUESTIONS.filter((q) => q.language === 'python')
    .slice(0, 3)
    .map((q) => q.id);
  const sqlIds = ALL_CURRICULUM_QUESTIONS.filter((q) => q.language === 'sql')
    .slice(0, 2)
    .map((q) => q.id);

  // Include duplicate ID to verify deduplication
  const counts = countCompletedQuestionsByLanguage([...pyIds, pyIds[0], ...sqlIds]);
  assert.equal(counts.python, 3);
  assert.equal(counts.sql, 2);
  assert.equal(counts.html_css, 0);
  assert.equal(counts.javascript, 0);

  const summary = computeLearnerSkillBadges([...pyIds, ...sqlIds]);
  assert.equal(summary.earnedCount, 2);
});
