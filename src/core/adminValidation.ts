import type {
  AdminActivityKind,
  AdminActivityOutcome,
  AdminQuestionUpsertInput,
  AdminUserUpdateInput,
  DifficultyTier,
  LanguageSlug,
  QuestionPool,
  QuestionType,
  UserRole,
} from './types';

const VALID_LANGUAGES = new Set<LanguageSlug>(['python', 'sql', 'html_css', 'javascript']);
const VALID_POOLS = new Set<QuestionPool>([
  'lesson',
  'tutorial_boss',
  'real_boss',
  'adaptive_practice',
  'ctf_arena',
]);
const VALID_QUESTION_TYPES = new Set<QuestionType>(['fill_in', 'algorithmic']);
const VALID_ROLES = new Set<UserRole>(['learner', 'admin']);
const VALID_ACTIVITY_KINDS = new Set<AdminActivityKind>([
  'all',
  'mission',
  'boss',
  'adaptive',
  'ctf',
  'milestone',
  'admin',
]);
const VALID_ACTIVITY_OUTCOMES = new Set<AdminActivityOutcome>(['all', 'passed', 'failed']);

export function validateAdminPasscode(
  raw: unknown,
): { ok: true; passcode: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Admin passcode must be a string.' };
  }
  const passcode = raw.trim();
  if (passcode.length < 6 || passcode.length > 128) {
    return { ok: false, error: 'Admin passcode must be between 6 and 128 characters.' };
  }
  return { ok: true, passcode };
}

export function validateAdminUserUpdate(
  raw: unknown,
): { ok: true; updates: AdminUserUpdateInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid user update payload.' };
  }

  const input = raw as Record<string, unknown>;
  const updates: AdminUserUpdateInput = {};

  if (input.username !== undefined) {
    if (typeof input.username !== 'string') {
      return { ok: false, error: 'Username must be text.' };
    }
    const trimmed = input.username.trim();
    if (trimmed.length < 2 || trimmed.length > 40) {
      return { ok: false, error: 'Display name must be between 2 and 40 characters.' };
    }
    updates.username = trimmed;
  }

  if (input.email !== undefined) {
    if (typeof input.email !== 'string') {
      return { ok: false, error: 'Email must be text.' };
    }
    const email = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
      return { ok: false, error: 'Please provide a valid email address.' };
    }
    updates.email = email;
  }

  if (input.focusRealm !== undefined) {
    if (typeof input.focusRealm !== 'string') {
      return { ok: false, error: 'Focus track must be text.' };
    }
    const focusRealm = input.focusRealm.trim();
    if (focusRealm.length < 2 || focusRealm.length > 80) {
      return { ok: false, error: 'Focus track must be between 2 and 80 characters.' };
    }
    updates.focusRealm = focusRealm;
  }

  if (input.bio !== undefined) {
    if (typeof input.bio !== 'string') {
      return { ok: false, error: 'Bio must be text.' };
    }
    const bio = input.bio.trim();
    if (bio.length > 400) {
      return { ok: false, error: 'Bio must be 400 characters or fewer.' };
    }
    updates.bio = bio;
  }

  if (input.xp !== undefined) {
    const xp = Number(input.xp);
    if (!Number.isFinite(xp) || !Number.isInteger(xp) || xp < 0 || xp > 10_000_000) {
      return { ok: false, error: 'XP must be an integer between 0 and 10,000,000.' };
    }
    updates.xp = xp;
  }

  if (input.dailyStreak !== undefined) {
    const streak = Number(input.dailyStreak);
    if (!Number.isFinite(streak) || !Number.isInteger(streak) || streak < 0 || streak > 3650) {
      return { ok: false, error: 'Daily streak must be an integer between 0 and 3,650.' };
    }
    updates.dailyStreak = streak;
  }

  if (input.dailyGoalQuests !== undefined) {
    const goal = Number(input.dailyGoalQuests);
    if (!Number.isFinite(goal) || !Number.isInteger(goal) || goal < 1 || goal > 20) {
      return { ok: false, error: 'Daily goal must be an integer between 1 and 20.' };
    }
    updates.dailyGoalQuests = goal;
  }

  if (input.role !== undefined) {
    if (typeof input.role !== 'string' || !VALID_ROLES.has(input.role as UserRole)) {
      return { ok: false, error: 'Role must be either "learner" or "admin".' };
    }
    updates.role = input.role as UserRole;
  }

  if (Object.keys(updates).length === 0) {
    return { ok: false, error: 'No valid fields provided to update.' };
  }

  return { ok: true, updates };
}

export function validateAdminQuestionInput(
  raw: unknown,
): { ok: true; data: AdminQuestionUpsertInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid question payload.' };
  }

  const input = raw as Record<string, unknown>;

  let id: string | undefined;
  if (input.id !== undefined && input.id !== null && String(input.id).trim().length > 0) {
    const trimmedId = String(input.id).trim();
    if (!/^[A-Za-z0-9_-]{3,48}$/.test(trimmedId)) {
      return {
        ok: false,
        error: 'Question ID must be 3–48 characters (letters, numbers, hyphens, or underscores).',
      };
    }
    id = trimmedId;
  }

  if (typeof input.language !== 'string' || !VALID_LANGUAGES.has(input.language as LanguageSlug)) {
    return { ok: false, error: 'Language must be python, sql, html_css, or javascript.' };
  }
  const language = input.language as LanguageSlug;

  if (typeof input.pool !== 'string' || !VALID_POOLS.has(input.pool as QuestionPool)) {
    return {
      ok: false,
      error: 'Pool must be lesson, tutorial_boss, real_boss, adaptive_practice, or ctf_arena.',
    };
  }
  const pool = input.pool as QuestionPool;

  const difficultyNum = Number(input.difficulty);
  if (difficultyNum !== 1 && difficultyNum !== 2 && difficultyNum !== 3) {
    return { ok: false, error: 'Difficulty must be 1 (Easy), 2 (Medium), or 3 (Hard).' };
  }
  const difficulty = difficultyNum as DifficultyTier;

  if (
    typeof input.questionType !== 'string' ||
    !VALID_QUESTION_TYPES.has(input.questionType as QuestionType)
  ) {
    return { ok: false, error: 'Question type must be fill_in or algorithmic.' };
  }
  const questionType = input.questionType as QuestionType;

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (title.length < 2 || title.length > 120) {
    return { ok: false, error: 'Title must be between 2 and 120 characters.' };
  }

  const topic = typeof input.topic === 'string' ? input.topic.trim() : '';
  if (topic.length < 2 || topic.length > 80) {
    return { ok: false, error: 'Topic must be between 2 and 80 characters.' };
  }

  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
  if (prompt.length < 5 || prompt.length > 4000) {
    return { ok: false, error: 'Prompt must be between 5 and 4,000 characters.' };
  }

  const starterCode = typeof input.starterCode === 'string' ? input.starterCode : '';
  if (starterCode.length > 6000) {
    return { ok: false, error: 'Starter code must be 6,000 characters or fewer.' };
  }

  const sampleCase = typeof input.sampleCase === 'string' ? input.sampleCase.trim() : '';
  const editorial = typeof input.editorial === 'string' ? input.editorial.trim() : '';
  const canonicalAnswer =
    typeof input.canonicalAnswer === 'string' ? input.canonicalAnswer.trim() : '';
  if (canonicalAnswer.length < 1 || canonicalAnswer.length > 2000) {
    return { ok: false, error: 'Canonical answer must be between 1 and 2,000 characters.' };
  }

  const fullSolutionRaw =
    typeof input.fullSolution === 'string' ? input.fullSolution.trim() : '';
  const fullSolution = fullSolutionRaw || canonicalAnswer;

  let acceptedVariants: string[] = [];
  if (Array.isArray(input.acceptedVariants)) {
    acceptedVariants = input.acceptedVariants
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter((item) => item.length > 0 && item.length <= 2000)
      .slice(0, 20);
  } else if (typeof input.acceptedVariants === 'string') {
    acceptedVariants = input.acceptedVariants
      .split('\n')
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && item.length <= 2000)
      .slice(0, 20);
  }

  let tapChips: string[] | undefined;
  if (Array.isArray(input.tapChips)) {
    const cleaned = input.tapChips
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter((item) => item.length > 0 && item.length <= 120)
      .slice(0, 16);
    tapChips = cleaned.length > 0 ? cleaned : undefined;
  }

  let missionNumber: number | null = null;
  if (input.missionNumber !== undefined && input.missionNumber !== null && input.missionNumber !== '') {
    const num = Number(input.missionNumber);
    if (!Number.isInteger(num) || num < 1 || num > 99) {
      return { ok: false, error: 'Unit / Mission number must be between 1 and 99.' };
    }
    missionNumber = num;
  }

  const missionTitle =
    typeof input.missionTitle === 'string' && input.missionTitle.trim().length > 0
      ? input.missionTitle.trim().slice(0, 80)
      : null;

  let flagNumber: number | null = null;
  if (input.flagNumber !== undefined && input.flagNumber !== null && input.flagNumber !== '') {
    const num = Number(input.flagNumber);
    if (!Number.isInteger(num) || num < 1 || num > 99) {
      return { ok: false, error: 'Challenge / Flag number must be between 1 and 99.' };
    }
    flagNumber = num;
  }

  const flagToken =
    typeof input.flagToken === 'string' && input.flagToken.trim().length > 0
      ? input.flagToken.trim().slice(0, 80)
      : null;

  return {
    ok: true,
    data: {
      id,
      language,
      pool,
      topic,
      title,
      difficulty,
      questionType,
      missionNumber,
      missionTitle,
      flagNumber,
      flagToken,
      prompt,
      starterCode,
      sampleCase: sampleCase || 'Verified by curriculum test runner',
      editorial: editorial || `Master ${topic} with clean syntax.`,
      canonicalAnswer,
      acceptedVariants,
      fullSolution,
      tapChips,
    },
  };
}

export function normalizeActivityFilters(query: {
  search?: unknown;
  kind?: unknown;
  outcome?: unknown;
  limit?: unknown;
}): {
  search: string;
  kind: AdminActivityKind;
  outcome: AdminActivityOutcome;
  limit: number;
} {
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';
  const kind =
    typeof query.kind === 'string' && VALID_ACTIVITY_KINDS.has(query.kind as AdminActivityKind)
      ? (query.kind as AdminActivityKind)
      : 'all';
  const outcome =
    typeof query.outcome === 'string' &&
    VALID_ACTIVITY_OUTCOMES.has(query.outcome as AdminActivityOutcome)
      ? (query.outcome as AdminActivityOutcome)
      : 'all';
  const rawLimit = Number(query.limit);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(10, Math.min(250, Math.floor(rawLimit)))
    : 100;

  return { search, kind, outcome, limit };
}
