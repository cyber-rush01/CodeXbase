import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HOW_TO_PLAY_GOALS,
  HOW_TO_PLAY_SECTIONS,
  getNavTooltip,
} from './howToPlayGuide.ts';

test('HOW_TO_PLAY_SECTIONS covers all core student sections with plain-language descriptions', () => {
  const tabs = HOW_TO_PLAY_SECTIONS.map((s) => s.tab);
  assert.deepEqual(tabs, [
    'missions',
    'python-lab',
    'ctf',
    'leaderboard',
    'adaptive',
    'boss',
    'dashboard',
  ]);
  for (const section of HOW_TO_PLAY_SECTIONS) {
    assert.ok(section.title.length > 0);
    assert.ok(section.summary.length > 20);
    assert.ok(section.actionLabel.length > 0);
  }
});

test('HOW_TO_PLAY_GOALS defines 3 ordered beginner steps', () => {
  assert.equal(HOW_TO_PLAY_GOALS.length, 3);
  assert.deepEqual(
    HOW_TO_PLAY_GOALS.map((g) => g.stepNumber),
    [1, 2, 3],
  );
});

test('getNavTooltip returns helpful tooltip strings for primary tabs and safe fallback', () => {
  assert.match(getNavTooltip('missions'), /Python/i);
  assert.match(getNavTooltip('python-lab'), /Python/i);
  assert.match(getNavTooltip('leaderboard'), /1st Place/i);
  assert.equal(getNavTooltip('unknown_tab'), 'Open section');
});
