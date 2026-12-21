import { ALL_CHARACTERS, DEFAULT_CHARACTER_ID } from '../characters/RosterCatalog';
import { crazyGames } from '../platform/CrazyGamesIntegration';
import { createEmptySaveData, LevelRecord, sanitizeSaveData, SaveDataV3 } from './SaveData';

const SAVE_V3_KEY = 'deadloop_save_v3';
const LEGACY_SAVE_V2_KEY = 'deadloop_save_v2';

/** Shards required per character unlock step (21 locked characters x 20 = 420 shards total). */
export const SHARDS_PER_CHARACTER = 20;

const LOCKED_CHARACTER_ORDER: ReadonlyArray<string> = ALL_CHARACTERS
  .filter((c) => c.id !== DEFAULT_CHARACTER_ID)
  .map((c) => c.id);

/**
 * High-level campaign & narrative data manager backed by CrazyGames Data Module
 * with graceful fallback to localStorage during local/Vercel previews.
 */
export class PlayerDataManager {
  private data: SaveDataV3;
  private dirty = false;
  private changeListener?: (immediate: boolean) => void;

  constructor() {
    this.data = this.load();
  }

  get current(): SaveDataV3 {
    return this.data;
  }

  setChangeListener(fn: (immediate: boolean) => void): void {
    this.changeListener = fn;
  }

  exportSnapshot(): SaveDataV3 {
    return JSON.parse(JSON.stringify(this.data)) as SaveDataV3;
  }

  applySnapshot(snapshot: SaveDataV3): void {
    this.data = sanitizeSaveData(snapshot);
    this.dirty = false;
    crazyGames.writeData(SAVE_V3_KEY, JSON.stringify(this.data));
  }

  load(): SaveDataV3 {
    try {
      const raw = crazyGames.readData(SAVE_V3_KEY) ?? crazyGames.readData(LEGACY_SAVE_V2_KEY);
      if (!raw) return createEmptySaveData();
      return sanitizeSaveData(JSON.parse(raw));
    } catch {
      return createEmptySaveData();
    }
  }

  save(immediate = false): boolean {
    this.data.updatedAt = new Date().toISOString();
    const ok = crazyGames.writeData(SAVE_V3_KEY, JSON.stringify(this.data));
    if (ok) this.dirty = false;
    this.changeListener?.(immediate);
    return ok;
  }

  flushIfDirty(): void {
    if (this.dirty) {
      this.save();
    }
  }

  getLevelRecord(levelId: string): LevelRecord {
    return (
      this.data.levelRecords[levelId] ?? {
        completed: false,
        bestTimeSec: 0,
        deaths: 0,
        attempts: 0,
      }
    );
  }

  getWorldCompletionPercent(worldId: string, totalLevels = 100): number {
    if (totalLevels <= 0) return 0;
    let cleared = 0;
    for (let i = 1; i <= totalLevels; i += 1) {
      const key = `${worldId}-l${String(i).padStart(2, '0')}`;
      if (this.data.levelRecords[key]?.completed) cleared += 1;
    }
    return Math.round((cleared / totalLevels) * 100);
  }

  /** Total shards earned across lore Memory Shards (20) + first-time level clears (up to 400) = 420 max. */
  getTotalShards(): number {
    let clearedCount = 0;
    const records = this.data.levelRecords;
    for (const key in records) {
      if (records[key]?.completed) clearedCount += 1;
    }
    return this.data.collectedShards.length + clearedCount;
  }

  /** Shard threshold to unlock a character (starter KAI costs 0; each other runner +20 shards). */
  getCharacterUnlockCost(characterId: string): number {
    if (characterId === DEFAULT_CHARACTER_ID) return 0;
    const idx = LOCKED_CHARACTER_ORDER.indexOf(characterId);
    if (idx < 0) return SHARDS_PER_CHARACTER;
    return (idx + 1) * SHARDS_PER_CHARACTER;
  }

  isCharacterUnlocked(characterId: string): boolean {
    return this.getTotalShards() >= this.getCharacterUnlockCost(characterId);
  }

  getUnlockedCharacterCount(): number {
    let count = 0;
    for (let i = 0; i < ALL_CHARACTERS.length; i += 1) {
      if (this.isCharacterUnlocked(ALL_CHARACTERS[i].id)) count += 1;
    }
    return count;
  }

  isWorldUnlocked(worldId: string): boolean {
    if (worldId === 'world-01') return true;
    return this.data.unlockedWorlds.includes(worldId);
  }

  /** Strict sequential progression: Level N unlocks ONLY after Level N - 1 is cleared. */
  isLevelUnlocked(worldId: string, levelIndex: number): boolean {
    if (!this.isWorldUnlocked(worldId)) return false;
    const idx = Math.max(1, Math.round(levelIndex));
    if (idx === 1) return true;
    const prevKey = `${worldId}-l${String(idx - 1).padStart(2, '0')}`;
    return Boolean(this.data.levelRecords[prevKey]?.completed);
  }

  getHighestUnlockedLevel(worldId: string, totalLevels = 100): number {
    if (!this.isWorldUnlocked(worldId)) return 1;
    let highest = 1;
    for (let i = 2; i <= totalLevels; i += 1) {
      if (this.isLevelUnlocked(worldId, i)) {
        highest = i;
      } else {
        break;
      }
    }
    return highest;
  }

  recordAttempt(levelId: string): void {
    const rec = this.getLevelRecord(levelId);
    rec.attempts += 1;
    this.data.levelRecords[levelId] = rec;
    this.data.totalAttempts += 1;
    this.dirty = true;
  }

  recordDeath(levelId: string): string[] {
    const rec = this.getLevelRecord(levelId);
    rec.deaths += 1;
    this.data.levelRecords[levelId] = rec;
    this.data.totalDeaths += 1;
    const unlocked: string[] = [];
    if (this.unlockAchievement('first-death')) unlocked.push('first-death');
    this.save();
    return unlocked;
  }

  recordEchoUsed(): string[] {
    this.data.totalEchoesUsed += 1;
    const unlocked: string[] = [];
    if (this.data.totalEchoesUsed >= 5 && this.unlockAchievement('echo-master')) {
      unlocked.push('echo-master');
    }
    this.dirty = true;
    return unlocked;
  }

  recordCharacterTick(characterId: 'male' | 'female', dtSec: number): void {
    this.data.characterUsage[characterId] += dtSec;
    this.data.totalPlaytimeSec += dtSec;
    this.dirty = true;
  }

  recordLevelComplete(
    levelId: string,
    worldId: string,
    timeSec: number,
    parTimeSec: number,
    deathsThisRun: number,
    nextWorldId?: string,
  ): { isNewBest: boolean; unlockedAchievements: string[] } {
    const rec = this.getLevelRecord(levelId);
    const isNewBest = !rec.completed || rec.bestTimeSec === 0 || timeSec < rec.bestTimeSec;
    rec.completed = true;
    if (isNewBest) {
      rec.bestTimeSec = Number(timeSec.toFixed(2));
    }
    this.data.levelRecords[levelId] = rec;

    const unlocked: string[] = [];
    if (this.unlockAchievement('first-completion')) unlocked.push('first-completion');
    if (deathsThisRun === 0 && this.unlockAchievement('no-death-run')) unlocked.push('no-death-run');
    if (timeSec <= parTimeSec && this.unlockAchievement('speed-demon')) unlocked.push('speed-demon');
    if (timeSec <= parTimeSec * 0.85 && this.unlockAchievement('perfect-timing')) unlocked.push('perfect-timing');

    if (this.getWorldCompletionPercent(worldId, 100) >= 100) {
      if (this.unlockAchievement('world-champion')) unlocked.push('world-champion');
      if (nextWorldId && !this.data.unlockedWorlds.includes(nextWorldId)) {
        this.data.unlockedWorlds.push(nextWorldId);
      }
    }

    if (worldId === 'world-04' && levelId.endsWith('l100')) {
      if (this.unlockAchievement('impossible-survivor')) unlocked.push('impossible-survivor');
    }

    this.save(true);
    return { isNewBest, unlockedAchievements: unlocked };
  }

  unlockAchievement(id: string): boolean {
    if (this.data.achievements.includes(id)) return false;
    this.data.achievements.push(id);
    return true;
  }

  recordShardCollected(shardId: string): boolean {
    if (this.data.collectedShards.includes(shardId)) return false;
    this.data.collectedShards.push(shardId);
    if (this.data.collectedShards.length >= 6) {
      this.unlockAchievement('memory-seeker');
    }
    this.save(true);
    return true;
  }

  recordStoryWatched(characterId: string): boolean {
    if (this.data.watchedStories.includes(characterId)) return false;
    this.data.watchedStories.push(characterId);
    if (this.data.watchedStories.length >= 22) {
      this.unlockAchievement('all-voices');
    }
    this.save(true);
    return true;
  }

  recordBossDefeat(bossId: string): boolean {
    if (this.data.defeatedBosses.includes(bossId)) return false;
    this.data.defeatedBosses.push(bossId);
    this.save(true);
    return true;
  }

  recordWorldIntroSeen(worldId: string): boolean {
    if (this.data.seenWorldIntros.includes(worldId)) return false;
    this.data.seenWorldIntros.push(worldId);
    this.dirty = true;
    return true;
  }

  recordEndingUnlocked(endingId: string): boolean {
    this.data.chosenEnding = endingId;
    const isNew = !this.data.unlockedEndings.includes(endingId);
    if (isNew) {
      this.data.unlockedEndings.push(endingId);
    }
    this.save(true);
    return isNew;
  }

  setCustomDisplayName(name: string): string {
    const clean = name.trim().slice(0, 18).toUpperCase();
    if (!clean) return this.data.displayName;
    this.data.displayName = clean;
    this.data.displayNameCustomized = true;
    this.save(true);
    return clean;
  }

  resetAll(): void {
    const keepPlayerId = this.data.playerId;
    const keepDisplayName = this.data.displayName;
    const keepCustomized = Boolean(this.data.displayNameCustomized);
    this.data = createEmptySaveData();
    this.data.playerId = keepPlayerId;
    if (keepCustomized) {
      this.data.displayName = keepDisplayName;
      this.data.displayNameCustomized = true;
    }
    this.data.resetAtMs = Date.now();
    this.dirty = false;
    this.save(true);
  }
}

export const playerDataManager = new PlayerDataManager();
