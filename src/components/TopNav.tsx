import { Flame, HelpCircle, LogOut, Menu, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { getNavTooltip } from '../core/howToPlayGuide';
import { MOTION_EASE_OUT, MOTION_TIMING } from '../core/motionMath';
import { computeRankProgression } from '../core/rankProgression';
import { formatStudentRankLabel } from '../core/studentLabels';
import type { ThemeMode } from '../core/theme';
import { ThemeToggle } from './MotionPrimitives';
import { RankBadge } from './RankBadge';

export type AppTab =
  | 'home'
  | 'dashboard'
  | 'missions'
  | 'python-lab'
  | 'ctf'
  | 'leaderboard'
  | 'boss'
  | 'relics'
  | 'adaptive';

interface TopNavProps {
  activeTab: AppTab;
  activeSection?: 'top' | 'rank-progression';
  level: number;
  xp?: number;
  rankTitle?: string;
  relicsCount: number;
  totalRelics?: number;
  dailyStreak: number;
  streakRewardActive?: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSelectTab: (tab: AppTab) => void;
  onOpenRankProgression?: () => void;
  onStartBossTrial: () => void;
  onOpenHowToPlay?: () => void;
  onLogout?: () => void;
}

const PRIMARY_NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'missions', label: 'Lessons' },
  { id: 'python-lab', label: 'Python Lab' },
  { id: 'ctf', label: 'Challenges' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'dashboard', label: 'My Progress' },
];

const MOBILE_NAV_ITEMS: Array<{ id: AppTab | 'ranks'; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'missions', label: 'Lessons (Start Here)' },
  { id: 'python-lab', label: 'Python Lab (Free Practice)' },
  { id: 'ctf', label: 'Coding Challenges (10 Puzzles)' },
  { id: 'leaderboard', label: 'Leaderboard (Who Is #1)' },
  { id: 'adaptive', label: 'Smart Practice' },
  { id: 'relics', label: '3D Trophies' },
  { id: 'dashboard', label: 'My Progress & Profile' },
  { id: 'ranks', label: 'Rank Badges' },
];

export function TopNav({
  activeTab,
  activeSection = 'top',
  level,
  xp = 0,
  rankTitle = 'Realm Initiate',
  relicsCount,
  dailyStreak,
  streakRewardActive = false,
  theme,
  onToggleTheme,
  onSelectTab,
  onOpenRankProgression,
  onStartBossTrial,
  onOpenHowToPlay,
  onLogout,
}: TopNavProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const reducedMotion = useReducedMotion();

  const rankProgress = computeRankProgression(xp, level, relicsCount);

  const handleRanksClick = () => {
    if (onOpenRankProgression) {
      onOpenRankProgression();
    } else {
      onSelectTab('dashboard');
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-md transition-colors duration-200 dark:border-[#3F5859]/60 dark:bg-[#020103]/95">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-6 px-4 py-3 sm:px-6 sm:py-3.5">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="font-display text-lg font-bold tracking-tight text-zinc-950 whitespace-nowrap shrink-0 hover:text-[#D11936] dark:text-zinc-100 dark:hover:text-[#E84366] transition-colors cursor-pointer"
        >
          CodeXbase
        </button>

        {/* Zone 2: Clear Single-Line Primary Nav Links */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-4 xl:gap-6">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const isActive =
              item.id === 'dashboard'
                ? activeTab === 'dashboard'
                : activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                title={getNavTooltip(item.id)}
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#D11936] dark:text-[#E84366]'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-[#90A7A8] dark:hover:text-zinc-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="topnav-active-indicator"
                    transition={{ duration: MOTION_TIMING.frequentSec, ease: MOTION_EASE_OUT }}
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-[2px] origin-left bg-[#D11936] dark:bg-[#C02042]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Compact Progress, Theme Toggle, Primary Action & Sign Out */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            aria-label={`Progress: Level ${level}, ${dailyStreak} day streak. Open My Progress`}
            className={`flex items-center gap-1.5 rounded-md px-2 py-1 text-xs whitespace-nowrap shrink-0 tabular-nums transition-transform duration-200 cursor-pointer hover:bg-zinc-100 dark:hover:bg-[#141F22] ${
              streakRewardActive
                ? 'scale-105 bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                : 'text-zinc-600 dark:text-[#90A7A8]'
            }`}
          >
            <span>
              Lvl{' '}
              <strong className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                {level}
              </strong>
            </span>
            <span aria-hidden="true" className="text-zinc-300 dark:text-[#3F5859]">
              ·
            </span>
            <span className="inline-flex items-center gap-1">
              <Flame
                className={`h-3.5 w-3.5 ${
                  dailyStreak > 0 || streakRewardActive
                    ? 'text-[#FB374F] dark:text-[#E84366]'
                    : 'text-zinc-400 dark:text-[#90A7A8]'
                }`}
                aria-hidden="true"
              />
              <strong className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                {dailyStreak}d
              </strong>
            </span>
          </button>

          {onOpenHowToPlay && (
            <button
              type="button"
              onClick={onOpenHowToPlay}
              data-testid="open-how-to-play-btn"
              aria-label="How to Play guide"
              title="How to Play — Simple guide to every section"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 whitespace-nowrap shrink-0 hover:bg-zinc-50 hover:text-zinc-950 dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-[#E2ECEC] dark:hover:border-[#90A7A8]/70 dark:hover:bg-[#182528] dark:hover:text-white cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
              <span className="hidden xl:inline">How to Play</span>
            </button>
          )}

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />

          <button
            type="button"
            title={getNavTooltip('boss')}
            onClick={onStartBossTrial}
            className={`tactile-press hidden md:inline-flex items-center justify-center rounded-lg px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48] ${
              activeTab === 'boss'
                ? 'bg-[#E11D48] dark:bg-[#90132F]'
                : 'bg-[#D11936] dark:bg-[#C02042] hover:bg-[#E11D48] dark:hover:bg-[#90132F]'
            }`}
          >
            Final Tests
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out of CodeXbase"
              title="Sign Out"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-700 whitespace-nowrap shrink-0 hover:bg-zinc-50 hover:text-zinc-950 dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-[#E2ECEC] dark:hover:border-[#90A7A8]/70 dark:hover:bg-[#182528] dark:hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Sign Out</span>
            </button>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 dark:border-[#3F5859] dark:text-zinc-200 lg:hidden cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {mobileMenuOpen && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, height: 0, scaleY: 0.96 }}
            animate={{ opacity: 1, height: 'auto', scaleY: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, height: 0, scaleY: 0.96 }}
            transition={{ duration: MOTION_TIMING.frequentSec, ease: MOTION_EASE_OUT }}
            style={{ transformOrigin: 'top center' }}
            className="origin-top overflow-hidden border-t border-zinc-200 bg-white dark:border-[#3F5859]/60 dark:bg-[#05090A] lg:hidden"
          >
            <nav aria-label="Mobile Navigation" className="flex flex-col gap-1 px-4 py-3">
              <button
                type="button"
                onClick={() => {
                  handleRanksClick();
                  setMobileMenuOpen(false);
                }}
                className="mb-2 flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-left dark:border-[#3F5859]/60 dark:bg-[#0C1315] cursor-pointer"
              >
                <RankBadge rankTitle={rankTitle} variant="compact" />
                <span className="font-mono text-[11px] font-medium text-zinc-600 tabular-nums dark:text-[#90A7A8]">
                  {rankProgress.nextRank
                    ? `${rankProgress.xpRemainingToNextRank} XP to ${formatStudentRankLabel(rankProgress.nextRank.title)}`
                    : 'Max Rank'}
                </span>
              </button>

              {MOBILE_NAV_ITEMS.map((item) => {
                const isActive =
                  item.id === 'ranks'
                    ? activeTab === 'dashboard' && activeSection === 'rank-progression'
                    : item.id === 'dashboard'
                      ? activeTab === 'dashboard' && activeSection !== 'rank-progression'
                      : activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'ranks') {
                        handleRanksClick();
                      } else {
                        onSelectTab(item.id);
                      }
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                      isActive
                        ? 'bg-[#D11936]/10 text-[#D11936] dark:bg-[#340F15] dark:text-[#E84366]'
                        : 'text-zinc-700 hover:bg-zinc-50 dark:text-[#C8D5D6] dark:hover:bg-[#22222A]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && <span className="font-mono text-xs">Active</span>}
                  </button>
                );
              })}
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    onStartBossTrial();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-2.5 text-center text-xs font-semibold text-white hover:bg-[#E11D48]"
                >
                  Final Tests
                </button>
                {onOpenHowToPlay && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenHowToPlay();
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528]"
                  >
                    <HelpCircle className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
                    How to Play
                  </button>
                )}
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:bg-[#182528]"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign Out
                  </button>
                )}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
