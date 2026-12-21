import { describe, expect, it } from 'vitest';
import { CHARACTER_STORIES, getCharacterStory } from '../src/characters/CharacterStories';
import { ALL_CHARACTERS } from '../src/characters/RosterCatalog';
import { CHARACTER_PROFILES, getCharacterProfile } from '../src/narrative/CharacterProfiles';
import {
  canUnlockEndingC,
  CENTRAL_STORY,
  ECHO_STORY_LINES,
  ENDINGS,
  getShardsForLevel,
  MEMORY_SHARDS,
  POST_CREDITS_SCENE,
  WORLD_NARRATIVES,
} from '../src/narrative/StoryLore';

describe('DEADLOOP Complete Narrative & Lore', () => {
  it('defines central story, 4 worlds with bosses, 3 endings, and post-credits scene', () => {
    expect(CENTRAL_STORY.year).toBe(2097);
    expect(CENTRAL_STORY.revelations.length).toBeGreaterThanOrEqual(5);
    expect(WORLD_NARRATIVES.length).toBe(4);
    expect(WORLD_NARRATIVES.map((w) => w.boss.name)).toEqual([
      'THE WARDEN',
      'THE FORGE',
      'THE PARADOX',
      'THE ARCHITECT',
    ]);
    expect(ENDINGS.length).toBe(3);
    expect(POST_CREDITS_SCENE.length).toBeGreaterThanOrEqual(2);
    expect(ECHO_STORY_LINES.length).toBeGreaterThanOrEqual(4);
  });

  it('gives all 22 characters complete dossiers and >= 2 valid relationship links', () => {
    const validIds = new Set(ALL_CHARACTERS.map((c) => c.id));
    expect(CHARACTER_PROFILES.length).toBe(22);

    for (const ch of ALL_CHARACTERS) {
      const p = getCharacterProfile(ch.id);
      expect(p.characterId).toBe(ch.id);
      expect(p.personalHistory.length).toBeGreaterThan(10);
      expect(p.reasonForLoop.length).toBeGreaterThan(10);
      expect(p.mysteryConnection.length).toBeGreaterThan(10);
      expect(p.personalConflict.length).toBeGreaterThan(10);
      expect(p.hiddenTruth.length).toBeGreaterThan(10);
      expect(p.finaleRole.length).toBeGreaterThan(10);
      expect(p.relationships.length).toBeGreaterThanOrEqual(2);

      for (const rel of p.relationships) {
        expect(validIds.has(rel.targetId)).toBe(true);
        expect(rel.targetId).not.toBe(ch.id);
        expect(rel.note.length).toBeGreaterThan(8);
      }
    }
  });

  it('ensures all 22 four-act stories include structured acts, dialogue, and camera moods', () => {
    expect(CHARACTER_STORIES.length).toBe(22);
    for (const ch of ALL_CHARACTERS) {
      const st = getCharacterStory(ch.id);
      expect(st.beats.length).toBe(4);
      expect(st.beats[0].label).toContain('BEFORE THE COLLAPSE');
      expect(st.beats[1].label).toContain('FIRST COLLAPSE');
      expect(st.beats[2].label).toContain('LOST TIMELINES');
      expect(st.beats[3].label).toContain('FINAL DECISION');

      for (const beat of st.beats) {
        expect(beat.dialogueSpeaker.length).toBeGreaterThan(1);
        expect(beat.dialogueLine.length).toBeGreaterThan(8);
        expect(['wide', 'push', 'pan', 'shake']).toContain(beat.cameraMood);
      }
    }
  });

  it('validates all 20 Memory Shards across the 4 worlds and Ending C unlock rules', () => {
    expect(MEMORY_SHARDS.length).toBe(20);
    const ids = new Set(MEMORY_SHARDS.map((s) => s.id));
    expect(ids.size).toBe(20);

    for (const w of ['world-01', 'world-02', 'world-03', 'world-04']) {
      expect(MEMORY_SHARDS.filter((s) => s.worldId === w).length).toBe(5);
    }

    expect(getShardsForLevel('world-01', 1).length).toBeGreaterThanOrEqual(1);
    expect(MEMORY_SHARDS.some((s) => s.requiresEcho)).toBe(true);
    expect(MEMORY_SHARDS.filter((s) => s.clueForEndingC).length).toBeGreaterThanOrEqual(6);

    expect(canUnlockEndingC({ collectedShardsCount: 2, totalEchoesUsed: 1, defeatedBossesCount: 0 })).toBe(false);
    expect(canUnlockEndingC({ collectedShardsCount: 6, totalEchoesUsed: 5, defeatedBossesCount: 0 })).toBe(true);
    expect(canUnlockEndingC({ collectedShardsCount: 0, totalEchoesUsed: 0, defeatedBossesCount: 2 })).toBe(true);
  });
});
