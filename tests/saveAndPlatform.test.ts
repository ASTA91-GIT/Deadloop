import { describe, expect, it, vi } from 'vitest';
import { createEmptySaveData, sanitizeSaveData } from '../src/core/SaveData';
import { CrazyGamesIntegration } from '../src/platform/CrazyGamesIntegration';

describe('SaveData & CrazyGamesIntegration (M7/M10)', () => {
  it('recovers cleanly from corrupted or partial save payloads', () => {
    const empty = createEmptySaveData();
    expect(empty.version).toBe(2);

    const fromNull = sanitizeSaveData(null);
    expect(fromNull.unlockedWorlds).toContain('world-01');
    expect(fromNull.lastLevelIndex).toBe(1);

    const fromPartial = sanitizeSaveData({
      displayName: '  SPEEDRUN_PRO  ',
      totalDeaths: -10,
      lastLevelIndex: 99,
      characterUsage: { male: 12.5, female: 'bad' },
    });
    expect(fromPartial.displayName).toBe('SPEEDRUN_PRO');
    expect(fromPartial.totalDeaths).toBe(0);
    expect(fromPartial.lastLevelIndex).toBe(10);
    expect(fromPartial.characterUsage.male).toBe(12.5);
    expect(fromPartial.characterUsage.female).toBe(0);
  });

  it('falls back safely outside CrazyGames portal without faking SDK availability', async () => {
    const cg = new CrazyGamesIntegration();
    const ok = await cg.init();
    expect(ok).toBe(false);
    expect(cg.isAvailable).toBe(false);

    const profile = await cg.getUserProfile();
    expect(profile.isAuthenticated).toBe(false);
    expect(profile.source).toBe('guest');

    const finished = vi.fn();
    expect(cg.requestAd('midgame', { onFinish: finished })).toBe(false);
    expect(finished).toHaveBeenCalledTimes(1);
  });
});
