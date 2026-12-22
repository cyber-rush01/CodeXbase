import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ALL_CURRICULUM_QUESTIONS } from '../core/curriculumData';
import { RelationalStore } from './relationalStore';

test('RelationalStore creates Users, Topics, Questions, and Progress tables with FK constraints and seeded curriculum', () => {
  const store = new RelationalStore(':memory:');
  try {
    const tables = store.db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC")
      .all() as { name: string }[];
    const tableNames = new Set(tables.map((t) => t.name));

    assert.ok(tableNames.has('users'), 'users table must exist');
    assert.ok(tableNames.has('topics'), 'topics table must exist');
    assert.ok(tableNames.has('questions'), 'questions table must exist');
    assert.ok(tableNames.has('progress'), 'progress table must exist');

    const fkEnabled = store.db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number };
    assert.equal(fkEnabled.foreign_keys, 1, 'foreign keys must be enabled');

    const questionCountRow = store.db.prepare('SELECT COUNT(*) AS cnt FROM questions').get() as {
      cnt: number;
    };
    assert.equal(questionCountRow.cnt, ALL_CURRICULUM_QUESTIONS.length);

    const untaggedRow = store.db
      .prepare(
        'SELECT COUNT(*) AS cnt FROM questions WHERE topic_id IS NULL OR difficulty NOT IN (1, 2, 3)',
      )
      .get() as { cnt: number };
    assert.equal(untaggedRow.cnt, 0, 'Every question must be tagged with topic_id and difficulty 1-3');
  } finally {
    store.close();
  }
});

test('User registration, duplicate rejection, login verification, and session revocation', () => {
  const store = new RelationalStore(':memory:');
  try {
    const reg = store.registerUser({
      email: 'ada@lovelace.dev',
      username: 'Ada Lovelace',
      password: 'AnalyticalEngine99',
      focusRealm: 'Python Storm Realm',
    });

    assert.equal(reg.user.email, 'ada@lovelace.dev');
    assert.equal(reg.user.username, 'Ada Lovelace');
    assert.equal(reg.snapshot.email, 'ada@lovelace.dev');
    assert.equal(reg.snapshot.skillProfile?.evaluatedSkillLevel, 1);

    // Duplicate email rejected
    assert.throws(
      () =>
        store.registerUser({
          email: 'ADA@lovelace.dev',
          username: 'Duplicate',
          password: 'Password123',
        }),
      /already exists/i,
    );

    // Wrong password rejected
    assert.throws(
      () =>
        store.loginUser({
          email: 'ada@lovelace.dev',
          password: 'WrongPassword',
        }),
      /Invalid email or password/i,
    );

    // Valid login succeeds and creates retrievable session
    const login = store.loginUser({
      email: 'ada@lovelace.dev',
      password: 'AnalyticalEngine99',
    });
    const sessionUser = store.getUserBySessionToken(login.sessionToken);
    assert.ok(sessionUser);
    assert.equal(sessionUser.id, reg.user.id);

    // Logout revokes session
    store.revokeSession(login.sessionToken);
    assert.equal(store.getUserBySessionToken(login.sessionToken), null);
  } finally {
    store.close();
  }
});

test('Backend algorithm evaluates progress and dynamically filters questions by skill level on login', () => {
  const store = new RelationalStore(':memory:');
  try {
    const { user } = store.registerUser({
      email: 'adaptive@codexbase.dev',
      username: 'Adaptive Learner',
      password: 'Password123',
    });

    const baseNow = Date.UTC(2026, 4, 15, 12, 0, 0);

    // 1. Simulate repeated struggles on Python 'Variables & Casting' (<50% accuracy)
    store.submitLessonOrPractice(user.id, 'PY-LQ-01', 'wrong_code()', baseNow);
    store.submitLessonOrPractice(user.id, 'PY-LQ-02', 'wrong_code()', baseNow + 1000);

    const lowPerfLogin = store.loginUser({
      email: 'adaptive@codexbase.dev',
      password: 'Password123',
      nowMs: baseNow + 2000,
    });

    assert.equal(lowPerfLogin.snapshot.skillProfile?.evaluatedSkillLevel, 1);
    assert.equal(lowPerfLogin.snapshot.skillProfile?.weakestTopic?.topic, 'Variables & Casting');

    const adaptiveLow = store.getNextAdaptiveQuestion(
      user.id,
      baseNow + 2000,
      undefined,
      'python',
    );
    assert.equal(adaptiveLow.selectedTopic, 'Variables & Casting');
    assert.equal(adaptiveLow.targetLevel, 1);
    assert.equal(adaptiveLow.question.difficulty, 1);

    // 2. Now pass multiple Python questions across topics with high accuracy (>=80%)
    const passingIds = ['PY-LQ-01', 'PY-LQ-02', 'PY-LQ-03', 'PY-LQ-04', 'PY-LQ-05', 'PY-LQ-06', 'PY-LQ-07', 'PY-LQ-08'];
    let t = baseNow + 10_000;
    for (const qid of passingIds) {
      const q = ALL_CURRICULUM_QUESTIONS.find((item) => item.id === qid)!;
      const res = store.submitLessonOrPractice(user.id, qid, q.canonicalAnswer, t);
      assert.equal(res.passed, true, `Expected ${qid} canonicalAnswer to pass`);
      t += 1000;
    }

    const highPerfLogin = store.loginUser({
      email: 'adaptive@codexbase.dev',
      password: 'Password123',
      nowMs: t + 1000,
    });

    // Overall accuracy 8/10 = 80% -> Tier 3 Advanced
    assert.equal(highPerfLogin.snapshot.skillProfile?.evaluatedSkillLevel, 3);
    assert.equal(highPerfLogin.snapshot.skillProfile?.overallAccuracyPct, 80);

    // Filtered queue must skip questions cleared within the 3-day window
    const passedSet = new Set(passingIds);
    const queuedIds = (highPerfLogin.snapshot.personalizedQueue || []).map((item) => item.question.id);
    assert.ok(queuedIds.length > 0, 'Personalized queue should return matched questions');
    for (const qid of queuedIds) {
      assert.equal(passedSet.has(qid), false, `Recently cleared ${qid} should be skipped within 3 days`);
    }

    // Topic with 100% accuracy (Conditionals, PY-LQ-03 & PY-LQ-04) should be evaluated at Level 3
    const conditionals = highPerfLogin.snapshot.topicMastery.find(
      (m) => m.language === 'python' && m.topic === 'Conditionals',
    );
    assert.ok(conditionals);
    assert.equal(conditionals.level, 3);
    assert.equal(conditionals.accuracyPct, 100);
  } finally {
    store.close();
  }
});

test('SQLite database persists Users, Progress, XP, Streaks, and Relics across store restarts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codexbase-db-test-'));
  const dbFile = path.join(tmpDir, 'test.sqlite');

  try {
    const store1 = new RelationalStore(dbFile);
    const reg = store1.registerUser({
      email: 'persist@codexbase.dev',
      username: 'Persistent Coder',
      password: 'PersistPassword1',
    });

    const sqlQ = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === 'SQL-LQ-01')!;
    const submitRes = store1.submitLessonOrPractice(
      reg.user.id,
      sqlQ.id,
      sqlQ.canonicalAnswer,
      Date.UTC(2026, 4, 15, 10, 0, 0),
    );
    assert.equal(submitRes.passed, true);

    // Also pass a Boss Trial
    const boss = store1.createBossSession(reg.user.id, 'storm-core', Date.UTC(2026, 4, 15, 10, 5, 0), 'python');
    const bossAnswers: Record<string, string> = {};
    for (const qid of boss.session.questionIds) {
      bossAnswers[qid] = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === qid)!.canonicalAnswer;
    }
    const bossVerdict = store1.processBossSubmission(
      boss.session.id,
      reg.user.id,
      bossAnswers,
      Date.UTC(2026, 4, 15, 10, 10, 0),
    );
    assert.equal(bossVerdict.passed, true);
    store1.close();

    // Re-open database in a fresh RelationalStore instance
    const store2 = new RelationalStore(dbFile);
    const login2 = store2.loginUser({
      email: 'persist@codexbase.dev',
      password: 'PersistPassword1',
      nowMs: Date.UTC(2026, 4, 15, 11, 0, 0),
    });

    assert.equal(login2.snapshot.username, 'Persistent Coder');
    assert.ok(login2.snapshot.xp >= 360, 'XP from quest + boss must persist');
    assert.ok(login2.snapshot.clearedQuestionIds.includes('SQL-LQ-01'));
    assert.equal(login2.snapshot.unlockedRelics.length, 1);
    assert.equal(login2.snapshot.unlockedRelics[0].slug, 'storm-core');
    assert.equal(login2.snapshot.languageStreaks.sql.dailyStreak, 1);
    store2.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CTF Arena serves 10 progressive hard-level flags, blocks token leakage and Relic hints, and persists captures', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codexbase-ctf-test-'));
  const dbFile = path.join(tmpDir, 'ctf.sqlite');

  try {
    const store1 = new RelationalStore(dbFile);
    const { user } = store1.registerUser({
      email: 'ctf-hunter@codexbase.dev',
      username: 'Flag Hunter',
      password: 'CtfPassword2026!',
    });

    const initialState = store1.getCtfArenaState(user.id);
    assert.equal(initialState.totalFlags, 10);
    assert.equal(initialState.capturedCount, 0);
    assert.equal(initialState.basicsClearedCount, 0);
    assert.ok(initialState.basicsTotalCount >= 40);
    assert.deepEqual(
      initialState.flags.map((f) => f.flagNumber),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    );

    for (const f of initialState.flags) {
      assert.equal(f.captured, false);
      assert.equal(f.flagToken, undefined, 'Un-captured flag must never expose flagToken');
      assert.ok(f.question.difficulty === 2 || f.question.difficulty === 3);
      assert.equal((f.question as unknown as Record<string, unknown>).canonicalAnswer, undefined);
      assert.equal((f.question as unknown as Record<string, unknown>).fullSolution, undefined);
    }

    // Grant a Relic first and verify Fair-Play CTF lockout
    const now = Date.UTC(2026, 4, 20, 12, 0, 0);
    const boss = store1.createBossSession(user.id, 'storm-core', now, 'python');
    const bossAnswers: Record<string, string> = {};
    for (const qid of boss.session.questionIds) {
      bossAnswers[qid] = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === qid)!.canonicalAnswer;
    }
    store1.processBossSubmission(boss.session.id, user.id, bossAnswers, now + 1000);

    const skillAttempt = store1.validateAndCastSkill(
      user.id,
      'storm-core',
      'ctf_arena',
      'ctf:CTF-01',
      'CTF-01',
    );
    assert.equal(skillAttempt.allowed, false);
    assert.equal(skillAttempt.reason, 'FAIR_PLAY_CTF_LOCKOUT');

    // Wrong CTF submission keeps flag locked
    const failedCtf = store1.submitCtfFlag(user.id, 'CTF-01', 'return []', now + 2000);
    assert.equal(failedCtf.passed, false);
    assert.equal(failedCtf.flagToken, undefined);

    // Correct CTF-01 submission reveals token and awards difficulty * 75 XP
    const ctf01 = ALL_CURRICULUM_QUESTIONS.find((q) => q.id === 'CTF-01')!;
    const passedCtf = store1.submitCtfFlag(user.id, 'CTF-01', ctf01.canonicalAnswer, now + 3000);
    assert.equal(passedCtf.passed, true);
    assert.equal(passedCtf.firstCapture, true);
    assert.equal(passedCtf.xpAwarded, ctf01.difficulty * 75);
    assert.equal(passedCtf.flagToken, ctf01.flagToken);

    // Repeat submission awards 25 XP without marking firstCapture again
    const repeatCtf = store1.submitCtfFlag(user.id, 'CTF-01', ctf01.canonicalAnswer, now + 4000);
    assert.equal(repeatCtf.passed, true);
    assert.equal(repeatCtf.firstCapture, false);
    assert.equal(repeatCtf.xpAwarded, 25);

    const snap1 = store1.getLearnerSnapshot(user.id, now + 4000);
    assert.equal(snap1.ctfFlagsCaptured, 1);
    assert.equal(snap1.ctfTotalFlags, 10);
    assert.deepEqual(snap1.capturedFlagIds, ['CTF-01']);
    assert.equal(snap1.recentActivity[0]?.kind, 'ctf');
    store1.close();

    // Reopen DB and verify CTF capture persistence
    const store2 = new RelationalStore(dbFile);
    const state2 = store2.getCtfArenaState(user.id);
    assert.equal(state2.capturedCount, 1);
    assert.equal(state2.flags[0]?.captured, true);
    assert.equal(state2.flags[0]?.flagToken, ctf01.flagToken);
    assert.equal(state2.flags[1]?.flagToken, undefined);

    const leaderboard = store2.getCtfLeaderboard(user.id);
    assert.equal(leaderboard.totalFlags, 10);
    assert.equal(leaderboard.leader?.username, 'Aria Chen');
    assert.equal(leaderboard.leader?.flagsCaptured, 7);
    assert.equal(leaderboard.leader?.rank, 1);
    const me = leaderboard.entries.find((e) => e.isCurrentUser);
    assert.ok(me);
    assert.equal(me.flagsCaptured, 1);
    assert.equal((me as unknown as Record<string, unknown>).email, undefined, 'Leaderboard must not expose email');

    const topChallengers = store2.getGlobalTopChallengers(user.id, 5);
    assert.equal(topChallengers.topChallengers.length, 5);
    assert.equal(topChallengers.topChallengers[0]?.username, 'Aria Chen');
    assert.equal(topChallengers.topChallengers[0]?.xp, 1420);
    assert.ok(
      topChallengers.topChallengers.every((entry, idx, arr) =>
        idx === 0 ? true : arr[idx - 1].xp >= entry.xp,
      ),
      'Global Top Challengers must be sorted by XP descending',
    );
    assert.equal(
      (topChallengers.topChallengers[0] as unknown as Record<string, unknown>).email,
      undefined,
      'Top Challengers must not expose email',
    );
    store2.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('RelationalStore migrates legacy SQLite schema lacking ctf_arena and ctf activity cleanly', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codexbase-migrate-test-'));
  const dbFile = path.join(tmpDir, 'legacy.sqlite');

  try {
    const legacyDb = new DatabaseSync(dbFile);
    legacyDb.exec(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        username TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        focus_realm TEXT NOT NULL DEFAULT 'Full-Stack 4-Language Track',
        bio TEXT NOT NULL DEFAULT 'Bio',
        daily_goal_quests INTEGER NOT NULL DEFAULT 3,
        xp INTEGER NOT NULL DEFAULT 0,
        daily_streak INTEGER NOT NULL DEFAULT 0,
        last_active_date TEXT,
        today_date TEXT,
        today_completed_count INTEGER NOT NULL DEFAULT 0,
        boss_passes_count INTEGER NOT NULL DEFAULT 0,
        daily_milestone_claimed_date TEXT,
        daily_challenge_claimed_date TEXT,
        language_streaks_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE topics (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        language TEXT NOT NULL CHECK(language IN ('python', 'sql', 'html_css', 'javascript')),
        name TEXT NOT NULL,
        description TEXT NOT NULL
      );
      CREATE TABLE questions (
        id TEXT PRIMARY KEY,
        topic_id TEXT NOT NULL REFERENCES topics(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        language TEXT NOT NULL CHECK(language IN ('python', 'sql', 'html_css', 'javascript')),
        pool TEXT NOT NULL CHECK(pool IN ('lesson', 'tutorial_boss', 'real_boss', 'adaptive_practice')),
        mission_number INTEGER,
        mission_title TEXT,
        title TEXT NOT NULL,
        difficulty INTEGER NOT NULL CHECK(difficulty IN (1, 2, 3)),
        question_type TEXT NOT NULL CHECK(question_type IN ('fill_in', 'algorithmic')),
        prompt TEXT NOT NULL,
        starter_code TEXT NOT NULL,
        sample_case TEXT NOT NULL,
        editorial TEXT NOT NULL,
        canonical_answer TEXT NOT NULL,
        accepted_variants_json TEXT NOT NULL,
        full_solution TEXT NOT NULL,
        tap_chips_json TEXT
      );
      CREATE TABLE user_activity (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        kind TEXT NOT NULL CHECK(kind IN ('mission', 'boss', 'adaptive', 'milestone')),
        passed INTEGER NOT NULL CHECK(passed IN (0, 1)),
        timestamp_ms INTEGER NOT NULL
      );
    `);
    legacyDb.close();

    const upgraded = new RelationalStore(dbFile);
    const fkCheck = upgraded.db.prepare('PRAGMA foreign_key_check').all();
    assert.equal(fkCheck.length, 0, 'Migrated schema must have zero foreign key violations');

    const ctfCount = upgraded.db
      .prepare("SELECT COUNT(*) AS cnt FROM questions WHERE pool = 'ctf_arena'")
      .get() as { cnt: number };
    assert.equal(ctfCount.cnt, 10, 'Legacy DB should be upgraded and seeded with 10 CTF Arena flags');
    upgraded.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Featured Relic selection enforces unlocked ownership, persists in SQLite across restarts, and clears on reset', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codexbase-featured-test-'));
  const dbFile = path.join(tmpDir, 'test.sqlite');
  try {
    const store = new RelationalStore(dbFile);
    const reg = store.registerUser({
      email: 'featured-tester@codexbase.dev',
      username: 'RelicHolder',
      password: 'StrongPassword9!',
    });

    assert.equal(reg.snapshot.featuredRelicSlug, null);

    // Locked relic cannot be featured
    assert.throws(
      () => store.setFeaturedRelic(reg.user.id, 'storm-core'),
      /Unlock Storm Core/,
    );

    // Unlock Storm Core via Tutorial Boss
    const boss = store.createBossSession(reg.user.id, 'storm-core', Date.now(), 'python');
    const answers: Record<string, string> = {};
    for (const q of boss.questions) {
      const fullQ = ALL_CURRICULUM_QUESTIONS.find((item) => item.id === q.id)!;
      answers[q.id] = fullQ.fullSolution;
    }
    const verdict = store.processBossSubmission(boss.session.id, reg.user.id, answers, Date.now() + 1000);
    assert.equal(verdict.passed, true);

    const updated = store.setFeaturedRelic(reg.user.id, 'storm-core');
    assert.equal(updated.featuredRelicSlug, 'storm-core');
    store.close();

    // Reopen SQLite file to verify persistence
    const reopened = new RelationalStore(dbFile);
    const reloaded = reopened.getLearnerSnapshot(reg.user.id);
    assert.equal(reloaded.featuredRelicSlug, 'storm-core');

    // Clear selection and verify
    const cleared = reopened.setFeaturedRelic(reg.user.id, null);
    assert.equal(cleared.featuredRelicSlug, null);

    // Re-set then resetUser should also clear featured_relic_slug
    reopened.setFeaturedRelic(reg.user.id, 'storm-core');
    reopened.resetUser(reg.user.id);
    const afterReset = reopened.getLearnerSnapshot(reg.user.id);
    assert.equal(afterReset.featuredRelicSlug, null);
    reopened.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Python practice snippets persist across restarts, enforce user ownership, and reset cleanly', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codexbase-python-snippets-'));
  const dbFile = path.join(tmpDir, 'snippets.sqlite');

  try {
    const store1 = new RelationalStore(dbFile);
    const alice = store1.registerUser({
      email: 'alice-py@codexbase.dev',
      username: 'Alice Py',
      password: 'Password2026!',
    }).user;
    const bob = store1.registerUser({
      email: 'bob-py@codexbase.dev',
      username: 'Bob Py',
      password: 'Password2026!',
    }).user;

    const saved = store1.savePythonSnippet(
      alice.id,
      {
        title: 'Two Sum Warmup',
        code: 'print([1, 2, 3])',
        stdinText: '5',
      },
      Date.UTC(2026, 4, 21, 10, 0, 0),
    );
    assert.equal(saved.title, 'Two Sum Warmup');
    assert.equal(store1.listPythonSnippets(alice.id).length, 1);

    assert.throws(() => {
      store1.deletePythonSnippet(bob.id, saved.id);
    }, /PERMISSION_DENIED/);

    const updated = store1.savePythonSnippet(
      alice.id,
      {
        id: saved.id,
        title: 'Two Sum v2',
        code: 'print([2, 4, 6])',
        stdinText: '10',
      },
      Date.UTC(2026, 4, 21, 10, 5, 0),
    );
    assert.equal(updated.id, saved.id);
    assert.equal(updated.title, 'Two Sum v2');
    store1.close();

    const store2 = new RelationalStore(dbFile);
    const persisted = store2.listPythonSnippets(alice.id);
    assert.equal(persisted.length, 1);
    assert.equal(persisted[0]?.title, 'Two Sum v2');
    assert.equal(persisted[0]?.code, 'print([2, 4, 6])');
    assert.equal(persisted[0]?.stdinText, '10');

    assert.equal(store2.deletePythonSnippet(alice.id, saved.id), true);
    assert.equal(store2.listPythonSnippets(alice.id).length, 0);
    store2.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Admin panel first-run passcode claim, subsequent verification, and env passcode override work securely', () => {
  const store = new RelationalStore(':memory:');
  try {
    const adminCandidate = store.registerUser({
      email: 'admin1@codexbase.dev',
      username: 'Admin One',
      password: 'Password2026!',
    }).user;
    const learner = store.registerUser({
      email: 'learner1@codexbase.dev',
      username: 'Learner One',
      password: 'Password2026!',
    }).user;

    assert.equal(adminCandidate.role, 'learner');
    const initialStatus = store.getAdminStatus(adminCandidate.id);
    assert.equal(initialStatus.isAdmin, false);
    assert.equal(initialStatus.adminClaimed, false);

    // First-run setup claims admin with chosen passcode
    const claimed = store.claimAdminAccess(adminCandidate.id, 'MasterKey2026!');
    assert.equal(claimed.status.isAdmin, true);
    assert.equal(claimed.status.adminClaimed, true);
    assert.equal(claimed.user.role, 'admin');

    // Second user cannot claim with wrong passcode
    assert.throws(
      () => store.claimAdminAccess(learner.id, 'WrongPasscode!'),
      /INVALID_PASSCODE/,
    );

    // Second user CAN unlock with the claimed passcode
    const unlocked = store.claimAdminAccess(learner.id, 'MasterKey2026!');
    assert.equal(unlocked.status.isAdmin, true);
    assert.equal(unlocked.user.role, 'admin');

    // Environment passcode overrides DB passcode when configured
    const third = store.registerUser({
      email: 'third@codexbase.dev',
      username: 'Third User',
      password: 'Password2026!',
    }).user;
    assert.throws(
      () => store.claimAdminAccess(third.id, 'MasterKey2026!', 'EnvSecret999'),
      /INVALID_PASSCODE/,
    );
    const envUnlocked = store.claimAdminAccess(third.id, 'EnvSecret999', 'EnvSecret999');
    assert.equal(envUnlocked.status.usesEnvPasscode, true);
    assert.equal(envUnlocked.user.role, 'admin');
  } finally {
    store.close();
  }
});

test('Admin panel manages users, activities, relics, snippets, and persists custom/edited questions across restarts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codexbase-admin-'));
  const dbFile = path.join(tmpDir, 'admin.sqlite');

  try {
    const store1 = new RelationalStore(dbFile);
    const admin = store1.registerUser({
      email: 'lead-admin@codexbase.dev',
      username: 'Lead Admin',
      password: 'Password2026!',
    }).user;
    const student = store1.registerUser({
      email: 'student-a@codexbase.dev',
      username: 'Student Alpha',
      password: 'Password2026!',
    }).user;

    store1.claimAdminAccess(admin.id, 'VaultPass2026!');

    // Student creates activity + python snippet
    const nowMs = Date.UTC(2026, 4, 22, 14, 0, 0);
    store1.submitLessonOrPractice(student.id, 'PY-LQ-01', 'int(raw_signal) * 8', nowMs);
    const snippet = store1.savePythonSnippet(
      student.id,
      { title: 'Admin Test Snippet', code: 'print(123)', stdinText: '' },
      nowMs,
    );

    // Overview KPIs and activities feed
    const overview = store1.getAdminOverview(nowMs);
    assert.ok(overview.totalUsers >= 2);
    assert.ok(overview.totalActivities >= 1);
    assert.equal(overview.totalSnippets, 1);

    const activities = store1.listAdminActivities({ search: 'Student Alpha', kind: 'mission' });
    assert.equal(activities.length, 1);
    assert.equal(activities[0]?.passed, true);

    // Update student XP/role and grant a relic
    const updatedDetail = store1.updateAdminUser(
      admin.id,
      student.id,
      { xp: 900, dailyStreak: 5, focusRealm: 'Python Track' },
      nowMs,
    );
    assert.equal(updatedDetail.user.xp, 900);
    assert.equal(updatedDetail.user.dailyStreak, 5);

    const grantedRelic = store1.toggleAdminUserRelic(
      admin.id,
      student.id,
      'storm-core',
      true,
      nowMs,
    );
    assert.equal(grantedRelic.unlockedRelics.length, 1);

    // Admin cannot delete themselves or demote the sole admin
    assert.throws(() => store1.deleteAdminUser(admin.id, admin.id), /cannot delete your own/i);
    assert.throws(
      () => store1.updateAdminUser(admin.id, admin.id, { role: 'learner' }),
      /only remaining admin/i,
    );

    // Create a custom question and edit a built-in question
    const createdQ = store1.upsertAdminQuestion(admin.id, {
      id: 'CUSTOM-PY-99',
      language: 'python',
      pool: 'lesson',
      topic: 'Custom Admin Topic',
      title: 'Multiply by Ten',
      difficulty: 1,
      questionType: 'fill_in',
      missionNumber: 9,
      missionTitle: 'Unit 9: Custom Drills',
      prompt: 'Return n multiplied by 10.',
      starterCode: 'def times_ten(n):\n    return ___',
      sampleCase: 'times_ten(3) -> 30',
      editorial: 'Multiply n * 10.',
      canonicalAnswer: 'n * 10',
      acceptedVariants: ['10 * n'],
      fullSolution: 'def times_ten(n):\n    return n * 10',
    });
    assert.equal(createdQ.id, 'CUSTOM-PY-99');

    store1.upsertAdminQuestion(admin.id, {
      id: 'PY-LQ-01',
      language: 'python',
      pool: 'lesson',
      topic: 'Variables & Casting',
      title: 'Edited Lesson Title',
      difficulty: 1,
      questionType: 'fill_in',
      missionNumber: 1,
      missionTitle: 'Unit 1: Variables & Types',
      prompt: 'Convert raw_age string into an integer.',
      starterCode: 'age = ___',
      sampleCase: 'raw_age="42" -> 42',
      editorial: 'Call int(raw_age).',
      canonicalAnswer: 'int(raw_age)',
      acceptedVariants: [],
      fullSolution: 'age = int(raw_age)',
    });

    // Delete snippet and activity
    assert.equal(store1.deleteAdminSnippet(admin.id, snippet.id, nowMs), true);
    assert.equal(store1.deleteAdminActivity(admin.id, activities[0]!.id, nowMs), true);

    const bundle = store1.exportAdminDataBundle(admin.id, nowMs);
    assert.ok(bundle.auditLogs.length >= 4);

    store1.close();

    // Restart store and verify admin edits & custom question persist without being overwritten
    const store2 = new RelationalStore(dbFile);
    const customReloaded = store2.listAdminQuestions({ search: 'CUSTOM-PY-99' });
    assert.equal(customReloaded.length, 1);
    const editedReloaded = store2.listAdminQuestions({ search: 'PY-LQ-01' });
    assert.equal(editedReloaded[0]?.title, 'Edited Lesson Title');

    // Reset and delete student cleanly
    const resetDetail = store2.resetAdminUserProgress(admin.id, student.id);
    assert.equal(resetDetail.user.xp, 0);
    assert.equal(resetDetail.unlockedRelics.length, 0);

    assert.equal(store2.deleteAdminUser(admin.id, student.id), true);
    assert.equal(store2.deleteAdminQuestion(admin.id, 'CUSTOM-PY-99'), true);
    store2.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Failed admin unlock attempts are audited, passcode rotation invalidates old passcodes, and demotion revokes sessions', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codexbase-admin-sec-'));
  const dbFile = path.join(tmpDir, 'store.sqlite');

  try {
    const store = new RelationalStore(dbFile);
    const { user: primaryAdmin } = store.registerUser({
      email: 'owner@codexbase.dev',
      username: 'Owner Admin',
      password: 'password123',
    });
    const { user: secondUser, sessionToken: secondToken } = store.registerUser({
      email: 'guest@codexbase.dev',
      username: 'Guest User',
      password: 'password123',
    });

    // Claim initial admin
    store.claimAdminAccess(primaryAdmin.id, 'initial-secret-1', undefined, 1000);

    // Failed unlock attempt is recorded in audit log even though transaction throws
    assert.throws(
      () => store.claimAdminAccess(secondUser.id, 'wrong-guess-999', undefined, 2000),
      /INVALID_PASSCODE/,
    );
    const failedLogs = store.listAdminAuditLogs(20);
    assert.equal(
      failedLogs.some((entry) => entry.action === 'ADMIN_UNLOCK_FAILED'),
      true,
    );

    // Rotate passcode -> old passcode stops working, new passcode works
    store.rotateAdminPasscode(primaryAdmin.id, 'initial-secret-1', 'rotated-secret-2', undefined, 3000);
    assert.throws(
      () => store.claimAdminAccess(secondUser.id, 'initial-secret-1', undefined, 4000),
      /INVALID_PASSCODE/,
    );
    const unlocked = store.claimAdminAccess(secondUser.id, 'rotated-secret-2', undefined, 5000);
    assert.equal(unlocked.user.role, 'admin');

    // Demoting second admin revokes their active session immediately
    assert.ok(store.getUserBySessionToken(secondToken));
    store.updateAdminUser(primaryAdmin.id, secondUser.id, { role: 'learner' }, 6000);
    assert.equal(store.getUserBySessionToken(secondToken), null);

    store.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Standalone /admin portal setup and login isolate admin accounts from student accounts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codexbase-admin-portal-'));
  const dbFile = path.join(tmpDir, 'store.sqlite');

  try {
    const store = new RelationalStore(dbFile);
    store.registerUser({
      email: 'student@codexbase.dev',
      username: 'Normal Student',
      password: 'studentPassword1',
    });

    assert.equal(store.getAdminPortalState('EnvSecret#2026').needsSetup, true);

    // Rejects wrong env passcode during setup
    assert.throws(
      () =>
        store.setupFirstAdminAccount(
          {
            email: 'boss@codexbase.dev',
            username: 'Owner',
            password: 'AdminPassword!9',
            passcode: 'wrong-pass',
          },
          'EnvSecret#2026',
        ),
      /INVALID_PASSCODE/,
    );

    // Rejects reusing a student email for admin setup
    assert.throws(
      () =>
        store.setupFirstAdminAccount(
          {
            email: 'student@codexbase.dev',
            username: 'Owner',
            password: 'AdminPassword!9',
            passcode: 'EnvSecret#2026',
          },
          'EnvSecret#2026',
        ),
      /student account/i,
    );

    // Valid one-time setup creates dedicated admin account
    const created = store.setupFirstAdminAccount(
      {
        email: 'boss@codexbase.dev',
        username: 'Workspace Owner',
        password: 'AdminPassword!9',
        passcode: 'EnvSecret#2026',
      },
      'EnvSecret#2026',
      1000,
    );
    assert.equal(created.user.role, 'admin');
    assert.equal(store.getAdminPortalState('EnvSecret#2026').needsSetup, false);

    // Setup is permanently locked after first admin exists
    assert.throws(
      () =>
        store.setupFirstAdminAccount(
          {
            email: 'second@codexbase.dev',
            username: 'Second',
            password: 'AdminPassword!9',
            passcode: 'EnvSecret#2026',
          },
          'EnvSecret#2026',
        ),
      /SETUP_LOCKED/,
    );

    // Student account cannot sign in to /admin portal even with valid student password
    assert.throws(
      () =>
        store.loginAdminAccount(
          { email: 'student@codexbase.dev', password: 'studentPassword1' },
          2000,
        ),
      /INVALID_ADMIN_CREDENTIALS/,
    );
    assert.equal(
      store.listAdminAuditLogs(10).some((e) => e.action === 'ADMIN_LOGIN_FAILED'),
      true,
    );

    // Dedicated admin account logs in cleanly
    const adminLogin = store.loginAdminAccount(
      { email: 'boss@codexbase.dev', password: 'AdminPassword!9' },
      3000,
    );
    assert.equal(adminLogin.user.role, 'admin');
    assert.ok(store.getUserBySessionToken(adminLogin.sessionToken, 3000));

    store.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('User profile avatar persists valid local PNG data URLs across restarts, rejects unsafe payloads, and clears cleanly', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codexbase-avatar-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  try {
    let store = new RelationalStore(dbPath, ALL_CURRICULUM_QUESTIONS);
    const { user } = store.registerUser({
      email: 'avatar@codexbase.dev',
      username: 'Avatar Tester',
      password: 'Password123!',
    });

    assert.equal(store.getLearnerSnapshot(user.id).avatarUrl, null);

    // Reject unsafe SVG data URL
    assert.throws(
      () =>
        store.updateUserProfile(user.id, {
          avatarUrl: `data:image/svg+xml;base64,${Buffer.from('<svg onload=alert(1)></svg>').toString('base64')}`,
        }),
      /Only PNG, JPG, and WebP/,
    );

    // Save valid PNG data URL
    const saved = store.updateUserProfile(user.id, { avatarUrl: tinyPng });
    assert.equal(saved.avatarUrl, tinyPng);

    // Reopen SQLite store to verify persistence across restarts
    store.close();
    store = new RelationalStore(dbPath, ALL_CURRICULUM_QUESTIONS);
    assert.equal(store.getLearnerSnapshot(user.id).avatarUrl, tinyPng);

    // Unrelated profile edit preserves avatar
    const renamed = store.updateUserProfile(user.id, { username: 'Avatar Updated' });
    assert.equal(renamed.username, 'Avatar Updated');
    assert.equal(renamed.avatarUrl, tinyPng);

    // Clear avatar explicitly
    const cleared = store.updateUserProfile(user.id, { avatarUrl: null });
    assert.equal(cleared.avatarUrl, null);

    store.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
