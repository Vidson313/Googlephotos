import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const AUTH_COOKIE_NAME = 'ghab_yekta_auth';

const AUTH_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_AUTH_SESSIONS = 500;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const SCRYPT_KEY_LEN = 64;

interface AuthSessionRecord {
  ownerSessionId: string;
  createdAt: number;
  expiresAt: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface StoredVaultRecord {
  passwordHash: string; // format: saltHex:hashHex
  updatedAt: string;
}

const globalVaultStore = globalThis as typeof globalThis & {
  __ghabYektaAuthSessions?: Map<string, AuthSessionRecord>;
  __ghabYektaLoginAttempts?: Map<string, RateLimitEntry>;
  __ghabYektaVaultHash?: string | null;
};

const authSessions = (globalVaultStore.__ghabYektaAuthSessions ??= new Map());
const loginAttempts = (globalVaultStore.__ghabYektaLoginAttempts ??= new Map());

const VAULT_FILE_PATH = path.resolve('.data', 'vault-hash.json');

function loadPersistedHash(): string | null {
  if (globalVaultStore.__ghabYektaVaultHash) {
    return globalVaultStore.__ghabYektaVaultHash;
  }
  try {
    if (fs.existsSync(VAULT_FILE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(VAULT_FILE_PATH, 'utf8')) as Partial<StoredVaultRecord>;
      if (typeof raw.passwordHash === 'string' && raw.passwordHash.includes(':')) {
        globalVaultStore.__ghabYektaVaultHash = raw.passwordHash;
        return raw.passwordHash;
      }
    }
  } catch {
    // Ignore unreadable hash file; treat as unset
  }
  return null;
}

function savePersistedHash(passwordHash: string): void {
  globalVaultStore.__ghabYektaVaultHash = passwordHash;
  try {
    const dir = path.dirname(VAULT_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    const payload: StoredVaultRecord = {
      passwordHash,
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(VAULT_FILE_PATH, JSON.stringify(payload, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
  } catch {
    // Fallback safely to in-memory hash if filesystem is read-only
  }
}

export function getEnvMasterPassword(): string {
  return process.env['GALLERY_ACCESS_PASSWORD']?.trim() || '';
}

export function isEnvPasswordManaged(): boolean {
  return getEnvMasterPassword().length > 0;
}

export function isVaultInitialized(): boolean {
  if (isEnvPasswordManaged()) return true;
  return Boolean(loadPersistedHash());
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function verifyEnvPasswordTimingSafe(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

const MAX_PASSWORD_LENGTH = 256;

export function verifyVaultPassword(input: string): boolean {
  if (input.length === 0 || input.length > MAX_PASSWORD_LENGTH) return false;
  const envPwd = getEnvMasterPassword();
  if (envPwd.length > 0) {
    return verifyEnvPasswordTimingSafe(input, envPwd);
  }
  const stored = loadPersistedHash();
  if (!stored) return false;
  return verifyPasswordScrypt(input, stored);
}

export function setupInitialVaultPassword(password: string): { ok: boolean; error?: string } {
  if (isEnvPasswordManaged()) {
    return {
      ok: false,
      error: 'رمز گالری از طریق Settings > Secrets مدیریت می‌شود.',
    };
  }
  if (loadPersistedHash()) {
    return {
      ok: false,
      error: 'رمز عبور گالری قبلاً تنظیم شده است. لطفاً وارد شوید.',
    };
  }
  if (password.length < 8) {
    return {
      ok: false,
      error: 'رمز عبور باید حداقل ۸ کاراکتر باشد.',
    };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: 'طول رمز عبور بیش از حد مجاز است.',
    };
  }
  const hashed = hashPasswordScrypt(password);
  savePersistedHash(hashed);
  return { ok: true };
}

export function changeVaultPassword(
  currentPassword: string,
  newPassword: string,
): { ok: boolean; error?: string } {
  if (isEnvPasswordManaged()) {
    return {
      ok: false,
      error: 'رمز گالری از طریق Settings > Secrets مدیریت می‌شود و از این بخش قابل تغییر نیست.',
    };
  }
  if (!verifyVaultPassword(currentPassword)) {
    return {
      ok: false,
      error: 'رمز عبور فعلی نادرست است.',
    };
  }
  if (newPassword.length < 8) {
    return {
      ok: false,
      error: 'رمز عبور جدید باید حداقل ۸ کاراکتر باشد.',
    };
  }
  if (newPassword.length > MAX_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: 'طول رمز عبور جدید بیش از حد مجاز است.',
    };
  }
  savePersistedHash(hashPasswordScrypt(newPassword));
  return { ok: true };
}

export function getRateLimitStatus(key: string): { blocked: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry) return { blocked: false, retryAfterSec: 0 };
  if (entry.resetAt <= now) {
    loginAttempts.delete(key);
    return { blocked: false, retryAfterSec: 0 };
  }
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    return { blocked: true, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { blocked: false, retryAfterSec: 0 };
}

export function recordFailedLoginAttempt(key: string): { blocked: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = loginAttempts.get(key);
  if (!existing || existing.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOCKOUT_WINDOW_MS });
    return { blocked: false, retryAfterSec: 0 };
  }
  existing.count += 1;
  if (existing.count >= MAX_FAILED_ATTEMPTS) {
    existing.resetAt = now + LOCKOUT_WINDOW_MS;
    return { blocked: true, retryAfterSec: Math.ceil(LOCKOUT_WINDOW_MS / 1000) };
  }
  return { blocked: false, retryAfterSec: 0 };
}

export function clearLoginAttempts(key: string): void {
  loginAttempts.delete(key);
}

function pruneAuthSessions(): void {
  const now = Date.now();
  for (const [token, rec] of authSessions.entries()) {
    if (rec.expiresAt <= now) authSessions.delete(token);
  }
  while (authSessions.size >= MAX_AUTH_SESSIONS) {
    const oldestKey = authSessions.keys().next().value;
    if (!oldestKey) break;
    authSessions.delete(oldestKey);
  }
}

export function createAuthSession(ownerSessionId: string): string {
  pruneAuthSessions();
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  authSessions.set(token, {
    ownerSessionId,
    createdAt: now,
    expiresAt: now + AUTH_SESSION_TTL_MS,
  });
  return token;
}

export function validateAuthSession(token: string | undefined): AuthSessionRecord | null {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const rec = authSessions.get(token);
  if (!rec) return null;
  if (rec.expiresAt <= Date.now()) {
    authSessions.delete(token);
    return null;
  }
  rec.expiresAt = Date.now() + AUTH_SESSION_TTL_MS;
  return rec;
}

export function revokeAuthSession(token: string | undefined): void {
  if (token) authSessions.delete(token);
}

export function revokeAllAuthSessions(): void {
  authSessions.clear();
}
