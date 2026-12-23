import {
  computeFeedbackStats,
  filterFeedbackItems,
  paginateItems,
} from '../../src/feedback/feedbackSchema';
import {
  extractBearerToken,
  isAuthorizedDeveloper,
  isBackendConfigured,
  listFeedbackDocuments,
  verifyFirebaseIdToken,
} from '../_lib/firebaseAdminRest';

interface ApiReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
}

function qStr(query: ApiReq['query'], key: string): string {
  const v = query?.[key];
  if (Array.isArray(v)) return v[0] ?? '';
  return typeof v === 'string' ? v : '';
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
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

  try {
    const allItems = await listFeedbackDocuments();
    const stats = computeFeedbackStats(allItems);

    const ratingRaw = qStr(req.query, 'rating');
    const ratingNum = ratingRaw ? Number(ratingRaw) : null;

    const filtered = filterFeedbackItems(allItems, {
      category: qStr(req.query, 'category'),
      world: qStr(req.query, 'world'),
      status: qStr(req.query, 'status'),
      rating: ratingNum && Number.isInteger(ratingNum) ? ratingNum : null,
      search: qStr(req.query, 'q'),
      dateFrom: qStr(req.query, 'dateFrom'),
      dateTo: qStr(req.query, 'dateTo'),
    });

    const page = Number(qStr(req.query, 'page')) || 1;
    const pageSize = Number(qStr(req.query, 'pageSize')) || 15;
    const paged = paginateItems(filtered, page, pageSize);

    res.status(200).json({
      ok: true,
      stats,
      items: paged.items,
      pagination: {
        page: paged.page,
        pageSize: paged.pageSize,
        total: paged.total,
        totalPages: paged.totalPages,
      },
    });
  } catch (err) {
    console.error('[DEADLOOP ADMIN FEEDBACK] List failed', (err as Error)?.message ?? 'error');
    res.status(502).json({ ok: false, error: 'Failed to load feedback records.' });
  }
}
