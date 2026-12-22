import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeStandingAdvice,
  formatDifficultyLabel,
  formatStudentRankLabel,
  formatTrackSubject,
} from './studentLabels';

test('formatDifficultyLabel maps tiers to student-friendly labels', () => {
  assert.equal(formatDifficultyLabel(1), 'Easy');
  assert.equal(formatDifficultyLabel(2), 'Medium');
  assert.equal(formatDifficultyLabel(3), 'Hard');
});

test('formatStudentRankLabel maps internal rank titles to plain labels', () => {
  assert.equal(formatStudentRankLabel('Realm Initiate'), 'Beginner');
  assert.equal(formatStudentRankLabel('Circuit Apprentice'), 'Explorer');
  assert.equal(formatStudentRankLabel('Conduit Gladiator'), 'Challenger');
  assert.equal(formatStudentRankLabel('Storm Archon'), 'Master');
  assert.equal(formatStudentRankLabel('Custom Rank'), 'Custom Rank');
});

test('formatTrackSubject returns clear descriptions for all 4 languages', () => {
  assert.ok(formatTrackSubject('python').includes('loops'));
  assert.ok(formatTrackSubject('sql').includes('Tables'));
  assert.ok(formatTrackSubject('html_css').includes('Web pages'));
  assert.ok(formatTrackSubject('javascript').includes('Interactive'));
});

test('computeStandingAdvice explains how to reach the next rank or celebrate 1st place', () => {
  const entries = [
    { rank: 1, username: 'Aria Chen', xp: 1420, isCurrentUser: false },
    { rank: 2, username: 'Elena Rostova', xp: 1150, isCurrentUser: false },
    { rank: 3, username: 'You', xp: 900, isCurrentUser: true },
  ];

  assert.equal(
    computeStandingAdvice(entries, 3),
    'You are #3 — earn 251 more XP to pass Elena Rostova.',
  );

  assert.equal(
    computeStandingAdvice([{ rank: 1, username: 'You', xp: 1500, isCurrentUser: true }], 1),
    'You are in 1st Place! Keep solving lessons and challenges to stay ahead.',
  );
});
