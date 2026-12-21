import { describe, expect, it } from 'vitest';
import {
  buildActiveSolids,
  createMechanismState,
  playerHitsSpike,
  stepMechanisms,
} from '../src/entities/Mechanisms';
import { ALL_LEVELS, WORLD_CATALOG } from '../src/levels/WorldCatalog';

describe('Campaign Levels (M6 - 400 Levels)', () => {
  it('contains exactly 4 worlds with 100 levels each (400 total)', () => {
    expect(WORLD_CATALOG.length).toBe(4);
    expect(ALL_LEVELS.length).toBe(400);
    for (const w of WORLD_CATALOG) {
      expect(w.levels.length).toBe(100);
    }

    const ids = new Set(ALL_LEVELS.map((l) => l.id));
    expect(ids.size).toBe(400);
  });

  it('has valid spawn/goal coordinates and linked switch->door IDs across all 400 levels', () => {
    for (const lvl of ALL_LEVELS) {
      expect(lvl.spawnX).toBeGreaterThanOrEqual(48);
      expect(lvl.spawnX).toBeLessThan(1232);
      expect(lvl.goalX).toBeGreaterThanOrEqual(48);
      expect(lvl.goalX).toBeLessThan(1232);
      expect(lvl.solids.length).toBeGreaterThanOrEqual(4);
      expect(lvl.parTimeSec).toBeGreaterThan(0);

      const doorIds = new Set(lvl.doors.map((d) => d.id));
      for (const sw of lvl.switches) {
        expect(doorIds.has(sw.targetDoorId)).toBe(true);
      }

      // Ensure no solid floor spike spawns directly on the player spawn column.
      for (const sp of lvl.spikes) {
        const overlapsSpawn =
          sp.y >= 560 && sp.x <= lvl.spawnX + 24 && sp.x + sp.width >= lvl.spawnX;
        expect(overlapsSpawn).toBe(false);
      }
    }
  });
});

describe('Mechanisms & Hazards (M5)', () => {
  it('moves ping-pong platforms, cycles lasers, opens doors via Echo switches, and triggers checkpoints', () => {
    const moving = [{ id: 'm1', x: 100, y: 200, width: 80, height: 16, endX: 200, endY: 200, speedPxPerSec: 100 }];
    const lasers = [{ id: 'l1', x: 300, y: 0, width: 10, height: 200, periodSec: 2.0, onDurationSec: 1.0 }];
    const switches = [{ id: 'sw1', x: 400, y: 200, width: 40, height: 14, targetDoorId: 'd1' }];
    const doors = [{ id: 'd1', x: 500, y: 100, width: 20, height: 100 }];
    const barriers = [{ id: 'pb1', x: 600, y: 100, width: 20, height: 100 }];
    const checkpoints = [{ id: 'cp1', x: 700, y: 150, width: 24, height: 50 }];

    const state = createMechanismState(50, 50, moving);
    const echoOnSwitch = (box: { x: number }) => box.x === 400;

    stepMechanisms(
      state,
      0.5,
      { x: 705, y: 160, width: 22, height: 30 },
      echoOnSwitch,
      lasers,
      switches,
      doors,
      checkpoints,
    );

    expect(state.movingPlatforms[0].x).toBeCloseTo(150, 3);
    expect(state.lasersActive['l1']).toBe(true);
    expect(state.doorsOpen['d1']).toBe(true);
    expect(state.checkpointsActivated['cp1']).toBe(true);

    // Solid list omits open door and skips phase barrier while phasing.
    const normalSolids = buildActiveSolids([], state, doors, barriers, false);
    expect(normalSolids.some((s) => s.id === 'pb1')).toBe(true);
    expect(normalSolids.some((s) => s.id === 'd1')).toBe(false);

    const phasingSolids = buildActiveSolids([], state, doors, barriers, true);
    expect(phasingSolids.some((s) => s.id === 'pb1')).toBe(false);

    // Advance past laser active window.
    stepMechanisms(state, 0.8, { x: 0, y: 0, width: 22, height: 30 }, () => false, lasers, switches, doors, checkpoints);
    expect(state.lasersActive['l1']).toBe(false);
    expect(state.doorsOpen['d1']).toBe(false);
  });

  it('uses forgiving inset hitbox for spikes', () => {
    const spike = { id: 's1', x: 100, y: 100, width: 32, height: 16, orientation: 'up' as const };
    // Barely grazing outer 2px edge should NOT kill.
    expect(playerHitsSpike({ x: 80, y: 100, width: 22, height: 30 }, spike)).toBe(false);
    // Solidly inside spike kills.
    expect(playerHitsSpike({ x: 105, y: 95, width: 22, height: 30 }, spike)).toBe(true);
  });
});
