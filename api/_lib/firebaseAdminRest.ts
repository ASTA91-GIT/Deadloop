import { createHash, createSign, randomBytes } from 'node:crypto';
import type {
  FeedbackDocument,
  FeedbackStatus,
  FeedbackStatusHistoryEntry,
} from '../../src/feedback/feedbackSchema';

/**
 * Zero-dependency server-side Firebase Admin & Firestore REST helper for Vercel Functions.
 * All credentials come strictly from server-only environment variables (NEVER VITE_*).
 *
 * Required server env vars:
 *  - FIREBASE_SERVICE_ACCOUNT_JSON  (JSON string of Firebase service account)
 *    OR FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY (+ optional FIREBASE_PROJECT_ID)
 *  - FEEDBACK_ADMIN_UIDS            (comma-separated Firebase UIDs authorized for /admin/feedback)
 *  - FEEDBACK_ADMIN_EMAILS          (optional comma-separated verified admin emails)
 *  - FIREBASE_WEB_API_KEY           (optional; falls back to VITE_FIREBASE_API_KEY for token lookup)
 */

interface ServiceAccount {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export interface VerifiedUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  isAdminClaim: boolean;
}

let cachedToken: { token: string; expiresAtMs: number } | null = null;
const memoryRateBuckets = new Map<string, number[]>();

export function getServerProjectId(): string {
  const sa = parseServiceAccount();
  return (
    sa?.projectId ||
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    'deadloop-c4f5c'
  );
}

export function parseServiceAccount(): ServiceAccount | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id || process.env.FIREBASE_PROJECT_ID?.trim() || 'deadloop-c4f5c',
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, '\n'),
        };
      }
    } catch {
      return null;
    }
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim()?.replace(/\\n/g, '\n');
  if (clientEmail && privateKey) {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID?.trim() || 'deadloop-c4f5c',
      clientEmail,
      privateKey,
    };
  }
  return null;
}

export function isBackendConfigured(): boolean {
  return parseServiceAccount() !== null;
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function getAdminAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAtMs > now + 60_000) {
    return cachedToken.token;
  }

  const sa = parseServiceAccount();
  if (!sa) {
    throw new Error('BACKEND_NOT_CONFIGURED');
  }

  const iat = Math.floor(now / 1000);
  const exp = iat + 3600;
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({
      iss: sa.clientEmail,
      scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit',
      aud: 'https://oauth2.googleapis.com/token',
      iat,
      exp,
    }),
  );

  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  signer.end();
  const signature = base64Url(signer.sign(sa.privateKey));
  const assertion = `${header}.${payload}.${signature}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!res.ok) {
    throw new Error(`TOKEN_EXCHANGE_FAILED:${res.status}`);
  }
  const data = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = {
    token: data.access_token,
    expiresAtMs: now + (data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

export function generateFeedbackId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(8);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  return `DL-FB-${out}`;
}

export function hashClientIp(ip: string): string {
  const salt = process.env.FEEDBACK_RATE_LIMIT_SALT?.trim() || 'deadloop-fb-v1';
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
}

export function extractBearerToken(authHeader?: string | string[]): string | null {
  const val = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!val || typeof val !== 'string') return null;
  const match = val.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

/**
 * Verifies a Firebase Auth ID token server-side via Firebase Identity Toolkit REST API.
 * Derives UID, email, emailVerified, and admin custom claim strictly from Google's response.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser | null> {
  if (!idToken || idToken.length > 4096) return null;

  const projectId = getServerProjectId();
  const webApiKey = process.env.FIREBASE_WEB_API_KEY?.trim() || process.env.VITE_FIREBASE_API_KEY?.trim();

  let url: string;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (webApiKey) {
    url = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(webApiKey)}`;
  } else {
    const token = await getAdminAccessToken();
    url = `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/accounts:lookup`;
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ idToken }),
  });

  if (!res.ok) return null;
  const json = (await res.json()) as {
    users?: Array<{
      localId?: string;
      email?: string;
      emailVerified?: boolean;
      customAttributes?: string;
    }>;
  };
  const user = json.users?.[0];
  if (!user?.localId) return null;

  let isAdminClaim = false;
  if (typeof user.customAttributes === 'string' && user.customAttributes) {
    try {
      const claims = JSON.parse(user.customAttributes) as { admin?: boolean };
      isAdminClaim = claims.admin === true;
    } catch {
      isAdminClaim = false;
    }
  }

  return {
    uid: user.localId,
    email: user.email ?? null,
    emailVerified: Boolean(user.emailVerified),
    isAdminClaim,
  };
}

/**
 * Checks whether a server-verified Firebase user is authorized to access /admin/feedback.
 * Uses server-only allowlists (FEEDBACK_ADMIN_UIDS / FEEDBACK_ADMIN_EMAILS) or admin custom claim.
 */
export function isAuthorizedDeveloper(
  user: VerifiedUser,
  env: { adminUids?: string; adminEmails?: string } = {
    adminUids: process.env.FEEDBACK_ADMIN_UIDS,
    adminEmails: process.env.FEEDBACK_ADMIN_EMAILS,
  },
): boolean {
  if (user.isAdminClaim) return true;

  const uidAllow = (env.adminUids ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (uidAllow.includes(user.uid)) return true;

  if (user.email && user.emailVerified) {
    const emailAllow = (env.adminEmails ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (emailAllow.includes(user.email.toLowerCase())) return true;
  }

  return false;
}

// ---- Firestore REST Value Encoding / Decoding ----

type FsValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { arrayValue: { values?: FsValue[] } };

function encodeFsValue(value: unknown): FsValue {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(encodeFsValue) } };
  }
  return { stringValue: String(value) };
}

function decodeFsValue(val?: FsValue): unknown {
  if (!val) return null;
  if ('nullValue' in val) return null;
  if ('stringValue' in val) return val.stringValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('arrayValue' in val) return (val.arrayValue.values ?? []).map(decodeFsValue);
  return null;
}

function firestoreBaseUrl(): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(getServerProjectId())}/databases/(default)/documents`;
}

function decodeFeedbackDoc(raw: { fields?: Record<string, FsValue> }): FeedbackDocument {
  const f = raw.fields ?? {};
  const str = (k: string): string | null => {
    const v = decodeFsValue(f[k]);
    return typeof v === 'string' ? v : null;
  };
  const num = (k: string): number | null => {
    const v = decodeFsValue(f[k]);
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
  };

  return {
    feedbackId: str('feedbackId') ?? '',
    category: (str('category') ?? 'GENERAL') as FeedbackDocument['category'],
    rating: num('rating'),
    title: str('title') ?? '',
    description: str('description') ?? '',
    world: str('world') as FeedbackDocument['world'],
    levelId: str('levelId'),
    actualBehavior: str('actualBehavior'),
    expectedBehavior: str('expectedBehavior'),
    reproductionSteps: str('reproductionSteps'),
    clientInfo: str('clientInfo'),
    email: str('email'),
    userId: str('userId'),
    status: (str('status') ?? 'NEW') as FeedbackStatus,
    createdAt: str('createdAt') ?? new Date(0).toISOString(),
    updatedAt: str('updatedAt') ?? undefined,
  };
}

/**
 * Dual-layer rate limiter: fast in-memory burst check + persistent Firestore bucket per IP hash.
 * Enforces max 5 submissions per 10 minutes and 15s cooldown between consecutive posts.
 */
export async function checkFeedbackRateLimit(
  ipHash: string,
  nowMs = Date.now(),
  maxPerWindow = 5,
  windowMs = 10 * 60_000,
  cooldownMs = 15_000,
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const cutoff = nowMs - windowMs;
  const recentMem = (memoryRateBuckets.get(ipHash) ?? []).filter((t) => t > cutoff);
  if (recentMem.length > 0 && nowMs - recentMem[recentMem.length - 1] < cooldownMs) {
    return { allowed: false, retryAfterSec: Math.ceil((cooldownMs - (nowMs - recentMem[recentMem.length - 1])) / 1000) };
  }
  if (recentMem.length >= maxPerWindow) {
    return { allowed: false, retryAfterSec: Math.ceil((recentMem[0] + windowMs - nowMs) / 1000) };
  }

  let combined = recentMem;
  try {
    const token = await getAdminAccessToken();
    const docUrl = `${firestoreBaseUrl()}/feedback_rate_limits/${encodeURIComponent(ipHash)}`;
    const getRes = await fetch(docUrl, { headers: { Authorization: `Bearer ${token}` } });
    if (getRes.ok) {
      const json = (await getRes.json()) as { fields?: { timestamps?: FsValue } };
      const stored = decodeFsValue(json.fields?.timestamps);
      if (Array.isArray(stored)) {
        const persisted = stored
          .map((x) => Number(x))
          .filter((t) => Number.isFinite(t) && t > cutoff);
        combined = Array.from(new Set([...recentMem, ...persisted])).sort((a, b) => a - b);
      }
    }

    if (combined.length > 0 && nowMs - combined[combined.length - 1] < cooldownMs) {
      return { allowed: false, retryAfterSec: Math.ceil((cooldownMs - (nowMs - combined[combined.length - 1])) / 1000) };
    }
    if (combined.length >= maxPerWindow) {
      return { allowed: false, retryAfterSec: Math.ceil((combined[0] + windowMs - nowMs) / 1000) };
    }

    const updated = [...combined, nowMs];
    memoryRateBuckets.set(ipHash, updated);
    await fetch(docUrl, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { timestamps: encodeFsValue(updated) } }),
    });
  } catch {
    // If rate-limit doc check fails transiently, fall back to in-memory check cleanly.
    memoryRateBuckets.set(ipHash, [...combined, nowMs]);
  }

  return { allowed: true, retryAfterSec: 0 };
}

export async function saveFeedbackDocument(doc: FeedbackDocument): Promise<void> {
  const token = await getAdminAccessToken();
  const url = `${firestoreBaseUrl()}/feedback/${encodeURIComponent(doc.feedbackId)}`;
  const fields: Record<string, FsValue> = {
    feedbackId: encodeFsValue(doc.feedbackId),
    category: encodeFsValue(doc.category),
    rating: encodeFsValue(doc.rating ?? null),
    title: encodeFsValue(doc.title),
    description: encodeFsValue(doc.description),
    world: encodeFsValue(doc.world ?? null),
    levelId: encodeFsValue(doc.levelId ?? null),
    actualBehavior: encodeFsValue(doc.actualBehavior ?? null),
    expectedBehavior: encodeFsValue(doc.expectedBehavior ?? null),
    reproductionSteps: encodeFsValue(doc.reproductionSteps ?? null),
    clientInfo: encodeFsValue(doc.clientInfo ?? null),
    email: encodeFsValue(doc.email ?? null),
    userId: encodeFsValue(doc.userId ?? null),
    status: encodeFsValue(doc.status),
    createdAt: { timestampValue: doc.createdAt },
    updatedAt: { timestampValue: doc.updatedAt ?? doc.createdAt },
  };

  const res = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) {
    throw new Error(`FIRESTORE_WRITE_FAILED:${res.status}`);
  }
}

export async function listFeedbackDocuments(): Promise<FeedbackDocument[]> {
  const token = await getAdminAccessToken();
  const all: FeedbackDocument[] = [];
  let pageToken = '';

  do {
    const qs = new URLSearchParams({ pageSize: '300' });
    if (pageToken) qs.set('pageToken', pageToken);
    const res = await fetch(`${firestoreBaseUrl()}/feedback?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error(`FIRESTORE_LIST_FAILED:${res.status}`);
    }
    const json = (await res.json()) as {
      documents?: Array<{ fields?: Record<string, FsValue> }>;
      nextPageToken?: string;
    };
    for (const rawDoc of json.documents ?? []) {
      const decoded = decodeFeedbackDoc(rawDoc);
      if (decoded.feedbackId) all.push(decoded);
    }
    pageToken = json.nextPageToken ?? '';
  } while (pageToken && all.length < 3000);

  all.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return all;
}

export async function getFeedbackDocument(feedbackId: string): Promise<FeedbackDocument | null> {
  const token = await getAdminAccessToken();
  const res = await fetch(`${firestoreBaseUrl()}/feedback/${encodeURIComponent(feedbackId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`FIRESTORE_GET_FAILED:${res.status}`);
  const json = (await res.json()) as { fields?: Record<string, FsValue> };
  return decodeFeedbackDoc(json);
}

export async function getFeedbackStatusHistory(feedbackId: string): Promise<FeedbackStatusHistoryEntry[]> {
  const token = await getAdminAccessToken();
  const url = `${firestoreBaseUrl()}/feedback/${encodeURIComponent(feedbackId)}/history?pageSize=100`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    documents?: Array<{ fields?: Record<string, FsValue> }>;
  };
  const items: FeedbackStatusHistoryEntry[] = [];
  for (const doc of json.documents ?? []) {
    const f = doc.fields ?? {};
    items.push({
      previousStatus: String(decodeFsValue(f.previousStatus) ?? 'NEW') as FeedbackStatus,
      newStatus: String(decodeFsValue(f.newStatus) ?? 'NEW') as FeedbackStatus,
      updatedAt: String(decodeFsValue(f.updatedAt) ?? ''),
      developerUid: String(decodeFsValue(f.developerUid) ?? ''),
    });
  }
  items.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return items;
}

export async function updateFeedbackStatus(
  feedbackId: string,
  newStatus: FeedbackStatus,
  developerUid: string,
): Promise<{ updated: FeedbackDocument; historyEntry: FeedbackStatusHistoryEntry } | null> {
  const existing = await getFeedbackDocument(feedbackId);
  if (!existing) return null;

  const token = await getAdminAccessToken();
  const nowIso = new Date().toISOString();
  const previousStatus = existing.status;

  const patchUrl =
    `${firestoreBaseUrl()}/feedback/${encodeURIComponent(feedbackId)}` +
    `?updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAt`;
  const patchRes = await fetch(patchUrl, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        status: encodeFsValue(newStatus),
        updatedAt: { timestampValue: nowIso },
      },
    }),
  });
  if (!patchRes.ok) {
    throw new Error(`FIRESTORE_UPDATE_FAILED:${patchRes.status}`);
  }

  const historyEntry: FeedbackStatusHistoryEntry = {
    previousStatus,
    newStatus,
    updatedAt: nowIso,
    developerUid,
  };

  const histId = `${Date.now()}-${randomBytes(4).toString('hex')}`;
  await fetch(
    `${firestoreBaseUrl()}/feedback/${encodeURIComponent(feedbackId)}/history/${encodeURIComponent(histId)}`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          previousStatus: encodeFsValue(previousStatus),
          newStatus: encodeFsValue(newStatus),
          updatedAt: { timestampValue: nowIso },
          developerUid: encodeFsValue(developerUid),
        },
      }),
    },
  );

  return {
    updated: { ...existing, status: newStatus, updatedAt: nowIso },
    historyEntry,
  };
}
