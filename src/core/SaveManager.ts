import {
  CharacterEntry,
  DEFAULT_CHARACTER_ID,
  getCharacterById,
} from '../characters/RosterCatalog';
import { CharacterId } from './GameState';
import {
  GraphicsPreset,
  isValidGraphicsPreset,
  notifyGraphicsChanged,
} from './GraphicsSettings';

export const SAVE_STORAGE_KEY = 'deadloop_save_v1';
export const SAVE_VERSION = 1;

export interface GameSettings {
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  particlesEnabled: boolean;
  screenShake: boolean;
  debugOverlayDefault: boolean;
  graphicsPreset: GraphicsPreset;
  showFpsCounter: boolean;
}

export interface PlayerStats {
  totalJumps: number;
  totalWallJumps: number;
  totalResets: number;
  totalCompletions: number;
  totalPlaytimeSec: number;
  worldsCompleted: string[];
  bestTimesSec: Record<string, number>;
  runnersTried: string[];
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
  { id: 'roster-scout', title: 'COLLECTOR', description: 'Try 3 different runners.', color: '#9bf6ff' },
  { id: 'persistent', title: 'TRY AGAIN', description: 'Reset a chamber 5 times.', color: '#ffd166' },
  { id: 'veteran', title: 'LOOP VETERAN', description: 'Accumulate 2 minutes of playtime.', color: '#38d9a9' },
];

export interface SaveDataV1 {
  version: 1;
  profile: {
    displayName: string;
    displayNameCustomized?: boolean;
    selectedCharacter: CharacterId;
    activeSkinId: string;
    lastWorldId: string;
    createdAt: string;
  };
  unlockedWorlds: string[];
  achievements: string[];
  stats: PlayerStats;
  settings: GameSettings;
}

export function createDefaultSave(): SaveDataV1 {
  return {
    version: 1,
    profile: {
      displayName: 'RUNNER_01',
      displayNameCustomized: false,
      selectedCharacter: 'male',
      activeSkinId: DEFAULT_CHARACTER_ID,
      lastWorldId: 'world-01',
      createdAt: new Date().toISOString(),
    },
    unlockedWorlds: ['world-01'],
    achievements: [],
    stats: {
      totalJumps: 0,
      totalWallJumps: 0,
      totalResets: 0,
      totalCompletions: 0,
      totalPlaytimeSec: 0,
      worldsCompleted: [],
      bestTimesSec: {},
      runnersTried: [DEFAULT_CHARACTER_ID],
    },
    settings: {
      sfxEnabled: true,
      sfxVolume: 0.55,
      musicEnabled: true,
      musicVolume: 0.35,
      particlesEnabled: true,
      screenShake: true,
      debugOverlayDefault: false,
      graphicsPreset: 'quality',
      showFpsCounter: false,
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

  const activeSkinId =
    typeof p.profile?.activeSkinId === 'string'
      ? getCharacterById(p.profile.activeSkinId).id
      : def.profile.activeSkinId;

  return {
    version: 1,
    profile: {
      displayName:
        typeof p.profile?.displayName === 'string' && p.profile.displayName.trim()
          ? p.profile.displayName.trim().slice(0, 18)
          : def.profile.displayName,
      displayNameCustomized: Boolean(p.profile?.displayNameCustomized),
      selectedCharacter: p.profile?.selectedCharacter === 'female' ? 'female' : 'male',
      activeSkinId,
      lastWorldId:
        typeof p.profile?.lastWorldId === 'string'
          ? p.profile.lastWorldId
          : def.profile.lastWorldId,
      createdAt:
        typeof p.profile?.createdAt === 'string' ? p.profile.createdAt : def.profile.createdAt,
    },
    unlockedWorlds: Array.isArray(p.unlockedWorlds)
      ? Array.from(new Set(['world-01', ...p.unlockedWorlds.filter((w) => typeof w === 'string')]))
      : def.unlockedWorlds,
    achievements: Array.isArray(p.achievements)
      ? Array.from(new Set(p.achievements.filter((a) => typeof a === 'string' && a !== 'custom-stylist')))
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
      runnersTried: Array.isArray(p.stats?.runnersTried)
        ? Array.from(new Set(p.stats.runnersTried.filter((id) => typeof id === 'string')))
        : [activeSkinId],
    },
    settings: {
      sfxEnabled: typeof p.settings?.sfxEnabled === 'boolean' ? p.settings.sfxEnabled : def.settings.sfxEnabled,
      sfxVolume:
        typeof p.settings?.sfxVolume === 'number' && Number.isFinite(p.settings.sfxVolume)
          ? Math.max(0, Math.min(1, p.settings.sfxVolume))
          : def.settings.sfxVolume,
      musicEnabled:
        typeof p.settings?.musicEnabled === 'boolean' ? p.settings.musicEnabled : def.settings.musicEnabled,
      musicVolume:
        typeof p.settings?.musicVolume === 'number' && Number.isFinite(p.settings.musicVolume)
          ? Math.max(0, Math.min(1, p.settings.musicVolume))
          : def.settings.musicVolume,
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
      graphicsPreset: isValidGraphicsPreset(p.settings?.graphicsPreset)
        ? p.settings.graphicsPreset
        : def.settings.graphicsPreset,
      showFpsCounter:
        typeof p.settings?.showFpsCounter === 'boolean'
          ? p.settings.showFpsCounter
          : def.settings.showFpsCounter,
    },
  };
}

class SaveManagerImpl {
  private data: SaveDataV1;
  private changeListener?: (immediate: boolean) => void;

  constructor() {
    this.data = this.load();
  }

  get current(): SaveDataV1 {
    return this.data;
  }

  setChangeListener(fn: (immediate: boolean) => void): void {
    this.changeListener = fn;
  }

  exportSnapshot(): SaveDataV1 {
    return JSON.parse(JSON.stringify(this.data)) as SaveDataV1;
  }

  applySnapshot(snapshot: SaveDataV1): void {
    this.data = mergeSave(snapshot);
    this.saveLocalOnly();
  }

  private saveLocalOnly(): { ok: boolean; error?: string } {
    const storage = getStorage();
    if (!storage) return { ok: true };
    try {
      storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(this.data));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Browser storage error.' };
    }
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

  save(immediate = false): { ok: boolean; error?: string } {
    const res = this.saveLocalOnly();
    this.changeListener?.(immediate);
    return res;
  }

  getActiveCharacter(): CharacterEntry {
    return getCharacterById(this.data.profile.activeSkinId);
  }

  getActiveSkinDisplayName(): string {
    const c = this.getActiveCharacter();
    return `${c.name} — ${c.tag}`;
  }

  selectCharacter(characterId: string): boolean {
    const entry = getCharacterById(characterId);
    this.data.profile.activeSkinId = entry.id;
    this.data.profile.selectedCharacter = entry.group;

    let unlocked = false;
    if (!this.data.stats.runnersTried.includes(entry.id)) {
      this.data.stats.runnersTried.push(entry.id);
      if (this.data.stats.runnersTried.length >= 3) {
        unlocked = this.unlockAchievement('roster-scout');
      }
    }
    this.save();
    return unlocked;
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

  setCustomDisplayName(name: string): string {
    const clean = name.trim().slice(0, 18).toUpperCase();
    if (!clean) return this.data.profile.displayName;
    this.data.profile.displayName = clean;
    this.data.profile.displayNameCustomized = true;
    this.save(true);
    return clean;
  }

  setGraphicsPreset(preset: GraphicsPreset): void {
    if (!isValidGraphicsPreset(preset)) return;
    this.data.settings.graphicsPreset = preset;
    this.save();
    notifyGraphicsChanged(preset, this.data.settings.showFpsCounter);
  }

  setShowFpsCounter(show: boolean): void {
    this.data.settings.showFpsCounter = Boolean(show);
    this.save();
    notifyGraphicsChanged(this.data.settings.graphicsPreset, this.data.settings.showFpsCounter);
  }

  resetAllProgress(): void {
    const keepSettings = this.data.settings;
    const keepDisplayName = this.data.profile.displayName;
    const keepCustomized = Boolean(this.data.profile.displayNameCustomized);
    this.data = createDefaultSave();
    this.data.settings = keepSettings;
    if (keepCustomized) {
      this.data.profile.displayName = keepDisplayName;
      this.data.profile.displayNameCustomized = true;
    }
    this.save(true);
  }
}

export const saveManager = new SaveManagerImpl();
