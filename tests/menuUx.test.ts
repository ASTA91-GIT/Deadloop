import { describe, expect, it } from 'vitest';
import { getPrimaryCtaState, hasExistingPlayerProgress } from '../src/core/MenuState';

describe('MenuScene PLAY / CONTINUE state', () => {
  it('shows PLAY for fresh guests and safely handles null/undefined/partial data', () => {
    expect(hasExistingPlayerProgress(null)).toBe(false);
    expect(hasExistingPlayerProgress(undefined)).toBe(false);
    expect(hasExistingPlayerProgress({})).toBe(false);
    expect(
      hasExistingPlayerProgress({
        lastLevelIndex: 1,
        totalDeaths: 0,
        levelRecords: {},
      }),
    ).toBe(false);
    expect(getPrimaryCtaState(null)).toEqual({ label: '▶   PLAY', isReturning: false });
  });

  it('shows CONTINUE when any completed level, attempt, death, or level > 1 exists', () => {
    expect(getPrimaryCtaState({ lastLevelIndex: 2 })).toEqual({
      label: '▶   CONTINUE',
      isReturning: true,
    });
    expect(hasExistingPlayerProgress({ totalDeaths: 1 })).toBe(true);
    expect(
      hasExistingPlayerProgress({
        levelRecords: { 'world-01-l01': { completed: true, attempts: 1 } },
      }),
    ).toBe(true);
    expect(
      hasExistingPlayerProgress({
        levelRecords: { 'world-01-l01': { completed: false, attempts: 3 } },
      }),
    ).toBe(true);
  });

  it('treats malformed records gracefully without throwing', () => {
    expect(
      hasExistingPlayerProgress({
        levelRecords: { bad: undefined, ok: { completed: false, attempts: 0 } },
      }),
    ).toBe(false);
  });
});
