import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLanguageMasteryChartData,
  buildLanguageRingMetrics,
  classifyMasteryTier,
  RING_CIRCUMFERENCE,
} from './languageMastery';
import type { LanguageProgressStat, TopicMastery } from './types';

const SAMPLE_STATS: LanguageProgressStat[] = [
  {
    language: 'python',
    label: 'Python',
    shortLabel: 'Python',
    realmName: 'Python Storm Realm',
    totalLessons: 16,
    clearedLessons: 0,
  },
  {
    language: 'sql',
    label: 'SQL',
    shortLabel: 'SQL',
    realmName: 'SQL Data Citadel',
    totalLessons: 8,
    clearedLessons: 1,
  },
  {
    language: 'html_css',
    label: 'HTML & CSS',
    shortLabel: 'HTML & CSS',
    realmName: 'HTML & CSS Forge',
    totalLessons: 8,
    clearedLessons: 4,
  },
  {
    language: 'javascript',
    label: 'JavaScript',
    shortLabel: 'JS',
    realmName: 'JS Event Horizon',
    totalLessons: 8,
    clearedLessons: 8,
  },
];

const SAMPLE_TOPICS: TopicMastery[] = [
  {
    topic: 'SQL: SELECT & WHERE',
    language: 'sql',
    attemptsInWindow: 2,
    correctInWindow: 1,
    accuracyPct: 50,
    level: 2,
  },
  {
    topic: 'JS: Functions & ES6',
    language: 'javascript',
    attemptsInWindow: 4,
    correctInWindow: 4,
    accuracyPct: 100,
    level: 3,
  },
];

test('classifyMasteryTier maps completion percentages to expected tiers', () => {
  assert.equal(classifyMasteryTier(0), 'Not Started');
  assert.equal(classifyMasteryTier(13), 'Initiated');
  assert.equal(classifyMasteryTier(50), 'Proficient');
  assert.equal(classifyMasteryTier(99), 'Proficient');
  assert.equal(classifyMasteryTier(100), 'Mastered');
});

test('buildLanguageRingMetrics computes circular SVG dashoffsets, colors, rolling accuracy, and daily streaks across all 4 languages', () => {
  const rings = buildLanguageRingMetrics(SAMPLE_STATS, SAMPLE_TOPICS, {
    python: { dailyStreak: 0, lastActiveDate: null },
    sql: { dailyStreak: 2, lastActiveDate: '2026-11-17' },
    html_css: { dailyStreak: 1, lastActiveDate: '2026-11-17' },
    javascript: { dailyStreak: 4, lastActiveDate: '2026-11-16' },
  });
  assert.equal(rings.length, 4);

  const byLang = new Map(rings.map((r) => [r.language, r]));

  const py = byLang.get('python')!;
  assert.equal(py.completionPct, 0);
  assert.equal(py.tierLabel, 'Not Started');
  assert.equal(py.strokeDashoffset, RING_CIRCUMFERENCE);
  assert.equal(py.rollingAccuracyPct, null);
  assert.equal(py.dailyStreak, 0);
  assert.equal(py.lastActiveDate, null);

  const sql = byLang.get('sql')!;
  assert.equal(sql.completionPct, 13);
  assert.equal(sql.tierLabel, 'Initiated');
  assert.equal(sql.rollingAccuracyPct, 50);
  assert.equal(sql.dailyStreak, 2);
  assert.equal(sql.lastActiveDate, '2026-11-17');
  assert.ok(sql.strokeDashoffset < RING_CIRCUMFERENCE);

  const web = byLang.get('html_css')!;
  assert.equal(web.completionPct, 50);
  assert.equal(web.tierLabel, 'Proficient');
  assert.equal(web.strokeDashoffset, Number((RING_CIRCUMFERENCE * 0.5).toFixed(2)));
  assert.equal(web.dailyStreak, 1);

  const js = byLang.get('javascript')!;
  assert.equal(js.completionPct, 100);
  assert.equal(js.tierLabel, 'Mastered');
  assert.equal(js.strokeDashoffset, 0);
  assert.equal(js.strokeColor, '#059669');
  assert.equal(js.rollingAccuracyPct, 100);
  assert.equal(js.dailyStreak, 4);
  assert.equal(js.lastActiveDate, '2026-11-16');
});

test('buildLanguageMasteryChartData maps Python, SQL, HTML/CSS, and JavaScript stats with clamped percentages', () => {
  const chartData = buildLanguageMasteryChartData([
    ...SAMPLE_STATS.slice(0, 3),
    {
      ...SAMPLE_STATS[3],
      clearedLessons: 12, // clamped to totalLessons (8)
    },
  ]);

  assert.deepEqual(
    chartData.map((d) => ({
      displayName: d.displayName,
      progressPct: d.progressPct,
      clearedLessons: d.clearedLessons,
      totalLessons: d.totalLessons,
    })),
    [
      { displayName: 'Python', progressPct: 0, clearedLessons: 0, totalLessons: 16 },
      { displayName: 'SQL', progressPct: 13, clearedLessons: 1, totalLessons: 8 },
      { displayName: 'HTML/CSS', progressPct: 50, clearedLessons: 4, totalLessons: 8 },
      { displayName: 'JavaScript', progressPct: 100, clearedLessons: 8, totalLessons: 8 },
    ],
  );
  assert.equal(chartData[3].fillColor, '#059669');
});
