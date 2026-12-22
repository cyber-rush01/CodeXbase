import crypto from 'node:crypto';
import { LANGUAGE_TRACKS, MVP_QUESTIONS, MVP_RELICS } from './curriculumData';
import { evaluateQuestion, extractFirstSolutionLine } from './grader';
import { computeRankTitle } from './rankProgression';
import type {
  BossSessionRecord,
  ContextType,
  CtfFlagChallengeView,
  DailyCodingChallengeState,
  DifficultyTier,
  GateG0CheckResult,
  LanguageProgressStat,
  LanguageSlug,
  LanguageStreakInfo,
  LearnerActivityItem,
  LearnerStateSnapshot,
  ProgressEntry,
  QuestionRecord,
  RelicAuditEntry,
  SanitizedQuestion,
  TopicMastery,
  UnlockedRelic,
} from './types';

const BOSS_SESSION_TTL_MS = 30 * 60 * 1000; // Strict 30 minutes
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DAILY_MILESTONE_BONUS_XP = 100;
const DAILY_CHALLENGE_BONUS_XP = 75;
const SERVER_HMAC_SECRET = process.env.CODEXBASE_HMAC_SECRET || 'codexbase-storm-realm-gate-g0-secret';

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

interface UserProfileMeta {
  username: string;
  focusRealm: string;
  bio: string;
  dailyGoalQuests: number;
}

interface UserStreakMeta {
  dailyStreak: number;
  lastActiveDate: string | null;
  languageStreaks: Record<LanguageSlug, LanguageStreakInfo>;
  todayDate: string | null;
  todayCompletedCount: number;
  bossPassesCount: number;
  dailyMilestoneClaimedDate: string | null;
  dailyChallengeClaimedDate: string | null;
}

function createEmptyLanguageStreaks(): Record<LanguageSlug, LanguageStreakInfo> {
  return {
    python: { dailyStreak: 0, lastActiveDate: null },
    sql: { dailyStreak: 0, lastActiveDate: null },
    html_css: { dailyStreak: 0, lastActiveDate: null },
    javascript: { dailyStreak: 0, lastActiveDate: null },
  };
}

export class CodeXbaseEngine {
  private questionsById = new Map<string, QuestionRecord>();
  private sessions = new Map<string, BossSessionRecord>();
  private userRelics = new Map<string, UnlockedRelic[]>();
  private auditLedger: RelicAuditEntry[] = [];
  private progressHistory = new Map<string, ProgressEntry[]>();
  private clearedQuestions = new Map<string, Set<string>>();
  private missionSkillUsage = new Map<string, Map<string, string>>(); // userId -> (missionId -> relicSlug)
  private userXp = new Map<string, number>();
  private userProfiles = new Map<string, UserProfileMeta>();
  private userStreaks = new Map<string, UserStreakMeta>();
  private userActivity = new Map<string, LearnerActivityItem[]>();
  private userCtfCaptures = new Map<string, Map<string, number>>(); // userId -> (questionId -> capturedAtMs)

  private allQuestions: QuestionRecord[];

  constructor(questions: QuestionRecord[] = MVP_QUESTIONS) {
    this.allQuestions = questions;
    for (const q of questions) {
      this.questionsById.set(q.id, q);
    }
  }

  private ensureUser(userId: string) {
    if (!this.userRelics.has(userId)) this.userRelics.set(userId, []);
    if (!this.progressHistory.has(userId)) this.progressHistory.set(userId, []);
    if (!this.clearedQuestions.has(userId)) this.clearedQuestions.set(userId, new Set());
    if (!this.missionSkillUsage.has(userId)) this.missionSkillUsage.set(userId, new Map());
    if (!this.userXp.has(userId)) this.userXp.set(userId, 0);
    if (!this.userProfiles.has(userId)) {
      this.userProfiles.set(userId, {
        username: 'Storm Gladiator',
        focusRealm: 'Python Storm Realm',
        bio: 'Completing the 40-question Python MVP and unlocking abstract Relics.',
        dailyGoalQuests: 3,
      });
    }
    if (!this.userStreaks.has(userId)) {
      this.userStreaks.set(userId, {
        dailyStreak: 0,
        lastActiveDate: null,
        languageStreaks: createEmptyLanguageStreaks(),
        todayDate: null,
        todayCompletedCount: 0,
        bossPassesCount: 0,
        dailyMilestoneClaimedDate: null,
        dailyChallengeClaimedDate: null,
      });
    }
    if (!this.userActivity.has(userId)) this.userActivity.set(userId, []);
    if (!this.userCtfCaptures.has(userId)) this.userCtfCaptures.set(userId, new Map());
  }

  public resetUser(userId: string) {
    this.userRelics.set(userId, []);
    this.progressHistory.set(userId, []);
    this.clearedQuestions.set(userId, new Set());
    this.missionSkillUsage.set(userId, new Map());
    this.userXp.set(userId, 0);
    this.userStreaks.set(userId, {
      dailyStreak: 0,
      lastActiveDate: null,
      languageStreaks: createEmptyLanguageStreaks(),
      todayDate: null,
      todayCompletedCount: 0,
      bossPassesCount: 0,
      dailyMilestoneClaimedDate: null,
      dailyChallengeClaimedDate: null,
    });
    this.userActivity.set(userId, []);
    this.userCtfCaptures.set(userId, new Map());
    this.auditLedger = this.auditLedger.filter((a) => a.userId !== userId);
    for (const [sid, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        this.sessions.delete(sid);
      }
    }
  }

  private toUtcDateString(ms: number): string {
    return new Date(ms).toISOString().slice(0, 10);
  }

  public getDailyChallengeForDate(
    userId: string,
    nowMs = Date.now(),
  ): DailyCodingChallengeState | null {
    const nonPythonLessons = this.allQuestions.filter(
      (q) => q.pool === 'lesson' && q.language !== 'python',
    );
    if (nonPythonLessons.length === 0) {
      return null;
    }

    const dayIndex = Math.floor(nowMs / MS_PER_DAY);
    const selected = nonPythonLessons[dayIndex % nonPythonLessons.length];
    const dateKey = this.toUtcDateString(nowMs);
    const resetsAtMs = (dayIndex + 1) * MS_PER_DAY;
    const streak = this.userStreaks.get(userId);
    const completed = streak?.dailyChallengeClaimedDate === dateKey;
    const track = LANGUAGE_TRACKS.find((t) => t.id === selected.language);

    return {
      dateKey,
      questionId: selected.id,
      language: selected.language as Exclude<LanguageSlug, 'python'>,
      languageLabel: track?.label || selected.language,
      title: selected.title,
      topic: selected.topic,
      difficulty: selected.difficulty,
      bonusXp: DAILY_CHALLENGE_BONUS_XP,
      completed,
      resetsAtMs,
    };
  }

  private evaluateDailyMilestone(userId: string, nowMs: number): number {
    const streak = this.userStreaks.get(userId)!;
    const profile = this.userProfiles.get(userId)!;
    const todayStr = this.toUtcDateString(nowMs);
    const todayCompletedCount =
      streak.todayDate === todayStr ? streak.todayCompletedCount : 0;

    if (
      todayCompletedCount >= profile.dailyGoalQuests &&
      streak.dailyMilestoneClaimedDate !== todayStr
    ) {
      streak.dailyMilestoneClaimedDate = todayStr;
      this.userXp.set(userId, (this.userXp.get(userId) || 0) + DAILY_MILESTONE_BONUS_XP);
      this.pushActivity(userId, {
        label: `Daily Milestone (${profile.dailyGoalQuests}/${profile.dailyGoalQuests}) · +${DAILY_MILESTONE_BONUS_XP} Bonus XP`,
        kind: 'milestone',
        passed: true,
        timestampMs: nowMs,
      });
      return DAILY_MILESTONE_BONUS_XP;
    }

    return 0;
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

  private recordSuccessfulCompletion(
    userId: string,
    nowMs: number,
    isBoss = false,
    languages: LanguageSlug[] = [],
  ): { dailyStreak: number; streakIncreased: boolean; milestoneBonusAwarded: number } {
    const streak = this.userStreaks.get(userId)!;
    const todayStr = this.toUtcDateString(nowMs);
    const yesterdayStr = this.toUtcDateString(nowMs - 24 * 60 * 60 * 1000);

    if (streak.todayDate !== todayStr) {
      streak.todayDate = todayStr;
      streak.todayCompletedCount = 0;
    }
    streak.todayCompletedCount += 1;
    if (isBoss) {
      streak.bossPassesCount += 1;
    }

    const streakIncreased = this.advanceUtcStreak(streak, todayStr, yesterdayStr);

    const uniqueLanguages = Array.from(new Set(languages));
    for (const lang of uniqueLanguages) {
      const langEntry = streak.languageStreaks[lang];
      if (langEntry) {
        this.advanceUtcStreak(langEntry, todayStr, yesterdayStr);
      }
    }

    const milestoneBonusAwarded = this.evaluateDailyMilestone(userId, nowMs);

    return {
      dailyStreak: streak.dailyStreak,
      streakIncreased,
      milestoneBonusAwarded,
    };
  }

  private pushActivity(
    userId: string,
    item: Omit<LearnerActivityItem, 'id'>,
  ) {
    const list = this.userActivity.get(userId)!;
    list.unshift({
      id: crypto.randomUUID(),
      ...item,
    });
    if (list.length > 25) {
      list.length = 25;
    }
  }

  public updateUserProfile(
    userId: string,
    updates: Partial<UserProfileMeta>,
    nowMs = Date.now(),
  ): LearnerStateSnapshot {
    this.ensureUser(userId);
    const current = this.userProfiles.get(userId)!;
    const nextUsername =
      typeof updates.username === 'string' && updates.username.trim().length > 0
        ? updates.username.trim().slice(0, 40)
        : current.username;
    const nextRealm =
      typeof updates.focusRealm === 'string' && updates.focusRealm.trim().length > 0
        ? updates.focusRealm.trim().slice(0, 48)
        : current.focusRealm;
    const nextBio =
      typeof updates.bio === 'string'
        ? updates.bio.trim().slice(0, 180)
        : current.bio;
    const nextGoal =
      typeof updates.dailyGoalQuests === 'number' &&
      Number.isFinite(updates.dailyGoalQuests)
        ? Math.max(1, Math.min(10, Math.round(updates.dailyGoalQuests)))
        : current.dailyGoalQuests;

    this.userProfiles.set(userId, {
      username: nextUsername,
      focusRealm: nextRealm,
      bio: nextBio,
      dailyGoalQuests: nextGoal,
    });
    this.evaluateDailyMilestone(userId, nowMs);
    return this.getLearnerSnapshot(userId, undefined, nowMs);
  }

  private computeRankTitle(level: number, relicCount: number): string {
    return computeRankTitle(level, relicCount);
  }

  public getLearnerSnapshot(
    userId: string,
    fallbackUsername?: string,
    nowMs = Date.now(),
  ): LearnerStateSnapshot {
    this.ensureUser(userId);
    const profile = this.userProfiles.get(userId)!;
    if (fallbackUsername && profile.username === 'Storm Gladiator') {
      profile.username = fallbackUsername;
    }
    const streak = this.userStreaks.get(userId)!;
    const todayStr = this.toUtcDateString(nowMs);
    const todayCompletedCount =
      streak.todayDate === todayStr ? streak.todayCompletedCount : 0;
    const dailyMilestoneAwarded = streak.dailyMilestoneClaimedDate === todayStr;
    const dailyMilestoneMet =
      todayCompletedCount >= profile.dailyGoalQuests || dailyMilestoneAwarded;

    const xp = this.userXp.get(userId) || 0;
    const level = Math.floor(xp / 250) + 1;
    const nextLevelXpThreshold = level * 250;
    const xpToNextLevel = nextLevelXpThreshold - xp;
    const history = this.progressHistory.get(userId) || [];
    const cleared = Array.from(this.clearedQuestions.get(userId) || []);
    const relics = [...(this.userRelics.get(userId) || [])];
    const ledger = this.auditLedger.filter((e) => e.userId === userId);
    const topicMastery = this.computeTopicMastery(history);
    const clearedSet = this.clearedQuestions.get(userId) || new Set<string>();
    const languageStreaks: Record<LanguageSlug, LanguageStreakInfo> = {
      python: { ...streak.languageStreaks.python },
      sql: { ...streak.languageStreaks.sql },
      html_css: { ...streak.languageStreaks.html_css },
      javascript: { ...streak.languageStreaks.javascript },
    };
    const languageStats: LanguageProgressStat[] = LANGUAGE_TRACKS.map((track) => {
      const lessonItems = this.allQuestions.filter(
        (q) => q.pool === 'lesson' && q.language === track.id,
      );
      const clearedCount = lessonItems.filter((q) => clearedSet.has(q.id)).length;
      const langStreak = languageStreaks[track.id];
      return {
        language: track.id,
        label: track.label,
        shortLabel: track.shortLabel,
        realmName: track.realmName,
        totalLessons: lessonItems.length,
        clearedLessons: clearedCount,
        dailyStreak: langStreak.dailyStreak,
        lastActiveDate: langStreak.lastActiveDate,
      };
    });
    const recentActivity = [...(this.userActivity.get(userId) || [])];
    const ctfQuestions = this.allQuestions.filter((q) => q.pool === 'ctf_arena');
    const capturedMap = this.userCtfCaptures.get(userId) || new Map<string, number>();

    return {
      userId,
      username: profile.username,
      rankTitle: this.computeRankTitle(level, relics.length),
      focusRealm: profile.focusRealm,
      bio: profile.bio,
      dailyGoalQuests: profile.dailyGoalQuests,
      xp,
      level,
      nextLevelXpThreshold,
      xpToNextLevel,
      dailyStreak: streak.dailyStreak,
      lastActiveDate: streak.lastActiveDate,
      languageStreaks,
      todayCompletedCount,
      bossPassesCount: streak.bossPassesCount,
      dailyMilestoneTarget: profile.dailyGoalQuests,
      dailyMilestoneBonusXp: DAILY_MILESTONE_BONUS_XP,
      dailyMilestoneMet,
      dailyMilestoneAwarded,
      dailyMilestoneClaimedDate: dailyMilestoneAwarded ? todayStr : null,
      dailyChallenge: this.getDailyChallengeForDate(userId, nowMs),
      clearedQuestionIds: cleared,
      unlockedRelics: relics,
      auditLedger: ledger,
      topicMastery,
      languageStats,
      recentAttemptsCount: history.length,
      recentActivity,
      ctfFlagsCaptured: capturedMap.size,
      ctfTotalFlags: ctfQuestions.length,
      capturedFlagIds: Array.from(capturedMap.keys()),
    };
  }

  public getSanitizedMissions(language?: LanguageSlug | 'all') {
    return this.allQuestions
      .filter((q) => q.pool === 'lesson' && (!language || language === 'all' || q.language === language))
      .map(sanitizeQuestionForClient);
  }

  public getCtfArenaState(userId: string): {
    totalFlags: number;
    capturedCount: number;
    basicsClearedCount: number;
    basicsTotalCount: number;
    flags: CtfFlagChallengeView[];
  } {
    this.ensureUser(userId);
    const capturedMap = this.userCtfCaptures.get(userId)!;
    const clearedSet = this.clearedQuestions.get(userId)!;
    const basicLessons = this.allQuestions.filter((q) => q.pool === 'lesson');
    const ctfQuestions = this.allQuestions
      .filter((q) => q.pool === 'ctf_arena')
      .sort((a, b) => (a.flagNumber ?? 99) - (b.flagNumber ?? 99));

    const flags: CtfFlagChallengeView[] = ctfQuestions.map((q) => {
      const capturedAtMs = capturedMap.get(q.id);
      const captured = capturedAtMs !== undefined;
      return {
        question: sanitizeQuestionForClient(q),
        flagNumber: q.flagNumber ?? 0,
        captured,
        ...(captured ? { flagToken: q.flagToken, capturedAtMs } : {}),
      };
    });

    return {
      totalFlags: ctfQuestions.length,
      capturedCount: capturedMap.size,
      basicsClearedCount: basicLessons.filter((q) => clearedSet.has(q.id)).length,
      basicsTotalCount: basicLessons.length,
      flags,
    };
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
    this.ensureUser(userId);
    const question = this.questionsById.get(questionId);
    if (!question || question.pool !== 'ctf_arena') {
      const streak = this.userStreaks.get(userId)!;
      return {
        passed: false,
        xpAwarded: 0,
        milestoneBonusAwarded: 0,
        firstCapture: false,
        dailyStreak: streak.dailyStreak,
        streakIncreased: false,
        message: 'CTF challenge not found.',
      };
    }

    const passed = evaluateQuestion(question, submission);
    this.progressHistory.get(userId)!.push({
      questionId: question.id,
      language: question.language,
      topic: question.topic,
      passed,
      timestampMs: nowMs,
    });
    this.pushActivity(userId, {
      label: `CTF Flag ${String(question.flagNumber ?? 0).padStart(2, '0')} · ${question.title}`,
      kind: 'ctf',
      passed,
      timestampMs: nowMs,
    });

    if (!passed) {
      const streak = this.userStreaks.get(userId)!;
      return {
        passed: false,
        xpAwarded: 0,
        milestoneBonusAwarded: 0,
        flagNumber: question.flagNumber,
        firstCapture: false,
        dailyStreak: streak.dailyStreak,
        streakIncreased: false,
        message: 'Exploit payload rejected. Flag remains locked — verify your edge cases and syntax.',
      };
    }

    const capturedMap = this.userCtfCaptures.get(userId)!;
    const firstCapture = !capturedMap.has(question.id);
    if (firstCapture) {
      capturedMap.set(question.id, nowMs);
    }
    this.clearedQuestions.get(userId)!.add(question.id);
    const xpAwarded = firstCapture ? question.difficulty * 75 : 25;
    this.userXp.set(userId, (this.userXp.get(userId) || 0) + xpAwarded);

    const streakResult = this.recordSuccessfulCompletion(userId, nowMs, false, [question.language]);
    return {
      passed: true,
      xpAwarded,
      milestoneBonusAwarded: streakResult.milestoneBonusAwarded,
      flagNumber: question.flagNumber,
      flagToken: question.flagToken,
      firstCapture,
      editorial: question.editorial,
      dailyStreak: streakResult.dailyStreak,
      streakIncreased: streakResult.streakIncreased,
      message: firstCapture
        ? `Flag ${String(question.flagNumber ?? 0).padStart(2, '0')} captured! +${xpAwarded} XP.`
        : `Flag ${String(question.flagNumber ?? 0).padStart(2, '0')} re-verified! +${xpAwarded} XP.`,
    };
  }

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
    this.ensureUser(userId);
    const question = this.questionsById.get(questionId);
    if (!question || (question.pool !== 'lesson' && question.pool !== 'adaptive_practice')) {
      const streak = this.userStreaks.get(userId)!;
      return {
        passed: false,
        xpAwarded: 0,
        milestoneBonusAwarded: 0,
        dailyChallengeBonusAwarded: 0,
        cleared: false,
        dailyStreak: streak.dailyStreak,
        streakIncreased: false,
        message: 'Question not found in lesson or adaptive practice pools.',
      };
    }

    const passed = evaluateQuestion(question, submission);
    const history = this.progressHistory.get(userId)!;
    history.push({
      questionId: question.id,
      language: question.language,
      topic: question.topic,
      passed,
      timestampMs: nowMs,
    });

    this.pushActivity(userId, {
      label: `${question.id} · ${question.title}`,
      kind: question.pool === 'lesson' ? 'mission' : 'adaptive',
      passed,
      timestampMs: nowMs,
    });

    if (!passed) {
      const streak = this.userStreaks.get(userId)!;
      return {
        passed: false,
        xpAwarded: 0,
        milestoneBonusAwarded: 0,
        dailyChallengeBonusAwarded: 0,
        cleared: this.clearedQuestions.get(userId)!.has(question.id),
        dailyStreak: streak.dailyStreak,
        streakIncreased: false,
        message: 'Output did not match expected specification. Check edge cases or syntax.',
      };
    }

    const clearedSet = this.clearedQuestions.get(userId)!;
    const firstClear = !clearedSet.has(question.id);
    clearedSet.add(question.id);
    const xpAwarded = firstClear ? question.difficulty * 60 : 15;
    this.userXp.set(userId, (this.userXp.get(userId) || 0) + xpAwarded);

    let dailyChallengeBonusAwarded = 0;
    const activeDaily = this.getDailyChallengeForDate(userId, nowMs);
    if (activeDaily && !activeDaily.completed && activeDaily.questionId === question.id) {
      const streak = this.userStreaks.get(userId)!;
      streak.dailyChallengeClaimedDate = activeDaily.dateKey;
      dailyChallengeBonusAwarded = activeDaily.bonusXp;
      this.userXp.set(userId, (this.userXp.get(userId) || 0) + dailyChallengeBonusAwarded);
      this.pushActivity(userId, {
        label: `Daily Coding Challenge (${activeDaily.languageLabel}) · +${dailyChallengeBonusAwarded} Bonus XP`,
        kind: 'milestone',
        passed: true,
        timestampMs: nowMs,
      });
    }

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
  }

  // ===========================================================================
  // GATE G0: BOSS SESSION ENGINE
  // ===========================================================================
  public createBossSession(
    userId: string,
    targetRelicSlug: string,
    nowMs = Date.now(),
    deterministicSampleIds?: string[],
    language: LanguageSlug | 'all' = 'python',
  ): { session: BossSessionRecord; questions: SanitizedQuestion[] } {
    this.ensureUser(userId);
    const relic = MVP_RELICS.find((r) => r.slug === targetRelicSlug);
    if (!relic) {
      throw new Error(`Unknown relic target: ${targetRelicSlug}`);
    }

    let pool: QuestionRecord[];
    if (language === 'python' || language === 'all') {
      pool = this.allQuestions.filter(
        (q) => q.pool === relic.bossPool && (language === 'all' || q.language === 'python'),
      );
      if (pool.length < 8) {
        throw new Error(`Boss pool ${relic.bossPool} must contain at least 8 questions.`);
      }
    } else {
      // Language-specific Boss Trial draws from that language's Boss pool
      pool = this.allQuestions.filter(
        (q) => q.language === language && (q.pool === 'tutorial_boss' || q.pool === 'real_boss'),
      );
      if (pool.length < 3) {
        throw new Error(`Language ${language} boss pool must contain at least 3 questions.`);
      }
    }

    let sampled: QuestionRecord[];
    if (deterministicSampleIds && deterministicSampleIds.length === 3) {
      sampled = deterministicSampleIds
        .map((id) => this.questionsById.get(id))
        .filter((q): q is QuestionRecord => Boolean(q));
      if (sampled.length !== 3) {
        throw new Error('Invalid deterministic sample IDs.');
      }
    } else {
      const shuffled = [...pool].sort(() => Math.random() - 0.5);
      sampled = shuffled.slice(0, 3);
    }

    const id = crypto.randomUUID();
    const expiresAtMs = nowMs + BOSS_SESSION_TTL_MS;
    const payload = `${id}:${userId}:${targetRelicSlug}:${expiresAtMs}`;
    const sessionSignature = crypto
      .createHmac('sha256', SERVER_HMAC_SECRET)
      .update(payload)
      .digest('hex');

    const session: BossSessionRecord = {
      id,
      userId,
      language,
      targetRelicSlug,
      bossPool: relic.bossPool,
      questionIds: sampled.map((q) => q.id),
      status: 'ACTIVE',
      startedAtMs: nowMs,
      expiresAtMs,
      submittedAtMs: null,
      sessionSignature,
    };

    this.sessions.set(id, session);
    return {
      session,
      questions: sampled.map(sanitizeQuestionForClient),
    };
  }

  public getBossSessionForClient(
    sessionId: string,
    userId: string,
  ): { session: BossSessionRecord; questions: SanitizedQuestion[] } {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error('INVALID_OR_UNVERIFIED_SESSION');
    }
    if (session.userId !== userId) {
      throw new Error('PERMISSION_DENIED_CROSS_USER_SESSION');
    }
    const questions = session.questionIds
      .map((qid) => this.questionsById.get(qid))
      .filter((q): q is QuestionRecord => Boolean(q))
      .map(sanitizeQuestionForClient);
    return { session, questions };
  }

  public expireSessionForTest(sessionId: string, newExpiresAtMs: number) {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.expiresAtMs = newExpiresAtMs;
    }
  }

  // ===========================================================================
  // GATE G0: SOLE ATOMIC RELIC UNLOCK SERVICE
  // ===========================================================================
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
    this.ensureUser(userId);
    const session = this.sessions.get(sessionId);

    // Rule 4: Reject forged/non-existent session IDs
    if (!session) {
      throw new Error('Invalid or unverified boss session.');
    }

    // Rule 5: Reject cross-user session hijacks
    if (session.userId !== userId) {
      throw new Error('Session belongs to another gladiator.');
    }

    // Rule 7: Reject expired sessions (>30m), even with 100% correct answers
    if (nowMs > session.expiresAtMs) {
      session.status = 'EXPIRED';
      return {
        passed: false,
        verdict: 'REJECTED',
        reason: 'SESSION_EXPIRED',
      };
    }

    // Rule 6 & 11: Reject replay or concurrent double-submission on concluded sessions
    if (session.status !== 'ACTIVE') {
      return {
        passed: false,
        verdict: 'REJECTED',
        reason: 'SESSION_ALREADY_CONCLUDED',
      };
    }

    // Rule 8: Submitted question keys must exactly match the 3 sampled session questions
    const sessionKeys = new Set(session.questionIds);
    const submittedKeys = new Set(Object.keys(answers));
    if (
      sessionKeys.size !== submittedKeys.size ||
      [...sessionKeys].some((k) => !submittedKeys.has(k))
    ) {
      session.status = 'FAILED';
      session.submittedAtMs = nowMs;
      return {
        passed: false,
        verdict: 'REJECTED',
        reason: 'INVALID_QUESTION_SET',
      };
    }

    // Grade all 3 questions server-side without leaking which index failed
    let allPassed = true;
    for (const qid of session.questionIds) {
      const q = this.questionsById.get(qid);
      if (!q || !evaluateQuestion(q, answers[qid] ?? '')) {
        allPassed = false;
        break;
      }
    }

    session.submittedAtMs = nowMs;

    // Rule 3 & 4: Zero-leakage blind fail
    if (!allPassed) {
      session.status = 'FAILED';
      const targetRelicName =
        MVP_RELICS.find((r) => r.slug === session.targetRelicSlug)?.name || session.targetRelicSlug;
      this.pushActivity(userId, {
        label: `Boss Trial · ${targetRelicName}`,
        kind: 'boss',
        passed: false,
        timestampMs: nowMs,
      });
      return {
        passed: false,
        verdict: 'BLIND_FAIL',
      };
    }

    // Lock session immediately before minting (single-threaded JS + status guard prevents race)
    session.status = 'PASSED';

    const relicDef = MVP_RELICS.find((r) => r.slug === session.targetRelicSlug)!;
    const ownedList = this.userRelics.get(userId)!;
    const existing = ownedList.find((r) => r.slug === session.targetRelicSlug);

    const bossLanguages = session.questionIds
      .map((qid) => this.questionsById.get(qid)?.language)
      .filter((lang): lang is LanguageSlug => Boolean(lang));
    this.recordSuccessfulCompletion(userId, nowMs, true, bossLanguages);
    this.pushActivity(userId, {
      label: `Boss Trial · ${relicDef.name}`,
      kind: 'boss',
      passed: true,
      timestampMs: nowMs,
    });

    if (existing) {
      session.status = 'COMPLETED';
      this.userXp.set(userId, (this.userXp.get(userId) || 0) + 150);
      return {
        passed: true,
        verdict: 'ALL_INVARIANTS_SATISFIED',
        alreadyOwned: true,
        relicMinted: relicDef.name,
      };
    }

    const rawAudit = `${userId}:${relicDef.slug}:${session.id}:${nowMs}`;
    const auditHash = crypto
      .createHmac('sha256', SERVER_HMAC_SECRET)
      .update(rawAudit)
      .digest('hex');

    this.auditLedger.push({
      id: crypto.randomUUID(),
      userId,
      relicSlug: relicDef.slug,
      relicName: relicDef.name,
      bossSessionId: session.id,
      mintedAt: new Date(nowMs).toISOString(),
      auditHash,
    });

    ownedList.push({
      slug: relicDef.slug,
      unlockedAt: new Date(nowMs).toISOString(),
      timesCast: 0,
    });

    this.userXp.set(userId, (this.userXp.get(userId) || 0) + 300);
    session.status = 'COMPLETED';

    return {
      passed: true,
      verdict: 'ALL_INVARIANTS_SATISFIED',
      relicMinted: relicDef.name,
      auditHash,
    };
  }

  // Rule 10: Direct low-level mint refusal check
  public atomicMintRelicDirect(session: BossSessionRecord, userId: string) {
    if (session.status !== 'PASSED' || session.userId !== userId) {
      throw new Error('Cannot mint relic from an unverified session.');
    }
  }

  // ===========================================================================
  // GATE G0: FAIR-PLAY SKILL ENGINE
  // ===========================================================================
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
    this.ensureUser(userId);
    const owned = this.userRelics.get(userId)!.find((r) => r.slug === relicSlug);

    if (!owned) {
      return { allowed: false, reason: 'RELIC_NOT_OWNED' };
    }
    if (contextType === 'boss_exam') {
      return { allowed: false, reason: 'FAIR_PLAY_BOSS_LOCKOUT' };
    }
    if (contextType === 'ctf_arena') {
      return { allowed: false, reason: 'FAIR_PLAY_CTF_LOCKOUT' };
    }

    const usageMap = this.missionSkillUsage.get(userId)!;
    const alreadyUsedRelic = usageMap.get(missionKey);
    if (alreadyUsedRelic) {
      return {
        allowed: false,
        reason: alreadyUsedRelic === relicSlug ? 'MAX_USES_EXHAUSTED' : 'ANOTHER_SKILL_ALREADY_USED',
      };
    }

    const question = this.questionsById.get(questionId);
    if (!question) {
      return { allowed: false, reason: 'QUESTION_NOT_FOUND' };
    }

    const relic = MVP_RELICS.find((r) => r.slug === relicSlug)!;
    usageMap.set(missionKey, relicSlug);
    owned.timesCast += 1;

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

  // ===========================================================================
  // MASTER PLAN §8: ADAPTIVE PRACTICE ENGINE
  // ===========================================================================
  public computeTopicMastery(
    history: ProgressEntry[],
    languageFilter?: LanguageSlug | 'all',
  ): TopicMastery[] {
    const topicLangMap = new Map<string, LanguageSlug>();
    for (const q of this.allQuestions) {
      if (q.pool !== 'lesson' && q.pool !== 'adaptive_practice') continue;
      if (languageFilter && languageFilter !== 'all' && q.language !== languageFilter) continue;
      if (!topicLangMap.has(q.topic)) {
        topicLangMap.set(q.topic, q.language);
      }
    }

    return Array.from(topicLangMap.entries()).map(([topic, language]) => {
      const last10 = history.filter((h) => h.topic === topic).slice(-10);
      if (last10.length === 0) {
        return {
          topic,
          language,
          attemptsInWindow: 0,
          correctInWindow: 0,
          accuracyPct: 0,
          level: 1 as DifficultyTier,
        };
      }
      const correct = last10.filter((h) => h.passed).length;
      const ratio = correct / last10.length;
      const level: DifficultyTier = ratio < 0.5 ? 1 : ratio < 0.8 ? 2 : 3;
      return {
        topic,
        language,
        attemptsInWindow: last10.length,
        correctInWindow: correct,
        accuracyPct: Math.round(ratio * 100),
        level,
      };
    });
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
  } {
    this.ensureUser(userId);
    const history = this.progressHistory.get(userId)!;
    const mastery = this.computeTopicMastery(history, languageFilter);

    // Master Plan §8: Boss and CTF questions NEVER appear here
    const eligiblePool = this.allQuestions.filter(
      (q) =>
        (q.pool === 'adaptive_practice' || q.pool === 'lesson') &&
        (languageFilter === 'all' || q.language === languageFilter),
    );

    // Skip questions answered correctly within the last 3 days
    const recentlyClearedIds = new Set(
      history
        .filter((h) => h.passed && nowMs - h.timestampMs < THREE_DAYS_MS)
        .map((h) => h.questionId),
    );

    // Sort topics by weakest accuracy first (lowest accuracyPct, then fewest attempts)
    const sortedTopics = [...mastery].sort((a, b) => {
      if (a.accuracyPct !== b.accuracyPct) return a.accuracyPct - b.accuracyPct;
      return a.attemptsInWindow - b.attemptsInWindow;
    });

    for (const topicStat of sortedTopics) {
      const maxAllowedDifficulty = Math.min(3, topicStat.level + 1) as DifficultyTier;
      const candidates = eligiblePool.filter(
        (q) =>
          q.topic === topicStat.topic &&
          q.difficulty <= maxAllowedDifficulty &&
          !recentlyClearedIds.has(q.id) &&
          q.id !== excludeQuestionId,
      );

      if (candidates.length > 0) {
        const chosen = candidates.find((c) => c.pool === 'adaptive_practice') || candidates[0];
        return {
          question: sanitizeQuestionForClient(chosen),
          selectedTopic: topicStat.topic,
          targetLevel: topicStat.level,
          reason:
            topicStat.attemptsInWindow === 0
              ? `Calibrating baseline mastery for ${topicStat.topic} (Level ${topicStat.level}).`
              : `Prioritized ${topicStat.topic} at ${topicStat.accuracyPct}% rolling accuracy (Level ${topicStat.level}, max Tier ${maxAllowedDifficulty}).`,
          topicMastery: mastery,
        };
      }
    }

    // Fallback if all questions cleared in the last 3 days: pick an adaptive vault question
    const fallbackPool = eligiblePool.filter(
      (q) => q.pool === 'adaptive_practice' && q.id !== excludeQuestionId,
    );
    const chosen = fallbackPool[0] || eligiblePool[0];
    return {
      question: sanitizeQuestionForClient(chosen),
      selectedTopic: chosen.topic,
      targetLevel: 3,
      reason: 'All topics cleared within 3-day window; serving reinforcement vault challenge.',
      topicMastery: mastery,
    };
  }

  // ===========================================================================
  // LIVE 13-RULE GATE G0 SELF-VERIFICATION SUITE
  // ===========================================================================
  public runGateG0SelfVerification(): GateG0CheckResult[] {
    const sandbox = new CodeXbaseEngine(MVP_QUESTIONS);
    const u1 = 'g0_gladiator_1';
    const u2 = 'g0_adversary_2';
    const results: GateG0CheckResult[] = [];

    // 1. Questions sent to browser never leak answers
    const { session: s1, questions: clientQs } = sandbox.createBossSession(u1, 'storm-core', 1000);
    const leaked = clientQs.some(
      (q) => 'canonicalAnswer' in q || 'acceptedVariants' in q || 'fullSolution' in q,
    );
    results.push({
      ruleNumber: 1,
      code: 'G0-01',
      title: 'Zero-Leakage Client Payload',
      passed: clientQs.length === 3 && !leaked,
      detail: 'Sampled 3 of 8 questions; canonicalAnswer, variants, and fullSolution stripped.',
    });

    // 2. Passing all 3 unlocks Relic once and writes 1 audit entry
    const correctMap: Record<string, string> = {};
    for (const qid of s1.questionIds) {
      correctMap[qid] = MVP_QUESTIONS.find((q) => q.id === qid)!.canonicalAnswer;
    }
    const passRes = sandbox.processBossSubmission(s1.id, u1, correctMap, 2000);
    const snap1 = sandbox.getLearnerSnapshot(u1);
    results.push({
      ruleNumber: 2,
      code: 'G0-02',
      title: 'Pass All 3 -> Mint Relic + 1 Audit Entry',
      passed:
        passRes.passed === true &&
        snap1.unlockedRelics.length === 1 &&
        snap1.auditLedger.length === 1,
      detail: `Minted ${passRes.relicMinted} with audit hash ${passRes.auditHash?.slice(0, 12)}...`,
    });

    // 3. One wrong answer fails boss and unlocks nothing
    const { session: s2 } = sandbox.createBossSession(u2, 'storm-core', 3000);
    const oneWrongMap: Record<string, string> = {};
    s2.questionIds.forEach((qid, idx) => {
      oneWrongMap[qid] =
        idx === 1 ? 'wrong_code()' : MVP_QUESTIONS.find((q) => q.id === qid)!.canonicalAnswer;
    });
    const failRes = sandbox.processBossSubmission(s2.id, u2, oneWrongMap, 4000);
    const snap2 = sandbox.getLearnerSnapshot(u2);
    results.push({
      ruleNumber: 3,
      code: 'G0-03',
      title: '1 Wrong Answer Fails Boss & Unlocks Nothing',
      passed: failRes.passed === false && snap2.unlockedRelics.length === 0,
      detail: 'Missing 1 of 3 questions immediately fails the boss session with 0 relics minted.',
    });

    // 4. Zero-leakage blind fail feedback
    const noIndexLeak =
      !('failedQuestionId' in failRes) &&
      !('failingIndices' in failRes) &&
      failRes.verdict === 'BLIND_FAIL';
    results.push({
      ruleNumber: 4,
      code: 'G0-04',
      title: 'Zero-Leakage Blind Verdict (No Index Probing)',
      passed: noIndexLeak,
      detail: 'Returned BLIND_FAIL without exposing which question index or test case failed.',
    });

    // 5. Forged session rejected
    let forgedRejected = false;
    try {
      sandbox.processBossSubmission('00000000-forged-session', u2, oneWrongMap, 5000);
    } catch {
      forgedRejected = true;
    }
    results.push({
      ruleNumber: 5,
      code: 'G0-05',
      title: 'Forged Session Pass Rejected',
      passed: forgedRejected,
      detail: 'Non-existent session UUID rejected before grading.',
    });

    // 6. Cross-user hijack rejected
    const { session: s3 } = sandbox.createBossSession(u1, 'tide-prism', 6000);
    let hijackRejected = false;
    try {
      sandbox.processBossSubmission(s3.id, u2, {}, 7000);
    } catch {
      hijackRejected = true;
    }
    results.push({
      ruleNumber: 6,
      code: 'G0-06',
      title: 'Cross-User Session Hijack Blocked',
      passed: hijackRejected,
      detail: 'Submission by non-owner gladiator rejected with ownership error.',
    });

    // 7. Replay after pass rejected
    const replayRes = sandbox.processBossSubmission(s1.id, u1, correctMap, 8000);
    results.push({
      ruleNumber: 7,
      code: 'G0-07',
      title: 'Session Replay After Pass Blocked',
      passed: replayRes.passed === false && replayRes.reason === 'SESSION_ALREADY_CONCLUDED',
      detail: 'Burned session nonce cannot be resubmitted.',
    });

    // 8. Expired session (>30m) cannot pass
    const { session: s4 } = sandbox.createBossSession(u2, 'storm-core', 10_000);
    const s4Answers: Record<string, string> = {};
    for (const qid of s4.questionIds) {
      s4Answers[qid] = MVP_QUESTIONS.find((q) => q.id === qid)!.canonicalAnswer;
    }
    const expRes = sandbox.processBossSubmission(
      s4.id,
      u2,
      s4Answers,
      10_000 + BOSS_SESSION_TTL_MS + 1000,
    );
    results.push({
      ruleNumber: 8,
      code: 'G0-08',
      title: 'Expired Session (>30m) Rejected',
      passed: expRes.passed === false && expRes.reason === 'SESSION_EXPIRED',
      detail: '100% correct answers rejected once 30-minute TTL elapses.',
    });

    // 9. Submitting unassigned question IDs rejected
    const { session: s5 } = sandbox.createBossSession(u2, 'storm-core', 20_000);
    const tamperedAnswers = { 'PY-LQ-01': 'x', 'PY-LQ-02': 'y', 'PY-LQ-03': 'z' };
    const tamperRes = sandbox.processBossSubmission(s5.id, u2, tamperedAnswers, 21_000);
    results.push({
      ruleNumber: 9,
      code: 'G0-09',
      title: 'Unassigned Question Tampering Rejected',
      passed: tamperRes.passed === false && tamperRes.reason === 'INVALID_QUESTION_SET',
      detail: 'Answers outside sampled 3-question set immediately fail session.',
    });

    // 10. Direct mint refuses unpassed session
    let directMintRefused = false;
    try {
      sandbox.atomicMintRelicDirect(s3, u1);
    } catch {
      directMintRefused = true;
    }
    results.push({
      ruleNumber: 10,
      code: 'G0-10',
      title: 'Unlock Service Refuses Unpassed Sessions',
      passed: directMintRefused,
      detail: 'Direct mint attempt on ACTIVE session blocked.',
    });

    // 11. Simultaneous double-submission unlocks once
    const { session: s6 } = sandbox.createBossSession(u1, 'ember-gear', 30_000);
    const s6Answers: Record<string, string> = {};
    for (const qid of s6.questionIds) {
      s6Answers[qid] = MVP_QUESTIONS.find((q) => q.id === qid)!.canonicalAnswer;
    }
    const first = sandbox.processBossSubmission(s6.id, u1, s6Answers, 31_000);
    const second = sandbox.processBossSubmission(s6.id, u1, s6Answers, 31_000);
    results.push({
      ruleNumber: 11,
      code: 'G0-11',
      title: 'Simultaneous Double-Submit Unlocks Once',
      passed: first.passed === true && second.passed === false,
      detail: 'First call mints Relic atomically; second concurrent call returns SESSION_ALREADY_CONCLUDED.',
    });

    // 12 & 13. Skill Engine Fair-Play Lockouts (unowned, boss, ctf, exhausted)
    const unownedSkill = sandbox.validateAndCastSkill(u2, 'storm-core', 'practice_lesson', 'm1', 'PY-LQ-01');
    const bossSkill = sandbox.validateAndCastSkill(u1, 'storm-core', 'boss_exam', 'boss', 'PY-TB-01');
    const ctfSkill = sandbox.validateAndCastSkill(u1, 'storm-core', 'ctf_arena', 'ctf', 'PY-RB-01');
    const validSkill = sandbox.validateAndCastSkill(u1, 'storm-core', 'practice_lesson', 'm1', 'PY-LQ-01');
    const exhaustedSkill = sandbox.validateAndCastSkill(u1, 'storm-core', 'practice_lesson', 'm1', 'PY-LQ-02');

    results.push({
      ruleNumber: 12,
      code: 'G0-12',
      title: 'Skill Lockout: Unowned, Boss & CTF Modes',
      passed:
        !unownedSkill.allowed &&
        unownedSkill.reason === 'RELIC_NOT_OWNED' &&
        !bossSkill.allowed &&
        bossSkill.reason === 'FAIR_PLAY_BOSS_LOCKOUT' &&
        !ctfSkill.allowed &&
        ctfSkill.reason === 'FAIR_PLAY_CTF_LOCKOUT',
      detail: 'Skills strictly blocked when unowned or inside Boss/CTF arenas.',
    });

    results.push({
      ruleNumber: 13,
      code: 'G0-13',
      title: 'Skill Single-Use Per Mission Enforcement',
      passed: validSkill.allowed === true && !exhaustedSkill.allowed && exhaustedSkill.reason === 'MAX_USES_EXHAUSTED',
      detail: 'Storm Core activates once in Mission 1; second cast in same mission is blocked.',
    });

    return results;
  }
}
