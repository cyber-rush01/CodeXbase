import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Flag,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trophy,
  User,
  UserPlus,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useRef, useState } from 'react';
import { LANGUAGE_TRACKS } from '../core/curriculumData';
import { formatTrackSubject } from '../core/studentLabels';
import type { ThemeMode } from '../core/theme';
import type { AuthUser, LanguageSlug, LearnerStateSnapshot } from '../core/types';
import type { RelicSlug } from '../three/glassCubePresets';
import { api } from './api';
import {
  BlinkingSquaresBackdrop,
  InlineSpinner,
  KineticGridBackdrop,
  MagneticWrapper,
  PointerParallaxLayer,
  SpotlightCard,
  ThemeToggle,
} from './MotionPrimitives';
import { RelicThreeCanvas } from './RelicThreeCanvas';

interface AuthGateViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser, snapshot: LearnerStateSnapshot) => void;
}

const LANDING_RELIC_SHOWCASE: Array<{
  slug: RelicSlug;
  name: string;
  realm: string;
  lang: LanguageSlug;
  caption: string;
  code: string;
  output: string;
}> = [
  {
    slug: 'storm-core',
    name: 'Storm Core',
    realm: 'Python',
    lang: 'python',
    caption: 'Write a tiny function that doubles any quiz score.',
    code: 'def double_score(score: int) -> int:\n    return score * 2',
    output: 'double_score(12) -> 24',
  },
  {
    slug: 'tide-prism',
    name: 'Tide Prism',
    realm: 'SQL',
    lang: 'sql',
    caption: 'Ask a database for every Class 10 student in one line.',
    code: "SELECT name, marks\nFROM students\nWHERE grade = 10;",
    output: 'Shows all Class 10 students',
  },
  {
    slug: 'ember-gear',
    name: 'Ember Gear',
    realm: 'JavaScript',
    lang: 'javascript',
    caption: 'Add bonus points to a player score with clean logic.',
    code: 'const addBonus = (points, bonus = 10) =>\n  points + bonus;',
    output: 'addBonus(60, 25) -> 85',
  },
];

const JOURNEY_STEPS = [
  {
    num: '01',
    icon: BookOpen,
    title: 'Solve Short Coding Lessons',
    summary:
      'Pick Python, SQL, HTML & CSS, or JavaScript and practice with bite-sized questions and clear hints.',
  },
  {
    num: '02',
    icon: Trophy,
    title: 'Earn XP & Reach #1',
    summary:
      'Collect XP points from every solved lesson and daily practice to climb the live class leaderboard.',
  },
  {
    num: '03',
    icon: Sparkles,
    title: 'Unlock 3D Crystal Trophies',
    summary:
      'Try fun beginner coding puzzles and complete short Final Tests to win spinning 3D trophies.',
  },
];

const HERO_HIGHLIGHTS = [
  '40 step-by-step beginner lessons across 4 real coding languages',
  'Live class leaderboard so you always see who is in 1st Place',
  'Save your XP, daily streaks, Python Lab scripts, and 3D trophies',
];

const TRACK_REALM_OPTION: Record<LanguageSlug, string> = {
  python: 'Python Storm Realm',
  sql: 'SQL Data Citadel',
  html_css: 'HTML & CSS Forge',
  javascript: 'JS Event Horizon',
};

export function AuthGateView({ theme, onToggleTheme, onAuthenticated }: AuthGateViewProps) {
  const reducedMotion = useReducedMotion();
  const authFormRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [focusRealm, setFocusRealm] = useState('Full-Stack 4-Language Track');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showcaseSlug, setShowcaseSlug] = useState<RelicSlug>('storm-core');

  const activeShowcase =
    LANDING_RELIC_SHOWCASE.find((item) => item.slug === showcaseSlug) ?? LANDING_RELIC_SHOWCASE[0];

  const focusAuthCard = (targetMode: 'login' | 'register', preferredRealm?: string) => {
    setMode(targetMode);
    if (preferredRealm) {
      setFocusRealm(preferredRealm);
    }
    setError(null);
    authFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => emailInputRef.current?.focus(), 220);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    if (mode === 'register') {
      if (username.trim().length < 2) {
        setError('Display name must be at least 2 characters.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'login'
          ? await api.login(email.trim(), password)
          : await api.register({
              email: email.trim(),
              username: username.trim(),
              password,
              focusRealm,
            });
      onAuthenticated(result.user, result.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden bg-[#F4F4F6] transition-colors duration-200 dark:bg-[#020103]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[440px] bg-gradient-to-b from-[#E11D48]/[0.07] via-zinc-200/20 to-transparent dark:from-[#C02042]/[0.14] dark:via-[#340F15]/20"
      />
      <PointerParallaxLayer strengthPx={10} className="pointer-events-none fixed inset-0 opacity-30">
        <BlinkingSquaresBackdrop />
      </PointerParallaxLayer>

      {/* Clean 3-Zone Landing Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/95 backdrop-blur-md dark:border-[#3F5859]/60 dark:bg-[#020103]/95">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-6 px-4 py-3.5 sm:px-6">
          <a
            href="#top"
            className="font-display text-xl font-extrabold tracking-tight text-zinc-950 whitespace-nowrap shrink-0 dark:text-zinc-100"
          >
            CodeXbase
          </a>

          <nav
            aria-label="Landing Navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600 dark:text-[#90A7A8]"
          >
            <a
              href="#how-it-works"
              className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#relic-preview"
              className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Sample Lesson
            </a>
            <a
              href="#tracks"
              className="hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              4 Languages
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <button
              type="button"
              onClick={() => focusAuthCard('login')}
              className="hidden sm:inline-flex items-center rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:border-[#D11936] hover:text-[#D11936] dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-200 dark:hover:border-[#C02042] dark:hover:text-[#E84366] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => focusAuthCard('register')}
              className="tactile-press btn-sheen inline-flex items-center gap-1.5 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#E11D48] dark:hover:bg-[#90132F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Create Account</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="top"
        className="relative z-10 mx-auto w-full max-w-[1200px] flex-1 px-4 py-10 sm:px-6 sm:py-14 space-y-16 sm:space-y-24"
      >
        {/* Hero Split: Calm, Welcoming Overview + Clean Student Sign In */}
        <motion.section
          initial={reducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          className="grid gap-10 lg:grid-cols-12 lg:gap-12 items-center"
        >
          {/* Left: Clear Hero Proposition with Generous Breathing Room */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#D11936] dark:text-[#E84366]">
                Python · SQL · HTML &amp; CSS · JavaScript
              </p>
              <h1 className="mt-3 max-w-2xl font-display text-[clamp(2.2rem,4.2vw,3.4rem)] font-extrabold leading-[1.06] tracking-tight text-zinc-950 text-balance dark:text-zinc-100">
                Learn coding step by step, climb to #1, and win 3D trophies.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-600 sm:text-[1.0625rem] dark:text-[#C8D5D6]">
                Short beginner lessons you can actually finish. Check every answer right away, race classmates on the leaderboard, and unlock spinning 3D crystal trophies.
              </p>
            </div>

            <ul className="space-y-2.5 text-sm text-zinc-700 dark:text-[#C8D5D6]">
              {HERO_HIGHLIGHTS.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <MagneticWrapper pullPx={4}>
                <button
                  type="button"
                  onClick={() => focusAuthCard('register')}
                  data-testid="landing-create-account"
                  className="tactile-press btn-sheen group/cta inline-flex items-center gap-2 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-5 py-3 text-sm font-semibold text-white hover:bg-[#E11D48] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Create Free Account</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover/cta:translate-x-1"
                    aria-hidden="true"
                  />
                </button>
              </MagneticWrapper>

              <button
                type="button"
                onClick={() => focusAuthCard('login')}
                data-testid="landing-sign-in"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm font-semibold text-zinc-800 hover:border-[#D11936] hover:text-[#D11936] dark:border-[#3F5859] dark:bg-[#0C1315] dark:text-zinc-200 dark:hover:border-[#C02042] dark:hover:text-[#E84366] transition-colors cursor-pointer whitespace-nowrap"
              >
                Sign In
              </button>
            </div>
          </div>

          {/* Right: Friendly Sign In / Create Account Panel */}
          <div
            ref={authFormRef}
            className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white p-6 sm:p-7 shadow-xs lg:col-span-5 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
          >
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-[#020103]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'text-zinc-950 dark:text-zinc-100'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-[#90A7A8] dark:hover:text-zinc-200'
                }`}
              >
                {mode === 'login' && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#340F15]"
                  />
                )}
                <KeyRound className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                <span className="relative z-10">Sign In</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'text-zinc-950 dark:text-zinc-100'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-[#90A7A8] dark:hover:text-zinc-200'
                }`}
              >
                {mode === 'register' && (
                  <motion.span
                    layoutId="auth-mode-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-white shadow-xs dark:bg-[#340F15]"
                  />
                )}
                <UserPlus className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                <span className="relative z-10">Create Account</span>
              </button>
            </div>

            <div className="mt-5">
              <h2 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-100">
                {mode === 'login' ? 'Welcome back, learner' : 'Create your free account'}
              </h2>
              <p className="mt-1 text-xs text-zinc-600 dark:text-[#90A7A8]">
                {mode === 'login'
                  ? 'Sign in to continue your lessons, XP streak, and leaderboard rank.'
                  : 'Save your progress across all 4 languages and win 3D trophies.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <AnimatePresence initial={false}>
                {mode === 'register' && (
                  <motion.div
                    initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={reducedMotion ? undefined : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <label
                      htmlFor="auth-username"
                      className="block text-xs font-semibold text-zinc-700 dark:text-[#C8D5D6]"
                    >
                      Your Name (Shown on Leaderboard)
                    </label>
                    <div className="relative mt-1.5">
                      <User
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-username"
                        type="text"
                        required
                        autoComplete="nickname"
                        placeholder="Alex Sharma"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full rounded-lg border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:placeholder:text-[#90A7A8]/70 dark:focus:border-[#C02042]"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-zinc-700 dark:text-[#C8D5D6]">
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={emailInputRef}
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="alex@school.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:placeholder:text-[#90A7A8]/70 dark:focus:border-[#C02042]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-zinc-700 dark:text-[#C8D5D6]">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-zinc-200 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:placeholder:text-[#90A7A8]/70 dark:focus:border-[#C02042]"
                  />
                </div>
              </div>

              <AnimatePresence initial={false}>
                {mode === 'register' && (
                  <motion.div
                    initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={reducedMotion ? undefined : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden"
                  >
                    <label
                      htmlFor="auth-focus-realm"
                      className="block text-xs font-semibold text-zinc-700 dark:text-[#C8D5D6]"
                    >
                      Which Language Do You Want to Start With?
                    </label>
                    <select
                      id="auth-focus-realm"
                      value={focusRealm}
                      onChange={(e) => setFocusRealm(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859] dark:bg-[#10181A] dark:text-zinc-100 dark:focus:border-[#C02042]"
                    >
                      <option value="Full-Stack 4-Language Track">All 4 Languages (Recommended)</option>
                      <option value="Python Storm Realm">Python</option>
                      <option value="SQL Data Citadel">SQL</option>
                      <option value="HTML & CSS Forge">HTML &amp; CSS</option>
                      <option value="JS Event Horizon">JavaScript</option>
                    </select>
                  </motion.div>
                )}
              </AnimatePresence>

              {error && (
                <motion.div
                  initial={reducedMotion ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="alert"
                  className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
                >
                  {error}
                </motion.div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="tactile-press btn-sheen group/cta inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D11936] dark:bg-[#C02042] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E11D48] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting && <InlineSpinner />}
                <span>
                  {submitting
                    ? mode === 'login'
                      ? 'Signing In...'
                      : 'Creating Account...'
                    : mode === 'login'
                      ? 'Sign In'
                      : 'Create Account & Start'}
                </span>
                {!submitting && (
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover/cta:translate-x-1"
                    aria-hidden="true"
                  />
                )}
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4 dark:border-[#3F5859]/60">
              <p className="text-xs text-zinc-500 dark:text-[#90A7A8]">
                {mode === 'login' ? 'New to CodeXbase? ' : 'Already have an account? '}
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'login' ? 'register' : 'login');
                    setError(null);
                  }}
                  className="font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer"
                >
                  {mode === 'login' ? 'Create a free account' : 'Sign in instead'}
                </button>
              </p>
              <a
                href="/admin"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900 dark:text-[#90A7A8] dark:hover:text-zinc-100"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Admin Login
              </a>
            </div>
          </div>
        </motion.section>

        {/* How It Works: Clear 1-2-3 Guided Flow */}
        <section id="how-it-works" className="space-y-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-100">
              How CodeXbase Works in 3 Easy Steps
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-zinc-600 dark:text-[#90A7A8]">
              Built so even a first-time coder feels right at home from minute one.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {JOURNEY_STEPS.map((step) => {
              const StepIcon = step.icon;
              return (
                <SpotlightCard
                  key={step.num}
                  accent="cobalt"
                  className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs font-semibold text-[#D11936] dark:text-[#E84366]">
                      Step {step.num}
                    </span>
                    <StepIcon className="h-4 w-4 text-zinc-400 dark:text-[#90A7A8]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-zinc-950 dark:text-zinc-100">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-[#C8D5D6]">
                    {step.summary}
                  </p>
                </SpotlightCard>
              );
            })}
          </div>
        </section>

        {/* Dedicated Airy Interactive Sample Lesson & 3D Trophy Showcase */}
        <section
          id="relic-preview"
          className="overflow-hidden rounded-2xl border border-zinc-200 bg-[#09090B] dark:bg-[#020103] text-zinc-100 dark:border-[#3F5859]/60"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-[#141418] px-5 py-3.5 sm:px-6">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-zinc-200">
              <Terminal className="h-4 w-4 text-[#FB374F]" aria-hidden="true" />
              <span>Interactive Sample Lesson &amp; 3D Trophy Preview</span>
            </div>
            <div role="tablist" aria-label="Preview relic" className="flex flex-wrap items-center gap-1.5">
              {LANDING_RELIC_SHOWCASE.map((item) => {
                const active = item.slug === showcaseSlug;
                return (
                  <button
                    key={item.slug}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setShowcaseSlug(item.slug)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#D11936] dark:bg-[#C02042] text-white'
                        : 'text-zinc-400 hover:bg-[#24242C] hover:text-zinc-100'
                    }`}
                  >
                    {item.realm} · {item.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 items-stretch">
            {/* Interactive Floating Sculpted 3D Relic */}
            <div className="relative h-[260px] lg:col-span-5 lg:h-[300px] border-b border-zinc-800 bg-[#181F28] lg:border-r lg:border-b-0">
              <RelicThreeCanvas
                compact
                slug={activeShowcase.slug}
                finish="originkit"
                testId="landing-preview-cube"
                ariaLabel={`Interactive floating 3D trophy preview of ${activeShowcase.name}`}
              />
            </div>

            {/* Live Quest Code Snippet */}
            <div className="flex flex-col justify-between bg-[#141418] p-5 sm:p-7 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#FB374F]">
                      {activeShowcase.realm} · {activeShowcase.name} Trophy
                    </p>
                    <p className="mt-1 text-sm text-zinc-300">{activeShowcase.caption}</p>
                  </div>
                </div>
                <pre className="mt-4 overflow-x-auto rounded-xl border border-zinc-800 bg-[#09090B] dark:bg-[#020103] p-4 font-mono text-xs sm:text-sm leading-relaxed text-zinc-100">
                  <code>{activeShowcase.code}</code>
                </pre>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/90 pt-4 text-xs sm:text-sm">
                <span className="font-mono text-emerald-400 truncate">
                  Result: {activeShowcase.output}
                </span>
                <button
                  type="button"
                  onClick={() => focusAuthCard('register', TRACK_REALM_OPTION[activeShowcase.lang])}
                  className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-[#FB374F] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Start this lesson</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Languages Strip */}
        <section
          id="tracks"
          className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 dark:border-[#3F5859]/60 dark:bg-[#080D0F]"
        >
          <KineticGridBackdrop className="opacity-30" />
          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-md">
              <h2 className="font-display text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                Pick a Language to Start
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-[#C8D5D6]">
                Learn Python, SQL, HTML &amp; CSS, and JavaScript in one calm place. Click any card below to begin.
              </p>
            </div>

            <div className="grid flex-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {LANGUAGE_TRACKS.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => focusAuthCard('register', TRACK_REALM_OPTION[track.id])}
                  className="group rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-left hover:border-[#D11936] hover:bg-white dark:border-[#3F5859]/60 dark:bg-[#10181A] dark:hover:border-[#C02042] dark:hover:bg-[#182528] transition-colors cursor-pointer"
                >
                  <p className="font-display text-sm font-bold text-zinc-950 group-hover:text-[#D11936] dark:text-zinc-100 dark:group-hover:text-[#E84366] transition-colors">
                    {track.label}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
                    {formatTrackSubject(track.id)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 mt-auto border-t border-zinc-200 bg-white dark:border-[#3F5859]/60 dark:bg-[#05090A]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs text-zinc-500 sm:px-6 dark:text-[#90A7A8]">
          <span>CodeXbase · Beginner-Friendly Coding Lessons, Leaderboard &amp; 3D Trophies</span>
          <div className="flex items-center gap-5">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#059669] dark:text-emerald-400" aria-hidden="true" />
              40 Lessons
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Flag className="h-3.5 w-3.5 text-[#D11936] dark:text-[#E84366]" aria-hidden="true" />
              10 Puzzles
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Code2 className="h-3.5 w-3.5 text-zinc-600 dark:text-[#C8D5D6]" aria-hidden="true" />
              3 Trophies
            </span>
            <a
              href="/admin"
              className="inline-flex items-center gap-1.5 border-l border-zinc-200 pl-5 font-medium text-zinc-600 transition-colors hover:text-zinc-950 dark:border-[#3F5859]/60 dark:text-[#C8D5D6] dark:hover:text-white"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Admin Portal
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
