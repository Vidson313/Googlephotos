import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  ensureSessionVault,
  getGoogleOAuthConfig,
  getRedirectUri,
  getSessionVault,
  getValidAccountAccessToken,
  isAllowedGoogleMediaHost,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  sanitizeAccount,
  upsertConnectedAccount,
} from './server/oauthHelpers.ts';
import {
  analyzeMediaWithGemini,
  parseSearchQueryWithGemini,
} from './server/geminiService.ts';
import {
  AUTH_COOKIE_NAME,
  changeVaultPassword,
  clearLoginAttempts,
  createAuthSession,
  getRateLimitStatus,
  isEnvPasswordManaged,
  isVaultInitialized,
  recordFailedLoginAttempt,
  revokeAllAuthSessions,
  revokeAuthSession,
  setupInitialVaultPassword,
  validateAuthSession,
  verifyVaultPassword,
} from './server/vaultAuth.ts';

const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';
const GOOGLE_PICKER_API_BASE = 'https://photospicker.googleapis.com/v1';

const GOOGLE_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/photospicker.mediaitems.readonly',
].join(' ');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '15mb' }));
app.use(cookieParser());

const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const AUTH_COOKIE_MAX_AGE_MS = 12 * 60 * 60 * 1000;

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use('/api/vault', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

function getClientRateLimitKey(req: express.Request): string {
  return req.ip || 'global';
}

function getAuthenticatedSessionId(req: express.Request): string | undefined {
  return (req as express.Request & { gallerySessionId?: string }).gallerySessionId;
}

function requireGalleryAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
  const session = validateAuthSession(token);
  if (!session) {
    res.status(401).json({
      error: 'لطفاً ابتدا وارد گالری شوید',
      code: 'AUTH_REQUIRED',
    });
    return;
  }
  (req as express.Request & { gallerySessionId?: string }).gallerySessionId =
    session.ownerSessionId;
  next();
}

function getOrCreateSessionId(req: express.Request, res: express.Response): string {
  const existing = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (existing && /^[a-f0-9]{64}$/.test(existing)) {
    ensureSessionVault(existing);
    return existing;
  }
  const sid = crypto.randomBytes(32).toString('hex');
  ensureSessionVault(sid);
  res.cookie(SESSION_COOKIE_NAME, sid, {
    ...SESSION_COOKIE_OPTIONS,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return sid;
}

app.get('/api/vault/status', (req, res) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
  const authenticated = Boolean(validateAuthSession(token));
  const rate = getRateLimitStatus(getClientRateLimitKey(req));
  res.json({
    initialized: isVaultInitialized(),
    authenticated,
    envManaged: isEnvPasswordManaged(),
    lockedOutSeconds: rate.blocked ? rate.retryAfterSec : 0,
  });
});

app.post('/api/vault/setup', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host)) {
    res.status(403).json({ error: 'درخواست از مبدأ غیرمجاز رد شد.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const result = setupInitialVaultPassword(password);
  if (!result.ok) {
    res.status(isVaultInitialized() ? 409 : 400).json({ error: result.error });
    return;
  }
  clearLoginAttempts(getClientRateLimitKey(req));
  const sessionId = getOrCreateSessionId(req, res);
  const authToken = createAuthSession(sessionId);
  res.cookie(AUTH_COOKIE_NAME, authToken, {
    ...AUTH_COOKIE_OPTIONS,
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
  });
  res.json({ ok: true });
});

app.post('/api/vault/login', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host)) {
    res.status(403).json({ error: 'درخواست از مبدأ غیرمجاز رد شد.' });
    return;
  }
  if (!isVaultInitialized()) {
    res.status(409).json({
      error: 'هنوز رمز عبوری برای گالری تنظیم نشده است.',
      code: 'VAULT_NOT_INITIALIZED',
    });
    return;
  }

  const rateKey = getClientRateLimitKey(req);
  const status = getRateLimitStatus(rateKey);
  if (status.blocked) {
    res.status(429).json({
      error: 'تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
      retryAfterSec: status.retryAfterSec,
    });
    return;
  }

  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!verifyVaultPassword(password)) {
    const failed = recordFailedLoginAttempt(rateKey);
    if (failed.blocked) {
      res.status(429).json({
        error: 'تعداد تلاش‌های ناموفق بیش از حد مجاز است. ورود موقتاً قفل شد.',
        retryAfterSec: failed.retryAfterSec,
      });
      return;
    }
    res.status(401).json({ error: 'رمز عبور نادرست است.' });
    return;
  }

  clearLoginAttempts(rateKey);
  const sessionId = getOrCreateSessionId(req, res);
  const authToken = createAuthSession(sessionId);
  res.cookie(AUTH_COOKIE_NAME, authToken, {
    ...AUTH_COOKIE_OPTIONS,
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
  });
  res.json({ ok: true });
});

app.post('/api/vault/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host)) {
    res.status(403).json({ error: 'درخواست از مبدأ غیرمجاز رد شد.' });
    return;
  }
  const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
  revokeAuthSession(token);
  res.clearCookie(AUTH_COOKIE_NAME, AUTH_COOKIE_OPTIONS);
  res.json({ ok: true });
});

app.post('/api/vault/change-password', requireGalleryAuth, (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host)) {
    res.status(403).json({ error: 'درخواست از مبدأ غیرمجاز رد شد.' });
    return;
  }
  const rateKey = `chg:${getClientRateLimitKey(req)}`;
  const status = getRateLimitStatus(rateKey);
  if (status.blocked) {
    res.status(429).json({
      error: 'تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
      retryAfterSec: status.retryAfterSec,
    });
    return;
  }

  const currentPassword =
    typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  const result = changeVaultPassword(currentPassword, newPassword);
  if (!result.ok) {
    if (result.error === 'رمز عبور فعلی نادرست است.') {
      const failed = recordFailedLoginAttempt(rateKey);
      if (failed.blocked) {
        res.status(429).json({
          error: 'تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.',
          retryAfterSec: failed.retryAfterSec,
        });
        return;
      }
      res.status(401).json({ error: result.error });
      return;
    }
    res.status(400).json({ error: result.error });
    return;
  }

  clearLoginAttempts(rateKey);
  clearLoginAttempts(getClientRateLimitKey(req));
  revokeAllAuthSessions();

  const sessionId = getAuthenticatedSessionId(req) || getOrCreateSessionId(req, res);
  const freshToken = createAuthSession(sessionId);
  res.cookie(AUTH_COOKIE_NAME, freshToken, {
    ...AUTH_COOKIE_OPTIONS,
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
  });
  res.json({ ok: true });
});

app.get('/api/auth/config', requireGalleryAuth, (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const config = getGoogleOAuthConfig();
  res.json({
    configured: config.configured,
    redirectUri: config.redirectUri,
  });
});

app.get('/api/auth/google/url', requireGalleryAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const config = getGoogleOAuthConfig();
  if (!config.configured) {
    res.status(503).json({
      error:
        'کلیدهای GOOGLE_CLIENT_ID و GOOGLE_CLIENT_SECRET در بخش Settings > Secrets تنظیم نشده‌اند.',
      code: 'OAUTH_NOT_CONFIGURED',
      redirectUri: config.redirectUri,
    });
    return;
  }

  const sessionId = getAuthenticatedSessionId(req) || getOrCreateSessionId(req, res);
  const { state, nonce } = createOAuthState(sessionId);

  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_OPTIONS,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: GOOGLE_SCOPES,
    access_type: 'offline',
    include_granted_scopes: 'true',
    prompt: 'select_account consent',
    state,
  });

  res.json({ url: `${GOOGLE_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_OPTIONS);

  const check = consumeOAuthState(state, stateNonce);
  if (error || !code || !check.valid || !check.sessionId) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, undefined, error || 'درخواست اتصال نامعتبر یا منقضی است'));
    return;
  }

  try {
    const config = getGoogleOAuthConfig();
    const tokenResp = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error || 'Token exchange failed');
    }

    const userResp = await fetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userResp.ok) {
      throw new Error('Failed to fetch Google profile');
    }

    const profile = (await userResp.json()) as {
      sub: string;
      email: string;
      name?: string;
      picture?: string;
    };

    upsertConnectedAccount(
      check.sessionId,
      {
        id: profile.sub,
        email: profile.email,
        name: profile.name || profile.email.split('@')[0],
        picture: profile.picture,
      },
      {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresInSec: tokenData.expires_in,
      },
    );

    res.cookie(SESSION_COOKIE_NAME, check.sessionId, {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true, profile.email));
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, undefined, 'خطا در دریافت اطلاعات اکانت گوگل'));
  }
});

app.get('/api/accounts', requireGalleryAuth, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const sid = getAuthenticatedSessionId(req);
  const vault = getSessionVault(sid);
  const accounts = vault
    ? Array.from(vault.accounts.values())
        .sort((a, b) => a.slotIndex - b.slotIndex)
        .map(sanitizeAccount)
    : [];
  res.json({ accounts });
});

app.delete('/api/accounts/:accountId', requireGalleryAuth, (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = getAuthenticatedSessionId(req);
  const vault = getSessionVault(sid);
  if (!vault) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  const { accountId } = req.params;
  vault.accounts.delete(accountId);
  for (const [mediaId, ref] of vault.mediaRefs.entries()) {
    if (ref.accountId === accountId) vault.mediaRefs.delete(mediaId);
  }
  res.json({ ok: true });
});

app.post('/api/accounts/:accountId/picker/session', requireGalleryAuth, async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = getAuthenticatedSessionId(req);
  if (!sid) {
    res.status(401).json({ error: 'نشست کاربری معتبر نیست' });
    return;
  }
  const { accountId } = req.params;
  const accessToken = await getValidAccountAccessToken(sid, accountId);
  if (!accessToken) {
    res.status(401).json({ error: 'دسترسی به این اکانت منقضی شده یا پیدا نشد' });
    return;
  }

  try {
    const pickerResp = await fetch(`${GOOGLE_PICKER_API_BASE}/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    if (!pickerResp.ok) {
      const errText = await pickerResp.text();
      console.error('Photos Picker session error:', pickerResp.status, errText);
      res.status(pickerResp.status === 401 ? 401 : 502).json({
        error: 'امکان ایجاد نشست انتخاب عکس در گوگل فوتوز وجود ندارد. مطمئن شوید Google Photos Picker API فعال است.',
      });
      return;
    }

    const sessionData = (await pickerResp.json()) as {
      id: string;
      pickerUri: string;
    };

    res.json({
      id: sessionData.id,
      pickerUri: sessionData.pickerUri,
      pollIntervalSeconds: 3,
    });
  } catch (err) {
    console.error('Picker session creation failed:', err);
    res.status(500).json({ error: 'خطا در ارتباط با گوگل فوتوز' });
  }
});

interface PickedMediaItemResponse {
  id: string;
  createTime?: string;
  type?: 'PHOTO' | 'VIDEO' | 'TYPE_UNSPECIFIED';
  mediaFile?: {
    baseUrl?: string;
    mimeType?: string;
    filename?: string;
    mediaFileMetadata?: {
      width?: number;
      height?: number;
      cameraMake?: string;
      cameraModel?: string;
    };
  };
}

app.get('/api/accounts/:accountId/picker/session/:sessionId', requireGalleryAuth, async (req, res) => {
  const sid = getAuthenticatedSessionId(req);
  const vault = getSessionVault(sid);
  if (!sid || !vault) {
    res.status(401).json({ error: 'نشست کاربری معتبر نیست' });
    return;
  }

  const { accountId, sessionId } = req.params;
  if (!/^[a-zA-Z0-9_-]+$/.test(sessionId)) {
    res.status(400).json({ error: 'Invalid session ID' });
    return;
  }

  const accessToken = await getValidAccountAccessToken(sid, accountId);
  const account = vault.accounts.get(accountId);
  if (!accessToken || !account) {
    res.status(401).json({ error: 'اکانت متصل نیست' });
    return;
  }

  try {
    const statusResp = await fetch(
      `${GOOGLE_PICKER_API_BASE}/sessions/${encodeURIComponent(sessionId)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );

    if (!statusResp.ok) {
      res.status(statusResp.status).json({ error: 'وضعیت انتخابگر دریافت نشد' });
      return;
    }

    const sessionStatus = (await statusResp.json()) as {
      id: string;
      mediaItemsSet?: boolean;
    };

    if (!sessionStatus.mediaItemsSet) {
      res.json({ ready: false, items: [] });
      return;
    }

    const items: PickedMediaItemResponse[] = [];
    let pageToken: string | undefined;
    let safetyPages = 0;

    do {
      const url = new URL(`${GOOGLE_PICKER_API_BASE}/mediaItems`);
      url.searchParams.set('sessionId', sessionId);
      url.searchParams.set('pageSize', '100');
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const listResp = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!listResp.ok) break;
      const listData = (await listResp.json()) as {
        mediaItems?: PickedMediaItemResponse[];
        nextPageToken?: string;
      };
      if (listData.mediaItems) items.push(...listData.mediaItems);
      pageToken = listData.nextPageToken;
      safetyPages += 1;
    } while (pageToken && safetyPages < 5);

    const normalized = items
      .filter((item) => item.mediaFile?.baseUrl)
      .map((item) => {
        const mediaKey = `${accountId}:${item.id}`;
        const mimeType = item.mediaFile?.mimeType || 'image/jpeg';
        const isVideo = item.type === 'VIDEO' || mimeType.startsWith('video/');
        const baseUrl = item.mediaFile!.baseUrl!;

        vault.mediaRefs.set(mediaKey, {
          accountId,
          baseUrl,
          mimeType,
          expiresAt: Date.now() + 55 * 60 * 1000,
        });

        const meta = item.mediaFile?.mediaFileMetadata;
        const width = meta?.width ?? 1600;
        const height = meta?.height ?? 1200;

        return {
          id: mediaKey,
          accountId,
          source: 'google_photos',
          mediaType: isVideo ? 'video' : 'photo',
          title: item.mediaFile?.filename || (isVideo ? 'ویدئو گوگل فوتوز' : 'تصویر گوگل فوتوز'),
          description: `وارد شده از اکانت ${account.email}`,
          imageUrl: `/api/photos/proxy?key=${encodeURIComponent(mediaKey)}&size=w960-h960`,
          fullUrl: `/api/photos/proxy?key=${encodeURIComponent(mediaKey)}&size=${isVideo ? 'dv' : 'w1920-h1920'}`,
          createdAt: item.createTime || new Date().toISOString(),
          width,
          height,
          location: 'نامشخص (قابل ویرایش)',
          category: 'travel',
          peopleIds: [],
          tags: [isVideo ? 'ویدئو' : 'گوگل فوتوز', account.name],
          camera: meta?.cameraModel
            ? `${meta.cameraMake || ''} ${meta.cameraModel}`.trim()
            : 'Google Photos',
          mimeType,
        };
      });

    account.syncedCount += normalized.length;
    account.lastSyncedAt = new Date().toISOString();

    fetch(`${GOOGLE_PICKER_API_BASE}/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }).catch(() => {});

    res.json({ ready: true, items: normalized, account: sanitizeAccount(account) });
  } catch (err) {
    console.error('Failed to retrieve picked media items:', err);
    res.status(500).json({ error: 'خطا در دریافت فایل‌های انتخاب‌شده' });
  }
});

app.get('/api/photos/proxy', requireGalleryAuth, async (req, res) => {
  const sid = getAuthenticatedSessionId(req);
  const vault = getSessionVault(sid);
  const key = typeof req.query['key'] === 'string' ? req.query['key'] : '';
  const size = typeof req.query['size'] === 'string' ? req.query['size'] : 'w960-h960';

  if (!sid || !vault || !key) {
    res.status(401).end();
    return;
  }

  if (!/^(w\d+-h\d+|d|dv)$/.test(size)) {
    res.status(400).end();
    return;
  }

  const ref = vault.mediaRefs.get(key);
  if (!ref || ref.expiresAt <= Date.now()) {
    res.status(404).end();
    return;
  }

  const accessToken = await getValidAccountAccessToken(sid, ref.accountId);
  if (!accessToken) {
    res.status(401).end();
    return;
  }

  const targetUrl = `${ref.baseUrl}=${size}`;
  if (!isAllowedGoogleMediaHost(targetUrl)) {
    res.status(403).end();
    return;
  }

  try {
    const upstream = await fetch(targetUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!upstream.ok) {
      res.status(upstream.status).end();
      return;
    }
    const contentType = upstream.headers.get('content-type') || ref.mimeType;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=1800');
    const arrayBuffer = await upstream.arrayBuffer();
    res.send(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error('Media proxy error:', err);
    res.status(502).end();
  }
});

app.post('/api/ai/analyze-media', requireGalleryAuth, async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host)) {
    res.status(403).json({ error: 'درخواست از مبدأ غیرمجاز رد شد.' });
    return;
  }
  try {
    const { imageBase64, mimeType, fileName } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      fileName?: string;
    };

    if (!imageBase64 || typeof imageBase64 !== 'string' || imageBase64.length > 12_000_000) {
      res.status(400).json({ error: 'داده تصویر نامعتبر یا بیش از حد بزرگ است' });
      return;
    }
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/gif'];
    const safeMime = mimeType && allowedMimes.includes(mimeType) ? mimeType : 'image/jpeg';
    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    const safeName = typeof fileName === 'string' ? fileName.slice(0, 120) : 'photo.jpg';

    const analysis = await analyzeMediaWithGemini(cleanBase64, safeMime, safeName);
    res.json({ analysis });
  } catch (err) {
    console.error('AI analyze-media error:', err);
    const msg = err instanceof Error ? err.message : 'خطا در تحلیل هوشمند تصویر';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/ai/parse-search', requireGalleryAuth, async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin, req.headers.host)) {
    res.status(403).json({ error: 'درخواست از مبدأ غیرمجاز رد شد.' });
    return;
  }
  try {
    const { query, people, locations } = req.body as {
      query?: string;
      people?: string[];
      locations?: string[];
    };

    if (!query || typeof query !== 'string' || query.trim().length < 2) {
      res.status(400).json({ error: 'عبارت جستجو کوتاه است' });
      return;
    }

    const parsed = await parseSearchQueryWithGemini(
      query.trim().slice(0, 200),
      Array.isArray(people) ? people.slice(0, 50).map(String) : [],
      Array.isArray(locations) ? locations.slice(0, 50).map(String) : [],
    );
    res.json({ filters: parsed });
  } catch (err) {
    console.error('AI parse-search error:', err);
    const msg = err instanceof Error ? err.message : 'خطا در پردازش هوشمند جستجو';
    res.status(500).json({ error: msg });
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
