import {
  FEEDBACK_LIMITS,
  validateFeedbackSubmission,
} from '../src/feedback/feedbackSchema';
import {
  checkFeedbackRateLimit,
  extractBearerToken,
  generateFeedbackId,
  hashClientIp,
  isBackendConfigured,
  saveFeedbackDocument,
  verifyFirebaseIdToken,
} from './_lib/firebaseAdminRest';

interface ApiReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
}

interface ApiRes {
  status(code: number): ApiRes;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
}

function getClientIp(req: ApiReq): string {
  const xff = req.headers['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : xff;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  return req.socket?.remoteAddress || 'unknown';
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, error: 'Method not allowed.' });
    return;
  }

  if (!isBackendConfigured()) {
    res.status(503).json({
      ok: false,
      code: 'BACKEND_NOT_CONFIGURED',
      error:
        'Feedback server is not yet configured. Add FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) in Vercel environment variables.',
    });
    return;
  }

  let body: unknown = req.body;
  if (typeof body === 'string') {
    if (Buffer.byteLength(body, 'utf8') > FEEDBACK_LIMITS.maxPayloadBytes) {
      res.status(413).json({ ok: false, error: 'Feedback payload is too large.' });
      return;
    }
    try {
      body = JSON.parse(body);
    } catch {
      res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
      return;
    }
  } else if (body && typeof body === 'object') {
    if (Buffer.byteLength(JSON.stringify(body), 'utf8') > FEEDBACK_LIMITS.maxPayloadBytes) {
      res.status(413).json({ ok: false, error: 'Feedback payload is too large.' });
      return;
    }
  }

  // Honeypot anti-bot field: silent fake-drop? No, return 400 so we never fake real storage.
  if (
    body &&
    typeof body === 'object' &&
    typeof (body as { website?: unknown }).website === 'string' &&
    (body as { website: string }).website.trim().length > 0
  ) {
    res.status(400).json({ ok: false, error: 'Submission rejected.' });
    return;
  }

  const validation = validateFeedbackSubmission(body);
  if (!validation.ok || !validation.data) {
    res.status(400).json({
      ok: false,
      code: 'VALIDATION_FAILED',
      error: 'Please check the highlighted fields.',
      errors: validation.errors,
    });
    return;
  }

  // Rate limiting per hashed client IP.
  const ipHash = hashClientIp(getClientIp(req));
  const rate = await checkFeedbackRateLimit(ipHash);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    res.status(429).json({
      ok: false,
      code: 'RATE_LIMITED',
      error: `Too many submissions. Please wait ${rate.retryAfterSec}s before trying again.`,
    });
    return;
  }

  // Optional verified Firebase Auth identity — NEVER trust client-supplied userId!
  let verifiedUid: string | null = null;
  const bearer = extractBearerToken(req.headers.authorization);
  if (bearer) {
    try {
      const verified = await verifyFirebaseIdToken(bearer);
      verifiedUid = verified?.uid ?? null;
    } catch {
      verifiedUid = null;
    }
  }

  const nowIso = new Date().toISOString();
  const feedbackId = generateFeedbackId();
  const doc = {
    feedbackId,
    category: validation.data.category,
    rating: validation.data.rating,
    title: validation.data.title,
    description: validation.data.description,
    world: validation.data.world,
    levelId: validation.data.levelId,
    actualBehavior: validation.data.actualBehavior,
    expectedBehavior: validation.data.expectedBehavior,
    reproductionSteps: validation.data.reproductionSteps,
    clientInfo: validation.data.clientInfo,
    email: validation.data.email,
    userId: verifiedUid,
    status: 'NEW' as const,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await saveFeedbackDocument(doc);
  } catch (err) {
    console.error('[DEADLOOP FEEDBACK] Firestore write failed', (err as Error)?.message ?? 'error');
    res.status(502).json({
      ok: false,
      code: 'STORAGE_ERROR',
      error: 'Unable to save feedback right now. Your input has been preserved — please retry.',
    });
    return;
  }

  res.status(201).json({
    ok: true,
    feedbackId,
    category: doc.category,
    status: doc.status,
    createdAt: doc.createdAt,
  });
}
