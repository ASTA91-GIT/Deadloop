import { describe, expect, it } from 'vitest';
import { ALL_CHARACTERS, DEFAULT_CHARACTER_ID } from '../src/characters/RosterCatalog';
import { PlayerDataManager, SHARDS_PER_CHARACTER } from '../src/core/PlayerDataManager';

describe('Strict Level Progression & 20-Shard Character Unlocks', () => {
  it('starts with only World 1 L1 unlocked and prevents skipping ahead', () => {
    const mgr = new PlayerDataManager();
    mgr.resetAll();

    expect(mgr.isWorldUnlocked('world-01')).toBe(true);
    expect(mgr.isWorldUnlocked('world-02')).toBe(false);
    expect(mgr.isWorldUnlocked('world-03')).toBe(false);
    expect(mgr.isWorldUnlocked('world-04')).toBe(false);

    expect(mgr.isLevelUnlocked('world-01', 1)).toBe(true);
    expect(mgr.isLevelUnlocked('world-01', 2)).toBe(false);
    expect(mgr.getHighestUnlockedLevel('world-01')).toBe(1);

    // Clearing L1 unlocks ONLY L2 (not L3).
    mgr.recordLevelComplete('world-01-l01', 'world-01', 5, 8, 0, 'world-02');
    expect(mgr.isLevelUnlocked('world-01', 2)).toBe(true);
    expect(mgr.isLevelUnlocked('world-01', 3)).toBe(false);
    expect(mgr.getHighestUnlockedLevel('world-01')).toBe(2);
    expect(mgr.isWorldUnlocked('world-02')).toBe(false);
  });

  it('locks all 21 non-starter characters behind +20 shards each (max 420 shards)', () => {
    const mgr = new PlayerDataManager();
    mgr.resetAll();

    expect(SHARDS_PER_CHARACTER).toBe(20);
    expect(mgr.getTotalShards()).toBe(0);
    expect(mgr.getUnlockedCharacterCount()).toBe(1);
    expect(mgr.isCharacterUnlocked(DEFAULT_CHARACTER_ID)).toBe(true);

    const others = ALL_CHARACTERS.filter((c) => c.id !== DEFAULT_CHARACTER_ID);
    expect(others.length).toBe(21);
    for (let i = 0; i < others.length; i += 1) {
      expect(mgr.getCharacterUnlockCost(others[i].id)).toBe((i + 1) * 20);
      expect(mgr.isCharacterUnlocked(others[i].id)).toBe(false);
    }

    // Earn 20 shards (10 level clears + 10 lore shards) -> unlocks EXACTLY the 1st locked runner!
    for (let i = 1; i <= 10; i += 1) {
      mgr.recordLevelComplete(`world-01-l${String(i).padStart(2, '0')}`, 'world-01', 6, 8, 0);
      mgr.recordShardCollected(`shard-test-${i}`);
    }
    expect(mgr.getTotalShards()).toBe(20);
    expect(mgr.getUnlockedCharacterCount()).toBe(2);
    expect(mgr.isCharacterUnlocked(others[0].id)).toBe(true);
    expect(mgr.isCharacterUnlocked(others[1].id)).toBe(false);
  });
});
