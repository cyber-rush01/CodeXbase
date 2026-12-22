// SPDX-License-Identifier: Apache-2.0

import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeLiveStreamStats,
  filterLiveActivityEvents,
  formatActivityKindBadge,
  formatRelativeActivityTime,
  mergeLiveEvents,
  type LiveStreamFilter,
} from '../core/liveActivityStream';
import type { AdminActivityRecord } from '../core/types';
import { api, ApiError } from './api';

interface LiveActivityStreamWidgetProps {
  pollIntervalMs?: number;
  maxItems?: number;
  onSessionExpired?: () => void;
}

const DEFAULT_POLL_INTERVAL_MS = 5000;
const DEFAULT_MAX_ITEMS = 25;

export function LiveActivityStreamWidget({
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
  maxItems = DEFAULT_MAX_ITEMS,
  onSessionExpired,
}: LiveActivityStreamWidgetProps) {
  const reducedMotion = useReducedMotion();
  const [events, setEvents] = useState<AdminActivityRecord[]>([]);
  const [newIds, setNewIds] = useState<Set<string>>(() => new Set());
  const [filter, setFilter] = useState<LiveStreamFilter>('all');
  const [isLive, setIsLive] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedMs, setLastUpdatedMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [newSinceOpen, setNewSinceOpen] = useState(0);

  const hasLoadedOnceRef = useRef(false);
  const inFlightRef = useRef(false);
  const clearHighlightTimerRef = useRef<number | null>(null);

  const fetchStream = useCallback(
    async (manual = false) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      if (manual) setRefreshing(true);

      try {
        const res = await api.getAdminActivities({ limit: 50 });
        const isInitial = !hasLoadedOnceRef.current;
        hasLoadedOnceRef.current = true;

        setEvents((prev) => {
          const merged = mergeLiveEvents(prev, res.activities, maxItems, isInitial);
          if (merged.newIds.size > 0) {
            setNewIds(merged.newIds);
            setNewSinceOpen((count) => count + merged.newIds.size);
            if (clearHighlightTimerRef.current !== null) {
              window.clearTimeout(clearHighlightTimerRef.current);
            }
            clearHighlightTimerRef.current = window.setTimeout(() => {
              setNewIds(new Set());
            }, 4000);
          }
          return merged.items;
        });

        setLastUpdatedMs(Date.now());
        setNowMs(Date.now());
        setError(null);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onSessionExpired?.();
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load live activity stream.');
      } finally {
        inFlightRef.current = false;
        setLoading(false);
        if (manual) setRefreshing(false);
      }
    },
    [maxItems, onSessionExpired],
  );

  // Initial load on mount
  useEffect(() => {
    void fetchStream(false);
    return () => {
      if (clearHighlightTimerRef.current !== null) {
        window.clearTimeout(clearHighlightTimerRef.current);
      }
    };
  }, [fetchStream]);

  // Live polling loop (pauses when tab is hidden or admin clicks Pause)
  useEffect(() => {
    if (!isLive) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchStream(false);
      }
    }, pollIntervalMs);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void fetchStream(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isLive, pollIntervalMs, fetchStream]);

  // Tick relative timestamps gently while mounted
  useEffect(() => {
    const ticker = window.setInterval(() => {
      setNowMs(Date.now());
    }, 5000);
    return () => window.clearInterval(ticker);
  }, []);

  const stats = useMemo(() => computeLiveStreamStats(events), [events]);
  const visibleEvents = useMemo(
    () => filterLiveActivityEvents(events, filter),
    [events, filter],
  );
  const latestEvent = events[0] ?? null;

  const renderEventIcon = (event: AdminActivityRecord) => {
    if (event.kind === 'boss' && event.passed) {
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-300/70 bg-amber-50 text-amber-600 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-300">
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      );
    }
    if (event.kind === 'ctf' && event.passed) {
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#D11936]/30 bg-[#D11936]/10 text-[#D11936] dark:border-[#C02042]/45 dark:bg-[#340F15] dark:text-[#E84366]">
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      );
    }
    if (event.kind === 'milestone') {
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-sky-300/60 bg-sky-50 text-sky-600 dark:border-sky-500/40 dark:bg-sky-950/40 dark:text-sky-300">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      );
    }
    if (event.passed) {
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-emerald-300/60 bg-emerald-50 text-emerald-600 dark:border-emerald-600/40 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      );
    }
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-rose-300/60 bg-rose-50 text-rose-600 dark:border-[#C02042]/50 dark:bg-[#340F15]/70 dark:text-rose-300">
        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  };

  const renderBadgeClass = (event: AdminActivityRecord) => {
    if (event.kind === 'boss' && event.passed) {
      return 'border-amber-300/70 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200';
    }
    if (event.kind === 'boss' && !event.passed) {
      return 'border-rose-300/70 bg-rose-50 text-rose-800 dark:border-[#C02042]/50 dark:bg-[#340F15] dark:text-rose-200';
    }
    if (event.kind === 'ctf' && event.passed) {
      return 'border-[#D11936]/30 bg-[#D11936]/10 text-[#D11936] dark:border-[#C02042]/50 dark:bg-[#340F15] dark:text-[#E84366]';
    }
    return 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-[#3F5859]/70 dark:bg-[#10181A] dark:text-[#C8D5D6]';
  };

  return (
    <section
      aria-label="Live Activity Stream"
      data-testid="live-activity-stream-widget"
      className="mx-auto max-w-[1280px] px-4 pt-6 sm:px-6"
    >
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-[#3F5859]/65 dark:bg-[#080D0F]">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3.5 sm:px-5 dark:border-[#3F5859]/60">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D11936]/30 bg-[#D11936]/10 text-[#D11936] dark:border-[#C02042]/55 dark:bg-[#340F15] dark:text-[#E84366]">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm font-bold tracking-tight text-zinc-950 sm:text-base dark:text-zinc-100">
                  Live Activity Stream
                </h2>
                <span
                  data-testid="live-stream-status-badge"
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                    isLive
                      ? 'border-emerald-300/70 bg-emerald-50 text-emerald-700 dark:border-emerald-600/45 dark:bg-emerald-950/45 dark:text-emerald-300'
                      : 'border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-[#90A7A8]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isLive
                        ? 'bg-emerald-500 animate-pulse'
                        : 'bg-zinc-400 dark:bg-[#90A7A8]'
                    }`}
                    aria-hidden="true"
                  />
                  {isLive ? 'Live' : 'Paused'}
                </span>
              </div>
              <p className="truncate text-xs text-zinc-500 dark:text-[#90A7A8]">
                {!expanded && latestEvent
                  ? `Latest: ${latestEvent.username} — ${latestEvent.label} (${formatRelativeActivityTime(latestEvent.timestampMs, nowMs)})`
                  : 'Recent learner submissions and boss trial clears across all accounts'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {lastUpdatedMs && (
              <span className="hidden md:inline font-mono text-[11px] text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                Updated {formatRelativeActivityTime(lastUpdatedMs, nowMs)}
              </span>
            )}
            <button
              type="button"
              data-testid="live-stream-toggle-live-btn"
              onClick={() => setIsLive((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-[#E2ECEC] dark:hover:border-[#90A7A8] dark:hover:bg-[#182528] cursor-pointer"
            >
              {isLive ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Resume</span>
                </>
              )}
            </button>
            <button
              type="button"
              data-testid="live-stream-refresh-btn"
              onClick={() => void fetchStream(true)}
              disabled={refreshing}
              aria-label="Refresh live activity stream"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 disabled:opacity-60 dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-[#E2ECEC] dark:hover:border-[#90A7A8] dark:hover:bg-[#182528] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Sync</span>
            </button>
            <button
              type="button"
              data-testid="live-stream-collapse-btn"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              aria-label={expanded ? 'Collapse live activity stream' : 'Expand live activity stream'}
              className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950 dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-[#C8D5D6] dark:hover:bg-[#182528] dark:hover:text-white cursor-pointer"
            >
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={reducedMotion ? undefined : { opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              {/* Compact Metrics + Filter Bar */}
              <div className="flex flex-col gap-3 border-b border-zinc-100 bg-zinc-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-[#3F5859]/45 dark:bg-[#05090A]/80">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
                  <span className="text-zinc-600 dark:text-[#90A7A8]">
                    Submissions{' '}
                    <strong className="ml-1 font-mono font-semibold text-zinc-950 tabular-nums dark:text-zinc-100">
                      {stats.totalSubmissions}
                    </strong>
                  </span>
                  <span className="text-zinc-600 dark:text-[#90A7A8]">
                    Pass Rate{' '}
                    <strong className="ml-1 font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
                      {stats.passRatePct}%
                    </strong>
                  </span>
                  <span className="text-zinc-600 dark:text-[#90A7A8]">
                    Boss Clears{' '}
                    <strong className="ml-1 font-mono font-semibold text-amber-700 tabular-nums dark:text-amber-300">
                      {stats.bossClears}
                    </strong>
                  </span>
                  {newSinceOpen > 0 && (
                    <span className="text-[#D11936] font-semibold tabular-nums dark:text-[#E84366]">
                      +{newSinceOpen} new
                    </span>
                  )}
                </div>

                <div
                  role="tablist"
                  aria-label="Filter live activity stream"
                  className="inline-flex w-fit items-center rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-[#3F5859]/75 dark:bg-[#080D0F]"
                >
                  {(
                    [
                      { id: 'all', label: 'All', count: stats.totalLearnerEvents },
                      { id: 'submissions', label: 'Submissions', count: stats.totalSubmissions },
                      { id: 'boss_clears', label: 'Boss Clears', count: stats.bossClears },
                    ] as const
                  ).map((tab) => {
                    const active = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`live-stream-filter-${tab.id}`}
                        onClick={() => setFilter(tab.id)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#D11936] text-white dark:bg-[#C02042]'
                            : 'text-zinc-600 hover:text-zinc-950 dark:text-[#90A7A8] dark:hover:text-zinc-100'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`font-mono text-[10px] tabular-nums ${
                            active ? 'text-white/90' : 'text-zinc-400 dark:text-[#90A7A8]/80'
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900 sm:px-5 dark:border-[#C02042]/50 dark:bg-[#340F15] dark:text-rose-100"
                >
                  {error}
                </div>
              )}

              {/* Feed List */}
              <div
                aria-live="polite"
                className="max-h-[280px] overflow-y-auto divide-y divide-zinc-100 dark:divide-[#3F5859]/40"
              >
                {loading ? (
                  <div className="px-5 py-8 text-center text-xs text-zinc-500 dark:text-[#90A7A8]">
                    Loading recent learner activity...
                  </div>
                ) : visibleEvents.length === 0 ? (
                  <div
                    data-testid="live-stream-empty-state"
                    className="px-5 py-8 text-center"
                  >
                    <p className="text-xs font-medium text-zinc-700 dark:text-[#C8D5D6]">
                      {filter === 'boss_clears'
                        ? 'No boss trial clears recorded yet.'
                        : filter === 'submissions'
                          ? 'Waiting for learner submissions...'
                          : 'No learner activity recorded yet.'}
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500 dark:text-[#90A7A8]">
                      {isLive
                        ? `Watching automatically every ${Math.round(pollIntervalMs / 1000)}s.`
                        : 'Live updates are paused. Click Resume to keep monitoring.'}
                    </p>
                  </div>
                ) : (
                  visibleEvents.map((item) => {
                    const isNew = newIds.has(item.id);
                    const badgeLabel = formatActivityKindBadge(item);
                    return (
                      <div
                        key={item.id}
                        data-testid="live-stream-event-row"
                        className={`flex items-center justify-between gap-3 px-4 py-2.5 text-xs transition-colors sm:px-5 ${
                          isNew
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                            : 'hover:bg-zinc-50/80 dark:hover:bg-[#10181A]/50'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {renderEventIcon(item)}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                                {item.username}
                              </span>
                              <span
                                className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none ${renderBadgeClass(item)}`}
                              >
                                {badgeLabel}
                              </span>
                              {isNew && (
                                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                  New
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-zinc-600 dark:text-[#90A7A8]">
                              {item.label}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-3 text-right">
                          <span
                            className={`hidden sm:inline font-mono text-[11px] font-semibold ${
                              item.passed
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {item.passed ? 'Passed' : 'Failed'}
                          </span>
                          <span className="w-16 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-[#90A7A8]">
                            {formatRelativeActivityTime(item.timestampMs, nowMs)}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
