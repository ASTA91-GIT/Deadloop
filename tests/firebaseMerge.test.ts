import { describe, expect, it } from 'vitest';
import { createEmptySaveData } from '../src/core/SaveData';
import { createDefaultSave } from '../src/core/SaveManager';
import {
  createUnifiedSnapshot,
  mergeSaveSnapshots,
  validateUnifiedSnapshot,
} from '../src/core/SaveMerge';
import { getFirebaseConfigStatus, isFirebaseConfigured } from '../src/platform/FirebaseConfig';
import { CrazyGamesIntegration } from '../src/platform/CrazyGamesIntegration';

describe('Firebase Unified Save Merge, Security Validation & Reset Safety', () => {
  it('validates snapshots strictly and rejects mismatched UIDs or malformed payloads', () => {
    expect(validateUnifiedSnapshot(null, 'uid-a')).toBeNull();
    expect(validateUnifiedSnapshot({ uid: 'uid-b', campaign: createEmptySaveData() }, 'uid-a')).toBeNull();
    expect(validateUnifiedSnapshot({ uid: 'uid-a' }, 'uid-a')).toBeNull();

    const valid = createUnifiedSnapshot('uid-a', createDefaultSave(), createEmptySaveData(), {
      email: 'player@example.com',
      updatedAtMs: 1000,
    });
    const checked = validateUnifiedSnapshot(valid, 'uid-a');
    expect(checked).not.toBeNull();
    expect(checked?.uid).toBe('uid-a');
    expect(checked?.schemaVersion).toBe(1);
    expect(checked?.email).toBe('player@example.com');
  });

  it('merges guest and cloud progress monotonically without losing clears or double-counting', () => {
    const localLegacy = createDefaultSave();
    localLegacy.stats.totalJumps = 40;
    localLegacy.achievements = ['first-jump'];
    localLegacy.settings.musicVolume = 0.2;

    const localCampaign = createEmptySaveData();
    localCampaign.levelRecords['world-01-l01'] = { completed: true, bestTimeSec: 6.4, deaths: 2, attempts: 3 };
    localCampaign.collectedShards = ['shard-w1-01'];
    localCampaign.totalDeaths = 5;
    localCampaign.totalPlaytimeSec = 120;

    const cloudLegacy = createDefaultSave();
    cloudLegacy.stats.totalJumps = 25;
    cloudLegacy.stats.totalWallJumps = 18;
    cloudLegacy.achievements = ['wall-runner'];
    cloudLegacy.settings.musicVolume = 0.8;

    const cloudCampaign = createEmptySaveData();
    cloudCampaign.levelRecords['world-01-l01'] = { completed: true, bestTimeSec: 5.1, deaths: 1, attempts: 2 };
    cloudCampaign.levelRecords['world-01-l02'] = { completed: true, bestTimeSec: 7.9, deaths: 4, attempts: 5 };
    cloudCampaign.collectedShards = ['shard-w1-02'];
    cloudCampaign.watchedStories = ['builtin-kai'];
    cloudCampaign.defeatedBosses = ['boss-warden'];
    cloudCampaign.totalDeaths = 9;
    cloudCampaign.totalPlaytimeSec = 260;

    const localSnap = createUnifiedSnapshot('uid-123', localLegacy, localCampaign, { updatedAtMs: 2000 });
    const cloudSnap = createUnifiedSnapshot('uid-123', cloudLegacy, cloudCampaign, { updatedAtMs: 5000 });

    const merged = mergeSaveSnapshots(localSnap, cloudSnap, 'uid-123');
    expect(merged.uid).toBe('uid-123');
    // Both cleared levels preserved, best time takes minimum non-zero.
    expect(merged.campaign.levelRecords['world-01-l01'].bestTimeSec).toBe(5.1);
    expect(merged.campaign.levelRecords['world-01-l02'].completed).toBe(true);
    // Shards, stories, bosses, achievements take union.
    expect(merged.campaign.collectedShards.sort()).toEqual(['shard-w1-01', 'shard-w1-02']);
    expect(merged.campaign.watchedStories).toEqual(['builtin-kai']);
    expect(merged.campaign.defeatedBosses).toEqual(['boss-warden']);
    expect(merged.legacy.achievements.sort()).toEqual(['first-jump', 'wall-runner']);
    // Monotonic max prevents double-counting on repeated syncs.
    expect(merged.campaign.totalDeaths).toBe(9);
    expect(merged.campaign.totalPlaytimeSec).toBe(260);
    expect(merged.legacy.stats.totalJumps).toBe(40);
    expect(merged.legacy.stats.totalWallJumps).toBe(18);
    // Newer timestamp wins subjective settings.
    expect(merged.legacy.settings.musicVolume).toBe(0.8);

    // Re-merging merged with itself is strictly idempotent.
    const secondMerge = mergeSaveSnapshots(merged, cloudSnap, 'uid-123');
    expect(secondMerge.campaign.totalDeaths).toBe(9);
    expect(secondMerge.campaign.totalPlaytimeSec).toBe(260);
    expect(secondMerge.legacy.stats.totalJumps).toBe(40);
  });

  it('prevents older cloud saves from resurrecting progress after an explicit reset', () => {
    const oldCloudCampaign = createEmptySaveData();
    oldCloudCampaign.levelRecords['world-01-l01'] = { completed: true, bestTimeSec: 4.5, deaths: 1, attempts: 1 };
    oldCloudCampaign.collectedShards = ['shard-w1-01', 'shard-w1-02'];
    oldCloudCampaign.totalDeaths = 40;
    const oldCloud = createUnifiedSnapshot('uid-123', createDefaultSave(), oldCloudCampaign, { updatedAtMs: 5000 });

    const resetLocalCampaign = createEmptySaveData();
    resetLocalCampaign.resetAtMs = 9000;
    const resetLocal = createUnifiedSnapshot('uid-123', createDefaultSave(), resetLocalCampaign, { updatedAtMs: 9000 });

    const merged = mergeSaveSnapshots(resetLocal, oldCloud, 'uid-123');
    expect(Object.keys(merged.campaign.levelRecords).length).toBe(0);
    expect(merged.campaign.collectedShards).toEqual([]);
    expect(merged.campaign.totalDeaths).toBe(0);
    expect(merged.resetAtMs).toBe(9000);
  });

  it('reports unconfigured Firebase honestly in headless/test environments without throwing', () => {
    expect(isFirebaseConfigured()).toBe(false);
    const status = getFirebaseConfigStatus();
    expect(status.configured).toBe(false);
    expect(status.projectId).toBe('deadloop-c4f5c');
  });

  it('distinguishes standalone CrazyGames SDK local mode from the live CrazyGames portal', async () => {
    const originalWindow = (globalThis as { window?: unknown }).window;
    try {
      // Simulate standalone Vercel where crazygames-sdk-v3.js loads in 'local' mode.
      (globalThis as { window?: unknown }).window = {
        CrazyGames: {
          SDK: {
            environment: 'local',
            init: async () => undefined,
          },
        },
      };
      const localCg = new CrazyGamesIntegration();
      await localCg.init();
      expect(localCg.isAvailable).toBe(true);
      expect(localCg.isPortalEnvironment).toBe(false);

      // Simulate live CrazyGames portal iframe.
      (globalThis as { window?: unknown }).window = {
        CrazyGames: {
          SDK: {
            environment: 'crazygames',
            init: async () => undefined,
          },
        },
      };
      const portalCg = new CrazyGamesIntegration();
      await portalCg.init();
      expect(portalCg.isPortalEnvironment).toBe(true);
    } finally {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });
});
