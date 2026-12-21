import { describe, expect, it } from 'vitest';
import {
  ALL_CHARACTERS,
  ANIMATED_SUITS,
  DEFAULT_CHARACTER_ID,
  getCharacterById,
  ROSTER_SKINS,
} from '../src/characters/RosterCatalog';

describe('RosterCatalog', () => {
  it('contains 20 roster skins and 2 animated suits with unique IDs and texture keys', () => {
    expect(ROSTER_SKINS.length).toBe(20);
    expect(ANIMATED_SUITS.length).toBe(2);
    expect(ALL_CHARACTERS.length).toBe(22);

    const ids = new Set(ALL_CHARACTERS.map((c) => c.id));
    const keys = new Set(ALL_CHARACTERS.map((c) => c.textureKey));
    expect(ids.size).toBe(22);
    expect(keys.size).toBe(22);
  });

  it('has 10 male and 10 female roster entries', () => {
    expect(ROSTER_SKINS.filter((r) => r.group === 'male').length).toBe(10);
    expect(ROSTER_SKINS.filter((r) => r.group === 'female').length).toBe(10);
  });

  it('resolves valid IDs and safely falls back for unknown IDs', () => {
    expect(getCharacterById('roster-09').name).toBe('PHANTOM');
    expect(getCharacterById('builtin-kai').id).toBe(DEFAULT_CHARACTER_ID);
    expect(getCharacterById('nonexistent-id').id).toBe(DEFAULT_CHARACTER_ID);
  });
});
