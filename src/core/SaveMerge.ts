import { createEmptySaveData, LevelRecord, sanitizeSaveData, SaveDataV3 } from './SaveData';
import { createDefaultSave, SaveDataV1 } from './SaveManager';

/**
 * Single unified cloud snapshot stored at Firestore `players/{uid}`.
 * Synchronizes BOTH `SaveManager` (v1 settings, legacy stats, runner profile)
 * AND `PlayerDataManager` (v3 campaign records, shards, stories, bosses, endings)
 * without removing or breaking either local manager.
 */
export interface UnifiedSaveSnapshot {
  schemaVersion: 1;
  uid: string;
  displayName: string;
  email: string | null;
  photoUrl: string | null;
  updatedAtMs: number;
  resetAtMs: number;
  legacy: SaveDataV1;
  campaign: SaveDataV3;
}

export function createUnifiedSnapshot(
  uid: string,
  legacy: SaveDataV1,
  campaign: SaveDataV3,
  meta?: { email?: string | null; photoUrl?: string | null; updatedAtMs?: number },
): UnifiedSaveSnapshot {
  const now = meta?.updatedAtMs ?? Date.now();
  return {
    schemaVersion: 1,
    uid,
    displayName: campaign.displayName || legacy.profile.displayName || 'RUNNER_01',
    email: meta?.email ?? null,
    photoUrl: meta?.photoUrl ?? null,
    updatedAtMs: Number.isFinite(now) ? Math.floor(now) : Date.now(),
    resetAtMs: Math.max(0, Math.floor(campaign.resetAtMs ?? 0)),
    legacy: sanitizeLegacy(legacy),
    campaign: sanitizeSaveData(campaign),
  };
}

function sanitizeLegacy(raw: unknown): SaveDataV1 {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const p = raw as Partial<SaveDataV1>;

  const bestTimesSec: Record<string, number> = {};
  if (p.stats?.bestTimesSec && typeof p.stats.bestTimesSec === 'object' && !Array.isArray(p.stats.bestTimesSec)) {
    for (const [k, v] of Object.entries(p.stats.bestTimesSec)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        bestTimesSec[k] = Number(v.toFixed(2));
      }
    }
  }

  const displayName =
    typeof p.profile?.displayName === 'string' && p.profile.displayName.trim()
      ? p.profile.displayName.trim().slice(0, 18)
      : base.profile.displayName;

  return {
    version: 1,
    profile: {
      displayName,
      displayNameCustomized: Boolean(p.profile?.displayNameCustomized),
      selectedCharacter: p.profile?.selectedCharacter === 'female' ? 'female' : 'male',
      activeSkinId:
        typeof p.profile?.activeSkinId === 'string' && p.profile.activeSkinId
          ? p.profile.activeSkinId
          : base.profile.activeSkinId,
      lastWorldId:
        typeof p.profile?.lastWorldId === 'string' && p.profile.lastWorldId
          ? p.profile.lastWorldId
          : base.profile.lastWorldId,
      createdAt:
        typeof p.profile?.createdAt === 'string' ? p.profile.createdAt : base.profile.createdAt,
    },
    unlockedWorlds: Array.isArray(p.unlockedWorlds)
      ? Array.from(new Set(['world-01', ...p.unlockedWorlds.filter((w): w is string => typeof w === 'string')]))
      : base.unlockedWorlds,
    achievements: Array.isArray(p.achievements)
      ? Array.from(new Set(p.achievements.filter((a): a is string => typeof a === 'string')))
      : [],
    stats: {
      totalJumps: Math.max(0, Number(p.stats?.totalJumps) || 0),
      totalWallJumps: Math.max(0, Number(p.stats?.totalWallJumps) || 0),
      totalResets: Math.max(0, Number(p.stats?.totalResets) || 0),
      totalCompletions: Math.max(0, Number(p.stats?.totalCompletions) || 0),
      totalPlaytimeSec: Math.max(0, Number(p.stats?.totalPlaytimeSec) || 0),
      worldsCompleted: Array.isArray(p.stats?.worldsCompleted)
        ? Array.from(new Set(p.stats.worldsCompleted.filter((w): w is string => typeof w === 'string')))
        : [],
      bestTimesSec,
      runnersTried: Array.isArray(p.stats?.runnersTried)
        ? Array.from(new Set(p.stats.runnersTried.filter((r): r is string => typeof r === 'string')))
        : base.stats.runnersTried,
    },
    settings: {
      sfxEnabled: typeof p.settings?.sfxEnabled === 'boolean' ? p.settings.sfxEnabled : base.settings.sfxEnabled,
      sfxVolume:
        typeof p.settings?.sfxVolume === 'number' && Number.isFinite(p.settings.sfxVolume)
          ? Math.max(0, Math.min(1, p.settings.sfxVolume))
          : base.settings.sfxVolume,
      musicEnabled:
        typeof p.settings?.musicEnabled === 'boolean' ? p.settings.musicEnabled : base.settings.musicEnabled,
      musicVolume:
        typeof p.settings?.musicVolume === 'number' && Number.isFinite(p.settings.musicVolume)
          ? Math.max(0, Math.min(1, p.settings.musicVolume))
          : base.settings.musicVolume,
      particlesEnabled:
        typeof p.settings?.particlesEnabled === 'boolean'
          ? p.settings.particlesEnabled
          : base.settings.particlesEnabled,
      screenShake:
        typeof p.settings?.screenShake === 'boolean' ? p.settings.screenShake : base.settings.screenShake,
      debugOverlayDefault:
        typeof p.settings?.debugOverlayDefault === 'boolean'
          ? p.settings.debugOverlayDefault
          : base.settings.debugOverlayDefault,
      graphicsPreset:
        p.settings?.graphicsPreset === 'balanced' || p.settings?.graphicsPreset === 'performance'
          ? p.settings.graphicsPreset
          : 'quality',
      showFpsCounter:
        typeof p.settings?.showFpsCounter === 'boolean'
          ? p.settings.showFpsCounter
          : base.settings.showFpsCounter,
    },
  };
}

/** Strict payload validator for untrusted / remote Firestore documents. */
export function validateUnifiedSnapshot(raw: unknown, expectedUid?: string): UnifiedSaveSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Partial<UnifiedSaveSnapshot>;
  if (typeof obj.uid !== 'string' || obj.uid.trim().length === 0) return null;
  if (expectedUid && obj.uid !== expectedUid) return null;
  if (!obj.campaign || typeof obj.campaign !== 'object') return null;

  const updatedAtMs =
    typeof obj.updatedAtMs === 'number' && Number.isFinite(obj.updatedAtMs) && obj.updatedAtMs >= 0
      ? Math.floor(obj.updatedAtMs)
      : 0;
  const resetAtMs =
    typeof obj.resetAtMs === 'number' && Number.isFinite(obj.resetAtMs) && obj.resetAtMs >= 0
      ? Math.floor(obj.resetAtMs)
      : 0;

  const campaign = sanitizeSaveData(obj.campaign);
  campaign.resetAtMs = Math.max(campaign.resetAtMs ?? 0, resetAtMs);

  return {
    schemaVersion: 1,
    uid: obj.uid.slice(0, 128),
    displayName:
      typeof obj.displayName === 'string' && obj.displayName.trim()
        ? obj.displayName.trim().slice(0, 24)
        : campaign.displayName,
    email: typeof obj.email === 'string' ? obj.email.slice(0, 160) : null,
    photoUrl: typeof obj.photoUrl === 'string' ? obj.photoUrl.slice(0, 512) : null,
    updatedAtMs,
    resetAtMs,
    legacy: sanitizeLegacy(obj.legacy),
    campaign,
  };
}

function unionStrings(a: readonly string[], b: readonly string[]): string[] {
  return Array.from(new Set([...a, ...b]));
}

function mergeLevelRecords(
  a: Record<string, LevelRecord>,
  b: Record<string, LevelRecord>,
): Record<string, LevelRecord> {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const merged: Record<string, LevelRecord> = {};
  for (const key of keys) {
    const ra = a[key];
    const rb = b[key];
    if (ra && !rb) {
      merged[key] = { ...ra };
      continue;
    }
    if (rb && !ra) {
      merged[key] = { ...rb };
      continue;
    }
    const completed = Boolean(ra.completed || rb.completed);
    const bestCandidates = [ra.bestTimeSec, rb.bestTimeSec].filter((t) => typeof t === 'number' && t > 0);
    const bestTimeSec = bestCandidates.length > 0 ? Math.min(...bestCandidates) : 0;
    merged[key] = {
      completed,
      bestTimeSec,
      deaths: Math.max(ra.deaths || 0, rb.deaths || 0),
      attempts: Math.max(ra.attempts || 0, rb.attempts || 0),
    };
  }
  return merged;
}

function mergeBestTimes(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const merged: Record<string, number> = {};
  for (const key of keys) {
    const va = a[key];
    const vb = b[key];
    const valid = [va, vb].filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0);
    if (valid.length > 0) merged[key] = Math.min(...valid);
  }
  return merged;
}

export function snapshotHasProgress(snap: UnifiedSaveSnapshot): boolean {
  const c = snap.campaign;
  if (Object.values(c.levelRecords).some((r) => r.completed)) return true;
  if (c.collectedShards.length > 0) return true;
  if (c.totalDeaths > 0 || c.totalAttempts > 0) return true;
  if (c.watchedStories.length > 0 || c.defeatedBosses.length > 0 || c.unlockedEndings.length > 0) return true;
  if (c.achievements.length > 0 || snap.legacy.achievements.length > 0) return true;
  if (snap.legacy.stats.totalCompletions > 0 || snap.legacy.stats.totalJumps > 0) return true;
  return false;
}

function resolveRunnerIdentity(
  local: UnifiedSaveSnapshot,
  cloud: UnifiedSaveSnapshot,
  preferLocal: boolean,
): { displayName: string; customized: boolean } {
  const localCustom = Boolean(local.campaign.displayNameCustomized || local.legacy.profile.displayNameCustomized);
  const cloudCustom = Boolean(cloud.campaign.displayNameCustomized || cloud.legacy.profile.displayNameCustomized);
  const localName = (local.campaign.displayName || local.legacy.profile.displayName || 'RUNNER_01').trim().slice(0, 18);
  const cloudName = (cloud.campaign.displayName || cloud.legacy.profile.displayName || 'RUNNER_01').trim().slice(0, 18);

  if (localCustom && !cloudCustom) return { displayName: localName, customized: true };
  if (cloudCustom && !localCustom) return { displayName: cloudName, customized: true };
  if (localCustom && cloudCustom) {
    return { displayName: preferLocal ? localName : cloudName, customized: true };
  }

  // Neither is customized: prefer a non-default name (e.g. initial Google displayName) over RUNNER_01.
  const localIsDefault = localName === 'RUNNER_01';
  const cloudIsDefault = cloudName === 'RUNNER_01';
  if (!cloudIsDefault && localIsDefault) return { displayName: cloudName, customized: false };
  if (!localIsDefault && cloudIsDefault) return { displayName: localName, customized: false };
  return { displayName: preferLocal ? localName : cloudName, customized: false };
}

/**
 * Conflict-safe deterministic merge between local guest/device snapshot and cloud snapshot:
 *  - If one side performed an explicit Reset Progress (`resetAtMs`) MORE RECENTLY than the
 *    other side's `updatedAtMs`, the reset side WINS so old cloud data is NOT resurrected!
 *  - Otherwise performs monotonic union/max/min-best merges so NO progress is ever lost
 *    and repeated syncs NEVER double-count deaths, attempts, or playtime.
 *  - Newer `updatedAtMs` wins for subjective preferences (settings, displayName, active skin).
 */
export function mergeSaveSnapshots(
  local: UnifiedSaveSnapshot,
  cloud: UnifiedSaveSnapshot,
  targetUid: string,
): UnifiedSaveSnapshot {
  // Explicit reset tombstone wins over older progress from the opposite side.
  if (local.resetAtMs > 0 && local.resetAtMs >= cloud.updatedAtMs) {
    return {
      ...local,
      uid: targetUid,
      campaign: { ...local.campaign, playerId: targetUid, resetAtMs: local.resetAtMs },
      updatedAtMs: Math.max(local.updatedAtMs, local.resetAtMs),
    };
  }
  if (cloud.resetAtMs > 0 && cloud.resetAtMs >= local.updatedAtMs) {
    return {
      ...cloud,
      uid: targetUid,
      campaign: { ...cloud.campaign, playerId: targetUid, resetAtMs: cloud.resetAtMs },
      updatedAtMs: Math.max(cloud.updatedAtMs, cloud.resetAtMs),
    };
  }

  const preferLocal = local.updatedAtMs >= cloud.updatedAtMs;
  const newer = preferLocal ? local : cloud;
  const identity = resolveRunnerIdentity(local, cloud, preferLocal);

  const mergedCampaign: SaveDataV3 = {
    ...createEmptySaveData(),
    ...newer.campaign,
    version: 3,
    playerId: targetUid,
    displayName: identity.displayName,
    displayNameCustomized: identity.customized,
    unlockedWorlds: unionStrings(['world-01'], unionStrings(local.campaign.unlockedWorlds, cloud.campaign.unlockedWorlds)),
    levelRecords: mergeLevelRecords(local.campaign.levelRecords, cloud.campaign.levelRecords),
    achievements: unionStrings(local.campaign.achievements, cloud.campaign.achievements),
    totalDeaths: Math.max(local.campaign.totalDeaths, cloud.campaign.totalDeaths),
    totalAttempts: Math.max(local.campaign.totalAttempts, cloud.campaign.totalAttempts),
    totalPlaytimeSec: Math.max(local.campaign.totalPlaytimeSec, cloud.campaign.totalPlaytimeSec),
    totalEchoesUsed: Math.max(local.campaign.totalEchoesUsed, cloud.campaign.totalEchoesUsed),
    characterUsage: {
      male: Math.max(local.campaign.characterUsage.male, cloud.campaign.characterUsage.male),
      female: Math.max(local.campaign.characterUsage.female, cloud.campaign.characterUsage.female),
    },
    collectedShards: unionStrings(local.campaign.collectedShards, cloud.campaign.collectedShards),
    watchedStories: unionStrings(local.campaign.watchedStories, cloud.campaign.watchedStories),
    defeatedBosses: unionStrings(local.campaign.defeatedBosses, cloud.campaign.defeatedBosses),
    unlockedEndings: unionStrings(local.campaign.unlockedEndings, cloud.campaign.unlockedEndings),
    seenWorldIntros: unionStrings(local.campaign.seenWorldIntros, cloud.campaign.seenWorldIntros),
    chosenEnding: newer.campaign.chosenEnding ?? local.campaign.chosenEnding ?? cloud.campaign.chosenEnding,
    resetAtMs: Math.max(local.resetAtMs, cloud.resetAtMs),
    updatedAt: new Date(Math.max(local.updatedAtMs, cloud.updatedAtMs, Date.now())).toISOString(),
  };

  const mergedLegacy: SaveDataV1 = {
    version: 1,
    profile: {
      ...newer.legacy.profile,
      displayName: identity.displayName,
      displayNameCustomized: identity.customized,
    },
    unlockedWorlds: unionStrings(['world-01'], unionStrings(local.legacy.unlockedWorlds, cloud.legacy.unlockedWorlds)),
    achievements: unionStrings(local.legacy.achievements, cloud.legacy.achievements),
    stats: {
      totalJumps: Math.max(local.legacy.stats.totalJumps, cloud.legacy.stats.totalJumps),
      totalWallJumps: Math.max(local.legacy.stats.totalWallJumps, cloud.legacy.stats.totalWallJumps),
      totalResets: Math.max(local.legacy.stats.totalResets, cloud.legacy.stats.totalResets),
      totalCompletions: Math.max(local.legacy.stats.totalCompletions, cloud.legacy.stats.totalCompletions),
      totalPlaytimeSec: Math.max(local.legacy.stats.totalPlaytimeSec, cloud.legacy.stats.totalPlaytimeSec),
      worldsCompleted: unionStrings(local.legacy.stats.worldsCompleted, cloud.legacy.stats.worldsCompleted),
      bestTimesSec: mergeBestTimes(local.legacy.stats.bestTimesSec, cloud.legacy.stats.bestTimesSec),
      runnersTried: unionStrings(local.legacy.stats.runnersTried, cloud.legacy.stats.runnersTried),
    },
    settings: { ...newer.legacy.settings },
  };

  return {
    schemaVersion: 1,
    uid: targetUid,
    displayName: identity.displayName,
    email: newer.email ?? cloud.email ?? local.email,
    photoUrl: newer.photoUrl ?? cloud.photoUrl ?? local.photoUrl,
    updatedAtMs: Math.max(local.updatedAtMs, cloud.updatedAtMs),
    resetAtMs: Math.max(local.resetAtMs, cloud.resetAtMs),
    legacy: mergedLegacy,
    campaign: mergedCampaign,
  };
}
