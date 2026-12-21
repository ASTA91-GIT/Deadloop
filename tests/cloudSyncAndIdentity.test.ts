import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CloudSyncController } from '../src/core/CloudSyncController';
import { playerDataManager } from '../src/core/PlayerDataManager';
import { GUEST_PROFILE, PlayerProfile } from '../src/core/PlayerProfile';
import { createEmptySaveData } from '../src/core/SaveData';
import { createDefaultSave, saveManager } from '../src/core/SaveManager';
import { createUnifiedSnapshot, mergeSaveSnapshots, UnifiedSaveSnapshot } from '../src/core/SaveMerge';
import { firebaseAuth } from '../src/platform/FirebaseAuthService';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear() { map.clear(); },
    getItem(k: string) { return map.has(k) ? map.get(k)! : null; },
    key(i: number) { return Array.from(map.keys())[i] ?? null; },
    removeItem(k: string) { map.delete(k); },
    setItem(k: string, v: string) { map.set(k, v); },
  };
}

function googleProfile(uid: string, googleDisplayName?: string, email = 'runner@example.com'): PlayerProfile {
  return {
    id: uid,
    username: googleDisplayName ?? email.split('@')[0],
    googleDisplayName,
    email,
    isAuthenticated: true,
    source: 'firebase',
  };
}

function seedGuestProgress(levels: number, shards: string[], deaths: number): void {
  const campaign = createEmptySaveData();
  campaign.playerId = 'guest';
  campaign.displayName = 'RUNNER_01';
  campaign.displayNameCustomized = false;
  for (let i = 1; i <= levels; i += 1) {
    campaign.levelRecords[`world-01-l${String(i).padStart(2, '0')}`] = {
      completed: true,
      bestTimeSec: 5 + i,
      deaths: 2,
      attempts: 3,
    };
  }
  campaign.collectedShards = [...shards];
  campaign.totalDeaths = deaths;
  campaign.totalAttempts = deaths + levels;
  campaign.resetAtMs = 0;
  playerDataManager.applySnapshot(campaign);

  const legacy = createDefaultSave();
  legacy.profile.displayName = 'RUNNER_01';
  legacy.profile.displayNameCustomized = false;
  legacy.stats.totalCompletions = levels;
  saveManager.applySnapshot(legacy);
}

describe('CloudSyncController Safety, Mandatory Auth & Runner Identity', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  let storage: Storage;

  beforeEach(() => {
    storage = createMemoryStorage();
    (globalThis as { window?: unknown }).window = {
      localStorage: storage,
      sessionStorage: createMemoryStorage(),
    };
    saveManager.setChangeListener(() => {});
    playerDataManager.setChangeListener(() => {});
    seedGuestProgress(0, [], 0);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    (globalThis as { window?: unknown }).window = originalWindow;
  });

  it('deduplicates duplicate same-UID auth events and preserves guest progress (3/400, 5 shards, 21 deaths)', async () => {
    seedGuestProgress(3, ['s1', 's2', 's3', 's4', 's5'], 21);

    const cloudDb = new Map<string, UnifiedSaveSnapshot>();
    let releaseRead!: () => void;
    const readGate = new Promise<void>((resolve) => {
      releaseRead = resolve;
    });

    const loadSpy = vi.fn(async (uid: string) => {
      await readGate;
      return { ok: true, snapshot: cloudDb.get(uid) ?? null };
    });
    const writeSpy = vi.fn(async (uid: string, snap: UnifiedSaveSnapshot) => {
      cloudDb.set(uid, snap);
      return { ok: true };
    });

    const ctrl = new CloudSyncController({
      loadPlayerSnapshot: loadSpy,
      writePlayerSnapshot: writeSpy,
      isConfigured: () => true,
      isPortal: () => false,
    });

    const prof = googleProfile('uid-dup', 'Ram Player', 'ram@example.com');
    // Simulate onAuthStateChanged + handleRedirectOutcome firing concurrently for the SAME UID.
    const p1 = ctrl.onAuthChanged(prof);
    const p2 = ctrl.onAuthChanged(prof);
    releaseRead();
    await Promise.all([p1, p2]);

    // Must ONLY read & write ONCE, never trigger resetAll(), and keep all guest progress!
    expect(loadSpy).toHaveBeenCalledTimes(1);
    expect(writeSpy).toHaveBeenCalledTimes(1);
    const saved = cloudDb.get('uid-dup')!;
    expect(Object.values(saved.campaign.levelRecords).filter((r) => r.completed).length).toBe(3);
    expect(saved.campaign.collectedShards.length).toBe(5);
    expect(saved.campaign.totalDeaths).toBe(21);
    expect(saved.resetAtMs).toBe(0);
    expect(playerDataManager.current.totalDeaths).toBe(21);
    expect(ctrl.syncStatus).toBe('synced');
  });

  it('migrates guest progress safely into an existing cloud save without losing either side', async () => {
    seedGuestProgress(3, ['s1', 's2', 's3', 's4', 's5'], 21);

    const existingCloudCampaign = createEmptySaveData();
    existingCloudCampaign.playerId = 'uid-merge';
    existingCloudCampaign.levelRecords['world-01-l04'] = { completed: true, bestTimeSec: 9.2, deaths: 4, attempts: 5 };
    existingCloudCampaign.collectedShards = ['s6'];
    existingCloudCampaign.totalDeaths = 12;
    const existingCloud = createUnifiedSnapshot('uid-merge', createDefaultSave(), existingCloudCampaign, {
      updatedAtMs: 1000,
    });

    let written: UnifiedSaveSnapshot | null = null;
    const ctrl = new CloudSyncController({
      loadPlayerSnapshot: async () => ({ ok: true, snapshot: existingCloud }),
      writePlayerSnapshot: async (_uid, snap) => {
        written = snap;
        return { ok: true };
      },
      isConfigured: () => true,
      isPortal: () => false,
    });

    await ctrl.onAuthChanged(googleProfile('uid-merge', 'Nyx'));

    expect(written).not.toBeNull();
    expect(Object.keys(written!.campaign.levelRecords).sort()).toEqual([
      'world-01-l01',
      'world-01-l02',
      'world-01-l03',
      'world-01-l04',
    ]);
    expect(written!.campaign.collectedShards.sort()).toEqual(['s1', 's2', 's3', 's4', 's5', 's6']);
    expect(written!.campaign.totalDeaths).toBe(21);
    // Crash-safe guest backup written before overwrite.
    expect(storage.getItem('deadloop_guest_backup_v3')).not.toBeNull();
  });

  it('uploads full guest progress when cloud document is missing (never resets to 0)', async () => {
    seedGuestProgress(3, ['s1', 's2', 's3', 's4', 's5'], 21);
    let written: UnifiedSaveSnapshot | null = null;

    const ctrl = new CloudSyncController({
      loadPlayerSnapshot: async () => ({ ok: true, snapshot: null }),
      writePlayerSnapshot: async (_uid, snap) => {
        written = snap;
        return { ok: true };
      },
      isConfigured: () => true,
      isPortal: () => false,
    });

    await ctrl.onAuthChanged(googleProfile('uid-empty-cloud', 'Kairo'));

    expect(written).not.toBeNull();
    expect(Object.keys(written!.campaign.levelRecords).length).toBe(3);
    expect(written!.campaign.collectedShards.length).toBe(5);
    expect(written!.campaign.totalDeaths).toBe(21);
    expect(written!.resetAtMs).toBe(0);
  });

  it('isolates Account A and Account B and never writes an empty snapshot or tombstone for new Account B', async () => {
    // Sign in as Account A with rich progress.
    seedGuestProgress(4, ['s1', 's2'], 15);
    const cloudDb = new Map<string, UnifiedSaveSnapshot>();
    const writeSpy = vi.fn(async (uid: string, snap: UnifiedSaveSnapshot) => {
      cloudDb.set(uid, snap);
      return { ok: true };
    });

    const ctrl = new CloudSyncController({
      loadPlayerSnapshot: async (uid) => ({ ok: true, snapshot: cloudDb.get(uid) ?? null }),
      writePlayerSnapshot: writeSpy,
      isConfigured: () => true,
      isPortal: () => false,
    });

    await ctrl.onAuthChanged(googleProfile('uid-A', 'Alpha'));
    expect(cloudDb.has('uid-A')).toBe(true);
    expect(writeSpy).toHaveBeenCalledTimes(1);

    // Switch directly to brand-new Account B (no cloud doc yet).
    await ctrl.onAuthChanged(googleProfile('uid-B', 'Beta'));

    // Account B MUST NOT inherit Account A's levels/shards/deaths, MUST NOT stamp resetAtMs,
    // and MUST NOT write an empty snapshot to Firestore!
    expect(playerDataManager.current.playerId).toBe('uid-B');
    expect(Object.keys(playerDataManager.current.levelRecords).length).toBe(0);
    expect(playerDataManager.current.totalDeaths).toBe(0);
    expect(playerDataManager.current.resetAtMs).toBe(0);
    expect(playerDataManager.current.displayName).toBe('BETA');
    expect(cloudDb.has('uid-B')).toBe(false);
    expect(writeSpy).toHaveBeenCalledTimes(1);
    // Account A's cloud save stays completely intact!
    expect(cloudDb.get('uid-A')?.campaign.totalDeaths).toBe(15);
  });

  it('serializes concurrent syncWithCloud requests without overlapping cloud calls', async () => {
    seedGuestProgress(1, ['s1'], 3);
    let activeCount = 0;
    let maxConcurrent = 0;

    const ctrl = new CloudSyncController({
      loadPlayerSnapshot: async () => {
        activeCount += 1;
        maxConcurrent = Math.max(maxConcurrent, activeCount);
        await new Promise((r) => setTimeout(r, 15));
        activeCount -= 1;
        return { ok: true, snapshot: null };
      },
      writePlayerSnapshot: async () => ({ ok: true }),
      isConfigured: () => true,
      isPortal: () => false,
    });

    await ctrl.onAuthChanged(googleProfile('uid-serial', 'Vex'));
    const [r1, r2, r3] = await Promise.all([
      ctrl.syncWithCloud(true),
      ctrl.syncWithCloud(true),
      ctrl.syncWithCloud(true),
    ]);

    expect(r1 && r2 && r3).toBe(true);
    expect(maxConcurrent).toBe(1);
  });

  it('preserves local progress on authentication failure and network failure', async () => {
    seedGuestProgress(3, ['s1', 's2', 's3', 's4', 's5'], 21);

    const ctrl = new CloudSyncController({
      loadPlayerSnapshot: async () => ({ ok: false, snapshot: null, offline: true, error: 'Offline.' }),
      writePlayerSnapshot: async () => ({ ok: false, offline: true, error: 'Offline.' }),
      isConfigured: () => true,
      isPortal: () => false,
    });

    // Auth failure keeps guest progress intact.
    const authSpy = vi.spyOn(firebaseAuth, 'signInWithGoogle').mockResolvedValue({
      ok: false,
      error: 'Popup closed.',
    });
    const signRes = await ctrl.signInWithGoogle();
    expect(signRes.ok).toBe(false);
    expect(playerDataManager.current.totalDeaths).toBe(21);
    expect(playerDataManager.current.collectedShards.length).toBe(5);
    authSpy.mockRestore();

    // Network failure during sync keeps local progress intact.
    await ctrl.onAuthChanged(googleProfile('uid-offline', 'Ghost'));
    expect(ctrl.syncStatus).toBe('offline');
    expect(playerDataManager.current.totalDeaths).toBe(21);
    expect(playerDataManager.current.collectedShards.length).toBe(5);
  });

  it('enforces mandatory Google authentication for cloud saves while keeping guest local saves', async () => {
    seedGuestProgress(2, ['s1'], 7);
    const writeSpy = vi.fn(async () => ({ ok: true }));

    const ctrl = new CloudSyncController({
      loadPlayerSnapshot: async () => ({ ok: true, snapshot: null }),
      writePlayerSnapshot: writeSpy,
      isConfigured: () => true,
      isPortal: () => false,
    });

    expect(ctrl.currentProfile).toEqual(GUEST_PROFILE);
    expect(ctrl.hasCloudSyncAccess).toBe(false);
    const syncOk = await ctrl.syncWithCloud(true);
    const flushOk = await ctrl.flushNow();

    expect(syncOk).toBe(false);
    expect(flushOk).toBe(false);
    expect(writeSpy).not.toHaveBeenCalled();
    expect(ctrl.errorMessage).toContain('Sign in with Google');
    // Local progress remains intact.
    expect(playerDataManager.current.totalDeaths).toBe(7);
  });

  it('assigns Google displayName on first login when Runner Name is default RUNNER_01', async () => {
    seedGuestProgress(0, [], 0);
    const ctrl = new CloudSyncController({
      loadPlayerSnapshot: async () => ({ ok: true, snapshot: null }),
      writePlayerSnapshot: async () => ({ ok: true }),
      isConfigured: () => true,
      isPortal: () => false,
    });

    await ctrl.onAuthChanged(googleProfile('uid-name-1', 'Nova Star', 'nova@gmail.com'));
    expect(saveManager.current.profile.displayName).toBe('NOVA STAR');
    expect(playerDataManager.current.displayName).toBe('NOVA STAR');
    expect(saveManager.current.profile.displayNameCustomized).toBe(false);
  });

  it('never overwrites a manually customized Runner Name on future Google logins or syncs', async () => {
    seedGuestProgress(1, ['s1'], 2);
    saveManager.setCustomDisplayName('IRON_PHANTOM');
    playerDataManager.setCustomDisplayName('IRON_PHANTOM');

    let written: UnifiedSaveSnapshot | null = null;
    const ctrl = new CloudSyncController({
      loadPlayerSnapshot: async () => ({ ok: true, snapshot: null }),
      writePlayerSnapshot: async (_uid, snap) => {
        written = snap;
        return { ok: true };
      },
      isConfigured: () => true,
      isPortal: () => false,
    });

    await ctrl.onAuthChanged(googleProfile('uid-custom', 'Different Google Name'));
    expect(saveManager.current.profile.displayName).toBe('IRON_PHANTOM');
    expect(playerDataManager.current.displayName).toBe('IRON_PHANTOM');
    expect(written!.displayName).toBe('IRON_PHANTOM');
    expect(written!.campaign.displayNameCustomized).toBe(true);
  });

  it('retains RUNNER_01 when Google displayName is missing or empty', async () => {
    seedGuestProgress(0, [], 0);
    const ctrl = new CloudSyncController({
      loadPlayerSnapshot: async () => ({ ok: true, snapshot: null }),
      writePlayerSnapshot: async () => ({ ok: true }),
      isConfigured: () => true,
      isPortal: () => false,
    });

    await ctrl.onAuthChanged(googleProfile('uid-no-name', undefined, 'hidden@gmail.com'));
    expect(saveManager.current.profile.displayName).toBe('RUNNER_01');
    expect(playerDataManager.current.displayName).toBe('RUNNER_01');
  });

  it('restores customized Runner Name across devices even if another device is newer but uncustomized', () => {
    const deviceACampaign = createEmptySaveData();
    deviceACampaign.displayName = 'CYBER_ACE';
    deviceACampaign.displayNameCustomized = true;
    const deviceALegacy = createDefaultSave();
    deviceALegacy.profile.displayName = 'CYBER_ACE';
    deviceALegacy.profile.displayNameCustomized = true;
    const cloudSnap = createUnifiedSnapshot('uid-xdev', deviceALegacy, deviceACampaign, {
      updatedAtMs: 1000,
    });

    const deviceBCampaign = createEmptySaveData();
    deviceBCampaign.displayName = 'RUNNER_01';
    deviceBCampaign.displayNameCustomized = false;
    const deviceBLegacy = createDefaultSave();
    deviceBLegacy.profile.displayName = 'RUNNER_01';
    deviceBLegacy.profile.displayNameCustomized = false;
    const localSnap = createUnifiedSnapshot('uid-xdev', deviceBLegacy, deviceBCampaign, {
      updatedAtMs: 9000,
    });

    const merged = mergeSaveSnapshots(localSnap, cloudSnap, 'uid-xdev');
    expect(merged.displayName).toBe('CYBER_ACE');
    expect(merged.campaign.displayName).toBe('CYBER_ACE');
    expect(merged.campaign.displayNameCustomized).toBe(true);
    expect(merged.legacy.profile.displayName).toBe('CYBER_ACE');
  });

  it('ignores stale in-flight cloud read responses after sign-out', async () => {
    seedGuestProgress(0, [], 0);

    let markReadStarted!: () => void;
    const readStarted = new Promise<void>((resolve) => {
      markReadStarted = resolve;
    });
    let resolveStaleRead!: (v: { ok: boolean; snapshot: UnifiedSaveSnapshot | null }) => void;
    const staleCloudCampaign = createEmptySaveData();
    staleCloudCampaign.playerId = 'uid-stale';
    staleCloudCampaign.totalDeaths = 999;
    const staleSnap = createUnifiedSnapshot('uid-stale', createDefaultSave(), staleCloudCampaign, {
      updatedAtMs: 5000,
    });

    const ctrl = new CloudSyncController({
      loadPlayerSnapshot: () =>
        new Promise((resolve) => {
          resolveStaleRead = resolve;
          markReadStarted();
        }),
      writePlayerSnapshot: async () => ({ ok: true }),
      isConfigured: () => true,
      isPortal: () => false,
    });

    const pSync = ctrl.onAuthChanged(googleProfile('uid-stale', 'Stale'));
    await readStarted;
    // Sign out while Firestore read is genuinely in flight.
    await ctrl.onAuthChanged(GUEST_PROFILE);
    resolveStaleRead({ ok: true, snapshot: staleSnap });
    await pSync;

    // Stale read MUST NOT overwrite state after sign-out!
    expect(playerDataManager.current.totalDeaths).toBe(0);
    expect(ctrl.currentProfile).toEqual(GUEST_PROFILE);
    expect(ctrl.syncStatus).toBe('guest');
  });
});
