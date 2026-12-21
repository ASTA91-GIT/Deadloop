import { describe, expect, it } from 'vitest';
import { CHARACTER_STORIES, getCharacterStory } from '../src/characters/CharacterStories';
import { ALL_CHARACTERS } from '../src/characters/RosterCatalog';

describe('Character Animated Stories', () => {
  it('provides a unique 4-act animated story for every single character (22 total)', () => {
    expect(ALL_CHARACTERS.length).toBe(22);
    expect(CHARACTER_STORIES.length).toBe(22);

    const titles = new Set<string>();
    const ids = new Set<string>();
    for (const ch of ALL_CHARACTERS) {
      const story = getCharacterStory(ch.id);
      expect(story.characterId).toBe(ch.id);
      expect(story.beats.length).toBe(4);
      expect(story.title.length).toBeGreaterThan(2);
      expect(story.quote.length).toBeGreaterThan(5);

      ids.add(story.characterId);
      titles.add(story.title);

      for (const beat of story.beats) {
        expect(beat.text.length).toBeGreaterThan(10);
        expect(beat.durationSec).toBeGreaterThanOrEqual(3);
      }
    }

    expect(ids.size).toBe(22);
    expect(titles.size).toBe(22);
  });
});
