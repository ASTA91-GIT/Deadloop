import { describe, expect, it } from 'vitest';
import {
  checkFeedbackRateLimit,
  generateFeedbackId,
  hashClientIp,
  isAuthorizedDeveloper,
} from '../api/_lib/firebaseAdminRest';
import {
  computeFeedbackStats,
  FEEDBACK_CATEGORIES,
  FEEDBACK_LIMITS,
  FEEDBACK_STATUSES,
  FEEDBACK_WORLDS,
  FeedbackDocument,
  filterFeedbackItems,
  paginateItems,
  sanitizePlainText,
  validateFeedbackSubmission,
} from '../src/feedback/feedbackSchema';

function makeDoc(overrides: Partial<FeedbackDocument> = {}): FeedbackDocument {
  return {
    feedbackId: 'DL-FB-TEST1234',
    category: 'BUG_REPORT',
    rating: 4,
    title: 'Sample bug',
    description: 'Detailed description of an issue in the level.',
    world: 'ASHFALL',
    levelId: 'W1-021',
    status: 'NEW',
    createdAt: '2026-12-23T12:00:00.000Z',
    userId: null,
    ...overrides,
  };
}

describe('Feedback System — Validation & Sanitization', () => {
  it('defines all 7 required categories, 4 worlds, and 5 statuses', () => {
    expect(FEEDBACK_CATEGORIES.map((c) => c.id)).toEqual([
      'BUG_REPORT',
      'GAMEPLAY',
      'LEVEL_DESIGN',
      'DIFFICULTY',
      'PERFORMANCE',
      'FEATURE_REQUEST',
      'GENERAL',
    ]);
    expect(FEEDBACK_WORLDS.map((w) => w.id)).toEqual([
      'ASHFALL',
      'IRONWOMB',
      'GLITCHBONE',
      'ZERO_PULSE',
    ]);
    expect(FEEDBACK_STATUSES).toEqual(['NEW', 'REVIEWING', 'PLANNED', 'FIXED', 'REJECTED']);
  });

  it('accepts valid bug report with conditional fields and optional email/rating', () => {
    const res = validateFeedbackSubmission({
      category: 'BUG_REPORT',
      title: 'Pendulum mace hitbox offset',
      description: 'On Ashfall L021 the mace seemed slightly off-center while swinging.',
      world: 'ASHFALL',
      levelId: 'W1-021',
      actualBehavior: 'Hit occurred just outside visible spikes.',
      expectedBehavior: 'Hitbox should match blade pixels.',
      reproductionSteps: '1. Enter W1-021\n2. Jump toward p5',
      clientInfo: 'Desktop Chrome 130',
      email: 'player@example.com',
    });
    expect(res.ok).toBe(true);
    expect(res.data?.rating).toBeNull();
    expect(res.data?.actualBehavior).toContain('Hit occurred');
    expect(res.data?.email).toBe('player@example.com');
  });

  it('strips conditional bug fields for non-bug categories', () => {
    const res = validateFeedbackSubmission({
      category: 'FEATURE_REQUEST',
      rating: 5,
      title: 'Add ghost race timer',
      description: 'Would love to see a live split timer comparing my Echo run.',
      actualBehavior: 'Should be ignored on feature requests',
      reproductionSteps: 'Should also be ignored',
    });
    expect(res.ok).toBe(true);
    expect(res.data?.rating).toBe(5);
    expect(res.data?.actualBehavior).toBeNull();
    expect(res.data?.reproductionSteps).toBeNull();
  });

  it('rejects missing required fields, bad email, bad rating, and invalid world', () => {
    const res = validateFeedbackSubmission({
      category: 'NOPE',
      title: 'Hi',
      description: 'short',
      rating: 9,
      world: 'MARS',
      email: 'not-an-email',
    });
    expect(res.ok).toBe(false);
    expect(res.errors.category).toBeTruthy();
    expect(res.errors.title).toBeTruthy();
    expect(res.errors.description).toBeTruthy();
    expect(res.errors.rating).toBeTruthy();
    expect(res.errors.world).toBeTruthy();
    expect(res.errors.email).toBeTruthy();
  });

  it('sanitizes XSS tags/scripts and enforces max lengths cleanly', () => {
    const dirty = '<script>alert(1)</script><b>Crash</b> on level 5\x00!';
    expect(sanitizePlainText(dirty, 100)).toBe('Crash on level 5!');

    const longDesc = 'A'.repeat(FEEDBACK_LIMITS.descriptionMax + 500);
    const res = validateFeedbackSubmission({
      category: 'GENERAL',
      title: 'Long test',
      description: longDesc,
    });
    expect(res.ok).toBe(true);
    expect(res.data!.description.length).toBe(FEEDBACK_LIMITS.descriptionMax);
  });

  it('validates gameplay, level design, and guest submissions without optional fields', () => {
    const gameplay = validateFeedbackSubmission({
      category: 'GAMEPLAY',
      title: 'Dash feels awesome',
      description: 'The aerial dash momentum into wall jumps feels super tight.',
    });
    const lvlDesign = validateFeedbackSubmission({
      category: 'LEVEL_DESIGN',
      title: 'W4-100 timing window',
      description: 'The moving ferry under the laser in the final room is tight but fair.',
      world: 'ZERO_PULSE',
      levelId: 'W4-100',
    });
    expect(gameplay.ok).toBe(true);
    expect(lvlDesign.ok).toBe(true);
    expect(gameplay.data?.world).toBeNull();
    expect(gameplay.data?.email).toBeNull();
  });
});

describe('Feedback System — Security, IDs & Rate Limiting', () => {
  it('generates unique well-formed DL-FB reference IDs', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 50; i += 1) {
      const id = generateFeedbackId();
      expect(id).toMatch(/^DL-FB-[A-Z0-9]{8}$/);
      ids.add(id);
    }
    expect(ids.size).toBe(50);
  });

  it('hashes client IPs without storing raw addresses', () => {
    const h = hashClientIp('203.0.113.42');
    expect(h).toHaveLength(32);
    expect(h).not.toContain('203.0.113');
    expect(h).toBe(hashClientIp('203.0.113.42'));
    expect(h).not.toBe(hashClientIp('203.0.113.43'));
  });

  it('enforces developer allowlist and denies ordinary authenticated players', () => {
    const env = { adminUids: 'uid-admin-1', adminEmails: 'dev@deadloop.gg' };
    expect(isAuthorizedDeveloper({ uid: 'uid-admin-1', email: null, emailVerified: false, isAdminClaim: false }, env)).toBe(true);
    expect(isAuthorizedDeveloper({ uid: 'uid-other', email: 'dev@deadloop.gg', emailVerified: true, isAdminClaim: false }, env)).toBe(true);
    // Unverified matching email must NOT grant admin access.
    expect(isAuthorizedDeveloper({ uid: 'uid-other', email: 'dev@deadloop.gg', emailVerified: false, isAdminClaim: false }, env)).toBe(false);
    // Custom claim grants admin access.
    expect(isAuthorizedDeveloper({ uid: 'uid-claim', email: null, emailVerified: false, isAdminClaim: true }, env)).toBe(true);
    // Regular Google player is denied.
    expect(isAuthorizedDeveloper({ uid: 'uid-player-9', email: 'player@gmail.com', emailVerified: true, isAdminClaim: false }, env)).toBe(false);
  });

  it('rate-limits rapid duplicate submissions per IP hash', async () => {
    const ipHash = `test-bucket-${Date.now()}`;
    const t0 = 1_700_000_000_000;
    const first = await checkFeedbackRateLimit(ipHash, t0);
    expect(first.allowed).toBe(true);

    // Within 15s cooldown -> blocked
    const second = await checkFeedbackRateLimit(ipHash, t0 + 3_000);
    expect(second.allowed).toBe(false);
    expect(second.retryAfterSec).toBeGreaterThan(0);

    // After 20s -> allowed
    const third = await checkFeedbackRateLimit(ipHash, t0 + 20_000);
    expect(third.allowed).toBe(true);
  });
});

describe('Feedback System — Dashboard Metrics, Filtering & Pagination', () => {
  const sample: FeedbackDocument[] = [
    makeDoc({ feedbackId: 'DL-FB-00000001', category: 'BUG_REPORT', world: 'ASHFALL', status: 'NEW', rating: 2, title: 'Mace glitch', createdAt: '2026-12-20T10:00:00.000Z' }),
    makeDoc({ feedbackId: 'DL-FB-00000002', category: 'GAMEPLAY', world: 'IRONWOMB', status: 'REVIEWING', rating: 5, title: 'Great dash', createdAt: '2026-12-21T10:00:00.000Z' }),
    makeDoc({ feedbackId: 'DL-FB-00000003', category: 'LEVEL_DESIGN', world: 'GLITCHBONE', status: 'PLANNED', rating: 4, title: 'Phase timing', createdAt: '2026-12-22T10:00:00.000Z' }),
    makeDoc({ feedbackId: 'DL-FB-00000004', category: 'FEATURE_REQUEST', world: 'ZERO_PULSE', status: 'FIXED', rating: null, title: 'Boss replay', createdAt: '2026-12-23T10:00:00.000Z' }),
    makeDoc({ feedbackId: 'DL-FB-00000005', category: 'GENERAL', world: null, status: 'REJECTED', rating: 3, title: 'Change logo', createdAt: '2026-12-23T11:00:00.000Z' }),
  ];

  it('computes accurate metrics from actual documents only', () => {
    const stats = computeFeedbackStats(sample);
    expect(stats.total).toBe(5);
    expect(stats.byStatus).toEqual({ NEW: 1, REVIEWING: 1, PLANNED: 1, FIXED: 1, REJECTED: 1 });
    expect(stats.ratedCount).toBe(4);
    expect(stats.avgRating).toBe(3.5);
  });

  it('filters by category, world, rating, status, date range, and search query', () => {
    expect(filterFeedbackItems(sample, { category: 'BUG_REPORT' })).toHaveLength(1);
    expect(filterFeedbackItems(sample, { world: 'ZERO_PULSE' })).toHaveLength(1);
    expect(filterFeedbackItems(sample, { status: 'PLANNED' })).toHaveLength(1);
    expect(filterFeedbackItems(sample, { rating: 5 })).toHaveLength(1);
    expect(filterFeedbackItems(sample, { search: 'mace' })).toHaveLength(1);
    expect(filterFeedbackItems(sample, { dateFrom: '2026-12-22', dateTo: '2026-12-23' })).toHaveLength(3);
  });

  it('paginates deterministically without exceeding totalPages', () => {
    const p1 = paginateItems(sample, 1, 2);
    expect(p1.items).toHaveLength(2);
    expect(p1.totalPages).toBe(3);
    expect(p1.total).toBe(5);

    const pLast = paginateItems(sample, 99, 2);
    expect(pLast.page).toBe(3);
    expect(pLast.items).toHaveLength(1);
  });
});
