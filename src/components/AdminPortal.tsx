// SPDX-License-Identifier: Apache-2.0

import { Eye, EyeOff, KeyRound, Lock, LogOut, Mail, ShieldCheck, User } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { ThemeMode } from '../core/theme';
import type { AuthUser } from '../core/types';
import { AdminView } from './AdminView';
import { api } from './api';
import { LiveActivityStreamWidget } from './LiveActivityStreamWidget';
import { InlineSpinner, OrbitalPulseLoader, ThemeToggle } from './MotionPrimitives';

interface AdminPortalProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function AdminPortal({ theme, onToggleTheme }: AdminPortalProps) {
  const [checking, setChecking] = useState(true);
  const [adminUser, setAdminUser] = useState<AuthUser | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [usesEnvPasscode, setUsesEnvPasscode] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form fields
  const [username, setUsername] = useState('Workspace Admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    setChecking(true);
    setLoadError(null);
    try {
      const session = await api.getAdminSession();
      setAdminUser(session.authenticated ? session.user : null);
      setNeedsSetup(session.needsSetup);
      setUsesEnvPasscode(session.usesEnvPasscode);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reach admin portal server.');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (needsSetup) {
        const res = await api.setupAdminAccount({
          email: email.trim(),
          username: username.trim(),
          password,
          passcode,
        });
        setAdminUser(res.user);
        setNeedsSetup(res.needsSetup);
        setUsesEnvPasscode(res.usesEnvPasscode);
      } else {
        const res = await api.loginAdmin(email.trim(), password);
        setAdminUser(res.user);
        setNeedsSetup(res.needsSetup);
        setUsesEnvPasscode(res.usesEnvPasscode);
      }
      setPassword('');
      setPasscode('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logoutAdmin();
    } catch {
      // Clear local admin view state even if network fails
    }
    setAdminUser(null);
    void loadSession();
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F4F6] px-4 dark:bg-[#020103]">
        <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-7 text-center dark:border-[#3F5859]/60 dark:bg-[#080D0F]">
          <OrbitalPulseLoader label="Admin Portal" sublabel="Checking admin session..." />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F4F6] text-zinc-950 transition-colors duration-200 dark:bg-[#020103] dark:text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-md dark:border-[#3F5859]/60 dark:bg-[#020103]/95">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#D11936]/30 bg-[#D11936]/10 text-[#D11936] dark:border-[#C02042]/55 dark:bg-[#340F15] dark:text-[#E84366]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <p className="font-display text-sm font-bold tracking-tight text-zinc-950 dark:text-zinc-100">
                CodeXbase Admin
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-zinc-500 dark:text-[#90A7A8]">
                Isolated Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {adminUser && (
              <span className="hidden sm:inline font-mono text-xs text-zinc-600 dark:text-[#90A7A8]">
                {adminUser.email}
              </span>
            )}
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            {adminUser && (
              <button
                type="button"
                data-testid="admin-portal-logout-btn"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:border-[#3F5859]/75 dark:bg-[#10181A] dark:text-[#E2ECEC] dark:hover:border-[#90A7A8]/70 dark:hover:bg-[#182528] dark:hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {loadError && (
          <div className="mx-auto mt-6 max-w-lg px-4">
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900 dark:border-[#C02042]/55 dark:bg-[#340F15] dark:text-rose-100"
            >
              {loadError}
            </div>
          </div>
        )}

        {!adminUser ? (
          <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 sm:py-20">
            <div className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 dark:border-[#3F5859]/65 dark:bg-[#080D0F]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D11936]/30 bg-[#D11936]/10 text-[#D11936] dark:border-[#C02042]/55 dark:bg-[#340F15] dark:text-[#E84366]">
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D11936] dark:text-[#E84366]">
                    {needsSetup ? 'One-Time Setup' : 'Restricted Access'}
                  </p>
                  <h1 className="font-display text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-100">
                    {needsSetup ? 'Create Admin Account' : 'Administrator Sign In'}
                  </h1>
                </div>
              </div>

              <p className="mt-3.5 text-sm leading-relaxed text-zinc-600 dark:text-[#90A7A8]">
                {needsSetup
                  ? usesEnvPasscode
                    ? 'Create the dedicated administrator account (separate from student accounts) and verify the server ADMIN_PASSCODE secret to lock setup.'
                    : 'No administrator account exists yet. Create a dedicated administrator email, password, and recovery passcode to lock setup.'
                  : 'Sign in with your dedicated administrator email and password. Regular student accounts cannot access this portal.'}
              </p>

              {formError && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900 dark:border-[#C02042]/55 dark:bg-[#340F15] dark:text-rose-100"
                >
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {needsSetup && (
                  <div>
                    <label
                      htmlFor="admin-name-input"
                      className="block text-xs font-semibold text-zinc-700 dark:text-[#E2ECEC]"
                    >
                      Admin Display Name
                    </label>
                    <div className="relative mt-1.5">
                      <User
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                        aria-hidden="true"
                      />
                      <input
                        id="admin-name-input"
                        type="text"
                        required
                        minLength={2}
                        maxLength={40}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-950 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100 dark:focus:border-[#C02042]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="admin-email-input"
                    className="block text-xs font-semibold text-zinc-700 dark:text-[#E2ECEC]"
                  >
                    Administrator Email
                  </label>
                  <div className="relative mt-1.5">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-email-input"
                      data-testid="admin-email-input"
                      type="email"
                      required
                      autoComplete="username"
                      placeholder="admin@yourdomain.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white py-2.5 pl-9 pr-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100 dark:placeholder:text-[#90A7A8]/70 dark:focus:border-[#C02042]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password-input"
                    className="block text-xs font-semibold text-zinc-700 dark:text-[#E2ECEC]"
                  >
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-password-input"
                      data-testid="admin-password-input"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={needsSetup ? 8 : 6}
                      autoComplete={needsSetup ? 'new-password' : 'current-password'}
                      placeholder={needsSetup ? 'At least 8 characters' : 'Enter password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white py-2.5 pl-9 pr-10 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100 dark:placeholder:text-[#90A7A8]/70 dark:focus:border-[#C02042]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-2.5 flex items-center text-zinc-400 hover:text-zinc-700 dark:text-[#90A7A8] dark:hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {needsSetup && (
                  <div>
                    <label
                      htmlFor="admin-setup-passcode"
                      className="block text-xs font-semibold text-zinc-700 dark:text-[#E2ECEC]"
                    >
                      {usesEnvPasscode ? 'Server ADMIN_PASSCODE Secret' : 'Create Admin Passcode'}
                    </label>
                    <div className="relative mt-1.5">
                      <KeyRound
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                        aria-hidden="true"
                      />
                      <input
                        id="admin-setup-passcode"
                        data-testid="admin-passcode-input"
                        type={showPasscode ? 'text' : 'password'}
                        required
                        minLength={6}
                        maxLength={128}
                        placeholder="At least 6 characters"
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 bg-white py-2.5 pl-9 pr-10 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-[#D11936] focus:outline-none dark:border-[#3F5859]/80 dark:bg-[#10181A] dark:text-zinc-100 dark:placeholder:text-[#90A7A8]/70 dark:focus:border-[#C02042]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasscode((prev) => !prev)}
                        aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                        className="absolute inset-y-0 right-2.5 flex items-center text-zinc-400 hover:text-zinc-700 dark:text-[#90A7A8] dark:hover:text-white cursor-pointer"
                      >
                        {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  data-testid="admin-portal-submit-btn"
                  disabled={submitting}
                  className="tactile-press inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D11936] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E11D48] disabled:opacity-50 dark:bg-[#C02042] dark:hover:bg-[#90132F] cursor-pointer"
                >
                  {submitting ? (
                    <InlineSpinner />
                  ) : (
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {submitting
                      ? 'Verifying...'
                      : needsSetup
                        ? 'Initialize Admin Portal'
                        : 'Sign In to Admin Console'}
                  </span>
                </button>
              </form>
            </div>
          </div>
        ) : (
          <>
            <LiveActivityStreamWidget onSessionExpired={() => void handleLogout()} />
            <AdminView currentUser={adminUser} usesEnvPasscode={usesEnvPasscode} />
          </>
        )}
      </main>
    </div>
  );
}
