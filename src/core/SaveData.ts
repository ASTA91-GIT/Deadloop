export const CURRENT_SAVE_VERSION = 3;

export interface LevelRecord {
  completed: boolean;
  bestTimeSec: number;
  deaths: number;
  attempts: number;
}

export interface SaveDataV3 {
  version: 3;
  playerId: string;
  displayName: string;
  displayNameCustomized?: boolean;
  selectedCharacter: 'male' | 'female';
  activeCharacterId: string;
  unlockedWorlds: string[];
  lastWorldId: string;
  lastLevelIndex: number;
  levelRecords: Record<string, LevelRecord>;
  achievements: string[];
  totalDeaths: number;
  totalAttempts: number;
  totalPlaytimeSec: number;
  totalEchoesUsed: number;
  characterUsage: Record<'male' | 'female', number>;
  // ---- Narrative Progression (added cleanly in v3 migration) ----
  collectedShards: string[];
  watchedStories: string[];
  defeatedBosses: string[];
  unlockedEndings: string[];
  chosenEnding: string | null;
  seenWorldIntros: string[];
  resetAtMs?: number;
  updatedAt: string;
}

/** Backwards-compatible alias for existing imports. */
export type SaveDataV2 = SaveDataV3;

export function createEmptySaveData(): SaveDataV3 {
  return {
    version: CURRENT_SAVE_VERSION,
    playerId: 'guest',
    displayName: 'RUNNER_01',
    displayNameCustomized: false,
    selectedCharacter: 'male',
    activeCharacterId: 'builtin-kai',
    unlockedWorlds: ['world-01'],
    lastWorldId: 'world-01',
    lastLevelIndex: 1,
    levelRecords: {},
    achievements: [],
    totalDeaths: 0,
    totalAttempts: 0,
    totalPlaytimeSec: 0,
    totalEchoesUsed: 0,
    characterUsage: { male: 0, female: 0 },
    collectedShards: [],
    watchedStories: [],
    defeatedBosses: [],
    unlockedEndings: [],
    chosenEnding: null,
    seenWorldIntros: [],
    resetAtMs: 0,
    updatedAt: new Date().toISOString(),
  };
}

function cleanStringList(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return Array.from(new Set(input.filter((item): item is string => typeof item === 'string' && item.length > 0)));
}

/** Validates and migrates raw JSON save data (v1/v2/v3) safely without throwing on corruption. */
export function sanitizeSaveData(raw: unknown): SaveDataV3 {
  const base = createEmptySaveData();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Partial<SaveDataV3>;

  return {
    version: CURRENT_SAVE_VERSION,
    playerId: typeof obj.playerId === 'string' && obj.playerId ? obj.playerId.slice(0, 64) : base.playerId,
    displayName:
      typeof obj.displayName === 'string' && obj.displayName.trim()
        ? obj.displayName.trim().slice(0, 18)
        : base.displayName,
    displayNameCustomized: Boolean(obj.displayNameCustomized),
    selectedCharacter: obj.selectedCharacter === 'female' ? 'female' : 'male',
    activeCharacterId:
      typeof obj.activeCharacterId === 'string' && obj.activeCharacterId
        ? obj.activeCharacterId
        : base.activeCharacterId,
    unlockedWorlds: Array.isArray(obj.unlockedWorlds)
      ? Array.from(new Set(['world-01', ...obj.unlockedWorlds.filter((w) => typeof w === 'string')]))
      : base.unlockedWorlds,
    lastWorldId: typeof obj.lastWorldId === 'string' ? obj.lastWorldId : base.lastWorldId,
    lastLevelIndex:
      typeof obj.lastLevelIndex === 'number' && Number.isFinite(obj.lastLevelIndex)
        ? Math.max(1, Math.min(100, Math.round(obj.lastLevelIndex)))
        : 1,
    levelRecords:
      obj.levelRecords && typeof obj.levelRecords === 'object' && !Array.isArray(obj.levelRecords)
        ? { ...obj.levelRecords }
        : {},
    achievements: cleanStringList(obj.achievements),
    totalDeaths: Math.max(0, Number(obj.totalDeaths) || 0),
    totalAttempts: Math.max(0, Number(obj.totalAttempts) || 0),
    totalPlaytimeSec: Math.max(0, Number(obj.totalPlaytimeSec) || 0),
    totalEchoesUsed: Math.max(0, Number(obj.totalEchoesUsed) || 0),
    characterUsage: {
      male: Math.max(0, Number(obj.characterUsage?.male) || 0),
      female: Math.max(0, Number(obj.characterUsage?.female) || 0),
    },
    collectedShards: cleanStringList(obj.collectedShards),
    watchedStories: cleanStringList(obj.watchedStories),
    defeatedBosses: cleanStringList(obj.defeatedBosses),
    unlockedEndings: cleanStringList(obj.unlockedEndings),
    chosenEnding: typeof obj.chosenEnding === 'string' ? obj.chosenEnding : null,
    seenWorldIntros: cleanStringList(obj.seenWorldIntros),
    resetAtMs:
      typeof obj.resetAtMs === 'number' && Number.isFinite(obj.resetAtMs) && obj.resetAtMs >= 0
        ? Math.floor(obj.resetAtMs)
        : 0,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt,
  };
}
