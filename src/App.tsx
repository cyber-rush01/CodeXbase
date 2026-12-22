/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { AdaptiveView } from './components/AdaptiveView';
import { AdminPortal } from './components/AdminPortal';
import { api, setApiUnauthorizedHandler } from './components/api';
import { AuthGateView } from './components/AuthGateView';
import { BossArenaView } from './components/BossArenaView';
import { ConfettiCelebration } from './components/ConfettiCelebration';
import { CtfArenaView } from './components/CtfArenaView';
import { DashboardView } from './components/DashboardView';
import { HomeView } from './components/HomeView';
import { HowToPlayModal } from './components/HowToPlayModal';
import { LeaderboardView } from './components/LeaderboardView';
import { MissionsView } from './components/MissionsView';
import {
  MotionPageContainer,
  OrbitalPulseLoader,
  ScrollProgressBar,
} from './components/MotionPrimitives';
import { PythonPlaygroundView } from './components/PythonPlaygroundView';
import { RelicVaultView } from './components/RelicVaultView';
import { TopNav, type AppTab } from './components/TopNav';
import { useTheme } from './core/theme';
import type { AuthUser, LanguageSlug, LearnerStateSnapshot } from './core/types';

const DEFAULT_SNAPSHOT: LearnerStateSnapshot = {
  userId: '',
  username: 'Storm Gladiator',
  rankTitle: 'Realm Initiate',
  focusRealm: 'Full-Stack 4-Language Track',
  bio: 'Mastering Python, SQL, HTML & CSS, and JS across adaptive quests and Relic Trials.',
  dailyGoalQuests: 3,
  xp: 0,
  level: 1,
  nextLevelXpThreshold: 250,
  xpToNextLevel: 250,
  dailyStreak: 0,
  lastActiveDate: null,
  languageStreaks: {
    python: { dailyStreak: 0, lastActiveDate: null },
    sql: { dailyStreak: 0, lastActiveDate: null },
    html_css: { dailyStreak: 0, lastActiveDate: null },
    javascript: { dailyStreak: 0, lastActiveDate: null },
  },
  todayCompletedCount: 0,
  bossPassesCount: 0,
  dailyMilestoneTarget: 3,
  dailyMilestoneBonusXp: 100,
  dailyMilestoneMet: false,
  dailyMilestoneAwarded: false,
  dailyMilestoneClaimedDate: null,
  dailyChallenge: null,
  clearedQuestionIds: [],
  unlockedRelics: [],
  featuredRelicSlug: null,
  auditLedger: [],
  topicMastery: [],
  languageStats: [],
  recentAttemptsCount: 0,
  recentActivity: [],
  ctfFlagsCaptured: 0,
  ctfTotalFlags: 10,
  capturedFlagIds: [],
};

function getInitialTab(): AppTab {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  const tabParam = params.get('tab');
  if (
    tabParam === 'home' ||
    tabParam === 'missions' ||
    tabParam === 'python-lab' ||
    tabParam === 'ctf' ||
    tabParam === 'leaderboard' ||
    tabParam === 'boss' ||
    tabParam === 'relics' ||
    tabParam === 'adaptive' ||
    tabParam === 'dashboard'
  ) {
    return tabParam;
  }
  if (tabParam === 'ranks') return 'dashboard';
  return 'home';
}

function getInitialDashboardSection(): 'top' | 'rank-progression' {
  if (typeof window === 'undefined') return 'top';
  const params = new URLSearchParams(window.location.search);
  return params.get('tab') === 'ranks' ? 'rank-progression' : 'top';
}

function isAdminPortalPath(): boolean {
  if (typeof window === 'undefined') return false;
  return /^\/admin(\/|$)/.test(window.location.pathname);
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const isAdminRoute = isAdminPortalPath();
  const [authChecking, setAuthChecking] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>(getInitialTab);
  const [dashboardSection, setDashboardSection] = useState<'top' | 'rank-progression'>(
    getInitialDashboardSection,
  );
  const [missionTarget, setMissionTarget] = useState<{
    language?: LanguageSlug;
    questionId?: string | null;
  }>({});
  const [learner, setLearner] = useState<LearnerStateSnapshot>(DEFAULT_SNAPSHOT);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [streakRewardActive, setStreakRewardActive] = useState(false);
  const [confettiState, setConfettiState] = useState<{
    active: boolean;
    key: number;
    level: number;
    xp: number;
    nextThreshold: number;
  }>({
    active: false,
    key: 0,
    level: 1,
    xp: 0,
    nextThreshold: 250,
  });

  const prevSnapshotRef = useRef<LearnerStateSnapshot>(DEFAULT_SNAPSHOT);
  const rewardTimerRef = useRef<number | null>(null);
  const confettiTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isAdminRoute) {
      return;
    }
    let active = true;

    setApiUnauthorizedHandler(() => {
      if (!active) return;
      setAuthUser(null);
      setLearner(DEFAULT_SNAPSHOT);
      prevSnapshotRef.current = DEFAULT_SNAPSHOT;
      setActiveTab('home');
    });

    api
      .getSession()
      .then((sessionRes) => {
        if (!active) return;
        if (sessionRes.authenticated && sessionRes.user && sessionRes.snapshot) {
          setAuthUser(sessionRes.user);
          prevSnapshotRef.current = sessionRes.snapshot;
          setLearner(sessionRes.snapshot);
        } else {
          setAuthUser(null);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Unable to connect to CodeXbase server.');
        }
      })
      .finally(() => {
        if (active) {
          setAuthChecking(false);
        }
      });

    return () => {
      active = false;
      setApiUnauthorizedHandler(null);
      if (rewardTimerRef.current !== null) {
        window.clearTimeout(rewardTimerRef.current);
      }
      if (confettiTimerRef.current !== null) {
        window.clearTimeout(confettiTimerRef.current);
      }
    };
  }, [isAdminRoute]);

  const handleAuthenticated = (user: AuthUser, snapshot: LearnerStateSnapshot) => {
    setLoadError(null);
    setAuthUser(user);
    prevSnapshotRef.current = snapshot;
    setLearner(snapshot);
    setActiveTab(getInitialTab());
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout and clear local session state
    }
    setAuthUser(null);
    setLearner(DEFAULT_SNAPSHOT);
    prevSnapshotRef.current = DEFAULT_SNAPSHOT;
    setActiveTab('home');
  };

  const handleLearnerUpdated = (next: LearnerStateSnapshot) => {
    const prev = prevSnapshotRef.current;
    const crossedThreshold =
      next.xp >= prev.nextLevelXpThreshold || next.level > prev.level;

    prevSnapshotRef.current = next;
    setLearner(next);

    if (crossedThreshold) {
      setConfettiState((curr) => ({
        active: true,
        key: curr.key + 1,
        level: next.level,
        xp: next.xp,
        nextThreshold: next.nextLevelXpThreshold,
      }));
      if (confettiTimerRef.current !== null) {
        window.clearTimeout(confettiTimerRef.current);
      }
      confettiTimerRef.current = window.setTimeout(() => {
        setConfettiState((curr) => ({ ...curr, active: false }));
        confettiTimerRef.current = null;
      }, 3800);
    }
  };

  const selectTab = (tab: AppTab) => {
    setDashboardSection('top');
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openRankProgression = () => {
    setDashboardSection('rank-progression');
    if (activeTab === 'dashboard') {
      document
        .getElementById('rank-progression')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      setActiveTab('dashboard');
    }
  };

  const navigateToMissions = (language?: LanguageSlug, questionId?: string) => {
    setMissionTarget({ language, questionId: questionId ?? null });
    selectTab('missions');
  };

  const handleMissionReward = () => {
    setStreakRewardActive(true);
    if (rewardTimerRef.current !== null) {
      window.clearTimeout(rewardTimerRef.current);
    }
    rewardTimerRef.current = window.setTimeout(() => {
      setStreakRewardActive(false);
      rewardTimerRef.current = null;
    }, 2600);
  };

  if (isAdminRoute) {
    return <AdminPortal theme={theme} onToggleTheme={toggleTheme} />;
  }

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F4F6] px-4 dark:bg-[#020103]">
        <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-7 text-center dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
          <OrbitalPulseLoader label="CodeXbase" sublabel="Verifying session..." />
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <>
        {loadError && (
          <div role="alert" className="mx-auto mt-4 w-full max-w-[1040px] px-4 sm:px-6">
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
              {loadError}
            </div>
          </div>
        )}
        <AuthGateView
          theme={theme}
          onToggleTheme={toggleTheme}
          onAuthenticated={handleAuthenticated}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F4F6] text-zinc-950 transition-colors duration-200 dark:bg-[#020103] dark:text-zinc-100">
      <ScrollProgressBar />
      <ConfettiCelebration
        active={confettiState.active}
        celebrationKey={confettiState.key}
        level={confettiState.level}
        xp={confettiState.xp}
        nextThreshold={confettiState.nextThreshold}
        onDismiss={() => setConfettiState((curr) => ({ ...curr, active: false }))}
      />

      <TopNav
        activeTab={activeTab}
        activeSection={dashboardSection}
        level={learner.level}
        xp={learner.xp}
        rankTitle={learner.rankTitle}
        relicsCount={learner.unlockedRelics.length}
        totalRelics={3}
        dailyStreak={learner.dailyStreak}
        streakRewardActive={streakRewardActive}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSelectTab={selectTab}
        onOpenRankProgression={openRankProgression}
        onStartBossTrial={() => selectTab('boss')}
        onOpenHowToPlay={() => setHowToPlayOpen(true)}
        onLogout={handleLogout}
      />

      {loadError && (
        <div role="alert" className="mx-auto mt-4 w-full max-w-[1280px] px-4 sm:px-6">
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
            {loadError}
          </div>
        </div>
      )}

      <div className="flex-1">
        <MotionPageContainer pageKey={activeTab}>
          {activeTab === 'home' && (
            <HomeView
              learner={learner}
              onStartMissions={navigateToMissions}
              onNavigateTab={selectTab}
              onOpenHowToPlay={() => setHowToPlayOpen(true)}
            />
          )}
          {activeTab === 'missions' && (
            <MissionsView
              learner={learner}
              initialLanguage={missionTarget.language}
              initialQuestionId={missionTarget.questionId}
              onLearnerUpdated={handleLearnerUpdated}
              onMissionReward={handleMissionReward}
              onGoToBoss={() => selectTab('boss')}
              onGoToCtf={() => selectTab('ctf')}
              onOpenPythonLab={() => selectTab('python-lab')}
            />
          )}
          {activeTab === 'python-lab' && (
            <PythonPlaygroundView onOpenPythonLessons={() => navigateToMissions('python')} />
          )}
          {activeTab === 'ctf' && (
            <CtfArenaView
              learner={learner}
              onLearnerUpdated={handleLearnerUpdated}
              onGoToMissions={() => selectTab('missions')}
            />
          )}
          {activeTab === 'leaderboard' && (
            <LeaderboardView
              learner={learner}
              onNavigateTab={selectTab}
            />
          )}
          {activeTab === 'boss' && (
            <BossArenaView
              learner={learner}
              onLearnerUpdated={handleLearnerUpdated}
              onGoToVault={() => selectTab('relics')}
            />
          )}
          {activeTab === 'relics' && (
            <RelicVaultView onGoToBoss={() => selectTab('boss')} />
          )}
          {activeTab === 'adaptive' && (
            <AdaptiveView onLearnerUpdated={handleLearnerUpdated} />
          )}
          {activeTab === 'dashboard' && (
            <DashboardView
              learner={learner}
              initialFocusSection={dashboardSection}
              onLearnerUpdated={handleLearnerUpdated}
              onNavigateTab={selectTab}
              onPracticeLanguage={(lang, qid) => navigateToMissions(lang, qid)}
              onLogout={handleLogout}
            />
          )}
        </MotionPageContainer>
      </div>

      <footer className="mt-14 border-t border-zinc-200 bg-white transition-colors duration-200 dark:border-[#3F5859]/60 dark:bg-[#05090A]">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:px-6 dark:text-[#90A7A8]">
          <span>CodeXbase · Learn Python, SQL, HTML &amp; CSS, and JavaScript</span>
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <button
              type="button"
              onClick={() => selectTab('home')}
              className="hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => selectTab('missions')}
              className="hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer"
            >
              Lessons
            </button>
            <button
              type="button"
              onClick={() => selectTab('python-lab')}
              className="hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer"
            >
              Python Lab
            </button>
            <button
              type="button"
              onClick={() => selectTab('ctf')}
              className="hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer"
            >
              Challenges
            </button>
            <button
              type="button"
              onClick={() => selectTab('leaderboard')}
              className="hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer"
            >
              Leaderboard
            </button>
            <button
              type="button"
              onClick={() => selectTab('adaptive')}
              className="hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer"
            >
              Smart Practice
            </button>
            <button
              type="button"
              onClick={() => selectTab('relics')}
              className="hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer"
            >
              3D Trophies
            </button>
            <button
              type="button"
              onClick={() => selectTab('boss')}
              className="hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer"
            >
              Final Tests
            </button>
            <button
              type="button"
              onClick={() => selectTab('dashboard')}
              className="hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer"
            >
              My Progress
            </button>
            <button
              type="button"
              onClick={() => setHowToPlayOpen(true)}
              className="font-medium text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer"
            >
              How to Play
            </button>
          </div>
        </div>
      </footer>

      <HowToPlayModal
        isOpen={howToPlayOpen}
        onClose={() => setHowToPlayOpen(false)}
        onNavigateTab={selectTab}
      />
    </div>
  );
}
