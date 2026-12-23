import { getFirebaseHandles } from '../platform/FirebaseConfig';
import type {
  FeedbackDocument,
  FeedbackStats,
  FeedbackStatus,
  FeedbackStatusHistoryEntry,
  FeedbackSubmissionInput,
} from './feedbackSchema';

export interface SubmitFeedbackResponse {
  ok: boolean;
  feedbackId?: string;
  category?: string;
  status?: FeedbackStatus;
  createdAt?: string;
  error?: string;
  code?: string;
  errors?: Record<string, string>;
}

export interface AdminFeedbackListResponse {
  ok: boolean;
  stats?: FeedbackStats;
  items?: FeedbackDocument[];
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  error?: string;
  code?: string;
  httpStatus?: number;
}

export interface AdminFeedbackDetailResponse {
  ok: boolean;
  item?: FeedbackDocument;
  history?: FeedbackStatusHistoryEntry[];
  error?: string;
  code?: string;
  httpStatus?: number;
}

async function getCurrentIdToken(): Promise<string | null> {
  const handles = getFirebaseHandles();
  const user = handles?.auth?.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

export async function submitPlayerFeedback(
  input: FeedbackSubmissionInput,
): Promise<SubmitFeedbackResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = await getCurrentIdToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
    const json = (await res.json().catch(() => null)) as SubmitFeedbackResponse | null;
    if (!json) {
      return {
        ok: false,
        error: `Unexpected server response (HTTP ${res.status}). Your form data is safe — please retry.`,
      };
    }
    return json;
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error: 'Network error — could not reach DEADLOOP feedback server. Your form data has been preserved.',
    };
  }
}

export interface AdminListParams {
  category?: string;
  world?: string;
  status?: string;
  rating?: string;
  q?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export async function fetchAdminFeedbackList(
  params: AdminListParams,
): Promise<AdminFeedbackListResponse> {
  const token = await getCurrentIdToken();
  if (!token) {
    return {
      ok: false,
      code: 'UNAUTHENTICATED',
      httpStatus: 401,
      error: 'Sign in with an authorized developer Google account to continue.',
    };
  }

  const qs = new URLSearchParams();
  if (params.category && params.category !== 'ALL') qs.set('category', params.category);
  if (params.world && params.world !== 'ALL') qs.set('world', params.world);
  if (params.status && params.status !== 'ALL') qs.set('status', params.status);
  if (params.rating && params.rating !== 'ALL') qs.set('rating', params.rating);
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params.dateTo) qs.set('dateTo', params.dateTo);
  qs.set('page', String(params.page ?? 1));
  qs.set('pageSize', String(params.pageSize ?? 15));

  try {
    const res = await fetch(`/api/admin/feedback?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json().catch(() => null)) as AdminFeedbackListResponse | null;
    if (!json) {
      return { ok: false, httpStatus: res.status, error: `Unexpected server response (HTTP ${res.status}).` };
    }
    return { ...json, httpStatus: res.status };
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', error: 'Network error while loading feedback.' };
  }
}

export async function fetchAdminFeedbackDetail(
  feedbackId: string,
): Promise<AdminFeedbackDetailResponse> {
  const token = await getCurrentIdToken();
  if (!token) {
    return { ok: false, code: 'UNAUTHENTICATED', httpStatus: 401, error: 'Developer sign-in required.' };
  }

  try {
    const res = await fetch(`/api/admin/feedback/${encodeURIComponent(feedbackId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json().catch(() => null)) as AdminFeedbackDetailResponse | null;
    if (!json) {
      return { ok: false, httpStatus: res.status, error: `Unexpected server response (HTTP ${res.status}).` };
    }
    return { ...json, httpStatus: res.status };
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', error: 'Network error while loading feedback detail.' };
  }
}

export async function patchAdminFeedbackStatus(
  feedbackId: string,
  status: FeedbackStatus,
): Promise<AdminFeedbackDetailResponse> {
  const token = await getCurrentIdToken();
  if (!token) {
    return { ok: false, code: 'UNAUTHENTICATED', httpStatus: 401, error: 'Developer sign-in required.' };
  }

  try {
    const res = await fetch(`/api/admin/feedback/${encodeURIComponent(feedbackId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    const json = (await res.json().catch(() => null)) as AdminFeedbackDetailResponse | null;
    if (!json) {
      return { ok: false, httpStatus: res.status, error: `Unexpected server response (HTTP ${res.status}).` };
    }
    return { ...json, httpStatus: res.status };
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', error: 'Network error while updating status.' };
  }
}
