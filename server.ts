import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  ALL_CURRICULUM_QUESTIONS,
  LANGUAGE_TRACKS,
  MVP_RELICS,
} from './src/core/curriculumData';
import type { AuthUser, LanguageSlug } from './src/core/types';
import {
  explainPythonErrorWithGemini,
  formatGeminiApiError,
  validateExplainPythonErrorInput,
} from './src/core/geminiErrorExplainer';
import { validatePythonPracticeInput, validateSnippetInput } from './src/core/pythonPractice';
import { runPythonPracticeCode } from './src/core/pythonRunner';
import { AuthAttemptLimiter } from './src/core/rateLimiter';
import { RelationalStore } from './src/db/relationalStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (
  process.env.CODEXBASE_PROXY_TO_DJANGO !== 'true' &&
  /^https?:\/\/(127\.0\.0\.1|localhost):8000\/?$/i.test(process.env.VITE_API_BASE_URL || '')
) {
  delete process.env.VITE_API_BASE_URL;
}

const SESSION_COOKIE_NAME = 'codexbase_session';
const SESSION_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_SESSION_COOKIE_NAME = 'codexbase_admin_session';
const ADMIN_SESSION_COOKIE_MAX_AGE_MS = 12 * 60 * 60 * 1000;

const dbPath =
  process.env.CODEXBASE_DB_PATH || path.resolve(__dirname, '.data', 'codexbase.sqlite');
const store = new RelationalStore(dbPath, ALL_CURRICULUM_QUESTIONS);

const loginAttemptLimiter = new AuthAttemptLimiter({
  maxFailures: 5,
  windowMs: 15 * 60 * 1000,
  blockDurationMs: 15 * 60 * 1000,
});
const adminClaimLimiter = new AuthAttemptLimiter({
  maxFailures: 5,
  windowMs: 15 * 60 * 1000,
  blockDurationMs: 15 * 60 * 1000,
});

function getClientIp(req: express.Request): string {
  const fwd = req.header('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

interface AuthenticatedRequest extends express.Request {
  authUser?: AuthUser;
  authToken?: string;
  adminUser?: AuthUser;
  adminToken?: string;
}

function parseLanguageParam(raw: unknown): LanguageSlug | 'all' | undefined {
  if (
    raw === 'python' ||
    raw === 'sql' ||
    raw === 'html_css' ||
    raw === 'javascript' ||
    raw === 'all'
  ) {
    return raw;
  }
  return undefined;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function extractSessionToken(req: express.Request): string | undefined {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME];
  }
  const authHeader = req.header('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice('Bearer '.length).trim();
  }
  return undefined;
}

function setSessionCookie(res: express.Response, token: string) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_COOKIE_MAX_AGE_MS,
  });
}

function clearSessionCookie(res: express.Response) {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
}

function isHttpsRequest(req: express.Request): boolean {
  const proto = req.header('x-forwarded-proto');
  if (proto) {
    return proto.split(',')[0]?.trim().toLowerCase() === 'https';
  }
  return req.secure;
}

function extractAdminSessionToken(req: express.Request): string | undefined {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[ADMIN_SESSION_COOKIE_NAME]) {
    return cookies[ADMIN_SESSION_COOKIE_NAME];
  }
  const authHeader = req.header('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice('Bearer '.length).trim();
  }
  return undefined;
}

function setAdminSessionCookie(req: express.Request, res: express.Response, token: string) {
  const secure = isHttpsRequest(req);
  res.cookie(ADMIN_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: secure ? 'none' : 'lax',
    secure,
    partitioned: secure,
    path: '/',
    maxAge: ADMIN_SESSION_COOKIE_MAX_AGE_MS,
  });
}

function clearAdminSessionCookie(req: express.Request, res: express.Response) {
  const secure = isHttpsRequest(req);
  res.clearCookie(ADMIN_SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: secure ? 'none' : 'lax',
    secure,
    partitioned: secure,
    path: '/',
  });
}

function attachAuth(req: AuthenticatedRequest, _res: express.Response, next: express.NextFunction) {
  const token = extractSessionToken(req);
  if (token) {
    const user = store.getUserBySessionToken(token);
    if (user) {
      req.authUser = user;
      req.authToken = token;
    }
  }
  const adminToken = extractAdminSessionToken(req);
  if (adminToken) {
    const adminUser = store.getUserBySessionToken(adminToken);
    if (adminUser && adminUser.role === 'admin') {
      req.adminUser = adminUser;
      req.adminToken = adminToken;
    }
  }
  next();
}

function requireAuth(req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) {
  if (!req.authUser) {
    res.status(401).json({
      error: 'Authentication required. Sign in to access CodeXbase and your profile.',
    });
    return;
  }
  next();
}

function requireAdminSession(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction,
) {
  if (!req.adminUser || req.adminUser.role !== 'admin') {
    res.status(401).json({
      error: 'Administrator sign-in required.',
    });
    return;
  }
  next();
}

function verifySameOriginOrCustomHeader(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) {
  const authHeader = req.header('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    next();
    return;
  }
  const requestedWith = req.header('x-requested-with');
  if (requestedWith && requestedWith.trim().length > 0) {
    next();
    return;
  }
  const origin = req.header('origin');
  const host = req.header('x-forwarded-host') || req.header('host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // Invalid origin falls through to 403
    }
  }
  res.status(403).json({
    error: 'Cross-origin request blocked. Missing same-origin or custom request verification header.',
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(attachAuth);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'codexbase' });
  });

  // =========================================================================
  // AUTHENTICATION ENDPOINTS
  // =========================================================================
  app.get('/api/auth/session', (req: AuthenticatedRequest, res) => {
    if (!req.authUser) {
      res.json({ authenticated: false, user: null });
      return;
    }
    const snapshot = store.getLearnerSnapshot(req.authUser.id);
    res.json({
      authenticated: true,
      user: req.authUser,
      snapshot,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const snapshot = store.getLearnerSnapshot(user.id);
    res.json({ user, snapshot });
  });

  app.post('/api/auth/register', (req, res) => {
    const { email, username, password, focusRealm } = req.body ?? {};
    if (typeof email !== 'string' || typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email, display name, and password are required.' });
      return;
    }
    try {
      const { user, sessionToken, snapshot } = store.registerUser({
        email,
        username,
        password,
        focusRealm: typeof focusRealm === 'string' ? focusRealm : undefined,
      });
      setSessionCookie(res, sessionToken);
      res.status(201).json({ user, snapshot });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      res.status(msg.includes('already exists') ? 409 : 400).json({ error: msg });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const rateKey = `login:${normalizedEmail}:${getClientIp(req)}`;
    const rateCheck = loginAttemptLimiter.check(rateKey);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
      res.status(429).json({
        error: `Too many failed sign-in attempts. Wait ${Math.ceil(rateCheck.retryAfterSeconds / 60)} minute(s) before trying again.`,
      });
      return;
    }

    try {
      const { user, sessionToken, snapshot } = store.loginUser({ email, password });
      loginAttemptLimiter.recordSuccess(rateKey);
      setSessionCookie(res, sessionToken);
      res.json({ user, snapshot });
    } catch (err) {
      loginAttemptLimiter.recordFailure(rateKey);
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Invalid email or password.',
      });
    }
  });

  app.post('/api/auth/logout', (req: AuthenticatedRequest, res) => {
    store.revokeSession(req.authToken);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // =========================================================================
  // AUTH-PROTECTED USER PROFILE & LEARNING ENDPOINTS
  // =========================================================================
  app.get('/api/state', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json(store.getLearnerSnapshot(req.authUser!.id));
  });

  app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const { username, focusRealm, bio, dailyGoalQuests, avatarUrl } = req.body ?? {};
    try {
      const updated = store.updateUserProfile(userId, {
        username,
        focusRealm,
        bio,
        dailyGoalQuests,
        avatarUrl,
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to update profile.',
      });
    }
  });

  app.post('/api/state/reset', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    store.resetUser(userId);
    res.json(store.getLearnerSnapshot(userId));
  });

  app.get('/api/missions', requireAuth, (req, res) => {
    const language = parseLanguageParam(req.query.language) ?? 'all';
    const track = LANGUAGE_TRACKS.find((t) => t.id === language);
    res.json({
      realm: track ? track.realmName : 'CodeXbase Multi-Language Realm',
      language,
      tracks: LANGUAGE_TRACKS,
      questions: store.getSanitizedMissions(language),
    });
  });

  app.post('/api/missions/submit', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const { questionId, code } = req.body ?? {};
    if (typeof questionId !== 'string' || typeof code !== 'string') {
      res.status(400).json({ error: 'questionId and code are required strings.' });
      return;
    }
    const result = store.submitLessonOrPractice(userId, questionId, code);
    const snapshot = store.getLearnerSnapshot(userId);
    res.json({ ...result, snapshot });
  });

  app.get('/api/ctf', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    res.json(store.getCtfArenaState(userId));
  });

  app.get('/api/ctf/leaderboard', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    res.json(store.getCtfLeaderboard(userId));
  });

  app.get('/api/leaderboard/top-challengers', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(20, Math.floor(rawLimit))) : 5;
    res.json(store.getGlobalTopChallengers(userId, limit));
  });

  app.post('/api/ctf/submit', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const { questionId, code } = req.body ?? {};
    if (typeof questionId !== 'string' || typeof code !== 'string') {
      res.status(400).json({ error: 'questionId and code are required strings.' });
      return;
    }
    const result = store.submitCtfFlag(userId, questionId, code);
    const snapshot = store.getLearnerSnapshot(userId);
    const ctfState = store.getCtfArenaState(userId);
    res.json({ ...result, snapshot, ctfState });
  });

  app.post('/api/skills/cast', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const { relicSlug, contextType, missionKey, questionId } = req.body ?? {};
    if (
      typeof relicSlug !== 'string' ||
      typeof contextType !== 'string' ||
      typeof missionKey !== 'string' ||
      typeof questionId !== 'string'
    ) {
      res.status(400).json({ error: 'Missing required skill parameters.' });
      return;
    }
    const castResult = store.validateAndCastSkill(
      userId,
      relicSlug,
      contextType as 'practice_lesson' | 'boss_exam' | 'ctf_arena',
      missionKey,
      questionId,
    );
    const snapshot = store.getLearnerSnapshot(userId);
    res.json({ ...castResult, snapshot });
  });

  app.post('/api/boss/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const { targetRelicSlug, language } = req.body ?? {};
    if (typeof targetRelicSlug !== 'string') {
      res.status(400).json({ error: 'targetRelicSlug is required.' });
      return;
    }
    const parsedLang = parseLanguageParam(language) ?? 'python';
    try {
      const created = store.createBossSession(userId, targetRelicSlug, Date.now(), parsedLang);
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to start boss session.' });
    }
  });

  app.get('/api/boss/sessions/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    try {
      const data = store.getBossSessionForClient(req.params.id, userId);
      res.json(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Session error';
      res.status(msg.includes('PERMISSION_DENIED') ? 403 : 404).json({ error: msg });
    }
  });

  app.post('/api/boss/sessions/:id/submit', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const { answers } = req.body ?? {};
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
      res.status(400).json({ error: 'answers object mapping questionId to code is required.' });
      return;
    }
    try {
      const verdict = store.processBossSubmission(req.params.id, userId, answers);
      const snapshot = store.getLearnerSnapshot(userId);
      res.json({ ...verdict, snapshot });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Submission rejected';
      res.status(msg.includes('another gladiator') ? 403 : 400).json({ error: msg });
    }
  });

  app.get('/api/relics', requireAuth, (req: AuthenticatedRequest, res) => {
    const snapshot = store.getLearnerSnapshot(req.authUser!.id);
    res.json({
      relics: MVP_RELICS,
      unlockedRelics: snapshot.unlockedRelics,
      featuredRelicSlug: snapshot.featuredRelicSlug ?? null,
      auditLedger: snapshot.auditLedger,
    });
  });

  app.put('/api/relics/featured', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const { relicSlug } = req.body ?? {};
    if (relicSlug !== null && typeof relicSlug !== 'string') {
      res.status(400).json({ error: 'relicSlug must be a string or null.' });
      return;
    }
    try {
      const snapshot = store.setFeaturedRelic(userId, relicSlug);
      res.json({
        featuredRelicSlug: snapshot.featuredRelicSlug ?? null,
        snapshot,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update featured Relic.';
      res.status(msg.includes('Unlock ') ? 403 : 400).json({ error: msg });
    }
  });

  app.get('/api/adaptive/next', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const excludeId = typeof req.query.exclude === 'string' ? req.query.exclude : undefined;
    const language = parseLanguageParam(req.query.language) ?? 'all';
    const recommendation = store.getNextAdaptiveQuestion(userId, Date.now(), excludeId, language);
    res.json(recommendation);
  });

  app.post('/api/python/run', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { code, stdin } = req.body ?? {};
    const checked = validatePythonPracticeInput({ code, stdin });
    if (!checked.ok) {
      res.status(400).json({ error: checked.error });
      return;
    }
    try {
      const result = await runPythonPracticeCode(checked.code, checked.stdin);
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to execute Python practice script.',
      });
    }
  });

  app.post('/api/python/explain-error', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { code, stderr, stdout } = req.body ?? {};
    const checked = validateExplainPythonErrorInput({ code, stderr, stdout });
    if (!checked.ok) {
      res.status(400).json({ error: checked.error });
      return;
    }
    try {
      const explanation = await explainPythonErrorWithGemini(checked.data);
      res.json(explanation);
    } catch (err) {
      const formatted = formatGeminiApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/python/snippets', requireAuth, (req: AuthenticatedRequest, res) => {
    const snippets = store.listPythonSnippets(req.authUser!.id);
    res.json({ snippets });
  });

  app.post('/api/python/snippets', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const { id, title, code, stdinText } = req.body ?? {};
    const checked = validateSnippetInput({ title, code, stdinText });
    if (!checked.ok) {
      res.status(400).json({ error: checked.error });
      return;
    }
    try {
      const snippet = store.savePythonSnippet(userId, {
        id: typeof id === 'string' ? id : undefined,
        title: checked.title,
        code: checked.code,
        stdinText: checked.stdinText,
      });
      const snippets = store.listPythonSnippets(userId);
      res.status(201).json({ snippet, snippets });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save Python snippet.';
      res.status(msg.includes('PERMISSION_DENIED') ? 403 : 400).json({ error: msg });
    }
  });

  app.delete('/api/python/snippets/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    try {
      const deleted = store.deletePythonSnippet(userId, req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Python snippet not found.' });
        return;
      }
      const snippets = store.listPythonSnippets(userId);
      res.json({ deleted: true, snippets });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to delete Python snippet.';
      res.status(msg.includes('PERMISSION_DENIED') ? 403 : 400).json({ error: msg });
    }
  });

  // =========================================================================
  // STANDALONE ADMIN PORTAL AUTH & DATA MANAGEMENT ENDPOINTS (/admin)
  // Learner sessions (codexbase_session) are strictly rejected here.
  // =========================================================================
  app.get('/api/admin/session', (req: AuthenticatedRequest, res) => {
    const portalState = store.getAdminPortalState(process.env.ADMIN_PASSCODE);
    res.json({
      authenticated: Boolean(req.adminUser),
      user: req.adminUser ?? null,
      ...portalState,
    });
  });

  app.post(
    '/api/admin/setup',
    verifySameOriginOrCustomHeader,
    (req, res) => {
      const clientIp = getClientIp(req);
      const rateKey = `admin-setup-ip:${clientIp}`;
      const rateCheck = adminClaimLimiter.check(rateKey);
      if (!rateCheck.allowed) {
        res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
        res.status(429).json({
          error: `Too many failed setup attempts. Locked for ${Math.ceil(rateCheck.retryAfterSeconds / 60)} minute(s).`,
        });
        return;
      }

      const { email, username, password, passcode } = req.body ?? {};
      try {
        const result = store.setupFirstAdminAccount(
          { email, username, password, passcode },
          process.env.ADMIN_PASSCODE,
        );
        adminClaimLimiter.recordSuccess(rateKey);
        setAdminSessionCookie(req, res, result.sessionToken);
        res.status(201).json({
          user: result.user,
          ...store.getAdminPortalState(process.env.ADMIN_PASSCODE),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to initialize administrator account.';
        if (msg.includes('INVALID_PASSCODE')) {
          adminClaimLimiter.recordFailure(rateKey);
          res.status(403).json({ error: msg.replace(/^INVALID_PASSCODE:\s*/, '') });
          return;
        }
        if (msg.includes('SETUP_LOCKED')) {
          res.status(409).json({ error: msg.replace(/^SETUP_LOCKED:\s*/, '') });
          return;
        }
        res.status(400).json({ error: msg });
      }
    },
  );

  app.post(
    '/api/admin/login',
    verifySameOriginOrCustomHeader,
    (req, res) => {
      const { email, password } = req.body ?? {};
      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const clientIp = getClientIp(req);
      const acctRateKey = `admin-login:${normalizedEmail}:${clientIp}`;
      const ipRateKey = `admin-login-ip:${clientIp}`;
      const acctCheck = adminClaimLimiter.check(acctRateKey);
      const ipCheck = adminClaimLimiter.check(ipRateKey);
      if (!acctCheck.allowed || !ipCheck.allowed) {
        const retrySec = Math.max(acctCheck.retryAfterSeconds, ipCheck.retryAfterSeconds);
        res.setHeader('Retry-After', String(retrySec));
        res.status(429).json({
          error: `Too many failed administrator sign-in attempts. Locked for ${Math.ceil(retrySec / 60)} minute(s).`,
        });
        return;
      }

      try {
        const result = store.loginAdminAccount({ email, password });
        adminClaimLimiter.recordSuccess(acctRateKey);
        adminClaimLimiter.recordSuccess(ipRateKey);
        setAdminSessionCookie(req, res, result.sessionToken);
        res.json({
          user: result.user,
          ...store.getAdminPortalState(process.env.ADMIN_PASSCODE),
        });
      } catch (err) {
        const acctFail = adminClaimLimiter.recordFailure(acctRateKey);
        const ipFail = adminClaimLimiter.recordFailure(ipRateKey);
        const remaining = Math.min(acctFail.remainingAttempts, ipFail.remainingAttempts);
        const suffix =
          remaining > 0
            ? ` (${remaining} attempt${remaining === 1 ? '' : 's'} remaining before temporary lockout)`
            : ' (Temporarily locked for 15 minutes)';
        const msg = err instanceof Error ? err.message : 'Invalid administrator email or password.';
        res.status(401).json({
          error: `${msg.replace(/^INVALID_ADMIN_CREDENTIALS:\s*/, '')}${suffix}`,
        });
      }
    },
  );

  app.post('/api/admin/logout', verifySameOriginOrCustomHeader, (req: AuthenticatedRequest, res) => {
    store.revokeSession(req.adminToken);
    clearAdminSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.post(
    '/api/admin/passcode',
    requireAdminSession,
    verifySameOriginOrCustomHeader,
    (req: AuthenticatedRequest, res) => {
      const userId = req.adminUser!.id;
      const rateKey = `admin-rotate:${userId}:${getClientIp(req)}`;
      const check = adminClaimLimiter.check(rateKey);
      if (!check.allowed) {
        res.setHeader('Retry-After', String(check.retryAfterSeconds));
        res.status(429).json({
          error: `Too many failed passcode checks. Wait ${Math.ceil(check.retryAfterSeconds / 60)} minute(s).`,
        });
        return;
      }
      const { currentPasscode, newPasscode } = req.body ?? {};
      try {
        const result = store.rotateAdminPasscode(
          userId,
          currentPasscode,
          newPasscode,
          process.env.ADMIN_PASSCODE,
        );
        adminClaimLimiter.recordSuccess(rateKey);
        res.json(result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to update admin passcode.';
        if (msg.includes('INVALID_PASSCODE')) {
          adminClaimLimiter.recordFailure(rateKey);
          res.status(403).json({ error: msg.replace(/^INVALID_PASSCODE:\s*/, '') });
          return;
        }
        res.status(400).json({ error: msg });
      }
    },
  );

  app.get('/api/admin/overview', requireAdminSession, (_req, res) => {
    res.json(store.getAdminOverview());
  });

  app.get('/api/admin/activities', requireAdminSession, (req, res) => {
    const activities = store.listAdminActivities({
      search: req.query.search,
      kind: req.query.kind,
      outcome: req.query.outcome,
      limit: req.query.limit,
    });
    res.json({ activities });
  });

  app.delete(
    '/api/admin/activities/:id',
    requireAdminSession,
    verifySameOriginOrCustomHeader,
    (req: AuthenticatedRequest, res) => {
      const deleted = store.deleteAdminActivity(req.adminUser!.id, req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Activity entry not found.' });
        return;
      }
      res.json({ deleted: true });
    },
  );

  app.get('/api/admin/users', requireAdminSession, (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    res.json({ users: store.listAdminUsers(search) });
  });

  app.get('/api/admin/users/:id', requireAdminSession, (req, res) => {
    try {
      res.json(store.getAdminUserDetail(req.params.id));
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'User not found.' });
    }
  });

  app.patch(
    '/api/admin/users/:id',
    requireAdminSession,
    verifySameOriginOrCustomHeader,
    (req: AuthenticatedRequest, res) => {
      try {
        const detail = store.updateAdminUser(req.adminUser!.id, req.params.id, req.body ?? {});
        res.json(detail);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to update user.';
        const statusCode = msg.includes('User not found') ? 404 : 400;
        res.status(statusCode).json({ error: msg });
      }
    },
  );

  app.post(
    '/api/admin/users/:id/relics',
    requireAdminSession,
    verifySameOriginOrCustomHeader,
    (req: AuthenticatedRequest, res) => {
      const { relicSlug, grant } = req.body ?? {};
      if (typeof relicSlug !== 'string' || typeof grant !== 'boolean') {
        res.status(400).json({ error: 'relicSlug (string) and grant (boolean) are required.' });
        return;
      }
      try {
        const detail = store.toggleAdminUserRelic(
          req.adminUser!.id,
          req.params.id,
          relicSlug,
          grant,
        );
        res.json(detail);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update trophy.' });
      }
    },
  );

  app.post(
    '/api/admin/users/:id/reset',
    requireAdminSession,
    verifySameOriginOrCustomHeader,
    (req: AuthenticatedRequest, res) => {
      try {
        const detail = store.resetAdminUserProgress(req.adminUser!.id, req.params.id);
        res.json(detail);
      } catch (err) {
        res.status(404).json({ error: err instanceof Error ? err.message : 'User not found.' });
      }
    },
  );

  app.delete(
    '/api/admin/users/:id',
    requireAdminSession,
    verifySameOriginOrCustomHeader,
    (req: AuthenticatedRequest, res) => {
      try {
        const deleted = store.deleteAdminUser(req.adminUser!.id, req.params.id);
        if (!deleted) {
          res.status(404).json({ error: 'User not found.' });
          return;
        }
        res.json({ deleted: true });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to delete user.' });
      }
    },
  );

  app.get('/api/admin/questions', requireAdminSession, (req, res) => {
    const questions = store.listAdminQuestions({
      language: typeof req.query.language === 'string' ? req.query.language : undefined,
      pool: typeof req.query.pool === 'string' ? req.query.pool : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    res.json({ questions });
  });

  app.post(
    '/api/admin/questions',
    requireAdminSession,
    verifySameOriginOrCustomHeader,
    (req: AuthenticatedRequest, res) => {
      try {
        const question = store.upsertAdminQuestion(req.adminUser!.id, req.body ?? {});
        res.status(201).json({ question });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid question payload.' });
      }
    },
  );

  app.put(
    '/api/admin/questions/:id',
    requireAdminSession,
    verifySameOriginOrCustomHeader,
    (req: AuthenticatedRequest, res) => {
      try {
        const question = store.upsertAdminQuestion(req.adminUser!.id, {
          ...(req.body ?? {}),
          id: req.params.id,
        });
        res.json({ question });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid question payload.' });
      }
    },
  );

  app.delete(
    '/api/admin/questions/:id',
    requireAdminSession,
    verifySameOriginOrCustomHeader,
    (req: AuthenticatedRequest, res) => {
      const deleted = store.deleteAdminQuestion(req.adminUser!.id, req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Question not found.' });
        return;
      }
      res.json({ deleted: true });
    },
  );

  app.get('/api/admin/snippets', requireAdminSession, (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    res.json({ snippets: store.listAdminSnippets(search) });
  });

  app.delete(
    '/api/admin/snippets/:id',
    requireAdminSession,
    verifySameOriginOrCustomHeader,
    (req: AuthenticatedRequest, res) => {
      const deleted = store.deleteAdminSnippet(req.adminUser!.id, req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Snippet not found.' });
        return;
      }
      res.json({ deleted: true });
    },
  );

  app.get('/api/admin/audit-logs', requireAdminSession, (req, res) => {
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) ? rawLimit : 100;
    res.json({ auditLogs: store.listAdminAuditLogs(limit) });
  });

  app.get('/api/admin/export', requireAdminSession, (req: AuthenticatedRequest, res) => {
    res.json(store.exportAdminDataBundle(req.adminUser!.id));
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CodeXbase server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CodeXbase server:', err);
  process.exit(1);
});
