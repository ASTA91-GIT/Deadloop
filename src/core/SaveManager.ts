import { getRosterSkinById, RosterSkinEntry } from '../characters/RosterCatalog';
import { BUILTIN_SKINS, SkinDefinition, SKIN_MAX_CUSTOM_COUNT } from '../characters/SkinFormat';
import { CharacterId } from './GameState';

export const SAVE_STORAGE_KEY = 'deadloop_save_v1';
export const SAVE_VERSION = 1;

export interface GameSettings {
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  particlesEnabled: boolean;
  screenShake: boolean;
  debugOverlayDefault: boolean;
}

export interface PlayerStats {
  totalJumps: number;
  totalWallJumps: number;
  totalResets: number;
  totalCompletions: number;
  totalPlaytimeSec: number;
  worldsCompleted: string[];
  bestTimesSec: Record<string, number>;
  skinsUploaded: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  color: string;
}

export const ACHIEVEMENTS: ReadonlyArray<AchievementDef> = [
  { id: 'first-jump', title: 'AIRBORNE', description: 'Perform your first jump.', color: '#3a86ff' },
  { id: 'wall-runner', title: 'WALL RUNNER', description: 'Chain 10 wall jumps.', color: '#ff6b4a' },
  { id: 'first-clear', title: 'SUMMIT REACHED', description: 'Reach the beacon flag in any world.', color: '#ffbe0b' },
  { id: 'speed-demon', title: 'SPEED DEMON', description: 'Reach a world beacon in under 10 seconds.', color: '#2ec4b6' },
  { id: 'world-master', title: 'FOUR SECTORS', description: 'Complete all 4 worlds.', color: '#ff4d6d' },
  { id: 'custom-stylist', title: 'STYLE LOOP', description: 'Upload a custom skin.', color: '#9bf6ff' },
  { id: 'persistent', title: 'TRY AGAIN', description: 'Reset a chamber 5 times.', color: '#ffd166' },
  { id: 'veteran', title: 'LOOP VETERAN', description: 'Accumulate 2 minutes of playtime.', color: '#38d9a9' },
];

export interface SaveDataV1 {
  version: 1;
  profile: {
    displayName: string;
    selectedCharacter: CharacterId;
    activeSkinId: string;
    lastWorldId: string;
    createdAt: string;
  };
  unlockedWorlds: string[];
  customSkins: SkinDefinition[];
  achievements: string[];
  stats: PlayerStats;
  settings: GameSettings;
}

export function createDefaultSave(): SaveDataV1 {
  return {
    version: 1,
    profile: {
      displayName: 'RUNNER_01',
      selectedCharacter: 'male',
      activeSkinId: BUILTIN_SKINS.male.id,
      lastWorldId: 'world-01',
      createdAt: new Date().toISOString(),
    },
    unlockedWorlds: ['world-01', 'world-02'],
    customSkins: [],
    achievements: [],
    stats: {
      totalJumps: 0,
      totalWallJumps: 0,
      totalResets: 0,
      totalCompletions: 0,
      totalPlaytimeSec: 0,
      worldsCompleted: [],
      bestTimesSec: {},
      skinsUploaded: 0,
    },
    settings: {
      sfxEnabled: true,
      sfxVolume: 0.55,
      particlesEnabled: true,
      screenShake: true,
      debugOverlayDefault: false,
    },
  };
}

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function mergeSave(parsed: unknown): SaveDataV1 {
  const def = createDefaultSave();
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return def;
  const p = parsed as Partial<SaveDataV1>;
  if (p.version !== SAVE_VERSION) return def;

  return {
    version: 1,
    profile: {
      displayName:
        typeof p.profile?.displayName === 'string' && p.profile.displayName.trim()
          ? p.profile.displayName.trim().slice(0, 18)
          : def.profile.displayName,
      selectedCharacter: p.profile?.selectedCharacter === 'female' ? 'female' : 'male',
      activeSkinId:
        typeof p.profile?.activeSkinId === 'string'
          ? p.profile.activeSkinId
          : def.profile.activeSkinId,
      lastWorldId:
        typeof p.profile?.lastWorldId === 'string'
          ? p.profile.lastWorldId
          : def.profile.lastWorldId,
      createdAt:
        typeof p.profile?.createdAt === 'string' ? p.profile.createdAt : def.profile.createdAt,
    },
    unlockedWorlds: Array.isArray(p.unlockedWorlds)
      ? Array.from(new Set(['world-01', 'world-02', ...p.unlockedWorlds.filter((w) => typeof w === 'string')]))
      : def.unlockedWorlds,
    customSkins: Array.isArray(p.customSkins)
      ? p.customSkins.slice(0, SKIN_MAX_CUSTOM_COUNT)
      : [],
    achievements: Array.isArray(p.achievements)
      ? Array.from(new Set(p.achievements.filter((a) => typeof a === 'string')))
      : [],
    stats: {
      totalJumps: Math.max(0, Number(p.stats?.totalJumps) || 0),
      totalWallJumps: Math.max(0, Number(p.stats?.totalWallJumps) || 0),
      totalResets: Math.max(0, Number(p.stats?.totalResets) || 0),
      totalCompletions: Math.max(0, Number(p.stats?.totalCompletions) || 0),
      totalPlaytimeSec: Math.max(0, Number(p.stats?.totalPlaytimeSec) || 0),
      worldsCompleted: Array.isArray(p.stats?.worldsCompleted)
        ? Array.from(new Set(p.stats.worldsCompleted.filter((w) => typeof w === 'string')))
        : [],
      bestTimesSec:
        p.stats?.bestTimesSec && typeof p.stats.bestTimesSec === 'object'
          ? { ...p.stats.bestTimesSec }
          : {},
      skinsUploaded: Math.max(0, Number(p.stats?.skinsUploaded) || 0),
    },
    settings: {
      sfxEnabled: typeof p.settings?.sfxEnabled === 'boolean' ? p.settings.sfxEnabled : def.settings.sfxEnabled,
      sfxVolume:
        typeof p.settings?.sfxVolume === 'number' && Number.isFinite(p.settings.sfxVolume)
          ? Math.max(0, Math.min(1, p.settings.sfxVolume))
          : def.settings.sfxVolume,
      particlesEnabled:
        typeof p.settings?.particlesEnabled === 'boolean'
          ? p.settings.particlesEnabled
          : def.settings.particlesEnabled,
      screenShake:
        typeof p.settings?.screenShake === 'boolean' ? p.settings.screenShake : def.settings.screenShake,
      debugOverlayDefault:
        typeof p.settings?.debugOverlayDefault === 'boolean'
          ? p.settings.debugOverlayDefault
          : def.settings.debugOverlayDefault,
    },
  };
}

class SaveManagerImpl {
  private data: SaveDataV1;

  constructor() {
    this.data = this.load();
  }

  get current(): SaveDataV1 {
    return this.data;
  }

  load(): SaveDataV1 {
    const storage = getStorage();
    if (!storage) return createDefaultSave();
    try {
      const raw = storage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return createDefaultSave();
      return mergeSave(JSON.parse(raw));
    } catch {
      return createDefaultSave();
    }
  }

  save(): { ok: boolean; error?: string } {
    const storage = getStorage();
    if (!storage) return { ok: true };
    try {
      storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(this.data));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Browser storage full. Delete an older PNG skin and try again.' };
    }
  }

  getActiveRosterSkin(): RosterSkinEntry | undefined {
    return getRosterSkinById(this.data.profile.activeSkinId);
  }

  getActiveSkinDisplayName(): string {
    const roster = this.getActiveRosterSkin();
    if (roster) return `${roster.name} — ${roster.tag}`;
    return this.getActiveSkin().name;
  }

  selectRosterSkin(rosterId: string): void {
    const entry = getRosterSkinById(rosterId);
    if (!entry) return;
    this.data.profile.selectedCharacter = entry.group;
    this.data.profile.activeSkinId = entry.id;
    this.save();
  }

  getActiveSkin(): SkinDefinition {
    const id = this.data.profile.activeSkinId;
    if (id === BUILTIN_SKINS.male.id) return BUILTIN_SKINS.male;
    if (id === BUILTIN_SKINS.female.id) return BUILTIN_SKINS.female;
    const found = this.data.customSkins.find((s) => s.id === id);
    if (found) return found;
    return this.data.profile.selectedCharacter === 'female'
      ? BUILTIN_SKINS.female
      : BUILTIN_SKINS.male;
  }

  selectBuiltinCharacter(charId: CharacterId): void {
    this.data.profile.selectedCharacter = charId;
    this.data.profile.activeSkinId = BUILTIN_SKINS[charId].id;
    this.save();
  }

  selectSkin(skinId: string): void {
    this.data.profile.activeSkinId = skinId;
    if (skinId === BUILTIN_SKINS.male.id) this.data.profile.selectedCharacter = 'male';
    if (skinId === BUILTIN_SKINS.female.id) this.data.profile.selectedCharacter = 'female';
    this.save();
  }

  addCustomSkin(skin: SkinDefinition): { ok: boolean; error?: string } {
    if (this.data.customSkins.length >= SKIN_MAX_CUSTOM_COUNT) {
      return { ok: false, error: `Maximum ${SKIN_MAX_CUSTOM_COUNT} custom skins stored. Remove one first.` };
    }
    this.data.customSkins.push(skin);
    this.data.profile.activeSkinId = skin.id;
    this.data.stats.skinsUploaded += 1;
    this.unlockAchievement('custom-stylist');
    const saved = this.save();
    if (!saved.ok) {
      this.data.customSkins.pop();
      this.data.profile.activeSkinId = BUILTIN_SKINS[this.data.profile.selectedCharacter].id;
      return saved;
    }
    return { ok: true };
  }

  removeCustomSkin(skinId: string): void {
    this.data.customSkins = this.data.customSkins.filter((s) => s.id !== skinId);
    if (this.data.profile.activeSkinId === skinId) {
      this.data.profile.activeSkinId = BUILTIN_SKINS[this.data.profile.selectedCharacter].id;
    }
    this.save();
  }

  unlockAchievement(id: string): boolean {
    if (this.data.achievements.includes(id)) return false;
    this.data.achievements.push(id);
    this.save();
    return true;
  }

  recordJump(): boolean {
    this.data.stats.totalJumps += 1;
    const unlocked = this.unlockAchievement('first-jump');
    if (this.data.stats.totalJumps % 5 === 0) this.save();
    return unlocked;
  }

  recordWallJump(): boolean {
    this.data.stats.totalWallJumps += 1;
    if (this.data.stats.totalWallJumps >= 10) {
      return this.unlockAchievement('wall-runner');
    }
    return false;
  }

  recordReset(): boolean {
    this.data.stats.totalResets += 1;
    if (this.data.stats.totalResets >= 5) {
      return this.unlockAchievement('persistent');
    }
    this.save();
    return false;
  }

  recordPlaytime(deltaSec: number): boolean {
    this.data.stats.totalPlaytimeSec += deltaSec;
    if (this.data.stats.totalPlaytimeSec >= 120) {
      return this.unlockAchievement('veteran');
    }
    return false;
  }

  recordWorldCompletion(worldId: string, timeSec: number, nextWorldId?: string): string[] {
    const unlocked: string[] = [];
    this.data.stats.totalCompletions += 1;

    if (!this.data.stats.worldsCompleted.includes(worldId)) {
      this.data.stats.worldsCompleted.push(worldId);
    }
    const prevBest = this.data.stats.bestTimesSec[worldId];
    if (prevBest === undefined || timeSec < prevBest) {
      this.data.stats.bestTimesSec[worldId] = Number(timeSec.toFixed(2));
    }
    if (nextWorldId && !this.data.unlockedWorlds.includes(nextWorldId)) {
      this.data.unlockedWorlds.push(nextWorldId);
    }

    if (this.unlockAchievement('first-clear')) unlocked.push('first-clear');
    if (timeSec < 10 && this.unlockAchievement('speed-demon')) unlocked.push('speed-demon');
    if (this.data.stats.worldsCompleted.length >= 4 && this.unlockAchievement('world-master')) {
      unlocked.push('world-master');
    }

    this.save();
    return unlocked;
  }

  resetAllProgress(): void {
    const keepSkins = this.data.customSkins;
    const keepSettings = this.data.settings;
    this.data = createDefaultSave();
    this.data.customSkins = keepSkins;
    this.data.settings = keepSettings;
    this.save();
  }
}

export const saveManager = new SaveManagerImpl();
