import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeActivityFilters,
  validateAdminPasscode,
  validateAdminQuestionInput,
  validateAdminUserUpdate,
} from './adminValidation';

test('validateAdminPasscode enforces minimum and maximum lengths', () => {
  assert.deepEqual(validateAdminPasscode('12345'), {
    ok: false,
    error: 'Admin passcode must be between 6 and 128 characters.',
  });
  assert.deepEqual(validateAdminPasscode('  admin-pass-2026  '), {
    ok: true,
    passcode: 'admin-pass-2026',
  });
});

test('validateAdminUserUpdate validates numeric bounds, email format, and roles', () => {
  const valid = validateAdminUserUpdate({
    username: '  Coach Maya  ',
    email: 'MAYA@Example.edu',
    xp: 1250,
    dailyStreak: 12,
    dailyGoalQuests: 5,
    role: 'admin',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.updates.username, 'Coach Maya');
    assert.equal(valid.updates.email, 'maya@example.edu');
    assert.equal(valid.updates.xp, 1250);
    assert.equal(valid.updates.role, 'admin');
  }

  const badXp = validateAdminUserUpdate({ xp: -10 });
  assert.equal(badXp.ok, false);

  const badRole = validateAdminUserUpdate({ role: 'superadmin' });
  assert.equal(badRole.ok, false);

  const empty = validateAdminUserUpdate({});
  assert.equal(empty.ok, false);
});

test('validateAdminQuestionInput sanitizes variants, IDs, and enums', () => {
  const res = validateAdminQuestionInput({
    id: 'PY_CUSTOM_01',
    language: 'python',
    pool: 'lesson',
    topic: 'Lists & Slicing',
    title: 'Slice Last Two Items',
    difficulty: 2,
    questionType: 'fill_in',
    missionNumber: 4,
    missionTitle: 'Unit 4: Sequence Slices',
    prompt: 'Return the last two items of `nums` using slicing.',
    starterCode: 'def last_two(nums):\n    return ___',
    sampleCase: 'last_two([1, 2, 3, 4]) -> [3, 4]',
    editorial: 'Use negative slice indices.',
    canonicalAnswer: 'nums[-2:]',
    acceptedVariants: 'nums[len(nums)-2:]\n  nums[-2:] ',
    fullSolution: 'def last_two(nums):\n    return nums[-2:]',
    tapChips: ['nums[-2:]', 'nums[:2]'],
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.id, 'PY_CUSTOM_01');
    assert.deepEqual(res.data.acceptedVariants, ['nums[len(nums)-2:]', 'nums[-2:]']);
    assert.deepEqual(res.data.tapChips, ['nums[-2:]', 'nums[:2]']);
  }

  const badId = validateAdminQuestionInput({
    id: 'bad id with spaces!',
    language: 'python',
    pool: 'lesson',
    topic: 'Loops',
    title: 'Test',
    difficulty: 1,
    questionType: 'fill_in',
    prompt: 'Prompt text here',
    starterCode: '',
    canonicalAnswer: 'x',
  });
  assert.equal(badId.ok, false);
});

test('normalizeActivityFilters clamps limit and falls back cleanly on unknown filters', () => {
  assert.deepEqual(
    normalizeActivityFilters({
      search: '  ada ',
      kind: 'unknown_kind',
      outcome: 'passed',
      limit: 999,
    }),
    {
      search: 'ada',
      kind: 'all',
      outcome: 'passed',
      limit: 250,
    },
  );
});
