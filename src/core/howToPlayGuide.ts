export type GuideTargetTab =
  | 'home'
  | 'missions'
  | 'python-lab'
  | 'ctf'
  | 'leaderboard'
  | 'adaptive'
  | 'boss'
  | 'relics'
  | 'dashboard';

export interface HowToPlaySectionItem {
  id: string;
  tab: GuideTargetTab;
  title: string;
  badgeText: string;
  summary: string;
  actionLabel: string;
}

export interface HowToPlayGoalStep {
  stepNumber: number;
  title: string;
  detail: string;
}

export const HOW_TO_PLAY_GOALS: HowToPlayGoalStep[] = [
  {
    stepNumber: 1,
    title: 'Finish Short Lessons',
    detail: 'Pick Python, SQL, HTML & CSS, or JavaScript and earn +50 XP per lesson.',
  },
  {
    stepNumber: 2,
    title: 'Solve Challenges & Daily Bonus',
    detail: 'Answer today’s bonus question (+75 XP) and harder puzzles (+150 XP).',
  },
  {
    stepNumber: 3,
    title: 'Reach #1 & Win 3D Trophies',
    detail: 'Climb to 1st Place on the Leaderboard and pass Final Tests for 3D prizes.',
  },
];

export const HOW_TO_PLAY_SECTIONS: HowToPlaySectionItem[] = [
  {
    id: 'lessons',
    tab: 'missions',
    title: 'Lessons',
    badgeText: '+50 XP each',
    summary:
      'Start here if you are new! Solve 40 bite-sized coding questions step by step with instant feedback and tap-to-fill help.',
    actionLabel: 'Open Lessons',
  },
  {
    id: 'python-lab',
    tab: 'python-lab',
    title: 'Python Lab',
    badgeText: 'Free Practice',
    summary:
      'Write and run your own Python 3 scripts anytime with live output, input() support, starter templates, and saved practice snippets.',
    actionLabel: 'Open Python Lab',
  },
  {
    id: 'challenges',
    tab: 'ctf',
    title: 'Challenges',
    badgeText: '+150 XP each',
    summary:
      '10 tougher coding puzzles where hints are turned off. Great for testing your skills and jumping up the rankings fast.',
    actionLabel: 'Try Challenges',
  },
  {
    id: 'leaderboard',
    tab: 'leaderboard',
    title: 'Leaderboard',
    badgeText: 'Who is #1',
    summary:
      'See who is in 1st Place right now, check your own rank, and find out exactly how many XP points you need to pass the next student.',
    actionLabel: 'View Leaderboard',
  },
  {
    id: 'smart-practice',
    tab: 'adaptive',
    title: 'Smart Practice',
    badgeText: 'Personalized',
    summary:
      'Automatically picks extra practice questions on topics where your accuracy is lower so you can improve weak areas quickly.',
    actionLabel: 'Open Smart Practice',
  },
  {
    id: 'final-tests',
    tab: 'boss',
    title: 'Final Tests & 3D Trophies',
    badgeText: 'Win 3D Prizes',
    summary:
      'Take a timed 3-question test with no hints. Pass all 3 questions to win spinning 3D crystal trophies that unlock lesson hints!',
    actionLabel: 'See Final Tests',
  },
  {
    id: 'my-progress',
    tab: 'dashboard',
    title: 'My Progress',
    badgeText: 'Stats & Badges',
    summary:
      'Check your daily study streak, rank badge (Beginner to Master), earned achievements, and progress across all 4 languages.',
    actionLabel: 'View My Progress',
  },
];

const NAV_TOOLTIPS: Record<string, string> = {
  home: 'Your starting dashboard with today’s next step and Top 5 students',
  missions: 'Step-by-step coding lessons in Python, SQL, HTML & JS (+50 XP each)',
  'python-lab': 'Interactive Python 3 sandbox to write, run, and save practice code',
  ctf: '10 harder coding puzzles with no hints (+150 XP each)',
  leaderboard: 'See who is in 1st Place (#1) and track your class rank',
  dashboard: 'View your XP, daily streak, badges, and language progress',
  adaptive: 'Smart Practice picked automatically for your weaker topics',
  boss: '30-minute Final Tests: pass 3 questions to win a 3D trophy',
  relics: 'Inspect your spinning 3D crystal trophies',
};

export function getNavTooltip(tab: string): string {
  return NAV_TOOLTIPS[tab] ?? 'Open section';
}
