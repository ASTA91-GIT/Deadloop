import { describe, expect, it, vi } from 'vitest';
import { createEmptySaveData, sanitizeSaveData } from '../src/core/SaveData';
import { CrazyGamesIntegration } from '../src/platform/CrazyGamesIntegration';

describe('SaveData & CrazyGamesIntegration (M7/M10)', () => {
  it('recovers cleanly from corrupted or partial save payloads', () => {
    const empty = createEmptySaveData();
    expect(empty.version).toBe(3);

    const fromNull = sanitizeSaveData(null);
    expect(fromNull.unlockedWorlds).toContain('world-01');
    expect(fromNull.lastLevelIndex).toBe(1);
    expect(fromNull.collectedShards).toEqual([]);
    expect(fromNull.watchedStories).toEqual([]);
    expect(fromNull.defeatedBosses).toEqual([]);
    expect(fromNull.unlockedEndings).toEqual([]);

    // Legacy v2 payload migrates safely to v3 without losing stats or progress.
    const fromPartial = sanitizeSaveData({
      version: 2,
      displayName: '  SPEEDRUN_PRO  ',
      totalDeaths: -10,
      lastLevelIndex: 99,
      totalEchoesUsed: 7,
      characterUsage: { male: 12.5, female: 'bad' },
    });
    expect(fromPartial.version).toBe(3);
    expect(fromPartial.displayName).toBe('SPEEDRUN_PRO');
    expect(fromPartial.totalDeaths).toBe(0);
    expect(fromPartial.lastLevelIndex).toBe(99);
    expect(fromPartial.totalEchoesUsed).toBe(7);
    expect(fromPartial.characterUsage.male).toBe(12.5);
    expect(fromPartial.characterUsage.female).toBe(0);
    expect(fromPartial.collectedShards).toEqual([]);
    expect(fromPartial.chosenEnding).toBeNull();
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
