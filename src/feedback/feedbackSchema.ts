export type FeedbackCategory =
  | 'BUG_REPORT'
  | 'GAMEPLAY'
  | 'LEVEL_DESIGN'
  | 'DIFFICULTY'
  | 'PERFORMANCE'
  | 'FEATURE_REQUEST'
  | 'GENERAL';

export type FeedbackWorld = 'ASHFALL' | 'IRONWOMB' | 'GLITCHBONE' | 'ZERO_PULSE';

export type FeedbackStatus = 'NEW' | 'REVIEWING' | 'PLANNED' | 'FIXED' | 'REJECTED';

export interface FeedbackCategoryMeta {
  readonly id: FeedbackCategory;
  readonly label: string;
  readonly icon: string;
  readonly description: string;
}

export const FEEDBACK_CATEGORIES: ReadonlyArray<FeedbackCategoryMeta> = [
  {
    id: 'BUG_REPORT',
    label: 'BUG REPORT',
    icon: '⚠',
    description: 'Broken mechanics, glitches, crashes, or level bugs.',
  },
  {
    id: 'GAMEPLAY',
    label: 'GAMEPLAY FEEDBACK',
    icon: '◈',
    description: 'Movement, controls, abilities, Echoes, and core feel.',
  },
  {
    id: 'LEVEL_DESIGN',
    label: 'LEVEL DESIGN',
    icon: '◫',
    description: 'Impossible jumps, unfair obstacles, collisions, or checkpoints.',
  },
  {
    id: 'DIFFICULTY',
    label: 'DIFFICULTY FEEDBACK',
    icon: '▲',
    description: 'Too brutal, too easy, or right in the sweet spot.',
  },
  {
    id: 'PERFORMANCE',
    label: 'PERFORMANCE ISSUES',
    icon: '⚡',
    description: 'FPS drops, lag, loading stalls, audio, or browser issues.',
  },
  {
    id: 'FEATURE_REQUEST',
    label: 'FEATURE REQUEST',
    icon: '＋',
    description: 'Ideas for characters, abilities, modes, or polish.',
  },
  {
    id: 'GENERAL',
    label: 'GENERAL FEEDBACK',
    icon: '◉',
    description: 'Any other thoughts about DEADLOOP.',
  },
];

export const FEEDBACK_WORLDS: ReadonlyArray<{ id: FeedbackWorld; label: string }> = [
  { id: 'ASHFALL', label: 'ASHFALL' },
  { id: 'IRONWOMB', label: 'IRONWOMB' },
  { id: 'GLITCHBONE', label: 'GLITCHBONE' },
  { id: 'ZERO_PULSE', label: 'ZERO-PULSE' },
];

export const FEEDBACK_STATUSES: ReadonlyArray<FeedbackStatus> = [
  'NEW',
  'REVIEWING',
  'PLANNED',
  'FIXED',
  'REJECTED',
];

export const RATING_LABELS: Readonly<Record<number, string>> = {
  1: 'Terrible',
  2: 'Needs Improvement',
  3: 'Average',
  4: 'Great',
  5: 'Excellent',
};

export const FEEDBACK_LIMITS = {
  titleMin: 3,
  titleMax: 120,
  descriptionMin: 10,
  descriptionMax: 3000,
  levelIdMax: 48,
  bugFieldMax: 1500,
  clientInfoMax: 300,
  emailMax: 160,
  maxPayloadBytes: 24 * 1024,
} as const;

export interface FeedbackStatusHistoryEntry {
  previousStatus: FeedbackStatus;
  newStatus: FeedbackStatus;
  updatedAt: string;
  developerUid: string;
}

export interface FeedbackDocument {
  feedbackId: string;
  category: FeedbackCategory;
  rating?: number | null;
  title: string;
  description: string;
  world?: FeedbackWorld | null;
  levelId?: string | null;
  actualBehavior?: string | null;
  expectedBehavior?: string | null;
  reproductionSteps?: string | null;
  clientInfo?: string | null;
  email?: string | null;
  userId?: string | null;
  status: FeedbackStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface FeedbackSubmissionInput {
  category: string;
  rating?: number | null;
  title: string;
  description: string;
  world?: string | null;
  levelId?: string | null;
  actualBehavior?: string | null;
  expectedBehavior?: string | null;
  reproductionSteps?: string | null;
  clientInfo?: string | null;
  email?: string | null;
  website?: string; // honeypot
}

export interface ValidatedFeedbackSubmission {
  category: FeedbackCategory;
  rating: number | null;
  title: string;
  description: string;
  world: FeedbackWorld | null;
  levelId: string | null;
  actualBehavior: string | null;
  expectedBehavior: string | null;
  reproductionSteps: string | null;
  clientInfo: string | null;
  email: string | null;
}

export interface FeedbackValidationResult {
  ok: boolean;
  data?: ValidatedFeedbackSubmission;
  errors: Record<string, string>;
}

export interface FeedbackStats {
  total: number;
  byStatus: Record<FeedbackStatus, number>;
  avgRating: number | null;
  ratedCount: number;
}

const CATEGORY_SET = new Set<string>(FEEDBACK_CATEGORIES.map((c) => c.id));
const WORLD_SET = new Set<string>(FEEDBACK_WORLDS.map((w) => w.id));
const STATUS_SET = new Set<string>(FEEDBACK_STATUSES);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Strips dangerous control characters and angle-bracket tags so stored feedback
 * is safe plain text across all dashboards, exports, and logs.
 */
export function sanitizePlainText(raw: unknown, maxLen: number, preserveNewlines = true): string {
  if (typeof raw !== 'string') return '';
  let text = raw
    .replace(/\u0000/g, '')
    .replace(preserveNewlines ? /[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g : /[\x00-\x1F\x7F]/g, ' ')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<\/?[^>]+>/g, '');
  if (!preserveNewlines) {
    text = text.replace(/\s+/g, ' ');
  } else {
    text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }
  return text.trim().slice(0, maxLen);
}

export function isValidCategory(value: unknown): value is FeedbackCategory {
  return typeof value === 'string' && CATEGORY_SET.has(value);
}

export function isValidWorld(value: unknown): value is FeedbackWorld {
  return typeof value === 'string' && WORLD_SET.has(value);
}

export function isValidStatus(value: unknown): value is FeedbackStatus {
  return typeof value === 'string' && STATUS_SET.has(value);
}

export function getCategoryLabel(category: FeedbackCategory): string {
  return FEEDBACK_CATEGORIES.find((c) => c.id === category)?.label ?? category;
}

export function getWorldLabel(world?: FeedbackWorld | null): string {
  if (!world) return '—';
  return FEEDBACK_WORLDS.find((w) => w.id === world)?.label ?? world;
}

/**
 * Validates a feedback submission identically on both client (UX) and server (security).
 * Never trusts client-provided userId, status, feedbackId, or timestamps.
 */
export function validateFeedbackSubmission(input: unknown): FeedbackValidationResult {
  const errors: Record<string, string> = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: { form: 'Invalid feedback payload.' } };
  }
  const raw = input as Partial<FeedbackSubmissionInput>;

  const category = typeof raw.category === 'string' ? raw.category.trim().toUpperCase() : '';
  if (!isValidCategory(category)) {
    errors.category = 'Please choose a feedback category.';
  }

  const title = sanitizePlainText(raw.title, FEEDBACK_LIMITS.titleMax, false);
  if (title.length < FEEDBACK_LIMITS.titleMin) {
    errors.title = `Title must be at least ${FEEDBACK_LIMITS.titleMin} characters.`;
  }

  const description = sanitizePlainText(raw.description, FEEDBACK_LIMITS.descriptionMax, true);
  if (description.length < FEEDBACK_LIMITS.descriptionMin) {
    errors.description = `Please share at least ${FEEDBACK_LIMITS.descriptionMin} characters of detail.`;
  }

  let rating: number | null = null;
  if (raw.rating !== undefined && raw.rating !== null && String(raw.rating).trim() !== '') {
    const num = Number(raw.rating);
    if (!Number.isInteger(num) || num < 1 || num > 5) {
      errors.rating = 'Rating must be between 1 and 5 stars.';
    } else {
      rating = num;
    }
  }

  let world: FeedbackWorld | null = null;
  if (raw.world !== undefined && raw.world !== null && String(raw.world).trim() !== '') {
    const w = String(raw.world).trim().toUpperCase();
    if (!isValidWorld(w)) {
      errors.world = 'Invalid world selected.';
    } else {
      world = w;
    }
  }

  const levelIdClean = sanitizePlainText(raw.levelId, FEEDBACK_LIMITS.levelIdMax, false);
  const levelId = levelIdClean ? levelIdClean : null;

  let email: string | null = null;
  if (typeof raw.email === 'string' && raw.email.trim().length > 0) {
    const trimmedEmail = raw.email.trim().slice(0, FEEDBACK_LIMITS.emailMax);
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    } else {
      email = trimmedEmail;
    }
  }

  const isBug = category === 'BUG_REPORT';
  const actualBehavior = isBug
    ? sanitizePlainText(raw.actualBehavior, FEEDBACK_LIMITS.bugFieldMax, true) || null
    : null;
  const expectedBehavior = isBug
    ? sanitizePlainText(raw.expectedBehavior, FEEDBACK_LIMITS.bugFieldMax, true) || null
    : null;
  const reproductionSteps = isBug
    ? sanitizePlainText(raw.reproductionSteps, FEEDBACK_LIMITS.bugFieldMax, true) || null
    : null;
  const clientInfo = isBug
    ? sanitizePlainText(raw.clientInfo, FEEDBACK_LIMITS.clientInfoMax, false) || null
    : null;

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    data: {
      category: category as FeedbackCategory,
      rating,
      title,
      description,
      world,
      levelId,
      actualBehavior,
      expectedBehavior,
      reproductionSteps,
      clientInfo,
      email,
    },
  };
}

export function computeFeedbackStats(items: ReadonlyArray<FeedbackDocument>): FeedbackStats {
  const byStatus: Record<FeedbackStatus, number> = {
    NEW: 0,
    REVIEWING: 0,
    PLANNED: 0,
    FIXED: 0,
    REJECTED: 0,
  };
  let ratingSum = 0;
  let ratedCount = 0;

  for (const item of items) {
    if (isValidStatus(item.status)) {
      byStatus[item.status] += 1;
    }
    if (typeof item.rating === 'number' && Number.isFinite(item.rating) && item.rating >= 1 && item.rating <= 5) {
      ratingSum += item.rating;
      ratedCount += 1;
    }
  }

  return {
    total: items.length,
    byStatus,
    avgRating: ratedCount > 0 ? Number((ratingSum / ratedCount).toFixed(2)) : null,
    ratedCount,
  };
}

export interface FeedbackFilterQuery {
  category?: string;
  world?: string;
  status?: string;
  rating?: number | null;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

export function filterFeedbackItems(
  items: ReadonlyArray<FeedbackDocument>,
  query: FeedbackFilterQuery,
): FeedbackDocument[] {
  const cat = query.category?.trim().toUpperCase() || '';
  const world = query.world?.trim().toUpperCase() || '';
  const status = query.status?.trim().toUpperCase() || '';
  const rating = typeof query.rating === 'number' && query.rating >= 1 && query.rating <= 5 ? query.rating : null;
  const search = query.search?.trim().toLowerCase() || '';
  const fromMs = query.dateFrom ? Date.parse(query.dateFrom) : NaN;
  const toMs = query.dateTo ? Date.parse(`${query.dateTo}T23:59:59.999Z`) : NaN;

  return items.filter((item) => {
    if (cat && cat !== 'ALL' && item.category !== cat) return false;
    if (world && world !== 'ALL' && item.world !== world) return false;
    if (status && status !== 'ALL' && item.status !== status) return false;
    if (rating !== null && item.rating !== rating) return false;

    const createdMs = Date.parse(item.createdAt);
    if (Number.isFinite(fromMs) && Number.isFinite(createdMs) && createdMs < fromMs) return false;
    if (Number.isFinite(toMs) && Number.isFinite(createdMs) && createdMs > toMs) return false;

    if (search) {
      const hay = [
        item.feedbackId,
        item.title,
        item.description,
        item.levelId ?? '',
        item.email ?? '',
        item.world ?? '',
        item.category,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}

export function paginateItems<T>(
  items: ReadonlyArray<T>,
  page: number,
  pageSize: number,
): { items: T[]; page: number; pageSize: number; total: number; totalPages: number } {
  const safeSize = Math.max(1, Math.min(50, Math.floor(pageSize) || 15));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page) || 1));
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    pageSize: safeSize,
    total,
    totalPages,
  };
}
