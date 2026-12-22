export type LanguageSlug = 'python' | 'sql' | 'html_css' | 'javascript';
export type QuestionPool =
  | 'lesson'
  | 'tutorial_boss'
  | 'real_boss'
  | 'adaptive_practice'
  | 'ctf_arena';
export type DifficultyTier = 1 | 2 | 3;
export type QuestionType = 'fill_in' | 'algorithmic';
export type ContextType = 'practice_lesson' | 'boss_exam' | 'ctf_arena';
export type BossSessionStatus = 'ACTIVE' | 'PASSED' | 'COMPLETED' | 'FAILED' | 'EXPIRED';

export interface LanguageMeta {
  id: LanguageSlug;
  label: string;
  shortLabel: string;
  realmName: string;
  description: string;
}

export interface QuestionRecord {
  id: string;
  language: LanguageSlug;
  pool: QuestionPool;
  missionNumber?: number;
  missionTitle?: string;
  flagNumber?: number;
  flagToken?: string;
  title: string;
  topic: string;
  difficulty: DifficultyTier;
  questionType: QuestionType;
  prompt: string;
  starterCode: string;
  sampleCase: string;
  editorial: string;
  canonicalAnswer: string;
  acceptedVariants: string[];
  fullSolution: string;
  tapChips?: string[];
}

export interface SanitizedQuestion {
  id: string;
  language: LanguageSlug;
  pool: QuestionPool;
  missionNumber?: number;
  missionTitle?: string;
  flagNumber?: number;
  title: string;
  topic: string;
  difficulty: DifficultyTier;
  questionType: QuestionType;
  prompt: string;
  starterCode: string;
  sampleCase: string;
  tapChips?: string[];
}

export interface CtfFlagChallengeView {
  question: SanitizedQuestion;
  flagNumber: number;
  captured: boolean;
  flagToken?: string;
  capturedAtMs?: number;
}

export interface CtfLeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  rankTitle: string;
  flagsCaptured: number;
  totalFlags: number;
  xp: number;
  lastCaptureAtMs: number | null;
  isCurrentUser: boolean;
  isLeader: boolean;
}

export interface CtfLeaderboardResponse {
  totalFlags: number;
  leader: CtfLeaderboardEntry | null;
  currentUserRank: number | null;
  entries: CtfLeaderboardEntry[];
}

export interface GlobalChallengerEntry {
  rank: number;
  userId: string;
  username: string;
  rankTitle: string;
  level: number;
  xp: number;
  relicCount: number;
  isCurrentUser: boolean;
  isTopRanked: boolean;
}

export interface GlobalTopChallengersResponse {
  topChallengers: GlobalChallengerEntry[];
  currentUserRank: number | null;
  totalPlayers: number;
}

export interface RelicDefinition {
  slug: string;
  name: string;
  form: 'crystal' | 'prism' | 'gear';
  tier: DifficultyTier;
  rarity: 'Uncommon' | 'Rare' | 'Epic';
  realm: string;
  skillName: string;
  skillDescription: string;
  lore: string;
  unlockRequirement: string;
  bossPool: 'tutorial_boss' | 'real_boss';
  maxUsesPerMission: number;
  imageUrl: string;
  trademarkScreened: boolean;
  artOwnershipConfirmed: boolean;
}

export interface UnlockedRelic {
  slug: string;
  unlockedAt: string;
  timesCast: number;
}

export interface RelicAuditEntry {
  id: string;
  userId: string;
  relicSlug: string;
  relicName: string;
  bossSessionId: string;
  mintedAt: string;
  auditHash: string;
}

export interface BossSessionRecord {
  id: string;
  userId: string;
  language?: LanguageSlug | 'all';
  targetRelicSlug: string;
  bossPool: 'tutorial_boss' | 'real_boss';
  questionIds: string[];
  status: BossSessionStatus;
  startedAtMs: number;
  expiresAtMs: number;
  submittedAtMs: number | null;
  sessionSignature: string;
}

export interface ProgressEntry {
  questionId: string;
  language: LanguageSlug;
  topic: string;
  passed: boolean;
  timestampMs: number;
}

export interface TopicMastery {
  topic: string;
  language: LanguageSlug;
  attemptsInWindow: number;
  correctInWindow: number;
  accuracyPct: number;
  level: DifficultyTier;
}

export interface LanguageStreakInfo {
  dailyStreak: number;
  lastActiveDate: string | null;
}

export interface LanguageProgressStat {
  language: LanguageSlug;
  label: string;
  shortLabel: string;
  realmName: string;
  totalLessons: number;
  clearedLessons: number;
  dailyStreak?: number;
  lastActiveDate?: string | null;
}

export interface LearnerActivityItem {
  id: string;
  label: string;
  kind: 'mission' | 'boss' | 'adaptive' | 'milestone' | 'ctf';
  passed: boolean;
  timestampMs: number;
}

export interface DailyCodingChallengeState {
  dateKey: string;
  questionId: string;
  language: Exclude<LanguageSlug, 'python'>;
  languageLabel: string;
  title: string;
  topic: string;
  difficulty: DifficultyTier;
  bonusXp: number;
  completed: boolean;
  resetsAtMs: number;
}

export type UserRole = 'learner' | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role?: UserRole;
  createdAt: string;
}

export interface UserSkillProfile {
  evaluatedSkillLevel: DifficultyTier;
  skillLabel: string;
  overallAccuracyPct: number;
  totalAttempts: number;
  totalPassed: number;
  weakestTopic: {
    topic: string;
    language: LanguageSlug;
    accuracyPct: number;
    level: DifficultyTier;
  } | null;
  strongestTopic: {
    topic: string;
    language: LanguageSlug;
    accuracyPct: number;
    level: DifficultyTier;
  } | null;
}

export interface PersonalizedQuestionRecommendation {
  question: SanitizedQuestion;
  topicLevel: DifficultyTier;
  topicAccuracyPct: number;
  matchReason: string;
}

export interface LearnerStateSnapshot {
  userId: string;
  email?: string;
  username: string;
  avatarUrl?: string | null;
  rankTitle: string;
  focusRealm: string;
  bio: string;
  dailyGoalQuests: number;
  xp: number;
  level: number;
  nextLevelXpThreshold: number;
  xpToNextLevel: number;
  dailyStreak: number;
  lastActiveDate: string | null;
  languageStreaks: Record<LanguageSlug, LanguageStreakInfo>;
  todayCompletedCount: number;
  bossPassesCount: number;
  dailyMilestoneTarget: number;
  dailyMilestoneBonusXp: number;
  dailyMilestoneMet: boolean;
  dailyMilestoneAwarded: boolean;
  dailyMilestoneClaimedDate: string | null;
  dailyChallenge: DailyCodingChallengeState | null;
  clearedQuestionIds: string[];
  unlockedRelics: UnlockedRelic[];
  featuredRelicSlug?: string | null;
  auditLedger: RelicAuditEntry[];
  topicMastery: TopicMastery[];
  languageStats: LanguageProgressStat[];
  recentAttemptsCount: number;
  recentActivity: LearnerActivityItem[];
  ctfFlagsCaptured?: number;
  ctfTotalFlags?: number;
  capturedFlagIds?: string[];
  skillProfile?: UserSkillProfile;
  personalizedQueue?: PersonalizedQuestionRecommendation[];
}

export interface GateG0CheckResult {
  ruleNumber: number;
  code: string;
  title: string;
  passed: boolean;
  detail: string;
}

export interface AdminStatusResponse {
  isAdmin: boolean;
  adminClaimed: boolean;
  usesEnvPasscode: boolean;
  currentUserRole: UserRole;
}

export interface AdminSessionResponse {
  authenticated: boolean;
  user: AuthUser | null;
  needsSetup: boolean;
  usesEnvPasscode: boolean;
  hasAdminAccount: boolean;
}

export interface AdminOverviewStats {
  totalUsers: number;
  learnerAccounts: number;
  adminAccounts: number;
  benchmarkRivals: number;
  activeUsersToday: number;
  totalXpAcrossUsers: number;
  totalActivities: number;
  activitiesLast24h: number;
  passedActivities: number;
  overallPassRatePct: number;
  totalQuestions: number;
  lessonQuestions: number;
  ctfQuestions: number;
  adaptiveQuestions: number;
  bossQuestions: number;
  totalSnippets: number;
  totalRelicsUnlocked: number;
  totalCtfCaptures: number;
  totalAuditLogs: number;
}

export type AdminActivityKind =
  | 'all'
  | 'mission'
  | 'boss'
  | 'adaptive'
  | 'ctf'
  | 'milestone'
  | 'admin';

export type AdminActivityOutcome = 'all' | 'passed' | 'failed';

export interface AdminActivityRecord {
  id: string;
  userId: string;
  username: string;
  email: string;
  userRole: UserRole;
  source: 'user_activity' | 'admin_audit';
  label: string;
  kind: 'mission' | 'boss' | 'adaptive' | 'ctf' | 'milestone' | 'admin';
  passed: boolean;
  timestampMs: number;
  targetType?: string;
  targetId?: string;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  isBenchmarkRival: boolean;
  focusRealm: string;
  xp: number;
  level: number;
  rankTitle: string;
  dailyStreak: number;
  dailyGoalQuests: number;
  unlockedRelicCount: number;
  clearedQuestionsCount: number;
  ctfFlagsCount: number;
  snippetCount: number;
  activityCount: number;
  createdAt: string;
  lastActiveDate: string | null;
}

export interface AdminUserDetail {
  user: AdminUserSummary & {
    bio: string;
    todayCompletedCount: number;
    bossPassesCount: number;
    featuredRelicSlug: string | null;
  };
  unlockedRelics: UnlockedRelic[];
  recentActivities: LearnerActivityItem[];
  snippets: Array<{
    id: string;
    title: string;
    updatedAt: string;
    codeLength: number;
  }>;
  progressStats: {
    totalAttempts: number;
    passedAttempts: number;
    accuracyPct: number;
  };
}

export interface AdminUserUpdateInput {
  username?: string;
  email?: string;
  focusRealm?: string;
  bio?: string;
  xp?: number;
  dailyStreak?: number;
  dailyGoalQuests?: number;
  role?: UserRole;
}

export interface AdminQuestionSummary {
  id: string;
  language: LanguageSlug;
  pool: QuestionPool;
  topic: string;
  title: string;
  difficulty: DifficultyTier;
  questionType: QuestionType;
  missionNumber?: number;
  missionTitle?: string;
  flagNumber?: number;
  flagToken?: string;
  prompt: string;
  starterCode: string;
  sampleCase: string;
  editorial: string;
  canonicalAnswer: string;
  acceptedVariants: string[];
  fullSolution: string;
  tapChips?: string[];
  attemptCount: number;
  passCount: number;
}

export interface AdminQuestionUpsertInput {
  id?: string;
  language: LanguageSlug;
  pool: QuestionPool;
  topic: string;
  title: string;
  difficulty: DifficultyTier;
  questionType: QuestionType;
  missionNumber?: number | null;
  missionTitle?: string | null;
  flagNumber?: number | null;
  flagToken?: string | null;
  prompt: string;
  starterCode: string;
  sampleCase: string;
  editorial: string;
  canonicalAnswer: string;
  acceptedVariants: string[];
  fullSolution: string;
  tapChips?: string[];
}

export interface AdminSnippetRecord {
  id: string;
  userId: string;
  username: string;
  email: string;
  title: string;
  code: string;
  stdinText: string;
  updatedAt: string;
}

export interface AdminAuditEntry {
  id: string;
  adminUserId: string;
  adminUsername: string;
  action: string;
  targetType: string;
  targetId: string;
  detail: string;
  timestampMs: number;
}

export interface AdminExportBundle {
  exportedAt: string;
  overview: AdminOverviewStats;
  users: AdminUserSummary[];
  activities: AdminActivityRecord[];
  questions: AdminQuestionSummary[];
  snippets: AdminSnippetRecord[];
  auditLogs: AdminAuditEntry[];
}

