import test from 'node:test';
import assert from 'node:assert/strict';
import { CodeXbaseEngine } from './coreLoopEngine';
import { ALL_CURRICULUM_QUESTIONS, MVP_QUESTIONS } from './curriculumData';
import { evaluateQuestion, normalizeCode } from './grader';

test('GraderService normalizes quotes, line endings, and trailing whitespace', () => {
  const q1 = MVP_QUESTIONS.find((q) => q.id === 'PY-LQ-01')!;
  assert.equal(
    evaluateQuestion(q1, 'def calibrate_signal(raw_signal: str) -> int:\r\n    return int(raw_signal) * 8   \n'),
    true,
  );
  assert.equal(evaluateQuestion(q1, 'return int(raw_signal) << 3'), true);
  assert.equal(evaluateQuestion(q1, 'return int(raw_signal) * 9'), false);

  const q2 = MVP_QUESTIONS.find((q) => q.id === 'PY-LQ-02')!;
  assert.equal(
    normalizeCode(`f"[{core_name.upper()}]"`),
    `f'[{core_name.upper()}]'`,
  );
  assert.equal(
    evaluateQuestion(q2, `return f'[{core_name.upper()}] OPERATING AT {voltage:.2f}V'`),
    true,
  );
});

test('GraderService normalizes SQL, HTML & CSS, and JavaScript submissions accurately', () => {
  const sqlQ = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === 'SQL-LQ-01')!;
  assert.equal(
    evaluateQuestion(sqlQ, "select id, voltage from conduits where status = 'ACTIVE';"),
    true,
  );
  assert.equal(
    evaluateQuestion(sqlQ, "SELECT id, voltage FROM conduits WHERE status = 'IDLE'"),
    false,
  );

  const htmlQ = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === 'WEB-LQ-01')!;
  assert.equal(
    evaluateQuestion(htmlQ, '<header>\n  <h1>CodeXbase</h1>\n  <nav aria-label="Main"></nav>\n</header>'),
    true,
  );

  const cssQ = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === 'WEB-LQ-05')!;
  assert.equal(
    evaluateQuestion(cssQ, '.topbar { display: flex; align-items: center; justify-content: space-between }'),
    true,
  );

  const jsQ = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === 'JS-LQ-01')!;
  assert.equal(
    evaluateQuestion(jsQ, 'const boostXp = (base, bonus = 10) => base + bonus'),
    true,
  );
});

test('Multi-language engine tracks languageStats, filters missions, Boss trials, and Adaptive questions', () => {
  const engine = new CodeXbaseEngine(ALL_CURRICULUM_QUESTIONS);
  const userId = 'polyglot_learner';
  const now = Date.UTC(2026, 10, 16, 12, 0, 0);

  let snap = engine.getLearnerSnapshot(userId, undefined, now);
  const byLang = new Map(snap.languageStats.map((s) => [s.language, s]));
  assert.equal(byLang.get('python')?.totalLessons, 16);
  assert.equal(byLang.get('sql')?.totalLessons, 8);
  assert.equal(byLang.get('html_css')?.totalLessons, 8);
  assert.equal(byLang.get('javascript')?.totalLessons, 8);

  assert.equal(engine.getSanitizedMissions('sql').every((q) => q.language === 'sql'), true);
  assert.equal(engine.getSanitizedMissions('html_css').length, 8);
  assert.equal(engine.getSanitizedMissions('javascript').length, 8);

  // Submit 1 SQL lesson and check languageStats updates
  const sqlSubmit = engine.submitLessonOrPractice(
    userId,
    'SQL-LQ-01',
    "SELECT id, voltage FROM conduits WHERE status = 'ACTIVE';",
    now,
  );
  assert.equal(sqlSubmit.passed, true);
  snap = engine.getLearnerSnapshot(userId, undefined, now);
  assert.equal(snap.languageStats.find((s) => s.language === 'sql')?.clearedLessons, 1);

  // Create JavaScript Boss Trial
  const jsBoss = engine.createBossSession(userId, 'storm-core', now + 1000, undefined, 'javascript');
  assert.equal(jsBoss.session.language, 'javascript');
  assert.equal(jsBoss.questions.length, 3);
  assert.equal(jsBoss.questions.every((q) => q.language === 'javascript'), true);

  // Request HTML & CSS adaptive question
  const htmlAdaptive = engine.getNextAdaptiveQuestion(userId, now + 2000, undefined, 'html_css');
  assert.equal(htmlAdaptive.question.language, 'html_css');
  assert.equal(htmlAdaptive.topicMastery.every((t) => t.language === 'html_css'), true);
});

test('Daily Coding Challenge picks a non-Python lesson, awards +75 bonus XP once per 24h, and rotates next UTC day', () => {
  const engine = new CodeXbaseEngine(ALL_CURRICULUM_QUESTIONS);
  const pythonOnlyEngine = new CodeXbaseEngine(MVP_QUESTIONS);
  assert.equal(pythonOnlyEngine.getLearnerSnapshot('py_user').dailyChallenge, null);

  const userId = 'daily_polyglot';
  const day1 = Date.UTC(2026, 10, 17, 10, 0, 0);
  const day2 = day1 + 24 * 60 * 60 * 1000;

  let snap1 = engine.getLearnerSnapshot(userId, undefined, day1);
  assert.ok(snap1.dailyChallenge);
  assert.notEqual(snap1.dailyChallenge.language, 'python');
  assert.equal(snap1.dailyChallenge.completed, false);
  assert.equal(snap1.dailyChallenge.bonusXp, 75);

  const q1 = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === snap1.dailyChallenge!.questionId)!;
  const sub1 = engine.submitLessonOrPractice(userId, q1.id, q1.canonicalAnswer, day1 + 1000);
  assert.equal(sub1.passed, true);
  assert.equal(sub1.dailyChallengeBonusAwarded, 75);

  snap1 = engine.getLearnerSnapshot(userId, undefined, day1 + 1000);
  assert.equal(snap1.dailyChallenge?.completed, true);
  assert.equal(snap1.xp, sub1.xpAwarded + 75);

  // Repeat submission same 24h UTC day must not double-award +75 bonus XP
  const subRepeat = engine.submitLessonOrPractice(userId, q1.id, q1.canonicalAnswer, day1 + 2000);
  assert.equal(subRepeat.passed, true);
  assert.equal(subRepeat.dailyChallengeBonusAwarded, 0);

  // Next 24h UTC day rotates to a different non-Python challenge and resets completed to false
  const snap2 = engine.getLearnerSnapshot(userId, undefined, day2);
  assert.ok(snap2.dailyChallenge);
  assert.notEqual(snap2.dailyChallenge.language, 'python');
  assert.notEqual(snap2.dailyChallenge.questionId, q1.id);
  assert.equal(snap2.dailyChallenge.completed, false);

  const q2 = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === snap2.dailyChallenge!.questionId)!;
  const sub2 = engine.submitLessonOrPractice(userId, q2.id, q2.canonicalAnswer, day2 + 1000);
  assert.equal(sub2.passed, true);
  assert.equal(sub2.dailyChallengeBonusAwarded, 75);
});

test('Gate G0: full 13-invariant verification suite passes cleanly', () => {
  const engine = new CodeXbaseEngine(MVP_QUESTIONS);
  const checks = engine.runGateG0SelfVerification();
  assert.equal(checks.length, 13);
  for (const check of checks) {
    assert.equal(check.passed, true, `Gate G0 check failed: ${check.code} - ${check.title}`);
  }
});

test('Adaptive Engine computes rolling 10-answer levels and skips 3-day cleared questions', () => {
  const engine = new CodeXbaseEngine(MVP_QUESTIONS);
  const userId = 'adaptive_learner';
  const now = 1_700_000_000_000;

  // Submit 4 failing attempts on Variables & Casting -> Level 1 (< 50%)
  engine.submitLessonOrPractice(userId, 'PY-LQ-01', 'wrong()', now);
  engine.submitLessonOrPractice(userId, 'PY-LQ-01', 'wrong()', now + 1000);
  engine.submitLessonOrPractice(userId, 'PY-LQ-01', 'wrong()', now + 2000);
  engine.submitLessonOrPractice(userId, 'PY-LQ-01', 'def calibrate_signal(raw_signal: str) -> int:\n    return int(raw_signal) * 8', now + 3000);

  const rec = engine.getNextAdaptiveQuestion(userId, now + 4000);
  assert.notEqual(rec.question.pool, 'tutorial_boss');
  assert.notEqual(rec.question.pool, 'real_boss');
  assert.notEqual(rec.question.id, 'PY-LQ-01', 'Recently cleared question within 3 days must be skipped');

  const varMastery = rec.topicMastery.find((t) => t.topic === 'Variables & Casting');
  assert.ok(varMastery);
  assert.equal(varMastery.accuracyPct, 25);
  assert.equal(varMastery.level, 1);
});

test('Daily streak increments across consecutive UTC days, avoids double-count same day, and resets after gap', () => {
  const engine = new CodeXbaseEngine(MVP_QUESTIONS);
  const userId = 'streak_tester';
  const day1 = Date.UTC(2026, 10, 10, 12, 0, 0);
  const day1Later = Date.UTC(2026, 10, 10, 18, 0, 0);
  const day2 = Date.UTC(2026, 10, 11, 9, 0, 0);
  const day4 = Date.UTC(2026, 10, 13, 9, 0, 0);

  const r1 = engine.submitLessonOrPractice(userId, 'PY-LQ-01', 'return int(raw_signal) * 8', day1);
  assert.equal(r1.passed, true);
  assert.equal(r1.dailyStreak, 1);
  assert.equal(r1.streakIncreased, true);

  const r2 = engine.submitLessonOrPractice(userId, 'PY-LQ-06', 'def reverse_frequencies(impulses: list[int]) -> list[int]:\n    return impulses[::-1]', day1Later);
  assert.equal(r2.passed, true);
  assert.equal(r2.dailyStreak, 1);
  assert.equal(r2.streakIncreased, false);

  const r3 = engine.submitLessonOrPractice(userId, 'PY-LQ-01', 'return int(raw_signal) * 8', day2);
  assert.equal(r3.passed, true);
  assert.equal(r3.dailyStreak, 2);
  assert.equal(r3.streakIncreased, true);

  const r4 = engine.submitLessonOrPractice(userId, 'PY-LQ-01', 'return int(raw_signal) * 8', day4);
  assert.equal(r4.passed, true);
  assert.equal(r4.dailyStreak, 1);
  assert.equal(r4.streakIncreased, true);
});

test('User profile updates persist username and dailyGoalQuests', () => {
  const engine = new CodeXbaseEngine(MVP_QUESTIONS);
  const updated = engine.updateUserProfile('profile_user', {
    username: 'Avery Chen',
    dailyGoalQuests: 5,
    bio: 'Building Python fundamentals.',
  });
  assert.equal(updated.username, 'Avery Chen');
  assert.equal(updated.dailyGoalQuests, 5);
  assert.equal(updated.bio, 'Building Python fundamentals.');
});

test('Daily Milestone tracks todayCompletedCount toward dailyGoalQuests and awards +100 Bonus XP once per UTC day', () => {
  const engine = new CodeXbaseEngine(MVP_QUESTIONS);
  const userId = 'milestone_tester';
  const day1 = Date.UTC(2026, 10, 16, 10, 0, 0);
  const day2 = Date.UTC(2026, 10, 17, 10, 0, 0);

  // Set daily goal to 2 quests
  engine.updateUserProfile(userId, { dailyGoalQuests: 2 }, day1);

  const q1 = engine.submitLessonOrPractice(userId, 'PY-LQ-01', 'return int(raw_signal) * 8', day1);
  assert.equal(q1.passed, true);
  assert.equal(q1.milestoneBonusAwarded, 0);

  let snap = engine.getLearnerSnapshot(userId, undefined, day1);
  assert.equal(snap.todayCompletedCount, 1);
  assert.equal(snap.dailyMilestoneTarget, 2);
  assert.equal(snap.dailyMilestoneMet, false);
  assert.equal(snap.dailyMilestoneAwarded, false);
  assert.equal(snap.xp, 60);

  // Second completion meets daily milestone (2/2) -> +60 quest XP + 100 bonus XP
  const q2 = engine.submitLessonOrPractice(
    userId,
    'PY-LQ-06',
    'def reverse_frequencies(impulses: list[int]) -> list[int]:\n    return impulses[::-1]',
    day1 + 5000,
  );
  assert.equal(q2.passed, true);
  assert.equal(q2.milestoneBonusAwarded, 100);

  snap = engine.getLearnerSnapshot(userId, undefined, day1 + 5000);
  assert.equal(snap.todayCompletedCount, 2);
  assert.equal(snap.dailyMilestoneMet, true);
  assert.equal(snap.dailyMilestoneAwarded, true);
  assert.equal(snap.dailyMilestoneClaimedDate, '2026-11-16');
  assert.equal(snap.xp, 60 + 60 + 100);
  assert.equal(snap.recentActivity[0]?.kind, 'milestone');

  // Third completion same UTC day must NOT double-award bonus XP
  const q3 = engine.submitLessonOrPractice(userId, 'PY-LQ-01', 'return int(raw_signal) * 8', day1 + 10_000);
  assert.equal(q3.milestoneBonusAwarded, 0);
  snap = engine.getLearnerSnapshot(userId, undefined, day1 + 10_000);
  assert.equal(snap.xp, 60 + 60 + 100 + 15);

  // Next UTC day resets todayCompletedCount and dailyMilestoneAwarded
  const nextDaySnap = engine.getLearnerSnapshot(userId, undefined, day2);
  assert.equal(nextDaySnap.todayCompletedCount, 0);
  assert.equal(nextDaySnap.dailyMilestoneMet, false);
  assert.equal(nextDaySnap.dailyMilestoneAwarded, false);
  assert.equal(nextDaySnap.dailyMilestoneClaimedDate, null);
});

test('LearnerStateSnapshot advances level and nextLevelXpThreshold when XP threshold (250) is reached', () => {
  const engine = new CodeXbaseEngine(MVP_QUESTIONS);
  const userId = 'xp_threshold_tester';
  const now = Date.UTC(2026, 10, 16, 14, 0, 0);

  let snap = engine.getLearnerSnapshot(userId, undefined, now);
  assert.equal(snap.level, 1);
  assert.equal(snap.nextLevelXpThreshold, 250);
  assert.equal(snap.xpToNextLevel, 250);

  // Pass a Boss Trial (+300 XP) -> crosses 250 XP threshold into Level 2
  const { session } = engine.createBossSession(userId, 'storm-core', now);
  const answers: Record<string, string> = {};
  for (const qid of session.questionIds) {
    answers[qid] = MVP_QUESTIONS.find((q) => q.id === qid)!.canonicalAnswer;
  }
  const res = engine.processBossSubmission(session.id, userId, answers, now + 1000);
  assert.equal(res.passed, true);

  snap = engine.getLearnerSnapshot(userId, undefined, now + 1000);
  assert.equal(snap.xp, 300);
  assert.equal(snap.level, 2);
  assert.equal(snap.nextLevelXpThreshold, 500);
  assert.equal(snap.xpToNextLevel, 200);
});

test('Per-language daily streaks track Python, SQL, HTML & CSS, and JS independently across UTC days and resets', () => {
  const engine = new CodeXbaseEngine(ALL_CURRICULUM_QUESTIONS);
  const userId = 'polyglot_streaks';
  const day1 = Date.UTC(2026, 10, 10, 10, 0, 0);
  const day1Later = Date.UTC(2026, 10, 10, 18, 0, 0);
  const day2 = Date.UTC(2026, 10, 11, 10, 0, 0);
  const day4 = Date.UTC(2026, 10, 13, 10, 0, 0);

  // Day 1: complete SQL lesson -> only sql streak becomes 1
  const sql1 = engine.submitLessonOrPractice(
    userId,
    'SQL-LQ-01',
    "SELECT id, voltage FROM conduits WHERE status = 'ACTIVE';",
    day1,
  );
  assert.equal(sql1.passed, true);

  let snap = engine.getLearnerSnapshot(userId, undefined, day1);
  assert.equal(snap.dailyStreak, 1);
  assert.equal(snap.languageStreaks.sql.dailyStreak, 1);
  assert.equal(snap.languageStreaks.sql.lastActiveDate, '2026-11-10');
  assert.equal(snap.languageStreaks.python.dailyStreak, 0);
  assert.equal(snap.languageStreaks.html_css.dailyStreak, 0);
  assert.equal(snap.languageStreaks.javascript.dailyStreak, 0);

  // Day 1 later: complete Python + HTML & CSS -> each becomes 1 without double-counting SQL
  engine.submitLessonOrPractice(userId, 'PY-LQ-01', 'return int(raw_signal) * 8', day1Later);
  engine.submitLessonOrPractice(
    userId,
    'WEB-LQ-01',
    '<header>\n  <h1>CodeXbase</h1>\n  <nav aria-label="Main"></nav>\n</header>',
    day1Later + 1000,
  );
  snap = engine.getLearnerSnapshot(userId, undefined, day1Later + 1000);
  assert.equal(snap.dailyStreak, 1);
  assert.equal(snap.languageStreaks.sql.dailyStreak, 1);
  assert.equal(snap.languageStreaks.python.dailyStreak, 1);
  assert.equal(snap.languageStreaks.html_css.dailyStreak, 1);
  assert.equal(snap.languageStreaks.javascript.dailyStreak, 0);

  // Day 2: complete SQL + JS Boss Trial -> sql becomes 2, javascript becomes 1, python/html_css remain 1
  engine.submitLessonOrPractice(
    userId,
    'SQL-LQ-01',
    "SELECT id, voltage FROM conduits WHERE status = 'ACTIVE';",
    day2,
  );
  const jsBoss = engine.createBossSession(userId, 'storm-core', day2 + 1000, undefined, 'javascript');
  const jsAnswers: Record<string, string> = {};
  for (const qid of jsBoss.session.questionIds) {
    jsAnswers[qid] = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === qid)!.canonicalAnswer;
  }
  const bossRes = engine.processBossSubmission(jsBoss.session.id, userId, jsAnswers, day2 + 2000);
  assert.equal(bossRes.passed, true);

  snap = engine.getLearnerSnapshot(userId, undefined, day2 + 2000);
  assert.equal(snap.dailyStreak, 2);
  assert.equal(snap.languageStreaks.sql.dailyStreak, 2);
  assert.equal(snap.languageStreaks.javascript.dailyStreak, 1);
  assert.equal(snap.languageStreaks.python.dailyStreak, 1);
  assert.equal(snap.languageStreaks.html_css.dailyStreak, 1);
  assert.equal(snap.languageStats.find((s) => s.language === 'sql')?.dailyStreak, 2);
  assert.equal(snap.languageStats.find((s) => s.language === 'javascript')?.dailyStreak, 1);

  // Day 4 (2-day gap): SQL resets to 1 on next completion
  engine.submitLessonOrPractice(
    userId,
    'SQL-LQ-01',
    "SELECT id, voltage FROM conduits WHERE status = 'ACTIVE';",
    day4,
  );
  snap = engine.getLearnerSnapshot(userId, undefined, day4);
  assert.equal(snap.languageStreaks.sql.dailyStreak, 1);
  assert.equal(snap.languageStreaks.sql.lastActiveDate, '2026-11-13');

  // Reset clears all 4 language streaks
  engine.resetUser(userId);
  snap = engine.getLearnerSnapshot(userId, undefined, day4 + 1000);
  assert.equal(snap.languageStreaks.python.dailyStreak, 0);
  assert.equal(snap.languageStreaks.sql.dailyStreak, 0);
  assert.equal(snap.languageStreaks.html_css.dailyStreak, 0);
  assert.equal(snap.languageStreaks.javascript.dailyStreak, 0);
});

test('Entry-level Missions stay basic-first while Adaptive Practice excludes CTF Arena flags', () => {
  const lessonQuestions = ALL_CURRICULUM_QUESTIONS.filter((q) => q.pool === 'lesson');
  assert.equal(lessonQuestions.length, 40);
  assert.equal(
    lessonQuestions.some((q) => q.difficulty === 3),
    false,
    'Hard (Tier 3) challenges belong in CTF Arena, keeping Missions entry-level',
  );
  const tier1Lessons = lessonQuestions.filter((q) => q.difficulty === 1);
  assert.ok(tier1Lessons.length >= 28, 'Majority of Mission quests should be Tier 1 beginner-friendly');

  const engine = new CodeXbaseEngine(ALL_CURRICULUM_QUESTIONS);
  const userId = 'ctf_engine_tester';
  const now = Date.UTC(2026, 10, 18, 12, 0, 0);

  // Adaptive practice must never serve ctf_arena challenges
  const adaptive = engine.getNextAdaptiveQuestion(userId, now);
  assert.notEqual(adaptive.question.pool, 'ctf_arena');
  assert.notEqual(adaptive.question.pool, 'tutorial_boss');
  assert.notEqual(adaptive.question.pool, 'real_boss');

  // Verify CTF Arena engine parity
  const ctfState = engine.getCtfArenaState(userId);
  assert.equal(ctfState.totalFlags, 10);
  assert.equal(ctfState.capturedCount, 0);
  assert.equal(ctfState.flags[0]?.flagToken, undefined);

  const ctf10 = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === 'CTF-10')!;
  const captureRes = engine.submitCtfFlag(userId, 'CTF-10', ctf10.canonicalAnswer, now + 1000);
  assert.equal(captureRes.passed, true);
  assert.equal(captureRes.firstCapture, true);
  assert.equal(captureRes.flagToken, ctf10.flagToken);

  const snap = engine.getLearnerSnapshot(userId, undefined, now + 1000);
  assert.equal(snap.ctfFlagsCaptured, 1);
  assert.deepEqual(snap.capturedFlagIds, ['CTF-10']);

  // Fair-play CTF lockout
  const { session } = engine.createBossSession(userId, 'storm-core', now + 2000);
  const bossAnswers: Record<string, string> = {};
  for (const qid of session.questionIds) {
    bossAnswers[qid] = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === qid)!.canonicalAnswer;
  }
  engine.processBossSubmission(session.id, userId, bossAnswers, now + 3000);
  const lockout = engine.validateAndCastSkill(userId, 'storm-core', 'ctf_arena', 'ctf:CTF-01', 'CTF-01');
  assert.equal(lockout.allowed, false);
  assert.equal(lockout.reason, 'FAIR_PLAY_CTF_LOCKOUT');
});
