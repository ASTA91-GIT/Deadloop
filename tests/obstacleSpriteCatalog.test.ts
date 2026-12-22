import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  OBSTACLE_SPRITE_MANIFEST,
  WORLD_OBSTACLE_SPRITES,
} from '../src/systems/ObstacleSpriteCatalog';

describe('World-Specific Obstacle Sprite Catalog', () => {
  it('references 73 valid sprite PNG files on disk with zero missing assets', () => {
    expect(OBSTACLE_SPRITE_MANIFEST.length).toBe(73);
    for (const entry of OBSTACLE_SPRITE_MANIFEST) {
      const diskPath = resolve(process.cwd(), 'public', entry.path.replace(/^\.\//, ''));
      expect(existsSync(diskPath), `Missing sprite: ${diskPath}`).toBe(true);
    }
  });

  it('gives every world a complete, distinct sprite set mapped to valid manifest keys', () => {
    const keys = new Set(OBSTACLE_SPRITE_MANIFEST.map((e) => e.key));
    for (const worldId of ['world-01', 'world-02', 'world-03', 'world-04']) {
      const set = WORLD_OBSTACLE_SPRITES[worldId];
      expect(set).toBeDefined();
      for (const val of Object.values(set)) {
        if (val === worldId) continue;
        expect(keys.has(val), `Invalid key ${val} in ${worldId}`).toBe(true);
      }
    }
    // Confirm all 4 worlds have distinct floor spikes, saws, and platforms.
    const spikes = new Set(Object.values(WORLD_OBSTACLE_SPRITES).map((s) => s.floorSpike));
    const saws = new Set(Object.values(WORLD_OBSTACLE_SPRITES).map((s) => s.rotatingPrimary));
    const plats = new Set(Object.values(WORLD_OBSTACLE_SPRITES).map((s) => s.movingPlatform));
    expect(spikes.size).toBe(4);
    expect(saws.size).toBe(4);
    expect(plats.size).toBe(4);
  });
});
