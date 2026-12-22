/**
 * Pure helper functions for configuring the React frontend API client
 * so it works both on same-origin Express (/api/*) and against a standalone
 * Django + DRF backend (via VITE_API_BASE_URL + CSRF cookie headers).
 */
export function resolveApiUrl(path: string, baseUrl?: string): string {
  const cleanBase = (baseUrl ?? '').trim().replace(/\/+$/, '');
  if (!cleanBase) return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

export function readCookieValue(cookieHeader: string, name: string): string | null {
  if (!cookieHeader || !name) return null;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      const val = part.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return null;
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function buildApiHeaders(
  method: string | undefined,
  cookieHeader: string,
  extraHeaders?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(extraHeaders || {}),
  };

  const upperMethod = (method || 'GET').toUpperCase();
  if (MUTATING_METHODS.has(upperMethod)) {
    if (!headers['X-Requested-With']) {
      headers['X-Requested-With'] = 'CodeXbase';
    }
    const csrfToken = readCookieValue(cookieHeader, 'csrftoken');
    if (csrfToken && !headers['X-CSRFToken']) {
      headers['X-CSRFToken'] = csrfToken;
    }
  }

  return headers;
}
