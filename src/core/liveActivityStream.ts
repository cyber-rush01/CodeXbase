import type { AdminActivityRecord } from './types';

export type LiveStreamFilter = 'all' | 'submissions' | 'boss_clears';

export interface LiveStreamStats {
  totalLearnerEvents: number;
  totalSubmissions: number;
  passedSubmissions: number;
  failedSubmissions: number;
  bossClears: number;
  ctfCaptures: number;
  passRatePct: number;
}

export interface MergedLiveStream {
  items: AdminActivityRecord[];
  newIds: Set<string>;
}

const SUBMISSION_KINDS = new Set<AdminActivityRecord['kind']>([
  'mission',
  'adaptive',
  'ctf',
  'boss',
]);

export function isLearnerActivity(event: AdminActivityRecord): boolean {
  return event.source === 'user_activity';
}

export function isLearnerSubmission(event: AdminActivityRecord): boolean {
  return isLearnerActivity(event) && SUBMISSION_KINDS.has(event.kind);
}

export function isBossTrialClear(event: AdminActivityRecord): boolean {
  return isLearnerActivity(event) && event.kind === 'boss' && event.passed;
}

/**
 * Filters admin activity records to learner-focused entries matching the active stream mode.
 */
export function filterLiveActivityEvents(
  events: readonly AdminActivityRecord[],
  filter: LiveStreamFilter,
): AdminActivityRecord[] {
  const learnerOnly = events.filter(isLearnerActivity);
  if (filter === 'boss_clears') {
    return learnerOnly.filter(isBossTrialClear);
  }
  if (filter === 'submissions') {
    return learnerOnly.filter(isLearnerSubmission);
  }
  return learnerOnly;
}

/**
 * Computes summary counters over learner events in the live stream window.
 */
export function computeLiveStreamStats(
  events: readonly AdminActivityRecord[],
): LiveStreamStats {
  const learnerEvents = events.filter(isLearnerActivity);
  let totalSubmissions = 0;
  let passedSubmissions = 0;
  let failedSubmissions = 0;
  let bossClears = 0;
  let ctfCaptures = 0;

  for (const event of learnerEvents) {
    if (isLearnerSubmission(event)) {
      totalSubmissions += 1;
      if (event.passed) {
        passedSubmissions += 1;
      } else {
        failedSubmissions += 1;
      }
    }
    if (isBossTrialClear(event)) {
      bossClears += 1;
    }
    if (event.kind === 'ctf' && event.passed) {
      ctfCaptures += 1;
    }
  }

  const passRatePct =
    totalSubmissions > 0 ? Math.round((passedSubmissions / totalSubmissions) * 100) : 0;

  return {
    totalLearnerEvents: learnerEvents.length,
    totalSubmissions,
    passedSubmissions,
    failedSubmissions,
    bossClears,
    ctfCaptures,
    passRatePct,
  };
}

/**
 * Merges incoming polled records into the current feed, keeping newest-first order,
 * deduplicating by id, capping length, and returning IDs that were not present previously.
 */
export function mergeLiveEvents(
  previous: readonly AdminActivityRecord[],
  incoming: readonly AdminActivityRecord[],
  maxItems = 25,
  isInitialLoad = false,
): MergedLiveStream {
  const prevIds = new Set(previous.map((item) => item.id));
  const byId = new Map<string, AdminActivityRecord>();

  for (const item of previous) {
    if (isLearnerActivity(item)) {
      byId.set(item.id, item);
    }
  }

  const newIds = new Set<string>();
  for (const item of incoming) {
    if (!isLearnerActivity(item)) continue;
    if (!isInitialLoad && !prevIds.has(item.id)) {
      newIds.add(item.id);
    }
    byId.set(item.id, item);
  }

  const sorted = Array.from(byId.values())
    .sort((a, b) => b.timestampMs - a.timestampMs)
    .slice(0, Math.max(1, maxItems));

  return { items: sorted, newIds };
}

/**
 * Formats an event timestamp as a compact human-readable relative age.
 */
export function formatRelativeActivityTime(timestampMs: number, nowMs = Date.now()): string {
  const diffMs = Math.max(0, nowMs - timestampMs);
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const date = new Date(timestampMs);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Returns a plain-language badge label for a learner event.
 */
export function formatActivityKindBadge(event: AdminActivityRecord): string {
  switch (event.kind) {
    case 'boss':
      return event.passed ? 'Boss Trial Clear' : 'Boss Trial';
    case 'ctf':
      return event.passed ? 'Challenge Clear' : 'Challenge';
    case 'adaptive':
      return 'Smart Practice';
    case 'milestone':
      return 'Milestone';
    case 'mission':
    default:
      return 'Lesson';
  }
}
