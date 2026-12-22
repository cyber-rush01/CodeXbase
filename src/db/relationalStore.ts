import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  normalizeActivityFilters,
  validateAdminPasscode,
  validateAdminQuestionInput,
  validateAdminUserUpdate,
} from '../core/adminValidation';
import { buildCtfLeaderboard } from '../core/ctfLeaderboard';
import { ALL_CURRICULUM_QUESTIONS, LANGUAGE_TRACKS, MVP_RELICS } from '../core/curriculumData';
import { resolveFeaturedRelicState, validateFeaturedRelicSelection } from '../core/featuredRelic';
import { evaluateQuestion, extractFirstSolutionLine } from '../core/grader';
import { validateAvatarDataUrl } from '../core/profileAvatar';
import { computeRankTitle } from '../core/rankProgression';
import { validateSnippetInput, type PythonPracticeSnippet } from '../core/pythonPractice';
import { buildGlobalTopChallengers } from '../core/topChallengers';
import type {
  AdminActivityRecord,
  AdminAuditEntry,
  AdminExportBundle,
  AdminOverviewStats,
  AdminQuestionSummary,
  AdminSnippetRecord,
  AdminStatusResponse,
  AdminUserDetail,
  AdminUserSummary,
  AuthUser,
  BossSessionRecord,
  BossSessionStatus,
  ContextType,
  CtfFlagChallengeView,
  CtfLeaderboardResponse,
  DailyCodingChallengeState,
  DifficultyTier,
  GlobalTopChallengersResponse,
  LanguageProgressStat,
  LanguageSlug,
  LanguageStreakInfo,
  LearnerActivityItem,
  LearnerStateSnapshot,
  PersonalizedQuestionRecommendation,
  ProgressEntry,
  QuestionPool,
  QuestionRecord,
  QuestionType,
  RelicAuditEntry,
  SanitizedQuestion,
  TopicMastery,
  UnlockedRelic,
  UserRole,
  UserSkillProfile,
} from '../core/types';

const BOSS_SESSION_TTL_MS = 30 * 60 * 1000;
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DAILY_MILESTONE_BONUS_XP = 100;
const DAILY_CHALLENGE_BONUS_XP = 75;
const SERVER_HMAC_SECRET =
  process.env.CODEXBASE_HMAC_SECRET || 'codexbase-storm-realm-gate-g0-secret';

function createTopicId(language: LanguageSlug, topicName: string): string {
  const slug = topicName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${language}::${slug}`;
}

function createEmptyLanguageStreaks(): Record<LanguageSlug, LanguageStreakInfo> {
  return {
    python: { dailyStreak: 0, lastActiveDate: null },
    sql: { dailyStreak: 0, lastActiveDate: null },
    html_css: { dailyStreak: 0, lastActiveDate: null },
    javascript: { dailyStreak: 0, lastActiveDate: null },
  };
}

function hashPassword(password: string, saltHex?: string): string {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const candidateHex = crypto.scryptSync(password, salt, 64).toString('hex');
  const a = Buffer.from(originalHex, 'hex');
  const b = Buffer.from(candidateHex, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(`${token}:${SERVER_HMAC_SECRET}`).digest('hex');
}

export function sanitizeQuestionForClient(q: QuestionRecord): SanitizedQuestion {
  return {
    id: q.id,
    language: q.language,
    pool: q.pool,
    missionNumber: q.missionNumber,
    missionTitle: q.missionTitle,
    flagNumber: q.flagNumber,
    title: q.title,
    topic: q.topic,
    difficulty: q.difficulty,
    questionType: q.questionType,
    prompt: q.prompt,
    starterCode: q.starterCode,
    sampleCase: q.sampleCase,
    tapChips: q.tapChips,
  };
}

interface DbUserRow {
  id: string;
  email: string;
  username: string;
  password_hash: string;
  role?: UserRole;
  focus_realm: string;
  bio: string;
  daily_goal_quests: number;
  xp: number;
  daily_streak: number;
  last_active_date: string | null;
  today_date: string | null;
  today_completed_count: number;
  boss_passes_count: number;
  daily_milestone_claimed_date: string | null;
  daily_challenge_claimed_date: string | null;
  language_streaks_json: string;
  featured_relic_slug?: string | null;
  avatar_data_url?: string | null;
  created_at: string;
}

interface DbQuestionRow {
  id: string;
  topic_id: string;
  topic_name: string;
  language: LanguageSlug;
  pool: QuestionPool;
  mission_number: number | null;
  mission_title: string | null;
  flag_number: number | null;
  flag_token: string | null;
  title: string;
  difficulty: DifficultyTier;
  question_type: QuestionType;
  prompt: string;
  starter_code: string;
  sample_case: string;
  editorial: string;
  canonical_answer: string;
  accepted_variants_json: string;
  full_solution: string;
  tap_chips_json: string | null;
}

export class RelationalStore {
  public readonly db: DatabaseSync;

  constructor(
    dbPath: string = path.resolve(process.cwd(), '.data/codexbase.sqlite'),
    questions: QuestionRecord[] = ALL_CURRICULUM_QUESTIONS,
  ) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    if (dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.initializeSchema();
    this.seedCurriculum(questions);
    this.removeLegacyDemoUser();
    this.seedLeaderboardRivals();
  }

  public close() {
    this.db.close();
  }

  private withTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  private initializeSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        username TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'learner' CHECK(role IN ('learner', 'admin')),
        focus_realm TEXT NOT NULL DEFAULT 'Full-Stack 4-Language Track',
        bio TEXT NOT NULL DEFAULT 'Mastering Python, SQL, HTML & CSS, and JS across adaptive quests and Relic Trials.',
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
        featured_relic_slug TEXT DEFAULT NULL,
        avatar_data_url TEXT DEFAULT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS topics (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        language TEXT NOT NULL CHECK(language IN ('python', 'sql', 'html_css', 'javascript')),
        name TEXT NOT NULL,
        description TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY,
        topic_id TEXT NOT NULL REFERENCES topics(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        language TEXT NOT NULL CHECK(language IN ('python', 'sql', 'html_css', 'javascript')),
        pool TEXT NOT NULL CHECK(pool IN ('lesson', 'tutorial_boss', 'real_boss', 'adaptive_practice', 'ctf_arena')),
        mission_number INTEGER,
        mission_title TEXT,
        flag_number INTEGER,
        flag_token TEXT,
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
        tap_chips_json TEXT,
        updated_by_admin INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_questions_topic_diff
        ON questions(topic_id, difficulty, pool);

      CREATE INDEX IF NOT EXISTS idx_questions_lang_pool
        ON questions(language, pool, mission_number);

      CREATE TABLE IF NOT EXISTS progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE RESTRICT,
        language TEXT NOT NULL CHECK(language IN ('python', 'sql', 'html_css', 'javascript')),
        passed INTEGER NOT NULL CHECK(passed IN (0, 1)),
        cleared INTEGER NOT NULL CHECK(cleared IN (0, 1)),
        submitted_at_ms INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_progress_user_topic_time
        ON progress(user_id, topic_id, submitted_at_ms DESC);

      CREATE INDEX IF NOT EXISTS idx_progress_user_question_passed
        ON progress(user_id, question_id, passed, submitted_at_ms);

      CREATE TABLE IF NOT EXISTS auth_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at_ms INTEGER NOT NULL,
        expires_at_ms INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_auth_sessions_user
        ON auth_sessions(user_id);

      CREATE TABLE IF NOT EXISTS user_relics (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        relic_slug TEXT NOT NULL,
        unlocked_at TEXT NOT NULL,
        times_cast INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, relic_slug)
      );

      CREATE TABLE IF NOT EXISTS relic_audit_ledger (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        relic_slug TEXT NOT NULL,
        relic_name TEXT NOT NULL,
        boss_session_id TEXT NOT NULL,
        minted_at TEXT NOT NULL,
        audit_hash TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS boss_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        language TEXT,
        target_relic_slug TEXT NOT NULL,
        boss_pool TEXT NOT NULL CHECK(boss_pool IN ('tutorial_boss', 'real_boss')),
        question_ids_json TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('ACTIVE', 'PASSED', 'COMPLETED', 'FAILED', 'EXPIRED')),
        started_at_ms INTEGER NOT NULL,
        expires_at_ms INTEGER NOT NULL,
        submitted_at_ms INTEGER,
        session_signature TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS user_activity (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        kind TEXT NOT NULL CHECK(kind IN ('mission', 'boss', 'adaptive', 'milestone', 'ctf')),
        passed INTEGER NOT NULL CHECK(passed IN (0, 1)),
        timestamp_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS mission_skill_usage (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        mission_key TEXT NOT NULL,
        relic_slug TEXT NOT NULL,
        PRIMARY KEY (user_id, mission_key)
      );

      CREATE TABLE IF NOT EXISTS ctf_captures (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        flag_number INTEGER NOT NULL,
        flag_token TEXT NOT NULL,
        captured_at_ms INTEGER NOT NULL,
        PRIMARY KEY (user_id, question_id)
      );

      CREATE TABLE IF NOT EXISTS python_snippets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        code TEXT NOT NULL,
        stdin_text TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_python_snippets_user_updated
        ON python_snippets(user_id, updated_at DESC);

      CREATE TABLE IF NOT EXISTS admin_settings (
        id INTEGER PRIMARY KEY CHECK(id = 1),
        passcode_hash TEXT NOT NULL,
        claimed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        claimed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_audit_log (
        id TEXT PRIMARY KEY,
        admin_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        action TEXT NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        detail TEXT NOT NULL,
        timestamp_ms INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_admin_audit_time
        ON admin_audit_log(timestamp_ms DESC);
    `);

    this.migrateLegacySchema();
  }

  private migrateLegacySchema() {
    const qTable = this.db
      .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'questions'")
      .get() as { sql: string } | undefined;
    const qCols = this.db.prepare('PRAGMA table_info(questions)').all() as { name: string }[];
    const hasFlagNumberCol = qCols.some((c) => c.name === 'flag_number');
    const hasCtfPoolCheck = Boolean(qTable?.sql?.includes("'ctf_arena'"));

    if (!hasFlagNumberCol || !hasCtfPoolCheck) {
      this.db.exec('PRAGMA foreign_keys = OFF;');
      try {
        this.withTransaction(() => {
          this.db.exec(`
            CREATE TABLE questions_new (
              id TEXT PRIMARY KEY,
              topic_id TEXT NOT NULL REFERENCES topics(id) ON UPDATE CASCADE ON DELETE RESTRICT,
              language TEXT NOT NULL CHECK(language IN ('python', 'sql', 'html_css', 'javascript')),
              pool TEXT NOT NULL CHECK(pool IN ('lesson', 'tutorial_boss', 'real_boss', 'adaptive_practice', 'ctf_arena')),
              mission_number INTEGER,
              mission_title TEXT,
              flag_number INTEGER,
              flag_token TEXT,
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

            INSERT INTO questions_new (
              id, topic_id, language, pool, mission_number, mission_title,
              flag_number, flag_token, title, difficulty, question_type,
              prompt, starter_code, sample_case, editorial, canonical_answer,
              accepted_variants_json, full_solution, tap_chips_json
            )
            SELECT
              id, topic_id, language, pool, mission_number, mission_title,
              NULL, NULL, title, difficulty, question_type,
              prompt, starter_code, sample_case, editorial, canonical_answer,
              accepted_variants_json, full_solution, tap_chips_json
            FROM questions;

            DROP TABLE questions;
            ALTER TABLE questions_new RENAME TO questions;

            CREATE INDEX IF NOT EXISTS idx_questions_topic_diff
              ON questions(topic_id, difficulty, pool);

            CREATE INDEX IF NOT EXISTS idx_questions_lang_pool
              ON questions(language, pool, mission_number);
          `);
        });
      } finally {
        this.db.exec('PRAGMA foreign_keys = ON;');
      }
    }

    const actTable = this.db
      .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'user_activity'")
      .get() as { sql: string } | undefined;
    if (actTable?.sql && !actTable.sql.includes("'ctf'")) {
      this.db.exec('PRAGMA foreign_keys = OFF;');
      try {
        this.withTransaction(() => {
          this.db.exec(`
            CREATE TABLE user_activity_new (
              id TEXT PRIMARY KEY,
              user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
              label TEXT NOT NULL,
              kind TEXT NOT NULL CHECK(kind IN ('mission', 'boss', 'adaptive', 'milestone', 'ctf')),
              passed INTEGER NOT NULL CHECK(passed IN (0, 1)),
              timestamp_ms INTEGER NOT NULL
            );

            INSERT INTO user_activity_new (id, user_id, label, kind, passed, timestamp_ms)
            SELECT id, user_id, label, kind, passed, timestamp_ms FROM user_activity;

            DROP TABLE user_activity;
            ALTER TABLE user_activity_new RENAME TO user_activity;
          `);
        });
      } finally {
        this.db.exec('PRAGMA foreign_keys = ON;');
      }
    }

    const userCols = this.db.prepare('PRAGMA table_info(users)').all() as { name: string }[];
    if (!userCols.some((c) => c.name === 'featured_relic_slug')) {
      this.db.exec('ALTER TABLE users ADD COLUMN featured_relic_slug TEXT DEFAULT NULL;');
    }
    if (!userCols.some((c) => c.name === 'avatar_data_url')) {
      this.db.exec('ALTER TABLE users ADD COLUMN avatar_data_url TEXT DEFAULT NULL;');
    }
    if (!userCols.some((c) => c.name === 'role')) {
      this.db.exec(
        "ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'learner' CHECK(role IN ('learner', 'admin'));",
      );
    }

    const questionCols = this.db.prepare('PRAGMA table_info(questions)').all() as { name: string }[];
    if (!questionCols.some((c) => c.name === 'updated_by_admin')) {
      this.db.exec('ALTER TABLE questions ADD COLUMN updated_by_admin INTEGER NOT NULL DEFAULT 0;');
    }
  }

  private seedCurriculum(questions: QuestionRecord[]) {
    this.withTransaction(() => {
      const insertTopic = this.db.prepare(`
        INSERT OR IGNORE INTO topics (id, slug, language, name, description)
        VALUES (?, ?, ?, ?, ?)
      `);
      const upsertQuestion = this.db.prepare(`
        INSERT INTO questions (
          id, topic_id, language, pool, mission_number, mission_title,
          flag_number, flag_token, title, difficulty, question_type,
          prompt, starter_code, sample_case, editorial, canonical_answer,
          accepted_variants_json, full_solution, tap_chips_json, updated_by_admin
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
        ON CONFLICT(id) DO UPDATE SET
          topic_id = excluded.topic_id,
          language = excluded.language,
          pool = excluded.pool,
          mission_number = excluded.mission_number,
          mission_title = excluded.mission_title,
          flag_number = excluded.flag_number,
          flag_token = excluded.flag_token,
          title = excluded.title,
          difficulty = excluded.difficulty,
          question_type = excluded.question_type,
          prompt = excluded.prompt,
          starter_code = excluded.starter_code,
          sample_case = excluded.sample_case,
          editorial = excluded.editorial,
          canonical_answer = excluded.canonical_answer,
          accepted_variants_json = excluded.accepted_variants_json,
          full_solution = excluded.full_solution,
          tap_chips_json = excluded.tap_chips_json
        WHERE questions.updated_by_admin = 0
      `);

      for (const q of questions) {
        const topicId = createTopicId(q.language, q.topic);
        const trackMeta = LANGUAGE_TRACKS.find((t) => t.id === q.language);
        insertTopic.run(
          topicId,
          topicId.replace('::', '-'),
          q.language,
          q.topic,
          `${trackMeta?.label || q.language} · ${q.topic}`,
        );
        upsertQuestion.run(
          q.id,
          topicId,
          q.language,
          q.pool,
          q.missionNumber ?? null,
          q.missionTitle ?? null,
          q.flagNumber ?? null,
          q.flagToken ?? null,
          q.title,
          q.difficulty,
          q.questionType,
          q.prompt,
          q.starterCode,
          q.sampleCase,
          q.editorial,
          q.canonicalAnswer,
          JSON.stringify(q.acceptedVariants),
          q.fullSolution,
          q.tapChips ? JSON.stringify(q.tapChips) : null,
        );
      }
    });
  }

  private removeLegacyDemoUser() {
    this.db.prepare("DELETE FROM users WHERE id = 'gladiator_demo'").run();
  }

  private seedLeaderboardRivals() {
    const rivals = [
      { id: 'rival_aria', email: 'aria.rival@codexbase.internal', username: 'Aria Chen', xp: 1420, flags: 7, minutesOffset: 420 },
      { id: 'rival_elena', email: 'elena.rival@codexbase.internal', username: 'Elena Rostova', xp: 1150, flags: 5, minutesOffset: 350 },
      { id: 'rival_marcus', email: 'marcus.rival@codexbase.internal', username: 'Marcus Vance', xp: 860, flags: 4, minutesOffset: 280 },
      { id: 'rival_devon', email: 'devon.rival@codexbase.internal', username: 'Devon Park', xp: 640, flags: 3, minutesOffset: 210 },
      { id: 'rival_soren', email: 'soren.rival@codexbase.internal', username: 'Soren Lindqvist', xp: 490, flags: 2, minutesOffset: 150 },
    ];

    const ctfRows = this.db
      .prepare(`
        SELECT id, flag_number, flag_token
        FROM questions
        WHERE pool = 'ctf_arena'
        ORDER BY flag_number ASC, id ASC
      `)
      .all() as { id: string; flag_number: number | null; flag_token: string | null }[];

    if (ctfRows.length === 0) return;

    const baseTimeMs = Date.UTC(2026, 4, 10, 9, 0, 0);
    const nowIso = new Date(baseTimeMs).toISOString();

    this.withTransaction(() => {
      for (const rival of rivals) {
        const exists = this.db
          .prepare('SELECT id FROM users WHERE id = ?')
          .get(rival.id) as { id: string } | undefined;
        if (exists) continue;

        // Disabled non-scrypt password token ensures rival accounts cannot be logged into
        const lockedPasswordToken = `disabled$${crypto.randomBytes(24).toString('hex')}`;
        this.db
          .prepare(`
            INSERT INTO users (
              id, email, username, password_hash, focus_realm, bio,
              daily_goal_quests, xp, daily_streak, last_active_date,
              today_date, today_completed_count, boss_passes_count,
              daily_milestone_claimed_date, daily_challenge_claimed_date,
              language_streaks_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            rival.id,
            rival.email,
            rival.username,
            lockedPasswordToken,
            'CTF Security & Algorithms',
            'Benchmark challenger in the CodeXbase CTF Arena.',
            3,
            rival.xp,
            4,
            '2026-05-10',
            null,
            0,
            1,
            null,
            null,
            JSON.stringify(createEmptyLanguageStreaks()),
            nowIso,
          );

        const captureStmt = this.db.prepare(`
          INSERT OR IGNORE INTO ctf_captures (user_id, question_id, flag_number, flag_token, captured_at_ms)
          VALUES (?, ?, ?, ?, ?)
        `);

        for (let i = 0; i < Math.min(rival.flags, ctfRows.length); i++) {
          const q = ctfRows[i];
          const flagNum = q.flag_number ?? i + 1;
          captureStmt.run(
            rival.id,
            q.id,
            flagNum,
            q.flag_token || `CODEX{FLAG_${flagNum}}`,
            baseTimeMs + rival.minutesOffset * 60_000 + i * 180_000,
          );
        }
      }
    });
  }

  // ===========================================================================
  // AUTHENTICATION & SESSION MANAGEMENT
  // ===========================================================================
  public registerUser(params: {
    email: string;
    username: string;
    password: string;
    focusRealm?: string;
    nowMs?: number;
  }): { user: AuthUser; sessionToken: string; snapshot: LearnerStateSnapshot } {
    const email = params.email.trim().toLowerCase();
    const username = params.username.trim();
    const password = params.password;
    const nowMs = params.nowMs ?? Date.now();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Please enter a valid email address.');
    }
    if (username.length < 2 || username.length > 40) {
      throw new Error('Display name must be between 2 and 40 characters.');
    }
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }

    const existing = this.db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(email) as { id: string } | undefined;
    if (existing) {
      throw new Error('An account with that email already exists.');
    }

    const userId = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const createdAt = new Date(nowMs).toISOString();
    const focusRealm = params.focusRealm?.trim() || 'Full-Stack 4-Language Track';

    this.db
      .prepare(`
        INSERT INTO users (
          id, email, username, password_hash, focus_realm, bio,
          daily_goal_quests, xp, daily_streak, last_active_date,
          today_date, today_completed_count, boss_passes_count,
          daily_milestone_claimed_date, daily_challenge_claimed_date,
          language_streaks_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        userId,
        email,
        username,
        hashPassword(password),
        focusRealm,
        'Mastering Python, SQL, HTML & CSS, and JS across adaptive quests and Relic Trials.',
        3,
        0,
        0,
        null,
        null,
        0,
        0,
        null,
        null,
        JSON.stringify(createEmptyLanguageStreaks()),
        createdAt,
      );

    const sessionToken = this.createAuthSession(userId, nowMs);
    const snapshot = this.getLearnerSnapshot(userId, nowMs);

    return {
      user: { id: userId, email, username, role: 'learner', createdAt },
      sessionToken,
      snapshot,
    };
  }

  public loginUser(params: {
    email: string;
    password: string;
    nowMs?: number;
  }): { user: AuthUser; sessionToken: string; snapshot: LearnerStateSnapshot } {
    const email = params.email.trim().toLowerCase();
    const password = params.password;
    const nowMs = params.nowMs ?? Date.now();

    if (!email || !password) {
      throw new Error('Email and password are required.');
    }

    const row = this.db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email) as DbUserRow | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      throw new Error('Invalid email or password.');
    }

    const sessionToken = this.createAuthSession(row.id, nowMs);
    // Evaluate performance & dynamically filter personalized questions on login
    const snapshot = this.getLearnerSnapshot(row.id, nowMs);

    return {
      user: {
        id: row.id,
        email: row.email,
        username: row.username,
        role: row.role === 'admin' ? 'admin' : 'learner',
        createdAt: row.created_at,
      },
      sessionToken,
      snapshot,
    };
  }

  public createAuthSession(userId: string, nowMs = Date.now()): string {
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashSessionToken(token);
    this.db
      .prepare(`
        INSERT INTO auth_sessions (token_hash, user_id, created_at_ms, expires_at_ms)
        VALUES (?, ?, ?, ?)
      `)
      .run(tokenHash, userId, nowMs, nowMs + SESSION_TTL_MS);
    return token;
  }

  public getUserBySessionToken(token: string | undefined, nowMs = Date.now()): AuthUser | null {
    if (!token) return null;
    const tokenHash = hashSessionToken(token);
    const row = this.db
      .prepare(`
        SELECT u.id, u.email, u.username, u.role, u.created_at, s.expires_at_ms
        FROM auth_sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ?
      `)
      .get(tokenHash) as
      | {
          id: string;
          email: string;
          username: string;
          role: UserRole;
          created_at: string;
          expires_at_ms: number;
        }
      | undefined;

    if (!row) return null;
    if (nowMs > row.expires_at_ms) {
      this.db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(tokenHash);
      return null;
    }

    return {
      id: row.id,
      email: row.email,
      username: row.username,
      role: row.role === 'admin' ? 'admin' : 'learner',
      createdAt: row.created_at,
    };
  }

  public revokeSession(token: string | undefined) {
    if (!token) return;
    const tokenHash = hashSessionToken(token);
    this.db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(tokenHash);
  }

  // ===========================================================================
  // ROW HELPERS
  // ===========================================================================
  private getUserRow(userId: string): DbUserRow {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
      | DbUserRow
      | undefined;
    if (!row) {
      throw new Error(`User not found: ${userId}`);
    }
    return row;
  }

  private rowToQuestionRecord(row: DbQuestionRow): QuestionRecord {
    return {
      id: row.id,
      language: row.language,
      pool: row.pool,
      missionNumber: row.mission_number ?? undefined,
      missionTitle: row.mission_title ?? undefined,
      flagNumber: row.flag_number ?? undefined,
      flagToken: row.flag_token ?? undefined,
      title: row.title,
      topic: row.topic_name,
      difficulty: row.difficulty,
      questionType: row.question_type,
      prompt: row.prompt,
      starterCode: row.starter_code,
      sampleCase: row.sample_case,
      editorial: row.editorial,
      canonicalAnswer: row.canonical_answer,
      acceptedVariants: JSON.parse(row.accepted_variants_json) as string[],
      fullSolution: row.full_solution,
      tapChips: row.tap_chips_json ? (JSON.parse(row.tap_chips_json) as string[]) : undefined,
    };
  }

  private getQuestionById(questionId: string): (QuestionRecord & { topicId: string }) | null {
    const row = this.db
      .prepare(`
        SELECT q.*, t.name AS topic_name
        FROM questions q
        JOIN topics t ON t.id = q.topic_id
        WHERE q.id = ?
      `)
      .get(questionId) as DbQuestionRow | undefined;
    if (!row) return null;
    return { ...this.rowToQuestionRecord(row), topicId: row.topic_id };
  }

  private toUtcDateString(ms: number): string {
    return new Date(ms).toISOString().slice(0, 10);
  }

  private parseLanguageStreaks(raw: string): Record<LanguageSlug, LanguageStreakInfo> {
    const fallback = createEmptyLanguageStreaks();
    try {
      const parsed = JSON.parse(raw) as Partial<Record<LanguageSlug, LanguageStreakInfo>>;
      return {
        python: parsed.python ?? fallback.python,
        sql: parsed.sql ?? fallback.sql,
        html_css: parsed.html_css ?? fallback.html_css,
        javascript: parsed.javascript ?? fallback.javascript,
      };
    } catch {
      return fallback;
    }
  }

  private advanceUtcStreak(
    current: { dailyStreak: number; lastActiveDate: string | null },
    todayStr: string,
    yesterdayStr: string,
  ): boolean {
    if (current.lastActiveDate === null) {
      current.dailyStreak = 1;
      current.lastActiveDate = todayStr;
      return true;
    }
    if (current.lastActiveDate === todayStr) {
      return false;
    }
    if (current.lastActiveDate === yesterdayStr) {
      current.dailyStreak += 1;
      current.lastActiveDate = todayStr;
      return true;
    }
    current.dailyStreak = 1;
    current.lastActiveDate = todayStr;
    return true;
  }

  private pushActivity(userId: string, item: Omit<LearnerActivityItem, 'id'>) {
    this.db
      .prepare(`
        INSERT INTO user_activity (id, user_id, label, kind, passed, timestamp_ms)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(
        crypto.randomUUID(),
        userId,
        item.label,
        item.kind,
        item.passed ? 1 : 0,
        item.timestampMs,
      );
  }

  private evaluateDailyMilestone(userId: string, nowMs: number): number {
    const user = this.getUserRow(userId);
    const todayStr = this.toUtcDateString(nowMs);
    const todayCompletedCount = user.today_date === todayStr ? user.today_completed_count : 0;

    if (
      todayCompletedCount >= user.daily_goal_quests &&
      user.daily_milestone_claimed_date !== todayStr
    ) {
      this.db
        .prepare(`
          UPDATE users
          SET daily_milestone_claimed_date = ?, xp = xp + ?
          WHERE id = ?
        `)
        .run(todayStr, DAILY_MILESTONE_BONUS_XP, userId);

      this.pushActivity(userId, {
        label: `Daily Milestone (${user.daily_goal_quests}/${user.daily_goal_quests}) · +${DAILY_MILESTONE_BONUS_XP} Bonus XP`,
        kind: 'milestone',
        passed: true,
        timestampMs: nowMs,
      });
      return DAILY_MILESTONE_BONUS_XP;
    }
    return 0;
  }

  private recordSuccessfulCompletion(
    userId: string,
    nowMs: number,
    isBoss = false,
    languages: LanguageSlug[] = [],
  ): { dailyStreak: number; streakIncreased: boolean; milestoneBonusAwarded: number } {
    const user = this.getUserRow(userId);
    const todayStr = this.toUtcDateString(nowMs);
    const yesterdayStr = this.toUtcDateString(nowMs - MS_PER_DAY);

    let todayCompletedCount = user.today_date === todayStr ? user.today_completed_count : 0;
    todayCompletedCount += 1;
    const bossPassesCount = user.boss_passes_count + (isBoss ? 1 : 0);

    const overallStreak = {
      dailyStreak: user.daily_streak,
      lastActiveDate: user.last_active_date,
    };
    const streakIncreased = this.advanceUtcStreak(overallStreak, todayStr, yesterdayStr);

    const langStreaks = this.parseLanguageStreaks(user.language_streaks_json);
    for (const lang of new Set(languages)) {
      if (langStreaks[lang]) {
        this.advanceUtcStreak(langStreaks[lang], todayStr, yesterdayStr);
      }
    }

    this.db
      .prepare(`
        UPDATE users
        SET today_date = ?,
            today_completed_count = ?,
            boss_passes_count = ?,
            daily_streak = ?,
            last_active_date = ?,
            language_streaks_json = ?
        WHERE id = ?
      `)
      .run(
        todayStr,
        todayCompletedCount,
        bossPassesCount,
        overallStreak.dailyStreak,
        overallStreak.lastActiveDate,
        JSON.stringify(langStreaks),
        userId,
      );

    const milestoneBonusAwarded = this.evaluateDailyMilestone(userId, nowMs);

    return {
      dailyStreak: overallStreak.dailyStreak,
      streakIncreased,
      milestoneBonusAwarded,
    };
  }

  // ===========================================================================
  // DAILY CODING CHALLENGE & LEARNER SNAPSHOT
  // ===========================================================================
  public getDailyChallengeForDate(
    userId: string,
    nowMs = Date.now(),
  ): DailyCodingChallengeState | null {
    const rows = this.db
      .prepare(`
        SELECT q.*, t.name AS topic_name
        FROM questions q
        JOIN topics t ON t.id = q.topic_id
        WHERE q.pool = 'lesson' AND q.language != 'python'
        ORDER BY q.id ASC
      `)
      .all() as unknown as DbQuestionRow[];

    if (rows.length === 0) return null;

    const dayIndex = Math.floor(nowMs / MS_PER_DAY);
    const selected = rows[dayIndex % rows.length];
    const dateKey = this.toUtcDateString(nowMs);
    const resetsAtMs = (dayIndex + 1) * MS_PER_DAY;
    const user = this.getUserRow(userId);
    const completed = user.daily_challenge_claimed_date === dateKey;
    const track = LANGUAGE_TRACKS.find((t) => t.id === selected.language);

    return {
      dateKey,
      questionId: selected.id,
      language: selected.language as Exclude<LanguageSlug, 'python'>,
      languageLabel: track?.label || selected.language,
      title: selected.title,
      topic: selected.topic_name,
      difficulty: selected.difficulty,
      bonusXp: DAILY_CHALLENGE_BONUS_XP,
      completed,
      resetsAtMs,
    };
  }

  private computeRankTitle(level: number, relicCount: number): string {
    return computeRankTitle(level, relicCount);
  }

  // ===========================================================================
  // RELATIONAL PERFORMANCE EVALUATION & DYNAMIC SQL FILTERING ALGORITHM
  // ===========================================================================
  public evaluateUserSkillProfile(
    userId: string,
    languageFilter: LanguageSlug | 'all' = 'all',
  ): {
    skillProfile: UserSkillProfile;
    topicMastery: TopicMastery[];
    topicIdByName: Map<string, string>;
  } {
    const topicRows = (
      languageFilter === 'all'
        ? this.db
            .prepare(`
              SELECT DISTINCT t.id, t.language, t.name
              FROM topics t
              JOIN questions q ON q.topic_id = t.id
              WHERE q.pool IN ('lesson', 'adaptive_practice')
              ORDER BY t.language ASC, t.name ASC
            `)
            .all()
        : this.db
            .prepare(`
              SELECT DISTINCT t.id, t.language, t.name
              FROM topics t
              JOIN questions q ON q.topic_id = t.id
              WHERE q.pool IN ('lesson', 'adaptive_practice') AND t.language = ?
              ORDER BY t.name ASC
            `)
            .all(languageFilter)
    ) as unknown as { id: string; language: LanguageSlug; name: string }[];

    const progressRows = this.db
      .prepare(`
        SELECT p.topic_id, p.language, p.passed, p.submitted_at_ms
        FROM progress p
        WHERE p.user_id = ?
        ORDER BY p.submitted_at_ms ASC, p.id ASC
      `)
      .all(userId) as unknown as {
      topic_id: string;
      language: LanguageSlug;
      passed: number;
      submitted_at_ms: number;
    }[];

    const byTopic = new Map<string, { passed: number }[]>();
    for (const row of progressRows) {
      if (!byTopic.has(row.topic_id)) byTopic.set(row.topic_id, []);
      byTopic.get(row.topic_id)!.push({ passed: row.passed });
    }

    const topicIdByName = new Map<string, string>();
    const topicMastery: TopicMastery[] = topicRows.map((t) => {
      topicIdByName.set(t.name, t.id);
      const history = byTopic.get(t.id) || [];
      const last10 = history.slice(-10);
      if (last10.length === 0) {
        return {
          topic: t.name,
          language: t.language,
          attemptsInWindow: 0,
          correctInWindow: 0,
          accuracyPct: 0,
          level: 1 as DifficultyTier,
        };
      }
      const correct = last10.filter((h) => h.passed === 1).length;
      const ratio = correct / last10.length;
      const level: DifficultyTier = ratio < 0.5 ? 1 : ratio < 0.8 ? 2 : 3;
      return {
        topic: t.name,
        language: t.language,
        attemptsInWindow: last10.length,
        correctInWindow: correct,
        accuracyPct: Math.round(ratio * 100),
        level,
      };
    });

    const totalAttempts = progressRows.length;
    const totalPassed = progressRows.filter((p) => p.passed === 1).length;
    const recentWindow = progressRows.slice(-20);
    const recentPassed = recentWindow.filter((p) => p.passed === 1).length;
    const overallAccuracyPct =
      recentWindow.length > 0 ? Math.round((recentPassed / recentWindow.length) * 100) : 0;

    let evaluatedSkillLevel: DifficultyTier = 1;
    let skillLabel = 'Tier 1 · Foundations';
    if (totalAttempts > 0) {
      if (overallAccuracyPct >= 80 && totalPassed >= 3) {
        evaluatedSkillLevel = 3;
        skillLabel = 'Tier 3 · Advanced';
      } else if (overallAccuracyPct >= 50) {
        evaluatedSkillLevel = 2;
        skillLabel = 'Tier 2 · Intermediate';
      }
    }

    const attemptedTopics = topicMastery.filter((t) => t.attemptsInWindow > 0);
    const weakest =
      attemptedTopics.length > 0
        ? [...attemptedTopics].sort((a, b) => a.accuracyPct - b.accuracyPct)[0]
        : null;
    const strongest =
      attemptedTopics.length > 0
        ? [...attemptedTopics].sort((a, b) => b.accuracyPct - a.accuracyPct)[0]
        : null;

    return {
      skillProfile: {
        evaluatedSkillLevel,
        skillLabel,
        overallAccuracyPct,
        totalAttempts,
        totalPassed,
        weakestTopic: weakest
          ? {
              topic: weakest.topic,
              language: weakest.language,
              accuracyPct: weakest.accuracyPct,
              level: weakest.level,
            }
          : null,
        strongestTopic: strongest
          ? {
              topic: strongest.topic,
              language: strongest.language,
              accuracyPct: strongest.accuracyPct,
              level: strongest.level,
            }
          : null,
      },
      topicMastery,
      topicIdByName,
    };
  }

  public getPersonalizedQuestionsForUser(
    userId: string,
    options: {
      languageFilter?: LanguageSlug | 'all';
      nowMs?: number;
      excludeQuestionId?: string;
      limit?: number;
    } = {},
  ): {
    recommendations: PersonalizedQuestionRecommendation[];
    skillProfile: UserSkillProfile;
    topicMastery: TopicMastery[];
  } {
    const languageFilter = options.languageFilter ?? 'all';
    const nowMs = options.nowMs ?? Date.now();
    const excludeQuestionId = options.excludeQuestionId ?? '';
    const limit = options.limit ?? 6;
    const cutoffMs = nowMs - THREE_DAYS_MS;

    const { skillProfile, topicMastery, topicIdByName } = this.evaluateUserSkillProfile(
      userId,
      languageFilter,
    );

    // Order topics: attempted weak topics (<80%) first, then unattempted baseline topics, then mastered topics (Tier 3)
    const prioritizedTopics = [...topicMastery].sort((a, b) => {
      const aWeak = a.attemptsInWindow > 0 && a.accuracyPct < 80 ? 0 : a.attemptsInWindow === 0 ? 1 : 2;
      const bWeak = b.attemptsInWindow > 0 && b.accuracyPct < 80 ? 0 : b.attemptsInWindow === 0 ? 1 : 2;
      if (aWeak !== bWeak) return aWeak - bWeak;
      if (a.accuracyPct !== b.accuracyPct) return a.accuracyPct - b.accuracyPct;
      return a.attemptsInWindow - b.attemptsInWindow;
    });

    const queryTopicCandidates = this.db.prepare(`
      SELECT q.*, t.name AS topic_name
      FROM questions q
      JOIN topics t ON t.id = q.topic_id
      WHERE q.topic_id = ?
        AND q.pool IN ('adaptive_practice', 'lesson')
        AND q.difficulty <= ?
        AND q.id != ?
        AND q.id NOT IN (
          SELECT DISTINCT p.question_id
          FROM progress p
          WHERE p.user_id = ?
            AND p.passed = 1
            AND p.submitted_at_ms > ?
        )
      ORDER BY ABS(q.difficulty - ?) ASC,
               CASE WHEN q.pool = 'adaptive_practice' THEN 0 ELSE 1 END,
               q.difficulty DESC,
               q.id ASC
      LIMIT 3
    `);

    const recommendations: PersonalizedQuestionRecommendation[] = [];
    const seenIds = new Set<string>();

    for (const topicStat of prioritizedTopics) {
      if (recommendations.length >= limit) break;
      const topicId = topicIdByName.get(topicStat.topic);
      if (!topicId) continue;

      // Determine progressive difficulty target & ceiling based on topic performance
      const maxAllowedDifficulty: DifficultyTier =
        topicStat.attemptsInWindow > 0 && topicStat.accuracyPct < 50
          ? 1
          : topicStat.attemptsInWindow === 0
            ? Math.min(2, skillProfile.evaluatedSkillLevel + 1) as DifficultyTier
            : Math.min(3, topicStat.level + 1) as DifficultyTier;

      const targetDifficulty: DifficultyTier =
        topicStat.attemptsInWindow === 0 ? skillProfile.evaluatedSkillLevel : topicStat.level;

      const rows = queryTopicCandidates.all(
        topicId,
        maxAllowedDifficulty,
        excludeQuestionId,
        userId,
        cutoffMs,
        targetDifficulty,
      ) as unknown as DbQuestionRow[];

      for (const row of rows) {
        if (seenIds.has(row.id)) continue;
        seenIds.add(row.id);

        const qRecord = this.rowToQuestionRecord(row);
        let matchReason: string;
        if (topicStat.attemptsInWindow === 0) {
          matchReason = `Baseline ${skillProfile.skillLabel} match for ${topicStat.topic}.`;
        } else if (topicStat.accuracyPct < 50) {
          matchReason = `Targeted Tier 1 reinforcement (${topicStat.accuracyPct}% rolling accuracy in ${topicStat.topic}).`;
        } else if (topicStat.level === 2) {
          matchReason = `Progressive Tier 2 step-up (${topicStat.accuracyPct}% accuracy in ${topicStat.topic}).`;
        } else {
          matchReason = `Advanced Tier ${qRecord.difficulty} challenge (${topicStat.accuracyPct}% mastery in ${topicStat.topic}).`;
        }

        recommendations.push({
          question: sanitizeQuestionForClient(qRecord),
          topicLevel: topicStat.level,
          topicAccuracyPct: topicStat.accuracyPct,
          matchReason,
        });
        break;
      }
    }

    // Fallback query if all topic challenges were recently cleared
    if (recommendations.length === 0) {
      const fallbackRows = (
        languageFilter === 'all'
          ? this.db
              .prepare(`
                SELECT q.*, t.name AS topic_name
                FROM questions q
                JOIN topics t ON t.id = q.topic_id
                WHERE q.pool IN ('adaptive_practice', 'lesson')
                  AND q.id != ?
                ORDER BY ABS(q.difficulty - ?) ASC,
                         CASE WHEN q.pool = 'adaptive_practice' THEN 0 ELSE 1 END,
                         q.id ASC
                LIMIT ?
              `)
              .all(excludeQuestionId, skillProfile.evaluatedSkillLevel, limit)
          : this.db
              .prepare(`
                SELECT q.*, t.name AS topic_name
                FROM questions q
                JOIN topics t ON t.id = q.topic_id
                WHERE q.pool IN ('adaptive_practice', 'lesson')
                  AND q.language = ?
                  AND q.id != ?
                ORDER BY ABS(q.difficulty - ?) ASC,
                         CASE WHEN q.pool = 'adaptive_practice' THEN 0 ELSE 1 END,
                         q.id ASC
                LIMIT ?
              `)
              .all(languageFilter, excludeQuestionId, skillProfile.evaluatedSkillLevel, limit)
      ) as unknown as DbQuestionRow[];

      for (const row of fallbackRows) {
        const qRecord = this.rowToQuestionRecord(row);
        recommendations.push({
          question: sanitizeQuestionForClient(qRecord),
          topicLevel: skillProfile.evaluatedSkillLevel,
          topicAccuracyPct: skillProfile.overallAccuracyPct,
          matchReason: `Reinforcement match calibrated to ${skillProfile.skillLabel}.`,
        });
      }
    }

    return {
      recommendations,
      skillProfile,
      topicMastery,
    };
  }

  public getNextAdaptiveQuestion(
    userId: string,
    nowMs = Date.now(),
    excludeQuestionId?: string,
    languageFilter: LanguageSlug | 'all' = 'all',
  ): {
    question: SanitizedQuestion;
    selectedTopic: string;
    targetLevel: DifficultyTier;
    reason: string;
    topicMastery: TopicMastery[];
    skillProfile: UserSkillProfile;
    personalizedQueue: PersonalizedQuestionRecommendation[];
  } {
    const { recommendations, skillProfile, topicMastery } = this.getPersonalizedQuestionsForUser(
      userId,
      {
        languageFilter,
        nowMs,
        excludeQuestionId,
        limit: 6,
      },
    );

    const primary = recommendations[0];
    return {
      question: primary.question,
      selectedTopic: primary.question.topic,
      targetLevel: primary.topicLevel,
      reason: primary.matchReason,
      topicMastery,
      skillProfile,
      personalizedQueue: recommendations,
    };
  }

  // ===========================================================================
  // SNAPSHOT, PROFILE & MISSIONS
  // ===========================================================================
  public getLearnerSnapshot(userId: string, nowMs = Date.now()): LearnerStateSnapshot {
    const user = this.getUserRow(userId);
    const todayStr = this.toUtcDateString(nowMs);
    const todayCompletedCount = user.today_date === todayStr ? user.today_completed_count : 0;
    const dailyMilestoneAwarded = user.daily_milestone_claimed_date === todayStr;
    const dailyMilestoneMet =
      todayCompletedCount >= user.daily_goal_quests || dailyMilestoneAwarded;

    const xp = user.xp;
    const level = Math.floor(xp / 250) + 1;
    const nextLevelXpThreshold = level * 250;
    const xpToNextLevel = nextLevelXpThreshold - xp;

    const clearedRows = this.db
      .prepare('SELECT DISTINCT question_id FROM progress WHERE user_id = ? AND cleared = 1')
      .all(userId) as unknown as { question_id: string }[];
    const clearedIds = clearedRows.map((r) => r.question_id);
    const clearedSet = new Set(clearedIds);

    const relicRows = this.db
      .prepare('SELECT relic_slug, unlocked_at, times_cast FROM user_relics WHERE user_id = ? ORDER BY unlocked_at ASC')
      .all(userId) as unknown as { relic_slug: string; unlocked_at: string; times_cast: number }[];
    const unlockedRelics: UnlockedRelic[] = relicRows.map((r) => ({
      slug: r.relic_slug,
      unlockedAt: r.unlocked_at,
      timesCast: r.times_cast,
    }));

    const ledgerRows = this.db
      .prepare('SELECT * FROM relic_audit_ledger WHERE user_id = ? ORDER BY minted_at DESC')
      .all(userId) as unknown as {
      id: string;
      user_id: string;
      relic_slug: string;
      relic_name: string;
      boss_session_id: string;
      minted_at: string;
      audit_hash: string;
    }[];
    const auditLedger: RelicAuditEntry[] = ledgerRows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      relicSlug: r.relic_slug,
      relicName: r.relic_name,
      bossSessionId: r.boss_session_id,
      mintedAt: r.minted_at,
      auditHash: r.audit_hash,
    }));

    const activityRows = this.db
      .prepare('SELECT * FROM user_activity WHERE user_id = ? ORDER BY timestamp_ms DESC LIMIT 25')
      .all(userId) as unknown as {
      id: string;
      label: string;
      kind: 'mission' | 'boss' | 'adaptive' | 'milestone' | 'ctf';
      passed: number;
      timestamp_ms: number;
    }[];
    const recentActivity: LearnerActivityItem[] = activityRows.map((r) => ({
      id: r.id,
      label: r.label,
      kind: r.kind,
      passed: r.passed === 1,
      timestampMs: r.timestamp_ms,
    }));

    const lessonRows = this.db
      .prepare("SELECT id, language FROM questions WHERE pool = 'lesson'")
      .all() as unknown as { id: string; language: LanguageSlug }[];

    const languageStreaks = this.parseLanguageStreaks(user.language_streaks_json);
    const languageStats: LanguageProgressStat[] = LANGUAGE_TRACKS.map((track) => {
      const items = lessonRows.filter((q) => q.language === track.id);
      const clearedCount = items.filter((q) => clearedSet.has(q.id)).length;
      const langStreak = languageStreaks[track.id];
      return {
        language: track.id,
        label: track.label,
        shortLabel: track.shortLabel,
        realmName: track.realmName,
        totalLessons: items.length,
        clearedLessons: clearedCount,
        dailyStreak: langStreak.dailyStreak,
        lastActiveDate: langStreak.lastActiveDate,
      };
    });

    const { recommendations, skillProfile, topicMastery } = this.getPersonalizedQuestionsForUser(
      userId,
      { languageFilter: 'all', nowMs, limit: 6 },
    );

    const attemptCountRow = this.db
      .prepare('SELECT COUNT(*) AS count FROM progress WHERE user_id = ?')
      .get(userId) as { count: number };

    const ctfTotalRow = this.db
      .prepare("SELECT COUNT(*) AS count FROM questions WHERE pool = 'ctf_arena'")
      .get() as { count: number };
    const capturedRows = this.db
      .prepare('SELECT question_id FROM ctf_captures WHERE user_id = ? ORDER BY flag_number ASC')
      .all(userId) as unknown as { question_id: string }[];

    const featuredState = resolveFeaturedRelicState(
      MVP_RELICS,
      unlockedRelics,
      user.featured_relic_slug ?? null,
    );

    return {
      userId: user.id,
      email: user.email,
      username: user.username,
      avatarUrl: user.avatar_data_url ?? null,
      rankTitle: this.computeRankTitle(level, unlockedRelics.length),
      focusRealm: user.focus_realm,
      bio: user.bio,
      dailyGoalQuests: user.daily_goal_quests,
      xp,
      level,
      nextLevelXpThreshold,
      xpToNextLevel,
      dailyStreak: user.daily_streak,
      lastActiveDate: user.last_active_date,
      languageStreaks,
      todayCompletedCount,
      bossPassesCount: user.boss_passes_count,
      dailyMilestoneTarget: user.daily_goal_quests,
      dailyMilestoneBonusXp: DAILY_MILESTONE_BONUS_XP,
      dailyMilestoneMet,
      dailyMilestoneAwarded,
      dailyMilestoneClaimedDate: dailyMilestoneAwarded ? todayStr : null,
      dailyChallenge: this.getDailyChallengeForDate(userId, nowMs),
      clearedQuestionIds: clearedIds,
      unlockedRelics,
      featuredRelicSlug: featuredState.featuredRelic?.slug ?? null,
      auditLedger,
      topicMastery,
      languageStats,
      recentAttemptsCount: Number(attemptCountRow.count || 0),
      recentActivity,
      ctfFlagsCaptured: capturedRows.length,
      ctfTotalFlags: Number(ctfTotalRow.count || 0),
      capturedFlagIds: capturedRows.map((r) => r.question_id),
      skillProfile,
      personalizedQueue: recommendations,
    };
  }

  public setFeaturedRelic(
    userId: string,
    relicSlug: string | null,
    nowMs = Date.now(),
  ): LearnerStateSnapshot {
    this.getUserRow(userId);
    const unlockedRows = this.db
      .prepare('SELECT relic_slug, unlocked_at, times_cast FROM user_relics WHERE user_id = ?')
      .all(userId) as unknown as { relic_slug: string; unlocked_at: string; times_cast: number }[];
    const unlockedRelics: UnlockedRelic[] = unlockedRows.map((r) => ({
      slug: r.relic_slug,
      unlockedAt: r.unlocked_at,
      timesCast: r.times_cast,
    }));

    const verdict = validateFeaturedRelicSelection(relicSlug, MVP_RELICS, unlockedRelics);
    if (!verdict.ok) {
      throw new Error(verdict.message);
    }

    this.db
      .prepare('UPDATE users SET featured_relic_slug = ? WHERE id = ?')
      .run(verdict.normalizedSlug, userId);

    return this.getLearnerSnapshot(userId, nowMs);
  }

  public updateUserProfile(
    userId: string,
    updates: {
      username?: string;
      focusRealm?: string;
      bio?: string;
      dailyGoalQuests?: number;
      avatarUrl?: string | null;
    },
    nowMs = Date.now(),
  ): LearnerStateSnapshot {
    const current = this.getUserRow(userId);
    const nextUsername =
      typeof updates.username === 'string' && updates.username.trim().length > 0
        ? updates.username.trim().slice(0, 40)
        : current.username;
    const nextRealm =
      typeof updates.focusRealm === 'string' && updates.focusRealm.trim().length > 0
        ? updates.focusRealm.trim().slice(0, 48)
        : current.focus_realm;
    const nextBio =
      typeof updates.bio === 'string' ? updates.bio.trim().slice(0, 180) : current.bio;
    const nextGoal =
      typeof updates.dailyGoalQuests === 'number' && Number.isFinite(updates.dailyGoalQuests)
        ? Math.max(1, Math.min(10, Math.round(updates.dailyGoalQuests)))
        : current.daily_goal_quests;

    let nextAvatar = current.avatar_data_url ?? null;
    if (updates.avatarUrl !== undefined) {
      const checked = validateAvatarDataUrl(updates.avatarUrl);
      if (!checked.ok) {
        throw new Error(checked.error);
      }
      nextAvatar = checked.value;
    }

    this.withTransaction(() => {
      this.db
        .prepare(`
          UPDATE users
          SET username = ?, focus_realm = ?, bio = ?, daily_goal_quests = ?, avatar_data_url = ?
          WHERE id = ?
        `)
        .run(nextUsername, nextRealm, nextBio, nextGoal, nextAvatar, userId);

      this.evaluateDailyMilestone(userId, nowMs);
    });

    return this.getLearnerSnapshot(userId, nowMs);
  }

  public resetUser(userId: string) {
    this.withTransaction(() => {
      this.db.prepare('DELETE FROM progress WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM user_relics WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM relic_audit_ledger WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM boss_sessions WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM user_activity WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM mission_skill_usage WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM ctf_captures WHERE user_id = ?').run(userId);
      this.db.prepare('DELETE FROM python_snippets WHERE user_id = ?').run(userId);
      this.db
        .prepare(`
          UPDATE users
          SET xp = 0,
              daily_streak = 0,
              last_active_date = NULL,
              today_date = NULL,
              today_completed_count = 0,
              boss_passes_count = 0,
              daily_milestone_claimed_date = NULL,
              daily_challenge_claimed_date = NULL,
              featured_relic_slug = NULL,
              language_streaks_json = ?
          WHERE id = ?
        `)
        .run(JSON.stringify(createEmptyLanguageStreaks()), userId);
    });
  }

  public getSanitizedMissions(language: LanguageSlug | 'all' = 'all'): SanitizedQuestion[] {
    const rows = (
      language === 'all'
        ? this.db
            .prepare(`
              SELECT q.*, t.name AS topic_name
              FROM questions q
              JOIN topics t ON t.id = q.topic_id
              WHERE q.pool = 'lesson'
              ORDER BY q.language ASC, q.mission_number ASC, q.id ASC
            `)
            .all()
        : this.db
            .prepare(`
              SELECT q.*, t.name AS topic_name
              FROM questions q
              JOIN topics t ON t.id = q.topic_id
              WHERE q.pool = 'lesson' AND q.language = ?
              ORDER BY q.mission_number ASC, q.id ASC
            `)
            .all(language)
    ) as unknown as DbQuestionRow[];

    return rows.map((row) => sanitizeQuestionForClient(this.rowToQuestionRecord(row)));
  }

  // ===========================================================================
  // LESSON / ADAPTIVE SUBMISSION -> PROGRESS TABLE + XP + STREAKS
  // ===========================================================================
  public submitLessonOrPractice(
    userId: string,
    questionId: string,
    submission: string,
    nowMs = Date.now(),
  ): {
    passed: boolean;
    xpAwarded: number;
    milestoneBonusAwarded: number;
    dailyChallengeBonusAwarded: number;
    editorial?: string;
    cleared: boolean;
    dailyStreak: number;
    streakIncreased: boolean;
    message: string;
  } {
    const user = this.getUserRow(userId);
    const question = this.getQuestionById(questionId);

    if (!question || (question.pool !== 'lesson' && question.pool !== 'adaptive_practice')) {
      return {
        passed: false,
        xpAwarded: 0,
        milestoneBonusAwarded: 0,
        dailyChallengeBonusAwarded: 0,
        cleared: false,
        dailyStreak: user.daily_streak,
        streakIncreased: false,
        message: 'Question not found in lesson or adaptive practice pools.',
      };
    }

    const passed = evaluateQuestion(question, submission);
    const alreadyClearedRow = this.db
      .prepare('SELECT 1 AS found FROM progress WHERE user_id = ? AND question_id = ? AND cleared = 1 LIMIT 1')
      .get(userId, question.id) as { found: number } | undefined;
    const alreadyCleared = Boolean(alreadyClearedRow);

    return this.withTransaction(() => {
      this.db
        .prepare(`
          INSERT INTO progress (user_id, question_id, topic_id, language, passed, cleared, submitted_at_ms)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          userId,
          question.id,
          question.topicId,
          question.language,
          passed ? 1 : 0,
          passed ? 1 : 0,
          nowMs,
        );

      this.pushActivity(userId, {
        label: `${question.id} · ${question.title}`,
        kind: question.pool === 'lesson' ? 'mission' : 'adaptive',
        passed,
        timestampMs: nowMs,
      });

      if (!passed) {
        return {
          passed: false,
          xpAwarded: 0,
          milestoneBonusAwarded: 0,
          dailyChallengeBonusAwarded: 0,
          cleared: alreadyCleared,
          dailyStreak: user.daily_streak,
          streakIncreased: false,
          message: 'Output did not match expected specification. Check edge cases or syntax.',
        };
      }

      const firstClear = !alreadyCleared;
      const xpAwarded = firstClear ? question.difficulty * 60 : 15;
      let totalXpAdd = xpAwarded;

      let dailyChallengeBonusAwarded = 0;
      const activeDaily = this.getDailyChallengeForDate(userId, nowMs);
      if (activeDaily && !activeDaily.completed && activeDaily.questionId === question.id) {
        dailyChallengeBonusAwarded = activeDaily.bonusXp;
        totalXpAdd += dailyChallengeBonusAwarded;
        this.db
          .prepare('UPDATE users SET daily_challenge_claimed_date = ? WHERE id = ?')
          .run(activeDaily.dateKey, userId);

        this.pushActivity(userId, {
          label: `Daily Coding Challenge (${activeDaily.languageLabel}) · +${dailyChallengeBonusAwarded} Bonus XP`,
          kind: 'milestone',
          passed: true,
          timestampMs: nowMs,
        });
      }

      this.db.prepare('UPDATE users SET xp = xp + ? WHERE id = ?').run(totalXpAdd, userId);

      const streakResult = this.recordSuccessfulCompletion(userId, nowMs, false, [question.language]);

      return {
        passed: true,
        xpAwarded,
        milestoneBonusAwarded: streakResult.milestoneBonusAwarded,
        dailyChallengeBonusAwarded,
        editorial: question.editorial,
        cleared: true,
        dailyStreak: streakResult.dailyStreak,
        streakIncreased: streakResult.streakIncreased,
        message: firstClear
          ? `Quest cleared! +${xpAwarded} XP recorded.`
          : `Practice verified! +${xpAwarded} XP bonus.`,
      };
    });
  }

  // ===========================================================================
  // CTF ARENA (CAPTURE 10 HARD-LEVEL FLAGS)
  // ===========================================================================
  public getCtfArenaState(userId: string): {
    totalFlags: number;
    capturedCount: number;
    basicsClearedCount: number;
    basicsTotalCount: number;
    flags: CtfFlagChallengeView[];
  } {
    this.getUserRow(userId);
    const ctfRows = this.db
      .prepare(`
        SELECT q.*, t.name AS topic_name
        FROM questions q
        JOIN topics t ON t.id = q.topic_id
        WHERE q.pool = 'ctf_arena'
        ORDER BY q.flag_number ASC, q.id ASC
      `)
      .all() as unknown as DbQuestionRow[];

    const capturedRows = this.db
      .prepare('SELECT question_id, flag_token, captured_at_ms FROM ctf_captures WHERE user_id = ?')
      .all(userId) as unknown as {
      question_id: string;
      flag_token: string;
      captured_at_ms: number;
    }[];
    const capturedByQuestion = new Map(capturedRows.map((r) => [r.question_id, r]));

    const basicsTotalRow = this.db
      .prepare("SELECT COUNT(*) AS count FROM questions WHERE pool = 'lesson'")
      .get() as { count: number };
    const basicsClearedRow = this.db
      .prepare(`
        SELECT COUNT(DISTINCT p.question_id) AS count
        FROM progress p
        JOIN questions q ON q.id = p.question_id
        WHERE p.user_id = ? AND p.cleared = 1 AND q.pool = 'lesson'
      `)
      .get(userId) as { count: number };

    const flags: CtfFlagChallengeView[] = ctfRows.map((row) => {
      const record = this.rowToQuestionRecord(row);
      const captureInfo = capturedByQuestion.get(record.id);
      const captured = Boolean(captureInfo);
      return {
        question: sanitizeQuestionForClient(record),
        flagNumber: record.flagNumber ?? 0,
        captured,
        ...(captureInfo
          ? {
              flagToken: captureInfo.flag_token,
              capturedAtMs: captureInfo.captured_at_ms,
            }
          : {}),
      };
    });

    return {
      totalFlags: flags.length,
      capturedCount: capturedRows.length,
      basicsClearedCount: Number(basicsClearedRow.count || 0),
      basicsTotalCount: Number(basicsTotalRow.count || 0),
      flags,
    };
  }

  public getCtfLeaderboard(currentUserId: string): CtfLeaderboardResponse {
    this.getUserRow(currentUserId);
    const totalRow = this.db
      .prepare("SELECT COUNT(*) AS count FROM questions WHERE pool = 'ctf_arena'")
      .get() as { count: number };
    const totalFlags = Number(totalRow.count || 10);

    const rows = this.db
      .prepare(`
        SELECT
          u.id AS user_id,
          u.username AS username,
          u.xp AS xp,
          (SELECT COUNT(*) FROM user_relics ur WHERE ur.user_id = u.id) AS relic_count,
          COUNT(DISTINCT c.question_id) AS flags_captured,
          MAX(c.captured_at_ms) AS last_capture_at_ms
        FROM users u
        LEFT JOIN ctf_captures c ON c.user_id = u.id
        GROUP BY u.id, u.username, u.xp
      `)
      .all() as {
      user_id: string;
      username: string;
      xp: number;
      relic_count: number;
      flags_captured: number;
      last_capture_at_ms: number | null;
    }[];

    return buildCtfLeaderboard(
      rows.map((r) => ({
        userId: r.user_id,
        username: r.username,
        xp: Number(r.xp || 0),
        relicCount: Number(r.relic_count || 0),
        flagsCaptured: Number(r.flags_captured || 0),
        lastCaptureAtMs: r.last_capture_at_ms ?? null,
      })),
      currentUserId,
      totalFlags,
    );
  }

  public getGlobalTopChallengers(currentUserId: string, limit = 5): GlobalTopChallengersResponse {
    this.getUserRow(currentUserId);
    const rows = this.db
      .prepare(`
        SELECT
          u.id AS user_id,
          u.username AS username,
          u.xp AS xp,
          (SELECT COUNT(*) FROM user_relics ur WHERE ur.user_id = u.id) AS relic_count
        FROM users u
      `)
      .all() as {
      user_id: string;
      username: string;
      xp: number;
      relic_count: number;
    }[];

    return buildGlobalTopChallengers(
      rows.map((r) => ({
        userId: r.user_id,
        username: r.username,
        xp: Number(r.xp || 0),
        relicCount: Number(r.relic_count || 0),
      })),
      currentUserId,
      limit,
    );
  }

  public submitCtfFlag(
    userId: string,
    questionId: string,
    submission: string,
    nowMs = Date.now(),
  ): {
    passed: boolean;
    xpAwarded: number;
    milestoneBonusAwarded: number;
    flagNumber?: number;
    flagToken?: string;
    firstCapture: boolean;
    editorial?: string;
    dailyStreak: number;
    streakIncreased: boolean;
    message: string;
  } {
    const user = this.getUserRow(userId);
    const question = this.getQuestionById(questionId);

    if (!question || question.pool !== 'ctf_arena') {
      return {
        passed: false,
        xpAwarded: 0,
        milestoneBonusAwarded: 0,
        firstCapture: false,
        dailyStreak: user.daily_streak,
        streakIncreased: false,
        message: 'CTF challenge not found.',
      };
    }

    const passed = evaluateQuestion(question, submission);
    const existingCapture = this.db
      .prepare('SELECT flag_token FROM ctf_captures WHERE user_id = ? AND question_id = ?')
      .get(userId, question.id) as { flag_token: string } | undefined;

    return this.withTransaction(() => {
      this.db
        .prepare(`
          INSERT INTO progress (user_id, question_id, topic_id, language, passed, cleared, submitted_at_ms)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          userId,
          question.id,
          question.topicId,
          question.language,
          passed ? 1 : 0,
          passed ? 1 : 0,
          nowMs,
        );

      this.pushActivity(userId, {
        label: `CTF Flag ${String(question.flagNumber ?? 0).padStart(2, '0')} · ${question.title}`,
        kind: 'ctf',
        passed,
        timestampMs: nowMs,
      });

      if (!passed) {
        return {
          passed: false,
          xpAwarded: 0,
          milestoneBonusAwarded: 0,
          flagNumber: question.flagNumber,
          firstCapture: false,
          dailyStreak: user.daily_streak,
          streakIncreased: false,
          message:
            'Exploit payload rejected. Flag remains locked — verify your edge cases and syntax.',
        };
      }

      const firstCapture = !existingCapture;
      const flagToken = question.flagToken || `CODEX{FLAG_${question.flagNumber ?? 0}}`;
      if (firstCapture) {
        this.db
          .prepare(`
            INSERT INTO ctf_captures (user_id, question_id, flag_number, flag_token, captured_at_ms)
            VALUES (?, ?, ?, ?, ?)
          `)
          .run(userId, question.id, question.flagNumber ?? 0, flagToken, nowMs);
      }

      const xpAwarded = firstCapture ? question.difficulty * 75 : 25;
      this.db.prepare('UPDATE users SET xp = xp + ? WHERE id = ?').run(xpAwarded, userId);

      const streakResult = this.recordSuccessfulCompletion(userId, nowMs, false, [question.language]);

      return {
        passed: true,
        xpAwarded,
        milestoneBonusAwarded: streakResult.milestoneBonusAwarded,
        flagNumber: question.flagNumber,
        flagToken,
        firstCapture,
        editorial: question.editorial,
        dailyStreak: streakResult.dailyStreak,
        streakIncreased: streakResult.streakIncreased,
        message: firstCapture
          ? `Flag ${String(question.flagNumber ?? 0).padStart(2, '0')} captured! +${xpAwarded} XP.`
          : `Flag ${String(question.flagNumber ?? 0).padStart(2, '0')} re-verified! +${xpAwarded} XP.`,
      };
    });
  }

  // ===========================================================================
  // BOSS SESSIONS, RELIC MINTING & FAIR-PLAY SKILL ENGINE
  // ===========================================================================
  public createBossSession(
    userId: string,
    targetRelicSlug: string,
    nowMs = Date.now(),
    language: LanguageSlug | 'all' = 'python',
  ): { session: BossSessionRecord; questions: SanitizedQuestion[] } {
    this.getUserRow(userId);
    const relic = MVP_RELICS.find((r) => r.slug === targetRelicSlug);
    if (!relic) {
      throw new Error(`Unknown relic target: ${targetRelicSlug}`);
    }

    let poolRows: DbQuestionRow[];
    if (language === 'python' || language === 'all') {
      poolRows = (
        language === 'all'
          ? this.db
              .prepare(`
                SELECT q.*, t.name AS topic_name
                FROM questions q
                JOIN topics t ON t.id = q.topic_id
                WHERE q.pool = ?
              `)
              .all(relic.bossPool)
          : this.db
              .prepare(`
                SELECT q.*, t.name AS topic_name
                FROM questions q
                JOIN topics t ON t.id = q.topic_id
                WHERE q.pool = ? AND q.language = 'python'
              `)
              .all(relic.bossPool)
      ) as unknown as DbQuestionRow[];
      if (poolRows.length < 8) {
        throw new Error(`Boss pool ${relic.bossPool} must contain at least 8 questions.`);
      }
    } else {
      poolRows = this.db
        .prepare(`
          SELECT q.*, t.name AS topic_name
          FROM questions q
          JOIN topics t ON t.id = q.topic_id
          WHERE q.language = ? AND q.pool IN ('tutorial_boss', 'real_boss')
        `)
        .all(language) as unknown as DbQuestionRow[];
      if (poolRows.length < 3) {
        throw new Error(`Language ${language} boss pool must contain at least 3 questions.`);
      }
    }

    const sampled = [...poolRows].sort(() => Math.random() - 0.5).slice(0, 3);
    const id = crypto.randomUUID();
    const expiresAtMs = nowMs + BOSS_SESSION_TTL_MS;
    const payload = `${id}:${userId}:${targetRelicSlug}:${expiresAtMs}`;
    const sessionSignature = crypto
      .createHmac('sha256', SERVER_HMAC_SECRET)
      .update(payload)
      .digest('hex');

    const questionIds = sampled.map((q) => q.id);
    this.db
      .prepare(`
        INSERT INTO boss_sessions (
          id, user_id, language, target_relic_slug, boss_pool,
          question_ids_json, status, started_at_ms, expires_at_ms,
          submitted_at_ms, session_signature
        ) VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, NULL, ?)
      `)
      .run(
        id,
        userId,
        language,
        targetRelicSlug,
        relic.bossPool,
        JSON.stringify(questionIds),
        nowMs,
        expiresAtMs,
        sessionSignature,
      );

    const session: BossSessionRecord = {
      id,
      userId,
      language,
      targetRelicSlug,
      bossPool: relic.bossPool,
      questionIds,
      status: 'ACTIVE',
      startedAtMs: nowMs,
      expiresAtMs,
      submittedAtMs: null,
      sessionSignature,
    };

    return {
      session,
      questions: sampled.map((row) => sanitizeQuestionForClient(this.rowToQuestionRecord(row))),
    };
  }

  public getBossSessionForClient(
    sessionId: string,
    userId: string,
  ): { session: BossSessionRecord; questions: SanitizedQuestion[] } {
    const row = this.db
      .prepare('SELECT * FROM boss_sessions WHERE id = ?')
      .get(sessionId) as
      | {
          id: string;
          user_id: string;
          language: LanguageSlug | 'all' | null;
          target_relic_slug: string;
          boss_pool: 'tutorial_boss' | 'real_boss';
          question_ids_json: string;
          status: BossSessionStatus;
          started_at_ms: number;
          expires_at_ms: number;
          submitted_at_ms: number | null;
          session_signature: string;
        }
      | undefined;

    if (!row) throw new Error('INVALID_OR_UNVERIFIED_SESSION');
    if (row.user_id !== userId) throw new Error('PERMISSION_DENIED_CROSS_USER_SESSION');

    const questionIds = JSON.parse(row.question_ids_json) as string[];
    const questions = questionIds
      .map((qid) => this.getQuestionById(qid))
      .filter((q): q is QuestionRecord & { topicId: string } => Boolean(q))
      .map(sanitizeQuestionForClient);

    return {
      session: {
        id: row.id,
        userId: row.user_id,
        language: row.language ?? 'python',
        targetRelicSlug: row.target_relic_slug,
        bossPool: row.boss_pool,
        questionIds,
        status: row.status,
        startedAtMs: row.started_at_ms,
        expiresAtMs: row.expires_at_ms,
        submittedAtMs: row.submitted_at_ms,
        sessionSignature: row.session_signature,
      },
      questions,
    };
  }

  public processBossSubmission(
    sessionId: string,
    userId: string,
    answers: Record<string, string>,
    nowMs = Date.now(),
  ): {
    passed: boolean;
    verdict: 'ALL_INVARIANTS_SATISFIED' | 'BLIND_FAIL' | 'REJECTED';
    reason?: string;
    relicMinted?: string;
    alreadyOwned?: boolean;
    auditHash?: string;
  } {
    this.getUserRow(userId);
    const row = this.db.prepare('SELECT * FROM boss_sessions WHERE id = ?').get(sessionId) as
      | {
          id: string;
          user_id: string;
          target_relic_slug: string;
          question_ids_json: string;
          status: BossSessionStatus;
          expires_at_ms: number;
        }
      | undefined;

    if (!row) throw new Error('Invalid or unverified boss session.');
    if (row.user_id !== userId) throw new Error('Session belongs to another gladiator.');

    if (nowMs > row.expires_at_ms) {
      this.db.prepare("UPDATE boss_sessions SET status = 'EXPIRED' WHERE id = ?").run(sessionId);
      return { passed: false, verdict: 'REJECTED', reason: 'SESSION_EXPIRED' };
    }
    if (row.status !== 'ACTIVE') {
      return { passed: false, verdict: 'REJECTED', reason: 'SESSION_ALREADY_CONCLUDED' };
    }

    const questionIds = JSON.parse(row.question_ids_json) as string[];
    const sessionKeys = new Set(questionIds);
    const submittedKeys = new Set(Object.keys(answers));
    if (
      sessionKeys.size !== submittedKeys.size ||
      [...sessionKeys].some((k) => !submittedKeys.has(k))
    ) {
      this.db
        .prepare("UPDATE boss_sessions SET status = 'FAILED', submitted_at_ms = ? WHERE id = ?")
        .run(nowMs, sessionId);
      return { passed: false, verdict: 'REJECTED', reason: 'INVALID_QUESTION_SET' };
    }

    let allPassed = true;
    const bossLanguages: LanguageSlug[] = [];
    for (const qid of questionIds) {
      const q = this.getQuestionById(qid);
      if (q) bossLanguages.push(q.language);
      if (!q || !evaluateQuestion(q, answers[qid] ?? '')) {
        allPassed = false;
        break;
      }
    }

    return this.withTransaction(() => {
      const relicDef = MVP_RELICS.find((r) => r.slug === row.target_relic_slug)!;
      if (!allPassed) {
        this.db
          .prepare("UPDATE boss_sessions SET status = 'FAILED', submitted_at_ms = ? WHERE id = ?")
          .run(nowMs, sessionId);
        this.pushActivity(userId, {
          label: `Boss Trial · ${relicDef.name}`,
          kind: 'boss',
          passed: false,
          timestampMs: nowMs,
        });
        return { passed: false, verdict: 'BLIND_FAIL' as const };
      }

      const existingRelic = this.db
        .prepare('SELECT 1 AS found FROM user_relics WHERE user_id = ? AND relic_slug = ?')
        .get(userId, relicDef.slug) as { found: number } | undefined;

      this.recordSuccessfulCompletion(userId, nowMs, true, bossLanguages);
      this.pushActivity(userId, {
        label: `Boss Trial · ${relicDef.name}`,
        kind: 'boss',
        passed: true,
        timestampMs: nowMs,
      });

      this.db
        .prepare("UPDATE boss_sessions SET status = 'COMPLETED', submitted_at_ms = ? WHERE id = ?")
        .run(nowMs, sessionId);

      if (existingRelic) {
        this.db.prepare('UPDATE users SET xp = xp + 150 WHERE id = ?').run(userId);
        return {
          passed: true,
          verdict: 'ALL_INVARIANTS_SATISFIED' as const,
          alreadyOwned: true,
          relicMinted: relicDef.name,
        };
      }

      const rawAudit = `${userId}:${relicDef.slug}:${sessionId}:${nowMs}`;
      const auditHash = crypto
        .createHmac('sha256', SERVER_HMAC_SECRET)
        .update(rawAudit)
        .digest('hex');
      const mintedAt = new Date(nowMs).toISOString();

      this.db
        .prepare(`
          INSERT INTO relic_audit_ledger (id, user_id, relic_slug, relic_name, boss_session_id, minted_at, audit_hash)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          crypto.randomUUID(),
          userId,
          relicDef.slug,
          relicDef.name,
          sessionId,
          mintedAt,
          auditHash,
        );

      this.db
        .prepare(`
          INSERT INTO user_relics (user_id, relic_slug, unlocked_at, times_cast)
          VALUES (?, ?, ?, 0)
        `)
        .run(userId, relicDef.slug, mintedAt);

      this.db.prepare('UPDATE users SET xp = xp + 300 WHERE id = ?').run(userId);

      return {
        passed: true,
        verdict: 'ALL_INVARIANTS_SATISFIED' as const,
        relicMinted: relicDef.name,
        auditHash,
      };
    });
  }

  public validateAndCastSkill(
    userId: string,
    relicSlug: string,
    contextType: ContextType,
    missionKey: string,
    questionId: string,
  ): {
    allowed: boolean;
    reason?: string;
    revealedHint?: string;
    skillName?: string;
  } {
    this.getUserRow(userId);
    const owned = this.db
      .prepare('SELECT times_cast FROM user_relics WHERE user_id = ? AND relic_slug = ?')
      .get(userId, relicSlug) as { times_cast: number } | undefined;

    if (!owned) return { allowed: false, reason: 'RELIC_NOT_OWNED' };
    if (contextType === 'boss_exam') return { allowed: false, reason: 'FAIR_PLAY_BOSS_LOCKOUT' };
    if (contextType === 'ctf_arena') return { allowed: false, reason: 'FAIR_PLAY_CTF_LOCKOUT' };

    const used = this.db
      .prepare('SELECT relic_slug FROM mission_skill_usage WHERE user_id = ? AND mission_key = ?')
      .get(userId, missionKey) as { relic_slug: string } | undefined;
    if (used) {
      return {
        allowed: false,
        reason: used.relic_slug === relicSlug ? 'MAX_USES_EXHAUSTED' : 'ANOTHER_SKILL_ALREADY_USED',
      };
    }

    const question = this.getQuestionById(questionId);
    if (!question) return { allowed: false, reason: 'QUESTION_NOT_FOUND' };

    const relic = MVP_RELICS.find((r) => r.slug === relicSlug)!;
    this.withTransaction(() => {
      this.db
        .prepare('INSERT INTO mission_skill_usage (user_id, mission_key, relic_slug) VALUES (?, ?, ?)')
        .run(userId, missionKey, relicSlug);
      this.db
        .prepare('UPDATE user_relics SET times_cast = times_cast + 1 WHERE user_id = ? AND relic_slug = ?')
        .run(userId, relicSlug);
    });

    const firstLine = extractFirstSolutionLine(question.fullSolution);
    const hintText =
      relicSlug === 'storm-core'
        ? firstLine
        : relicSlug === 'tide-prism'
          ? `Invariant Trajectory (${question.topic}):\n${firstLine}`
          : `Kinetic Primer (${question.topic}):\n${firstLine}`;

    return {
      allowed: true,
      revealedHint: hintText,
      skillName: relic.skillName,
    };
  }

  public getCurriculumCounts() {
    const rows = this.db
      .prepare(`
        SELECT q.id, q.language, q.pool, q.mission_number, q.mission_title,
               q.title, t.name AS topic, q.difficulty, q.question_type
        FROM questions q
        JOIN topics t ON t.id = q.topic_id
        ORDER BY q.language ASC, q.pool ASC, q.mission_number ASC, q.id ASC
      `)
      .all() as unknown as {
      id: string;
      language: LanguageSlug;
      pool: QuestionPool;
      mission_number: number | null;
      mission_title: string | null;
      title: string;
      topic: string;
      difficulty: DifficultyTier;
      question_type: QuestionType;
    }[];

    return rows.map((r) => ({
      id: r.id,
      language: r.language,
      pool: r.pool,
      missionNumber: r.mission_number ?? undefined,
      missionTitle: r.mission_title ?? undefined,
      title: r.title,
      topic: r.topic,
      difficulty: r.difficulty,
      questionType: r.question_type,
    }));
  }

  public listPythonSnippets(userId: string): PythonPracticeSnippet[] {
    this.getUserRow(userId);
    const rows = this.db
      .prepare(`
        SELECT id, title, code, stdin_text, updated_at
        FROM python_snippets
        WHERE user_id = ?
        ORDER BY updated_at DESC, id ASC
        LIMIT 30
      `)
      .all(userId) as unknown as {
      id: string;
      title: string;
      code: string;
      stdin_text: string;
      updated_at: string;
    }[];

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      code: row.code,
      stdinText: row.stdin_text,
      updatedAt: row.updated_at,
    }));
  }

  public savePythonSnippet(
    userId: string,
    payload: { id?: string; title: string; code: string; stdinText?: string },
    nowMs = Date.now(),
  ): PythonPracticeSnippet {
    this.getUserRow(userId);
    const checked = validateSnippetInput({
      title: payload.title,
      code: payload.code,
      stdinText: payload.stdinText ?? '',
    });
    if (!checked.ok) {
      throw new Error(checked.error);
    }

    const updatedAt = new Date(nowMs).toISOString();
    const requestedId = typeof payload.id === 'string' && payload.id.trim().length > 0
      ? payload.id.trim()
      : null;

    if (requestedId) {
      const existing = this.db
        .prepare('SELECT user_id FROM python_snippets WHERE id = ?')
        .get(requestedId) as { user_id: string } | undefined;

      if (existing) {
        if (existing.user_id !== userId) {
          throw new Error('PERMISSION_DENIED: Snippet belongs to another learner.');
        }
        this.db
          .prepare(`
            UPDATE python_snippets
            SET title = ?, code = ?, stdin_text = ?, updated_at = ?
            WHERE id = ? AND user_id = ?
          `)
          .run(checked.title, checked.code, checked.stdinText, updatedAt, requestedId, userId);

        return {
          id: requestedId,
          title: checked.title,
          code: checked.code,
          stdinText: checked.stdinText,
          updatedAt,
        };
      }
    }

    const snippetId = crypto.randomUUID();
    this.db
      .prepare(`
        INSERT INTO python_snippets (id, user_id, title, code, stdin_text, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(snippetId, userId, checked.title, checked.code, checked.stdinText, updatedAt);

    return {
      id: snippetId,
      title: checked.title,
      code: checked.code,
      stdinText: checked.stdinText,
      updatedAt,
    };
  }

  public deletePythonSnippet(userId: string, snippetId: string): boolean {
    this.getUserRow(userId);
    const existing = this.db
      .prepare('SELECT user_id FROM python_snippets WHERE id = ?')
      .get(snippetId) as { user_id: string } | undefined;
    if (!existing) {
      return false;
    }
    if (existing.user_id !== userId) {
      throw new Error('PERMISSION_DENIED: Snippet belongs to another learner.');
    }
    const result = this.db
      .prepare('DELETE FROM python_snippets WHERE id = ? AND user_id = ?')
      .run(snippetId, userId);
    return result.changes > 0;
  }

  // ===========================================================================
  // ADMIN PANEL & DATA MANAGEMENT
  // ===========================================================================
  private recordAdminAudit(
    adminUserId: string,
    action: string,
    targetType: string,
    targetId: string,
    detail: string,
    nowMs = Date.now(),
  ) {
    this.db
      .prepare(`
        INSERT INTO admin_audit_log (id, admin_user_id, action, target_type, target_id, detail, timestamp_ms)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(crypto.randomUUID(), adminUserId, action, targetType, targetId, detail, nowMs);
  }

  private escapeLikePattern(term: string): string {
    return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
  }

  public getAdminPortalState(envPasscode?: string): {
    hasAdminAccount: boolean;
    needsSetup: boolean;
    usesEnvPasscode: boolean;
  } {
    const adminCnt = (
      this.db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'").get() as {
        cnt: number;
      }
    ).cnt;
    const usesEnvPasscode = Boolean(envPasscode && envPasscode.trim().length > 0);
    const hasAdminAccount = adminCnt > 0;
    return {
      hasAdminAccount,
      needsSetup: !hasAdminAccount,
      usesEnvPasscode,
    };
  }

  public setupFirstAdminAccount(
    input: {
      email: unknown;
      username?: unknown;
      password: unknown;
      passcode: unknown;
    },
    envPasscode?: string,
    nowMs = Date.now(),
  ): { user: AuthUser; sessionToken: string } {
    const state = this.getAdminPortalState(envPasscode);
    if (state.hasAdminAccount) {
      throw new Error(
        'SETUP_LOCKED: An administrator account already exists. Sign in with your admin email and password.',
      );
    }

    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    const rawUsername = typeof input.username === 'string' ? input.username.trim() : '';
    const username = rawUsername.length >= 2 ? rawUsername.slice(0, 40) : 'Workspace Admin';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Please enter a valid administrator email address.');
    }
    if (password.length < 8) {
      throw new Error('Administrator password must be at least 8 characters.');
    }

    const checkedPasscode = validateAdminPasscode(input.passcode);
    if (!checkedPasscode.ok) {
      throw new Error(checkedPasscode.error);
    }

    const cleanEnv = envPasscode?.trim() || '';
    const existingUser = this.db
      .prepare('SELECT id, role FROM users WHERE email = ?')
      .get(email) as { id: string; role: UserRole } | undefined;
    if (existingUser) {
      throw new Error(
        'That email belongs to a student account. Use a dedicated administrator email address.',
      );
    }

    const adminId = `adm_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const createdAt = new Date(nowMs).toISOString();
    const passwordHash = hashPassword(password);

    this.withTransaction(() => {
      if (cleanEnv.length > 0) {
        const expectedDigest = crypto.createHash('sha256').update(cleanEnv).digest();
        const candidateDigest = crypto.createHash('sha256').update(checkedPasscode.passcode).digest();
        if (!crypto.timingSafeEqual(expectedDigest, candidateDigest)) {
          throw new Error('INVALID_PASSCODE: Incorrect admin passcode.');
        }
      } else {
        const existingSettings = this.db
          .prepare('SELECT passcode_hash FROM admin_settings WHERE id = 1')
          .get() as { passcode_hash: string } | undefined;

        if (existingSettings) {
          if (!verifyPassword(checkedPasscode.passcode, existingSettings.passcode_hash)) {
            throw new Error('INVALID_PASSCODE: Incorrect admin passcode.');
          }
        }
      }

      this.db
        .prepare(`
          INSERT INTO users (
            id, email, username, role, password_hash, focus_realm, bio,
            daily_goal_quests, xp, daily_streak, last_active_date,
            today_date, today_completed_count, boss_passes_count,
            daily_milestone_claimed_date, daily_challenge_claimed_date,
            language_streaks_json, created_at
          ) VALUES (?, ?, ?, 'admin', ?, 'Administration', 'Workspace Administrator', 3, 0, 0, NULL, NULL, 0, 0, NULL, NULL, ?, ?)
        `)
        .run(
          adminId,
          email,
          username,
          passwordHash,
          JSON.stringify(createEmptyLanguageStreaks()),
          createdAt,
        );

      if (cleanEnv.length === 0) {
        const existingSettings = this.db
          .prepare('SELECT id FROM admin_settings WHERE id = 1')
          .get() as { id: number } | undefined;
        if (!existingSettings) {
          this.db
            .prepare(`
              INSERT INTO admin_settings (id, passcode_hash, claimed_by_user_id, claimed_at)
              VALUES (1, ?, ?, ?)
            `)
            .run(hashPassword(checkedPasscode.passcode), adminId, createdAt);
        }
      }

      this.recordAdminAudit(
        adminId,
        'ADMIN_PORTAL_SETUP',
        'user',
        adminId,
        `${email} created dedicated administrator account`,
        nowMs,
      );
    });

    const sessionToken = this.createAuthSession(adminId, nowMs);
    return {
      user: {
        id: adminId,
        email,
        username,
        role: 'admin',
        createdAt,
      },
      sessionToken,
    };
  }

  public loginAdminAccount(
    input: { email: unknown; password: unknown },
    nowMs = Date.now(),
  ): { user: AuthUser; sessionToken: string } {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';
    if (!email || !password) {
      throw new Error('INVALID_ADMIN_CREDENTIALS: Email and password are required.');
    }

    const row = this.db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email) as DbUserRow | undefined;

    if (!row || row.id.startsWith('rival_')) {
      throw new Error('INVALID_ADMIN_CREDENTIALS: Invalid administrator email or password.');
    }

    const passwordValid = verifyPassword(password, row.password_hash);
    if (!passwordValid || row.role !== 'admin') {
      this.recordAdminAudit(
        row.id,
        'ADMIN_LOGIN_FAILED',
        'user',
        row.id,
        row.role !== 'admin'
          ? `Non-admin account ${row.email} attempted /admin sign-in`
          : `Failed /admin password attempt for ${row.email}`,
        nowMs,
      );
      throw new Error('INVALID_ADMIN_CREDENTIALS: Invalid administrator email or password.');
    }

    const sessionToken = this.createAuthSession(row.id, nowMs);
    this.recordAdminAudit(
      row.id,
      'ADMIN_PORTAL_LOGIN',
      'user',
      row.id,
      `${row.email} signed in to /admin portal`,
      nowMs,
    );

    return {
      user: {
        id: row.id,
        email: row.email,
        username: row.username,
        role: 'admin',
        createdAt: row.created_at,
      },
      sessionToken,
    };
  }

  public getAdminStatus(userId: string, envPasscode?: string): AdminStatusResponse {
    const row = this.getUserRow(userId);
    const settings = this.db.prepare('SELECT id FROM admin_settings WHERE id = 1').get() as
      | { id: number }
      | undefined;
    const usesEnvPasscode = Boolean(envPasscode && envPasscode.trim().length > 0);
    const currentUserRole: UserRole = row.role === 'admin' ? 'admin' : 'learner';

    return {
      isAdmin: currentUserRole === 'admin',
      adminClaimed: Boolean(settings) || usesEnvPasscode,
      usesEnvPasscode,
      currentUserRole,
    };
  }

  public claimAdminAccess(
    userId: string,
    rawPasscode: unknown,
    envPasscode?: string,
    nowMs = Date.now(),
  ): { status: AdminStatusResponse; user: AuthUser } {
    const checked = validateAdminPasscode(rawPasscode);
    if (!checked.ok) {
      throw new Error(checked.error);
    }

    const userRow = this.getUserRow(userId);
    const cleanEnv = envPasscode?.trim() || '';

    try {
      this.withTransaction(() => {
        if (cleanEnv.length > 0) {
          const expectedDigest = crypto.createHash('sha256').update(cleanEnv).digest();
          const candidateDigest = crypto.createHash('sha256').update(checked.passcode).digest();
          if (!crypto.timingSafeEqual(expectedDigest, candidateDigest)) {
            throw new Error('INVALID_PASSCODE: Incorrect admin passcode.');
          }

          this.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(userId);
          this.recordAdminAudit(
            userId,
            'UNLOCK_ADMIN_ENV',
            'user',
            userId,
            `${userRow.email} verified server ADMIN_PASSCODE`,
            nowMs,
          );
          return;
        }

        const existing = this.db
          .prepare('SELECT passcode_hash FROM admin_settings WHERE id = 1')
          .get() as { passcode_hash: string } | undefined;

        if (!existing) {
          const passcodeHash = hashPassword(checked.passcode);
          this.db
            .prepare(`
              INSERT INTO admin_settings (id, passcode_hash, claimed_by_user_id, claimed_at)
              VALUES (1, ?, ?, ?)
            `)
            .run(passcodeHash, userId, new Date(nowMs).toISOString());

          this.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(userId);
          this.recordAdminAudit(
            userId,
            'CLAIM_FIRST_ADMIN',
            'admin_settings',
            '1',
            `${userRow.email} claimed first-run admin setup`,
            nowMs,
          );
          return;
        }

        if (!verifyPassword(checked.passcode, existing.passcode_hash)) {
          throw new Error('INVALID_PASSCODE: Incorrect admin passcode.');
        }

        this.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(userId);
        this.recordAdminAudit(
          userId,
          'UNLOCK_ADMIN_ACCESS',
          'user',
          userId,
          `${userRow.email} unlocked admin console`,
          nowMs,
        );
      });
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('INVALID_PASSCODE:')) {
        this.recordAdminAudit(
          userId,
          'ADMIN_UNLOCK_FAILED',
          'user',
          userId,
          `Failed admin passcode attempt by ${userRow.email}`,
          nowMs,
        );
      }
      throw err;
    }

    const refreshed = this.getUserRow(userId);
    return {
      status: this.getAdminStatus(userId, envPasscode),
      user: {
        id: refreshed.id,
        email: refreshed.email,
        username: refreshed.username,
        role: refreshed.role === 'admin' ? 'admin' : 'learner',
        createdAt: refreshed.created_at,
      },
    };
  }

  public rotateAdminPasscode(
    adminUserId: string,
    rawCurrentPasscode: unknown,
    rawNewPasscode: unknown,
    envPasscode?: string,
    nowMs = Date.now(),
  ): { rotated: true } {
    if (envPasscode && envPasscode.trim().length > 0) {
      throw new Error(
        'Passcode rotation is managed via the server ADMIN_PASSCODE secret. Update ADMIN_PASSCODE in Settings -> Secrets.',
      );
    }

    const currentChecked = validateAdminPasscode(rawCurrentPasscode);
    if (!currentChecked.ok) {
      throw new Error('Current admin passcode is required (at least 6 characters).');
    }
    const nextChecked = validateAdminPasscode(rawNewPasscode);
    if (!nextChecked.ok) {
      throw new Error(`New passcode: ${nextChecked.error}`);
    }

    const adminRow = this.getUserRow(adminUserId);
    const existing = this.db
      .prepare('SELECT passcode_hash FROM admin_settings WHERE id = 1')
      .get() as { passcode_hash: string } | undefined;

    if (!existing) {
      throw new Error('Admin passcode has not been claimed yet.');
    }

    if (!verifyPassword(currentChecked.passcode, existing.passcode_hash)) {
      this.recordAdminAudit(
        adminUserId,
        'ADMIN_ROTATE_FAILED',
        'admin_settings',
        '1',
        `Failed passcode rotation check by ${adminRow.email}`,
        nowMs,
      );
      throw new Error('INVALID_PASSCODE: Current admin passcode is incorrect.');
    }

    const nextHash = hashPassword(nextChecked.passcode);
    this.withTransaction(() => {
      this.db
        .prepare(`
          UPDATE admin_settings
          SET passcode_hash = ?, claimed_by_user_id = ?, claimed_at = ?
          WHERE id = 1
        `)
        .run(nextHash, adminUserId, new Date(nowMs).toISOString());

      this.recordAdminAudit(
        adminUserId,
        'ROTATE_ADMIN_PASSCODE',
        'admin_settings',
        '1',
        `${adminRow.email} rotated the workspace admin passcode`,
        nowMs,
      );
    });

    return { rotated: true };
  }

  public getAdminOverview(nowMs = Date.now()): AdminOverviewStats {
    const todayStr = this.toUtcDateString(nowMs);
    const cutoff24h = nowMs - MS_PER_DAY;

    const userAgg = this.db
      .prepare(`
        SELECT
          COUNT(*) AS total_users,
          SUM(CASE WHEN id LIKE 'rival_%' THEN 1 ELSE 0 END) AS benchmark_rivals,
          SUM(CASE WHEN id NOT LIKE 'rival_%' AND role = 'learner' THEN 1 ELSE 0 END) AS learner_accounts,
          SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS admin_accounts,
          SUM(CASE WHEN last_active_date = ? THEN 1 ELSE 0 END) AS active_today,
          COALESCE(SUM(xp), 0) AS total_xp
        FROM users
      `)
      .get(todayStr) as {
      total_users: number;
      benchmark_rivals: number;
      learner_accounts: number;
      admin_accounts: number;
      active_today: number;
      total_xp: number;
    };

    const actAgg = this.db
      .prepare(`
        SELECT
          COUNT(*) AS total_activities,
          SUM(CASE WHEN timestamp_ms >= ? THEN 1 ELSE 0 END) AS activities_24h,
          SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END) AS passed_activities
        FROM user_activity
      `)
      .get(cutoff24h) as {
      total_activities: number;
      activities_24h: number;
      passed_activities: number;
    };

    const qAgg = this.db
      .prepare(`
        SELECT
          COUNT(*) AS total_questions,
          SUM(CASE WHEN pool = 'lesson' THEN 1 ELSE 0 END) AS lesson_questions,
          SUM(CASE WHEN pool = 'ctf_arena' THEN 1 ELSE 0 END) AS ctf_questions,
          SUM(CASE WHEN pool = 'adaptive_practice' THEN 1 ELSE 0 END) AS adaptive_questions,
          SUM(CASE WHEN pool IN ('tutorial_boss', 'real_boss') THEN 1 ELSE 0 END) AS boss_questions
        FROM questions
      `)
      .get() as {
      total_questions: number;
      lesson_questions: number;
      ctf_questions: number;
      adaptive_questions: number;
      boss_questions: number;
    };

    const snippetCnt = (
      this.db.prepare('SELECT COUNT(*) AS cnt FROM python_snippets').get() as { cnt: number }
    ).cnt;
    const relicCnt = (
      this.db.prepare('SELECT COUNT(*) AS cnt FROM user_relics').get() as { cnt: number }
    ).cnt;
    const ctfCnt = (
      this.db.prepare('SELECT COUNT(*) AS cnt FROM ctf_captures').get() as { cnt: number }
    ).cnt;
    const auditCnt = (
      this.db.prepare('SELECT COUNT(*) AS cnt FROM admin_audit_log').get() as { cnt: number }
    ).cnt;

    const totalActivities = Number(actAgg.total_activities ?? 0);
    const passedActivities = Number(actAgg.passed_activities ?? 0);

    return {
      totalUsers: Number(userAgg.total_users ?? 0),
      learnerAccounts: Number(userAgg.learner_accounts ?? 0),
      adminAccounts: Number(userAgg.admin_accounts ?? 0),
      benchmarkRivals: Number(userAgg.benchmark_rivals ?? 0),
      activeUsersToday: Number(userAgg.active_today ?? 0),
      totalXpAcrossUsers: Number(userAgg.total_xp ?? 0),
      totalActivities,
      activitiesLast24h: Number(actAgg.activities_24h ?? 0),
      passedActivities,
      overallPassRatePct:
        totalActivities > 0 ? Math.round((passedActivities / totalActivities) * 100) : 0,
      totalQuestions: Number(qAgg.total_questions ?? 0),
      lessonQuestions: Number(qAgg.lesson_questions ?? 0),
      ctfQuestions: Number(qAgg.ctf_questions ?? 0),
      adaptiveQuestions: Number(qAgg.adaptive_questions ?? 0),
      bossQuestions: Number(qAgg.boss_questions ?? 0),
      totalSnippets: Number(snippetCnt ?? 0),
      totalRelicsUnlocked: Number(relicCnt ?? 0),
      totalCtfCaptures: Number(ctfCnt ?? 0),
      totalAuditLogs: Number(auditCnt ?? 0),
    };
  }

  public listAdminActivities(query: {
    search?: unknown;
    kind?: unknown;
    outcome?: unknown;
    limit?: unknown;
  }): AdminActivityRecord[] {
    const filters = normalizeActivityFilters(query);
    const results: AdminActivityRecord[] = [];
    const likeTerm = filters.search ? `%${this.escapeLikePattern(filters.search)}%` : null;

    if (filters.kind !== 'admin') {
      const clauses: string[] = [];
      const params: Array<string | number> = [];

      if (filters.kind !== 'all') {
        clauses.push('ua.kind = ?');
        params.push(filters.kind);
      }
      if (filters.outcome === 'passed') {
        clauses.push('ua.passed = 1');
      } else if (filters.outcome === 'failed') {
        clauses.push('ua.passed = 0');
      }
      if (likeTerm) {
        clauses.push(
          "(u.username LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR ua.label LIKE ? ESCAPE '\\')",
        );
        params.push(likeTerm, likeTerm, likeTerm);
      }

      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      params.push(filters.limit);

      const rows = this.db
        .prepare(`
          SELECT
            ua.id,
            ua.user_id,
            ua.label,
            ua.kind,
            ua.passed,
            ua.timestamp_ms,
            u.username,
            u.email,
            u.role
          FROM user_activity ua
          JOIN users u ON u.id = ua.user_id
          ${whereSql}
          ORDER BY ua.timestamp_ms DESC
          LIMIT ?
        `)
        .all(...params) as Array<{
        id: string;
        user_id: string;
        label: string;
        kind: 'mission' | 'boss' | 'adaptive' | 'ctf' | 'milestone';
        passed: number;
        timestamp_ms: number;
        username: string;
        email: string;
        role: UserRole;
      }>;

      for (const r of rows) {
        results.push({
          id: r.id,
          userId: r.user_id,
          username: r.username,
          email: r.email,
          userRole: r.role === 'admin' ? 'admin' : 'learner',
          source: 'user_activity',
          label: r.label,
          kind: r.kind,
          passed: r.passed === 1,
          timestampMs: r.timestamp_ms,
        });
      }
    }

    if ((filters.kind === 'all' || filters.kind === 'admin') && filters.outcome !== 'failed') {
      const auditClauses: string[] = [];
      const auditParams: Array<string | number> = [];

      if (likeTerm) {
        auditClauses.push(
          "(u.username LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR al.action LIKE ? ESCAPE '\\' OR al.detail LIKE ? ESCAPE '\\')",
        );
        auditParams.push(likeTerm, likeTerm, likeTerm, likeTerm);
      }
      const auditWhere = auditClauses.length > 0 ? `WHERE ${auditClauses.join(' AND ')}` : '';
      auditParams.push(filters.limit);

      const auditRows = this.db
        .prepare(`
          SELECT
            al.id,
            al.admin_user_id,
            al.action,
            al.target_type,
            al.target_id,
            al.detail,
            al.timestamp_ms,
            u.username,
            u.email,
            u.role
          FROM admin_audit_log al
          JOIN users u ON u.id = al.admin_user_id
          ${auditWhere}
          ORDER BY al.timestamp_ms DESC
          LIMIT ?
        `)
        .all(...auditParams) as Array<{
        id: string;
        admin_user_id: string;
        action: string;
        target_type: string;
        target_id: string;
        detail: string;
        timestamp_ms: number;
        username: string;
        email: string;
        role: UserRole;
      }>;

      for (const a of auditRows) {
        results.push({
          id: `audit_${a.id}`,
          userId: a.admin_user_id,
          username: a.username,
          email: a.email,
          userRole: a.role === 'admin' ? 'admin' : 'learner',
          source: 'admin_audit',
          label: `[${a.action}] ${a.detail}`,
          kind: 'admin',
          passed: true,
          timestampMs: a.timestamp_ms,
          targetType: a.target_type,
          targetId: a.target_id,
        });
      }
    }

    results.sort((a, b) => b.timestampMs - a.timestampMs);
    return results.slice(0, filters.limit);
  }

  public deleteAdminActivity(adminUserId: string, activityId: string, nowMs = Date.now()): boolean {
    const cleanId = activityId.trim();
    const existing = this.db
      .prepare('SELECT id, user_id, label FROM user_activity WHERE id = ?')
      .get(cleanId) as { id: string; user_id: string; label: string } | undefined;
    if (!existing) {
      return false;
    }
    const result = this.db.prepare('DELETE FROM user_activity WHERE id = ?').run(cleanId);
    if (result.changes > 0) {
      this.recordAdminAudit(
        adminUserId,
        'DELETE_ACTIVITY',
        'user_activity',
        cleanId,
        `Removed activity "${existing.label}" for user ${existing.user_id}`,
        nowMs,
      );
    }
    return result.changes > 0;
  }

  public listAdminUsers(search?: string): AdminUserSummary[] {
    const trimmed = typeof search === 'string' ? search.trim().slice(0, 100) : '';
    const likeTerm = trimmed ? `%${this.escapeLikePattern(trimmed)}%` : null;
    const whereSql = likeTerm
      ? "WHERE u.username LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR u.focus_realm LIKE ? ESCAPE '\\' OR u.role LIKE ? ESCAPE '\\'"
      : '';
    const params = likeTerm ? [likeTerm, likeTerm, likeTerm, likeTerm] : [];

    const rows = this.db
      .prepare(`
        SELECT
          u.id,
          u.email,
          u.username,
          u.role,
          u.focus_realm,
          u.xp,
          u.daily_streak,
          u.daily_goal_quests,
          u.created_at,
          u.last_active_date,
          (SELECT COUNT(*) FROM user_relics ur WHERE ur.user_id = u.id) AS relic_count,
          (SELECT COUNT(DISTINCT p.question_id) FROM progress p WHERE p.user_id = u.id AND p.cleared = 1) AS cleared_count,
          (SELECT COUNT(*) FROM ctf_captures cc WHERE cc.user_id = u.id) AS ctf_count,
          (SELECT COUNT(*) FROM python_snippets ps WHERE ps.user_id = u.id) AS snippet_count,
          (SELECT COUNT(*) FROM user_activity ua WHERE ua.user_id = u.id) AS activity_count
        FROM users u
        ${whereSql}
        ORDER BY
          CASE WHEN u.role = 'admin' THEN 0 ELSE 1 END ASC,
          CASE WHEN u.id LIKE 'rival_%' THEN 1 ELSE 0 END ASC,
          u.xp DESC,
          u.created_at DESC
      `)
      .all(...params) as Array<{
      id: string;
      email: string;
      username: string;
      role: UserRole;
      focus_realm: string;
      xp: number;
      daily_streak: number;
      daily_goal_quests: number;
      created_at: string;
      last_active_date: string | null;
      relic_count: number;
      cleared_count: number;
      ctf_count: number;
      snippet_count: number;
      activity_count: number;
    }>;

    return rows.map((r) => {
      const level = Math.floor(r.xp / 250) + 1;
      const unlockedRelicCount = Number(r.relic_count ?? 0);
      return {
        id: r.id,
        email: r.email,
        username: r.username,
        role: r.role === 'admin' ? 'admin' : 'learner',
        isBenchmarkRival: r.id.startsWith('rival_'),
        focusRealm: r.focus_realm,
        xp: r.xp,
        level,
        rankTitle: this.computeRankTitle(level, unlockedRelicCount),
        dailyStreak: r.daily_streak,
        dailyGoalQuests: r.daily_goal_quests,
        unlockedRelicCount,
        clearedQuestionsCount: Number(r.cleared_count ?? 0),
        ctfFlagsCount: Number(r.ctf_count ?? 0),
        snippetCount: Number(r.snippet_count ?? 0),
        activityCount: Number(r.activity_count ?? 0),
        createdAt: r.created_at,
        lastActiveDate: r.last_active_date,
      };
    });
  }

  public getAdminUserDetail(userId: string): AdminUserDetail {
    const row = this.getUserRow(userId);
    const summary = this.listAdminUsers().find((u) => u.id === userId);
    if (!summary) {
      throw new Error(`User not found: ${userId}`);
    }

    const relicRows = this.db
      .prepare('SELECT relic_slug, unlocked_at, times_cast FROM user_relics WHERE user_id = ?')
      .all(userId) as Array<{ relic_slug: string; unlocked_at: string; times_cast: number }>;

    const activityRows = this.db
      .prepare(`
        SELECT id, label, kind, passed, timestamp_ms
        FROM user_activity
        WHERE user_id = ?
        ORDER BY timestamp_ms DESC
        LIMIT 25
      `)
      .all(userId) as Array<{
      id: string;
      label: string;
      kind: LearnerActivityItem['kind'];
      passed: number;
      timestamp_ms: number;
    }>;

    const snippetRows = this.db
      .prepare(`
        SELECT id, title, updated_at, LENGTH(code) AS code_len
        FROM python_snippets
        WHERE user_id = ?
        ORDER BY updated_at DESC
      `)
      .all(userId) as Array<{ id: string; title: string; updated_at: string; code_len: number }>;

    const progAgg = this.db
      .prepare(`
        SELECT
          COUNT(*) AS total_attempts,
          SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END) AS passed_attempts
        FROM progress
        WHERE user_id = ?
      `)
      .get(userId) as { total_attempts: number; passed_attempts: number };

    const totalAttempts = Number(progAgg.total_attempts ?? 0);
    const passedAttempts = Number(progAgg.passed_attempts ?? 0);

    return {
      user: {
        ...summary,
        bio: row.bio,
        todayCompletedCount: row.today_completed_count,
        bossPassesCount: row.boss_passes_count,
        featuredRelicSlug: row.featured_relic_slug ?? null,
      },
      unlockedRelics: relicRows.map((r) => ({
        slug: r.relic_slug,
        unlockedAt: r.unlocked_at,
        timesCast: r.times_cast,
      })),
      recentActivities: activityRows.map((a) => ({
        id: a.id,
        label: a.label,
        kind: a.kind,
        passed: a.passed === 1,
        timestampMs: a.timestamp_ms,
      })),
      snippets: snippetRows.map((s) => ({
        id: s.id,
        title: s.title,
        updatedAt: s.updated_at,
        codeLength: Number(s.code_len ?? 0),
      })),
      progressStats: {
        totalAttempts,
        passedAttempts,
        accuracyPct: totalAttempts > 0 ? Math.round((passedAttempts / totalAttempts) * 100) : 0,
      },
    };
  }

  public updateAdminUser(
    adminUserId: string,
    targetUserId: string,
    rawUpdates: unknown,
    nowMs = Date.now(),
  ): AdminUserDetail {
    const existing = this.getUserRow(targetUserId);
    const checked = validateAdminUserUpdate(rawUpdates);
    if (!checked.ok) {
      throw new Error(checked.error);
    }

    const updates = checked.updates;
    const setClauses: string[] = [];
    const params: Array<string | number> = [];
    const changedKeys: string[] = [];

    if (updates.role !== undefined && updates.role !== (existing.role === 'admin' ? 'admin' : 'learner')) {
      if (updates.role === 'learner' && existing.role === 'admin') {
        const adminCnt = (
          this.db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'").get() as {
            cnt: number;
          }
        ).cnt;
        if (adminCnt <= 1) {
          throw new Error('Cannot demote the only remaining admin account.');
        }
      }
      if (updates.role === 'admin' && targetUserId.startsWith('rival_')) {
        throw new Error('Benchmark rival profiles cannot be granted admin privileges.');
      }
      setClauses.push('role = ?');
      params.push(updates.role);
      changedKeys.push(`role=${updates.role}`);
    }

    if (updates.email !== undefined && updates.email !== existing.email) {
      const conflict = this.db
        .prepare('SELECT id FROM users WHERE email = ? AND id != ?')
        .get(updates.email, targetUserId) as { id: string } | undefined;
      if (conflict) {
        throw new Error('Another account already uses that email address.');
      }
      setClauses.push('email = ?');
      params.push(updates.email);
      changedKeys.push('email');
    }

    if (updates.username !== undefined) {
      setClauses.push('username = ?');
      params.push(updates.username);
      changedKeys.push('username');
    }
    if (updates.focusRealm !== undefined) {
      setClauses.push('focus_realm = ?');
      params.push(updates.focusRealm);
      changedKeys.push('focusRealm');
    }
    if (updates.bio !== undefined) {
      setClauses.push('bio = ?');
      params.push(updates.bio);
      changedKeys.push('bio');
    }
    if (updates.xp !== undefined) {
      setClauses.push('xp = ?');
      params.push(updates.xp);
      changedKeys.push(`xp=${updates.xp}`);
    }
    if (updates.dailyStreak !== undefined) {
      setClauses.push('daily_streak = ?');
      params.push(updates.dailyStreak);
      changedKeys.push(`dailyStreak=${updates.dailyStreak}`);
    }
    if (updates.dailyGoalQuests !== undefined) {
      setClauses.push('daily_goal_quests = ?');
      params.push(updates.dailyGoalQuests);
      changedKeys.push(`dailyGoalQuests=${updates.dailyGoalQuests}`);
    }

    if (setClauses.length > 0) {
      params.push(targetUserId);
      this.withTransaction(() => {
        this.db
          .prepare(`UPDATE users SET ${setClauses.join(', ')} WHERE id = ?`)
          .run(...params);

        if (updates.role === 'learner' && existing.role === 'admin') {
          this.db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(targetUserId);
        }

        this.recordAdminAudit(
          adminUserId,
          'UPDATE_USER',
          'user',
          targetUserId,
          `Updated ${existing.email} (${changedKeys.join(', ')})`,
          nowMs,
        );
      });
    }

    return this.getAdminUserDetail(targetUserId);
  }

  public toggleAdminUserRelic(
    adminUserId: string,
    targetUserId: string,
    relicSlug: string,
    grant: boolean,
    nowMs = Date.now(),
  ): AdminUserDetail {
    const target = this.getUserRow(targetUserId);
    const relicDef = MVP_RELICS.find((r) => r.slug === relicSlug);
    if (!relicDef) {
      throw new Error(`Unknown relic slug: ${relicSlug}`);
    }

    this.withTransaction(() => {
      if (grant) {
        this.db
          .prepare(`
            INSERT OR IGNORE INTO user_relics (user_id, relic_slug, unlocked_at, times_cast)
            VALUES (?, ?, ?, 0)
          `)
          .run(targetUserId, relicSlug, new Date(nowMs).toISOString());
        this.recordAdminAudit(
          adminUserId,
          'GRANT_RELIC',
          'user',
          targetUserId,
          `Granted ${relicDef.name} to ${target.email}`,
          nowMs,
        );
      } else {
        this.db
          .prepare('DELETE FROM user_relics WHERE user_id = ? AND relic_slug = ?')
          .run(targetUserId, relicSlug);
        if (target.featured_relic_slug === relicSlug) {
          this.db
            .prepare('UPDATE users SET featured_relic_slug = NULL WHERE id = ?')
            .run(targetUserId);
        }
        this.recordAdminAudit(
          adminUserId,
          'REVOKE_RELIC',
          'user',
          targetUserId,
          `Revoked ${relicDef.name} from ${target.email}`,
          nowMs,
        );
      }
    });

    return this.getAdminUserDetail(targetUserId);
  }

  public resetAdminUserProgress(
    adminUserId: string,
    targetUserId: string,
    nowMs = Date.now(),
  ): AdminUserDetail {
    const target = this.getUserRow(targetUserId);
    this.resetUser(targetUserId);
    this.recordAdminAudit(
      adminUserId,
      'RESET_USER_PROGRESS',
      'user',
      targetUserId,
      `Reset XP, streaks, relics, CTF captures, and snippets for ${target.email}`,
      nowMs,
    );
    return this.getAdminUserDetail(targetUserId);
  }

  public deleteAdminUser(
    adminUserId: string,
    targetUserId: string,
    nowMs = Date.now(),
  ): boolean {
    if (adminUserId === targetUserId) {
      throw new Error('You cannot delete your own active admin account.');
    }
    const target = this.db
      .prepare('SELECT id, email, role FROM users WHERE id = ?')
      .get(targetUserId) as { id: string; email: string; role: UserRole } | undefined;
    if (!target) {
      return false;
    }
    if (target.role === 'admin') {
      const adminCnt = (
        this.db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'").get() as {
          cnt: number;
        }
      ).cnt;
      if (adminCnt <= 1) {
        throw new Error('Cannot delete the only remaining admin account.');
      }
    }

    this.withTransaction(() => {
      this.recordAdminAudit(
        adminUserId,
        'DELETE_USER',
        'user',
        targetUserId,
        `Deleted account ${target.email}`,
        nowMs,
      );
      this.db.prepare('DELETE FROM users WHERE id = ?').run(targetUserId);
    });
    return true;
  }

  public listAdminQuestions(filters: {
    language?: string;
    pool?: string;
    search?: string;
  } = {}): AdminQuestionSummary[] {
    const clauses: string[] = [];
    const params: string[] = [];

    if (
      filters.language &&
      filters.language !== 'all' &&
      ['python', 'sql', 'html_css', 'javascript'].includes(filters.language)
    ) {
      clauses.push('q.language = ?');
      params.push(filters.language);
    }
    if (
      filters.pool &&
      filters.pool !== 'all' &&
      ['lesson', 'tutorial_boss', 'real_boss', 'adaptive_practice', 'ctf_arena'].includes(
        filters.pool,
      )
    ) {
      clauses.push('q.pool = ?');
      params.push(filters.pool);
    }
    const trimmedSearch = typeof filters.search === 'string' ? filters.search.trim().slice(0, 100) : '';
    if (trimmedSearch) {
      const likeTerm = `%${this.escapeLikePattern(trimmedSearch)}%`;
      clauses.push(
        "(q.id LIKE ? ESCAPE '\\' OR q.title LIKE ? ESCAPE '\\' OR t.name LIKE ? ESCAPE '\\' OR q.prompt LIKE ? ESCAPE '\\')",
      );
      params.push(likeTerm, likeTerm, likeTerm, likeTerm);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`
        SELECT
          q.*,
          t.name AS topic_name,
          (SELECT COUNT(*) FROM progress p WHERE p.question_id = q.id) AS attempt_count,
          (SELECT COUNT(*) FROM progress p WHERE p.question_id = q.id AND p.passed = 1) AS pass_count
        FROM questions q
        JOIN topics t ON t.id = q.topic_id
        ${whereSql}
        ORDER BY q.language ASC, q.pool ASC, COALESCE(q.mission_number, 999) ASC, COALESCE(q.flag_number, 999) ASC, q.id ASC
      `)
      .all(...params) as unknown as Array<
      DbQuestionRow & { attempt_count: number; pass_count: number }
    >;

    return rows.map((row) => {
      const record = this.rowToQuestionRecord(row);
      return {
        id: record.id,
        language: record.language,
        pool: record.pool,
        topic: record.topic,
        title: record.title,
        difficulty: record.difficulty,
        questionType: record.questionType,
        missionNumber: record.missionNumber,
        missionTitle: record.missionTitle,
        flagNumber: record.flagNumber,
        flagToken: record.flagToken,
        prompt: record.prompt,
        starterCode: record.starterCode,
        sampleCase: record.sampleCase,
        editorial: record.editorial,
        canonicalAnswer: record.canonicalAnswer,
        acceptedVariants: record.acceptedVariants,
        fullSolution: record.fullSolution,
        tapChips: record.tapChips,
        attemptCount: Number(row.attempt_count ?? 0),
        passCount: Number(row.pass_count ?? 0),
      };
    });
  }

  public upsertAdminQuestion(
    adminUserId: string,
    rawPayload: unknown,
    nowMs = Date.now(),
  ): AdminQuestionSummary {
    const checked = validateAdminQuestionInput(rawPayload);
    if (!checked.ok) {
      throw new Error(checked.error);
    }

    const data = checked.data;
    const questionId =
      data.id ||
      `CUSTOM-${data.language.toUpperCase()}-${crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()}`;
    const topicId = createTopicId(data.language, data.topic);
    const trackMeta = LANGUAGE_TRACKS.find((t) => t.id === data.language);

    const existing = this.db.prepare('SELECT id FROM questions WHERE id = ?').get(questionId) as
      | { id: string }
      | undefined;

    this.withTransaction(() => {
      this.db
        .prepare(`
          INSERT OR IGNORE INTO topics (id, slug, language, name, description)
          VALUES (?, ?, ?, ?, ?)
        `)
        .run(
          topicId,
          topicId.replace('::', '-'),
          data.language,
          data.topic,
          `${trackMeta?.label || data.language} · ${data.topic}`,
        );

      this.db
        .prepare(`
          INSERT INTO questions (
            id, topic_id, language, pool, mission_number, mission_title,
            flag_number, flag_token, title, difficulty, question_type,
            prompt, starter_code, sample_case, editorial, canonical_answer,
            accepted_variants_json, full_solution, tap_chips_json, updated_by_admin
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
          ON CONFLICT(id) DO UPDATE SET
            topic_id = excluded.topic_id,
            language = excluded.language,
            pool = excluded.pool,
            mission_number = excluded.mission_number,
            mission_title = excluded.mission_title,
            flag_number = excluded.flag_number,
            flag_token = excluded.flag_token,
            title = excluded.title,
            difficulty = excluded.difficulty,
            question_type = excluded.question_type,
            prompt = excluded.prompt,
            starter_code = excluded.starter_code,
            sample_case = excluded.sample_case,
            editorial = excluded.editorial,
            canonical_answer = excluded.canonical_answer,
            accepted_variants_json = excluded.accepted_variants_json,
            full_solution = excluded.full_solution,
            tap_chips_json = excluded.tap_chips_json,
            updated_by_admin = 1
        `)
        .run(
          questionId,
          topicId,
          data.language,
          data.pool,
          data.missionNumber ?? null,
          data.missionTitle ?? null,
          data.flagNumber ?? null,
          data.flagToken ?? null,
          data.title,
          data.difficulty,
          data.questionType,
          data.prompt,
          data.starterCode,
          data.sampleCase,
          data.editorial,
          data.canonicalAnswer,
          JSON.stringify(data.acceptedVariants),
          data.fullSolution,
          data.tapChips ? JSON.stringify(data.tapChips) : null,
        );

      this.recordAdminAudit(
        adminUserId,
        existing ? 'UPDATE_QUESTION' : 'CREATE_QUESTION',
        'question',
        questionId,
        `${existing ? 'Updated' : 'Created'} ${data.language}/${data.pool} question "${data.title}"`,
        nowMs,
      );
    });

    const saved = this.listAdminQuestions({ search: questionId }).find((q) => q.id === questionId);
    if (!saved) {
      throw new Error(`Failed to reload saved question ${questionId}`);
    }
    return saved;
  }

  public deleteAdminQuestion(
    adminUserId: string,
    questionId: string,
    nowMs = Date.now(),
  ): boolean {
    const cleanId = questionId.trim();
    const existing = this.db
      .prepare('SELECT id, title, language, pool FROM questions WHERE id = ?')
      .get(cleanId) as { id: string; title: string; language: string; pool: string } | undefined;
    if (!existing) {
      return false;
    }

    this.withTransaction(() => {
      this.db.prepare('DELETE FROM questions WHERE id = ?').run(cleanId);
      this.recordAdminAudit(
        adminUserId,
        'DELETE_QUESTION',
        'question',
        cleanId,
        `Deleted ${existing.language}/${existing.pool} question "${existing.title}"`,
        nowMs,
      );
    });
    return true;
  }

  public listAdminSnippets(search?: string): AdminSnippetRecord[] {
    const trimmed = typeof search === 'string' ? search.trim().slice(0, 100) : '';
    const likeTerm = trimmed ? `%${this.escapeLikePattern(trimmed)}%` : null;
    const whereSql = likeTerm
      ? "WHERE ps.title LIKE ? ESCAPE '\\' OR ps.code LIKE ? ESCAPE '\\' OR u.username LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\'"
      : '';
    const params = likeTerm ? [likeTerm, likeTerm, likeTerm, likeTerm] : [];

    const rows = this.db
      .prepare(`
        SELECT
          ps.id,
          ps.user_id,
          ps.title,
          ps.code,
          ps.stdin_text,
          ps.updated_at,
          u.username,
          u.email
        FROM python_snippets ps
        JOIN users u ON u.id = ps.user_id
        ${whereSql}
        ORDER BY ps.updated_at DESC
        LIMIT 200
      `)
      .all(...params) as Array<{
      id: string;
      user_id: string;
      title: string;
      code: string;
      stdin_text: string;
      updated_at: string;
      username: string;
      email: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      username: r.username,
      email: r.email,
      title: r.title,
      code: r.code,
      stdinText: r.stdin_text,
      updatedAt: r.updated_at,
    }));
  }

  public deleteAdminSnippet(
    adminUserId: string,
    snippetId: string,
    nowMs = Date.now(),
  ): boolean {
    const cleanId = snippetId.trim();
    const existing = this.db
      .prepare('SELECT id, user_id, title FROM python_snippets WHERE id = ?')
      .get(cleanId) as { id: string; user_id: string; title: string } | undefined;
    if (!existing) {
      return false;
    }

    const result = this.db.prepare('DELETE FROM python_snippets WHERE id = ?').run(cleanId);
    if (result.changes > 0) {
      this.recordAdminAudit(
        adminUserId,
        'DELETE_SNIPPET',
        'python_snippet',
        cleanId,
        `Deleted Python snippet "${existing.title}" owned by ${existing.user_id}`,
        nowMs,
      );
    }
    return result.changes > 0;
  }

  public listAdminAuditLogs(limit = 100): AdminAuditEntry[] {
    const safeLimit = Math.max(10, Math.min(250, Math.floor(limit)));
    const rows = this.db
      .prepare(`
        SELECT
          al.id,
          al.admin_user_id,
          al.action,
          al.target_type,
          al.target_id,
          al.detail,
          al.timestamp_ms,
          u.username AS admin_username
        FROM admin_audit_log al
        JOIN users u ON u.id = al.admin_user_id
        ORDER BY al.timestamp_ms DESC
        LIMIT ?
      `)
      .all(safeLimit) as Array<{
      id: string;
      admin_user_id: string;
      action: string;
      target_type: string;
      target_id: string;
      detail: string;
      timestamp_ms: number;
      admin_username: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      adminUserId: r.admin_user_id,
      adminUsername: r.admin_username,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      detail: r.detail,
      timestampMs: r.timestamp_ms,
    }));
  }

  public exportAdminDataBundle(adminUserId: string, nowMs = Date.now()): AdminExportBundle {
    this.recordAdminAudit(
      adminUserId,
      'EXPORT_DATA_BUNDLE',
      'database',
      'codexbase',
      'Exported JSON snapshot of users, activities, questions, snippets, and audit log',
      nowMs,
    );

    return {
      exportedAt: new Date(nowMs).toISOString(),
      overview: this.getAdminOverview(nowMs),
      users: this.listAdminUsers(),
      activities: this.listAdminActivities({ limit: 250 }),
      questions: this.listAdminQuestions(),
      snippets: this.listAdminSnippets(),
      auditLogs: this.listAdminAuditLogs(200),
    };
  }
}
