export interface MenuProgressSummary {
  lastLevelIndex?: number | null;
  totalDeaths?: number | null;
  levelRecords?: Record<string, { completed?: boolean; attempts?: number } | undefined> | null;
}

/**
 * Pure helper deciding whether the main menu hero CTA should display
 * `PLAY` (fresh player / 0% progress) or `CONTINUE` (existing progress).
 * Safe against missing, null, or malformed save data.
 */
export function hasExistingPlayerProgress(data?: MenuProgressSummary | null): boolean {
  if (!data || typeof data !== 'object') return false;
  if (typeof data.lastLevelIndex === 'number' && data.lastLevelIndex > 1) return true;
  if (typeof data.totalDeaths === 'number' && data.totalDeaths > 0) return true;
  const records = data.levelRecords;
  if (records && typeof records === 'object') {
    for (const key in records) {
      const rec = records[key];
      if (!rec || typeof rec !== 'object') continue;
      if (rec.completed === true || (typeof rec.attempts === 'number' && rec.attempts > 0)) {
        return true;
      }
    }
  }
  return false;
}

export function getPrimaryCtaState(data?: MenuProgressSummary | null): {
  label: string;
  isReturning: boolean;
} {
  const isReturning = hasExistingPlayerProgress(data);
  return {
    label: isReturning ? '▶   CONTINUE' : '▶   PLAY',
    isReturning,
  };
}
