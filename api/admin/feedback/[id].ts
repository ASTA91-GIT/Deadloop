import { isValidStatus } from '../../../src/feedback/feedbackSchema';
import {
  extractBearerToken,
  getFeedbackDocument,
  getFeedbackStatusHistory,
  isAuthorizedDeveloper,
  isBackendConfigured,
  updateFeedbackStatus,
  verifyFirebaseIdToken,
} from '../../_lib/firebaseAdminRest';

interface ApiReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
}

function getParamId(query: ApiReq['query']): string {
  const raw = query?.id;
  const val = Array.isArray(raw) ? raw[0] : raw;
  return typeof val === 'string' ? val.trim() : '';
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'GET' && req.method !== 'PATCH') {
    res.setHeader('Allow', 'GET, PATCH');
    res.status(405).json({ ok: false, error: 'Method not allowed.' });
    return;
  }

  if (!isBackendConfigured()) {
    res.status(503).json({
      ok: false,
      code: 'BACKEND_NOT_CONFIGURED',
      error: 'Feedback backend is not configured on this deployment.',
    });
    return;
  }

  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({ ok: false, code: 'UNAUTHENTICATED', error: 'Developer sign-in required.' });
    return;
  }

  let user;
  try {
    user = await verifyFirebaseIdToken(token);
  } catch {
    res.status(401).json({ ok: false, code: 'INVALID_TOKEN', error: 'Unable to verify authentication session.' });
    return;
  }
  if (!user) {
    res.status(401).json({ ok: false, code: 'INVALID_TOKEN', error: 'Invalid or expired authentication session.' });
    return;
  }
  if (!isAuthorizedDeveloper(user)) {
    res.status(403).json({
      ok: false,
      code: 'FORBIDDEN',
      error: 'Access denied. This account is not an authorized DEADLOOP developer.',
    });
    return;
  }

  const feedbackId = getParamId(req.query);
  if (!/^DL-FB-[A-Z0-9]{6,16}$/.test(feedbackId)) {
    res.status(400).json({ ok: false, error: 'Invalid feedback reference ID.' });
    return;
  }

  if (req.method === 'GET') {
    try {
      const item = await getFeedbackDocument(feedbackId);
      if (!item) {
        res.status(404).json({ ok: false, error: 'Feedback entry not found.' });
        return;
      }
      const history = await getFeedbackStatusHistory(feedbackId);
      res.status(200).json({ ok: true, item, history });
    } catch (err) {
      console.error('[DEADLOOP ADMIN FEEDBACK] Detail failed', (err as Error)?.message ?? 'error');
      res.status(502).json({ ok: false, error: 'Failed to load feedback detail.' });
    }
    return;
  }

  // PATCH — Update status + append immutable audit history record.
  let body: unknown = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
      return;
    }
  }
  const nextStatus = (body as { status?: unknown })?.status;
  if (!isValidStatus(nextStatus)) {
    res.status(400).json({ ok: false, error: 'Invalid feedback status.' });
    return;
  }

  try {
    const result = await updateFeedbackStatus(feedbackId, nextStatus, user.uid);
    if (!result) {
      res.status(404).json({ ok: false, error: 'Feedback entry not found.' });
      return;
    }
    const history = await getFeedbackStatusHistory(feedbackId);
    res.status(200).json({
      ok: true,
      item: result.updated,
      historyEntry: result.historyEntry,
      history,
    });
  } catch (err) {
    console.error('[DEADLOOP ADMIN FEEDBACK] Status update failed', (err as Error)?.message ?? 'error');
    res.status(502).json({ ok: false, error: 'Failed to update feedback status.' });
  }
}
