export const CURRENT_SAVE_VERSION = 2;

export interface LevelRecord {
  completed: boolean;
  bestTimeSec: number;
  deaths: number;
  attempts: number;
}

export interface SaveDataV2 {
  version: 2;
  playerId: string;
  displayName: string;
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
  updatedAt: string;
}

export function createEmptySaveData(): SaveDataV2 {
  return {
    version: CURRENT_SAVE_VERSION,
    playerId: 'guest',
    displayName: 'RUNNER_01',
    selectedCharacter: 'male',
    activeCharacterId: 'builtin-kai',
    unlockedWorlds: ['world-01', 'world-02'],
    lastWorldId: 'world-01',
    lastLevelIndex: 1,
    levelRecords: {},
    achievements: [],
    totalDeaths: 0,
    totalAttempts: 0,
    totalPlaytimeSec: 0,
    totalEchoesUsed: 0,
    characterUsage: { male: 0, female: 0 },
    updatedAt: new Date().toISOString(),
  };
}

/** Validates and migrates raw JSON save data safely without throwing on corruption. */
export function sanitizeSaveData(raw: unknown): SaveDataV2 {
  const base = createEmptySaveData();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Partial<SaveDataV2>;

  return {
    version: CURRENT_SAVE_VERSION,
    playerId: typeof obj.playerId === 'string' && obj.playerId ? obj.playerId.slice(0, 64) : base.playerId,
    displayName:
      typeof obj.displayName === 'string' && obj.displayName.trim()
        ? obj.displayName.trim().slice(0, 18)
        : base.displayName,
    selectedCharacter: obj.selectedCharacter === 'female' ? 'female' : 'male',
    activeCharacterId:
      typeof obj.activeCharacterId === 'string' && obj.activeCharacterId
        ? obj.activeCharacterId
        : base.activeCharacterId,
    unlockedWorlds: Array.isArray(obj.unlockedWorlds)
      ? Array.from(new Set(['world-01', 'world-02', ...obj.unlockedWorlds.filter((w) => typeof w === 'string')]))
      : base.unlockedWorlds,
    lastWorldId: typeof obj.lastWorldId === 'string' ? obj.lastWorldId : base.lastWorldId,
    lastLevelIndex:
      typeof obj.lastLevelIndex === 'number' && Number.isFinite(obj.lastLevelIndex)
        ? Math.max(1, Math.min(10, Math.round(obj.lastLevelIndex)))
        : 1,
    levelRecords:
      obj.levelRecords && typeof obj.levelRecords === 'object' && !Array.isArray(obj.levelRecords)
        ? { ...obj.levelRecords }
        : {},
    achievements: Array.isArray(obj.achievements)
      ? Array.from(new Set(obj.achievements.filter((a) => typeof a === 'string')))
      : [],
    totalDeaths: Math.max(0, Number(obj.totalDeaths) || 0),
    totalAttempts: Math.max(0, Number(obj.totalAttempts) || 0),
    totalPlaytimeSec: Math.max(0, Number(obj.totalPlaytimeSec) || 0),
    totalEchoesUsed: Math.max(0, Number(obj.totalEchoesUsed) || 0),
    characterUsage: {
      male: Math.max(0, Number(obj.characterUsage?.male) || 0),
      female: Math.max(0, Number(obj.characterUsage?.female) || 0),
    },
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : base.updatedAt,
  };
}
