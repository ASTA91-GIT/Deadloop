import { describe, expect, it } from 'vitest';
import { getWorldGrading, hexContrastRatio, WORLD_GRADING } from '../src/core/WorldPalette';

describe('WorldPalette colour grading', () => {
  const worldIds = ['world-01', 'world-02', 'world-03', 'world-04'] as const;

  it('defines distinct grading profiles for all four worlds with safe fallback', () => {
    const solidFills = new Set(worldIds.map((id) => WORLD_GRADING[id].solidFillHex));
    const rims = new Set(worldIds.map((id) => WORLD_GRADING[id].solidTopRimHex));
    const scrims = new Set(worldIds.map((id) => WORLD_GRADING[id].scrimHex));
    expect(solidFills.size).toBe(4);
    expect(rims.size).toBe(4);
    expect(scrims.size).toBe(4);
    expect(getWorldGrading('unknown-world').id).toBe('world-01');
  });

  it('maintains strong contrast between solid decks, top rim highlights, and hazard sparks', () => {
    for (const id of worldIds) {
      const p = getWorldGrading(id);
      // Deck rim highlight must stand out sharply from solid fill so platforms read immediately.
      expect(hexContrastRatio(p.solidFillHex, p.solidTopRimHex)).toBeGreaterThanOrEqual(4.5);
      // Primary hazard spark must be high-contrast against the recessed scrim.
      expect(hexContrastRatio(p.scrimHex, p.sparkA)).toBeGreaterThanOrEqual(7.0);
      // Keep scrim balanced (never washed out or crushed to opaque black).
      expect(p.scrimAlpha).toBeGreaterThanOrEqual(0.18);
      expect(p.scrimAlpha).toBeLessThanOrEqual(0.45);
      // Ambient particles must remain softer than lethal effects.
      expect(p.ambientAlphaBase).toBeLessThanOrEqual(0.28);
    }
  });
});
