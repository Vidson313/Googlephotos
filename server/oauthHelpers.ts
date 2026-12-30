import crypto from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 1000;

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'ghab_yekta_session';

export interface ConnectedAccountToken {
  id: string;
  email: string;
  name: string;
  picture?: string;
  slotIndex: number;
  slotColor: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  connectedAt: string;
  lastSyncedAt?: string;
  syncedCount: number;
}

export interface CachedMediaRef {
  accountId: string;
  baseUrl: string;
  mimeType: string;
  expiresAt: number;
}

interface PendingStateEntry {
  nonceHash: string;
  sessionId: string;
  expiresAt: number;
}

interface SessionVault {
  accounts: Map<string, ConnectedAccountToken>;
  mediaRefs: Map<string, CachedMediaRef>;
  expiresAt: number;
}

const SLOT_COLORS = ['#2563EB', '#059669', '#D97706', '#E11D48', '#7C3AED', '#0891B2'];

const globalStore = globalThis as typeof globalThis & {
  __ghabYektaPendingStates?: Map<string, PendingStateEntry>;
  __ghabYektaSessions?: Map<string, SessionVault>;
};

const pendingStates = (globalStore.__ghabYektaPendingStates ??= new Map());
const sessions = (globalStore.__ghabYektaSessions ??= new Map());

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(
  originHeader: string | undefined,
  requestHost?: string,
): boolean {
  if (!originHeader) return false;
  try {
    const parsedOrigin = new URL(originHeader);
    if (parsedOrigin.origin === getExpectedOrigin()) {
      return true;
    }
    if (requestHost && parsedOrigin.host.toLowerCase() === requestHost.toLowerCase()) {
      const isHttps = parsedOrigin.protocol === 'https:';
      const isLocalLoopback =
        parsedOrigin.protocol === 'http:' &&
        (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1');
      if (isHttps || isLocalLoopback) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

export function getGoogleOAuthConfig() {
  const clientId = process.env['GOOGLE_CLIENT_ID']?.trim() || '';
  const clientSecret = process.env['GOOGLE_CLIENT_SECRET']?.trim() || '';
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
    redirectUri: getRedirectUri('/auth/callback'),
  };
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(sessionId: string): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    sessionId,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): { valid: boolean; sessionId?: string } {
  if (!incomingState || !cookieNonce) return { valid: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { valid: false };
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return { valid: false };

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const valid =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);
  return valid ? { valid: true, sessionId: entry.sessionId } : { valid: false };
}

function pruneSessions() {
  const now = Date.now();
  for (const [key, vault] of sessions.entries()) {
    if (vault.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
}

export function ensureSessionVault(sessionId: string): SessionVault {
  pruneSessions();
  const existing = sessions.get(sessionId);
  if (existing && existing.expiresAt > Date.now()) {
    existing.expiresAt = Date.now() + SESSION_TTL_MS;
    return existing;
  }
  const vault: SessionVault = {
    accounts: new Map(),
    mediaRefs: new Map(),
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  sessions.set(sessionId, vault);
  return vault;
}

export function getSessionVault(sessionId: string | undefined): SessionVault | null {
  if (!sessionId) return null;
  const vault = sessions.get(sessionId);
  if (!vault) return null;
  if (vault.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return vault;
}

export function upsertConnectedAccount(
  sessionId: string,
  profile: { id: string; email: string; name: string; picture?: string },
  tokens: { accessToken: string; refreshToken?: string; expiresInSec?: number },
): ConnectedAccountToken {
  const vault = ensureSessionVault(sessionId);
  const existing = vault.accounts.get(profile.id);
  const slotIndex = existing ? existing.slotIndex : vault.accounts.size;
  const slotColor = SLOT_COLORS[slotIndex % SLOT_COLORS.length];
  const account: ConnectedAccountToken = {
    id: profile.id,
    email: profile.email,
    name: profile.name,
    picture: profile.picture,
    slotIndex,
    slotColor,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken || existing?.refreshToken,
    expiresAt: Date.now() + (tokens.expiresInSec ?? 3500) * 1000,
    connectedAt: existing?.connectedAt || new Date().toISOString(),
    lastSyncedAt: existing?.lastSyncedAt,
    syncedCount: existing?.syncedCount ?? 0,
  };
  vault.accounts.set(profile.id, account);
  return account;
}

export async function getValidAccountAccessToken(
  sessionId: string,
  accountId: string,
): Promise<string | null> {
  const vault = getSessionVault(sessionId);
  if (!vault) return null;
  const account = vault.accounts.get(accountId);
  if (!account) return null;

  if (account.expiresAt - Date.now() < 120_000 && account.refreshToken) {
    const { clientId, clientSecret } = getGoogleOAuthConfig();
    if (clientId && clientSecret) {
      try {
        const res = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            refresh_token: account.refreshToken,
            grant_type: 'refresh_token',
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { access_token?: string; expires_in?: number };
          if (data.access_token) {
            account.accessToken = data.access_token;
            account.expiresAt = Date.now() + (data.expires_in ?? 3500) * 1000;
          }
        }
      } catch (err) {
        console.error('Failed to refresh Google access token:', err);
      }
    }
  }
  return account.accessToken;
}

export function sanitizeAccount(account: ConnectedAccountToken) {
  return {
    id: account.id,
    email: account.email,
    name: account.name,
    picture: account.picture,
    slotIndex: account.slotIndex,
    slotColor: account.slotColor,
    connectedAt: account.connectedAt,
    lastSyncedAt: account.lastSyncedAt,
    syncedCount: account.syncedCount,
  };
}

export function isAllowedGoogleMediaHost(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'lh3.googleusercontent.com' ||
      host.endsWith('.googleusercontent.com') ||
      host === 'photos.googleapis.com'
    );
  } catch {
    return false;
  }
}

export function renderOAuthCallbackHtml(
  success: boolean,
  accountEmail?: string,
  errorMessage?: string,
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', email: accountEmail }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'اتصال اکانت گوگل ناموفق بود' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'اکانت گوگل فوتوز با موفقیت متصل شد. این پنجره بسته می‌شود...'
    : 'اتصال انجام نشد. می‌توانید این پنجره را ببندید و دوباره تلاش کنید.';

  return `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <title>اتصال گوگل فوتوز</title>
    <style>
      body { font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #F8F9FB; color: #111827; padding: 24px; text-align: center; }
    </style>
  </head>
  <body>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
