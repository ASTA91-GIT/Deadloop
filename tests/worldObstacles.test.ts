import { describe, expect, it } from 'vitest';
import {
  buildActiveSolids,
  createMechanismState,
  evaluateTimedPhase,
  getConveyorPushSpeed,
  playerHitsHazardRect,
  playerHitsRotatingHazard,
  resetTransientObstacles,
  stepMechanisms,
} from '../src/entities/Mechanisms';
import { expandWorldTo100 } from '../src/levels/LevelGenerator';
import { WORLD_01_LEVELS } from '../src/levels/World01Collapse';
import { ALL_LEVELS, getLevel } from '../src/levels/WorldCatalog';

describe('World-Specific Environmental Obstacles', () => {
  it('cycles timed hazards cleanly through warning -> active -> idle', () => {
    expect(evaluateTimedPhase(0.2, 2.0, 0.5, 0.8)).toBe('warning');
    expect(evaluateTimedPhase(0.9, 2.0, 0.5, 0.8)).toBe('active');
    expect(evaluateTimedPhase(1.7, 2.0, 0.5, 0.8)).toBe('idle');
  });

  it('triggers falling concrete slabs on proximity, warns, falls, impacts, and resets cleanly', () => {
    const slab = {
      id: 'fs1',
      kind: 'falling-slab' as const,
      x: 300,
      y: 100,
      width: 60,
      height: 24,
      triggerRadiusX: 80,
      warningDurationSec: 0.5,
      fallSpeedPxPerSec: 400,
      stopY: 500,
    };
    const state = createMechanismState(90, 580, [], { fallingHazards: [slab] });
    expect(state.fallingHazards[0].phase).toBe('armed');

    // Player walks underneath -> enters warning.
    stepMechanisms(state, 0.1, { x: 318, y: 500, width: 22, height: 30 }, () => false, [], [], [], [], { fallingHazards: [slab] });
    expect(state.fallingHazards[0].phase).toBe('warning');

    // Warning expires -> starts falling.
    stepMechanisms(state, 0.5, { x: 318, y: 500, width: 22, height: 30 }, () => false, [], [], [], [], { fallingHazards: [slab] });
    expect(state.fallingHazards[0].phase).toBe('falling');

    // Falls to stopY -> impacted.
    stepMechanisms(state, 2.0, { x: 318, y: 500, width: 22, height: 30 }, () => false, [], [], [], [], { fallingHazards: [slab] });
    expect(state.fallingHazards[0].phase).toBe('impacted');
    expect(state.fallingHazards[0].y).toBe(500);

    // Respawn reset restores original armed height.
    resetTransientObstacles(state, true);
    expect(state.fallingHazards[0].phase).toBe('armed');
    expect(state.fallingHazards[0].y).toBe(100);
  });

  it('crumbles touch-triggered platforms and cycles disappearing timeline platforms', () => {
    const crumbling = {
      id: 'c1',
      kind: 'crumbling' as const,
      x: 200,
      y: 400,
      width: 100,
      height: 16,
      triggerDelaySec: 0.4,
      respawnSec: 2.0,
    };
    const cyclic = {
      id: 'up1',
      kind: 'unstable-phase' as const,
      x: 400,
      y: 400,
      width: 100,
      height: 16,
      periodSec: 3.0,
      solidDurationSec: 1.5,
      warningDurationSec: 0.5,
    };
    const state = createMechanismState(90, 580, [], { statePlatforms: [crumbling, cyclic] });

    // Stand on crumbling platform.
    stepMechanisms(state, 0.1, { x: 230, y: 370, width: 22, height: 30 }, () => false, [], [], [], [], { statePlatforms: [crumbling, cyclic] });
    expect(state.statePlatforms[0].phase).toBe('warning');

    stepMechanisms(state, 0.45, { x: 0, y: 0, width: 22, height: 30 }, () => false, [], [], [], [], { statePlatforms: [crumbling, cyclic] });
    expect(state.statePlatforms[0].phase).toBe('gone');

    const solidsGone = buildActiveSolids([], state, [], [], false);
    expect(solidsGone.some((s) => s.id === 'c1')).toBe(false);

    // Advance past cyclic solid window (0.55s -> 1.6s total) -> cyclic becomes gone, then check respawn.
    stepMechanisms(state, 1.15, { x: 0, y: 0, width: 22, height: 30 }, () => false, [], [], [], [], { statePlatforms: [crumbling, cyclic] });
    expect(state.statePlatforms[1].phase).toBe('gone');

    stepMechanisms(state, 1.0, { x: 0, y: 0, width: 22, height: 30 }, () => false, [], [], [], [], { statePlatforms: [crumbling, cyclic] });
    expect(state.statePlatforms[0].phase).toBe('solid');
  });

  it('handles moving hazards, conveyors, alternating phase barriers, and rotating hazard safe gaps', () => {
    const piston = { id: 'p1', kind: 'piston' as const, x: 200, y: 100, width: 50, height: 30, endX: 200, endY: 300, speedPxPerSec: 100 };
    const barrier = { id: 'pb1', x: 500, y: 48, width: 20, height: 500, periodSec: 4.0, onDurationSec: 2.0 };
    const conv = { id: 'cv1', x: 100, y: 500, width: 200, height: 18, speedPxPerSec: 90 };

    expect(getConveyorPushSpeed({ x: 140, y: 470, width: 22, height: 30 }, true, [conv])).toBe(90);
    expect(getConveyorPushSpeed({ x: 140, y: 470, width: 22, height: 30 }, false, [conv])).toBe(0);

    const state = createMechanismState(90, 580, [], { movingHazards: [piston], phaseBarriers: [barrier] });
    stepMechanisms(state, 1.0, { x: 0, y: 0, width: 22, height: 30 }, () => false, [], [], [], [], { movingHazards: [piston], phaseBarriers: [barrier] });
    expect(state.movingHazards[0].y).toBeCloseTo(200, 1);
    expect(state.phaseBarriersActive['pb1']).toBe(true);

    // Advance into inactive window for alternating phase barrier.
    stepMechanisms(state, 1.5, { x: 0, y: 0, width: 22, height: 30 }, () => false, [], [], [], [], { movingHazards: [piston], phaseBarriers: [barrier] });
    expect(state.phaseBarriersActive['pb1']).toBe(false);
    expect(buildActiveSolids([], state, [], [barrier], false).some((s) => s.id === 'pb1')).toBe(false);

    // Industrial gear hits inside radius, misses far outside.
    const gear = { id: 'g1', kind: 'industrial-gear' as const, cx: 400, cy: 400, radius: 30, angularSpeedRad: 2, bladeCount: 6 };
    expect(playerHitsRotatingHazard({ x: 390, y: 390, width: 22, height: 30 }, gear, 0)).toBe(true);
    expect(playerHitsRotatingHazard({ x: 600, y: 600, width: 22, height: 30 }, gear, 0)).toBe(false);

    // Vent-fan spinning saw hits reliably across the full wheel rim (even between 45° blade angles).
    const saw = { id: 'vf1', kind: 'vent-fan' as const, cx: 400, cy: 400, radius: 35, angularSpeedRad: 2.5, bladeCount: 4 };
    expect(playerHitsRotatingHazard({ x: 408, y: 363, width: 22, height: 30 }, saw, 0)).toBe(true);
    expect(playerHitsRotatingHazard({ x: 470, y: 385, width: 22, height: 30 }, saw, 0)).toBe(false);

    // Energy ring leaves safe gap at angle 0 (right side) at t = 0.
    const ring = { id: 'er1', kind: 'energy-ring' as const, cx: 300, cy: 300, radius: 60, angularSpeedRad: 1, bladeCount: 2, ringThickness: 8 };
    expect(playerHitsRotatingHazard({ x: 349, y: 285, width: 22, height: 30 }, ring, 0)).toBe(false);
    expect(playerHitsRotatingHazard({ x: 289, y: 225, width: 22, height: 30 }, ring, 0)).toBe(true);

    // Forgiving hazard rect pad.
    expect(playerHitsHazardRect({ x: 10, y: 10, width: 20, height: 20 }, { x: 30, y: 10, width: 20, height: 20 }, 3)).toBe(false);
  });

  it('populates distinct world obstacles, special L50/L99 encounters, 3-Echo relay, and keeps spawn safe across all 400 levels', () => {
    const w1Special = getLevel('world-01', 50);
    expect((w1Special.fallingHazards?.length ?? 0)).toBeGreaterThan(0);
    expect((w1Special.statePlatforms?.length ?? 0)).toBeGreaterThanOrEqual(3);

    const w2Special = getLevel('world-02', 50);
    expect((w2Special.conveyors?.length ?? 0)).toBeGreaterThan(0);
    expect((w2Special.movingHazards?.length ?? 0)).toBeGreaterThan(0);

    const w3Special = getLevel('world-03', 50);
    expect(w3Special.phaseBarriers.some((b) => Boolean(b.periodSec))).toBe(true);
    expect(w3Special.maxEchoes).toBeGreaterThanOrEqual(2);

    const w4Special = getLevel('world-04', 99);
    expect(w4Special.maxEchoes).toBe(3);
    expect(w4Special.switches.length).toBe(3);
    expect(w4Special.doors.length).toBe(3);
    expect((w4Special.rotatingHazards?.length ?? 0)).toBeGreaterThanOrEqual(2);

    // Ensure spawn column stays safe across ALL 400 levels.
    for (const lvl of ALL_LEVELS) {
      const spawnBox = { x: lvl.spawnX, y: lvl.spawnY, width: 22, height: 30 };
      for (const mh of lvl.movingHazards ?? []) {
        expect(playerHitsHazardRect(spawnBox, mh, 0)).toBe(false);
      }
      for (const fh of lvl.fallingHazards ?? []) {
        expect(playerHitsHazardRect(spawnBox, fh, 0)).toBe(false);
      }
      for (const rh of lvl.rotatingHazards ?? []) {
        expect(playerHitsRotatingHazard(spawnBox, rh, 0)).toBe(false);
      }
    }

    // Verify deterministic level generation.
    const a = expandWorldTo100('world-01', WORLD_01_LEVELS);
    const b = expandWorldTo100('world-01', WORLD_01_LEVELS);
    expect(a[49].name).toBe(b[49].name);
    expect(a[74].fallingHazards?.length).toBe(b[74].fallingHazards?.length);
    expect(a[74].rotatingHazards?.length).toBe(b[74].rotatingHazards?.length);
  });
});
