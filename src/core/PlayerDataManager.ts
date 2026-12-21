import { crazyGames } from '../platform/CrazyGamesIntegration';
import { createEmptySaveData, LevelRecord, sanitizeSaveData, SaveDataV3 } from './SaveData';

const SAVE_V3_KEY = 'deadloop_save_v3';
const LEGACY_SAVE_V2_KEY = 'deadloop_save_v2';

/**
 * High-level campaign & narrative data manager backed by CrazyGames Data Module
 * with graceful fallback to localStorage during local/Vercel previews.
 */
export class PlayerDataManager {
  private data: SaveDataV3;
  private dirty = false;

  constructor() {
    this.data = this.load();
  }

  get current(): SaveDataV3 {
    return this.data;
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

  save(): boolean {
    this.data.updatedAt = new Date().toISOString();
    const ok = crazyGames.writeData(SAVE_V3_KEY, JSON.stringify(this.data));
    if (ok) this.dirty = false;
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

    this.save();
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
    this.save();
    return true;
  }

  recordStoryWatched(characterId: string): boolean {
    if (this.data.watchedStories.includes(characterId)) return false;
    this.data.watchedStories.push(characterId);
    if (this.data.watchedStories.length >= 22) {
      this.unlockAchievement('all-voices');
    }
    this.save();
    return true;
  }

  recordBossDefeat(bossId: string): boolean {
    if (this.data.defeatedBosses.includes(bossId)) return false;
    this.data.defeatedBosses.push(bossId);
    this.save();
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
    this.save();
    return isNew;
  }

  resetAll(): void {
    this.data = createEmptySaveData();
    this.dirty = false;
    this.save();
  }
}

export const playerDataManager = new PlayerDataManager();
