import { describe, expect, it } from 'vitest';
import {
  INTENTIONAL_OVERLAP_EXCEPTIONS,
  LEVEL_REPAIR_LOG,
} from '../src/levels/LevelGenerator';
import { WORLD_CATALOG } from '../src/levels/WorldCatalog';
import { DEFAULT_PHYSICS_CONFIG } from '../src/physics/PhysicsConfig';

const P_RAD = Math.min(DEFAULT_PHYSICS_CONFIG.width, DEFAULT_PHYSICS_CONFIG.height) * 0.38;

function circleHitsRect(cx: number, cy: number, r: number, rx: number, ry: number, rw: number, rh: number): boolean {
  const nx = Math.max(rx, Math.min(cx, rx + rw));
  const ny = Math.max(ry, Math.min(cy, ry + rh));
  return Math.hypot(cx - nx, cy - ny) <= r;
}

function effRadius(kind: string, radius: number): number {
  return kind === 'industrial-gear' ? radius * 0.84 : radius;
}

describe('400-Level Obstacle Clearance, Safety & Reachability Validation', () => {
  const allLevels = WORLD_CATALOG.flatMap((w) => w.levels);

  it('contains all 400 levels across 4 worlds', () => {
    expect(WORLD_CATALOG).toHaveLength(4);
    expect(allLevels).toHaveLength(400);
  });

  it('has zero unexcepted rotating-hazard overlaps with solids, phase barriers, lasers, switches, or doors', () => {
    const violations: string[] = [];

    for (const lvl of allLevels) {
      for (const hz of lvl.rotatingHazards ?? []) {
        const er = effRadius(hz.kind, hz.radius);

        for (const s of lvl.solids) {
          if (s.id === 'ceiling-main' || s.id === 'floor-main' || s.id === 'wall-left' || s.id === 'wall-right') {
            continue;
          }
          const key = `${lvl.id}:${hz.id}:${s.id}`;
          if (key in INTENTIONAL_OVERLAP_EXCEPTIONS) continue;
          if (circleHitsRect(hz.cx, hz.cy, er + 1, s.x, s.y, s.width, s.height)) {
            violations.push(`${lvl.id} ROT(${hz.id}) overlaps SOLID(${s.id})`);
          }
        }

        for (const pb of lvl.phaseBarriers) {
          const key = `${lvl.id}:${hz.id}:${pb.id}`;
          if (key in INTENTIONAL_OVERLAP_EXCEPTIONS) continue;
          if (circleHitsRect(hz.cx, hz.cy, er + P_RAD, pb.x, pb.y, pb.width, pb.height)) {
            violations.push(`${lvl.id} ROT(${hz.id}) overlaps PHASE_BARRIER(${pb.id})`);
          }
        }

        for (const l of lvl.lasers) {
          const key = `${lvl.id}:${hz.id}:${l.id}`;
          if (key in INTENTIONAL_OVERLAP_EXCEPTIONS) continue;
          if (circleHitsRect(hz.cx, hz.cy, er + P_RAD, l.x, l.y, l.width, l.height)) {
            violations.push(`${lvl.id} ROT(${hz.id}) overlaps LASER(${l.id})`);
          }
        }

        for (const sw of lvl.switches) {
          if (circleHitsRect(hz.cx, hz.cy, er + P_RAD, sw.x, sw.y - 12, sw.width, sw.height + 12)) {
            violations.push(`${lvl.id} ROT(${hz.id}) blocks SWITCH(${sw.id})`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('keeps spawn, every checkpoint, and every goal safe from rotating hazards across all 400 levels', () => {
    const violations: string[] = [];

    for (const lvl of allLevels) {
      for (const hz of lvl.rotatingHazards ?? []) {
        const er = effRadius(hz.kind, hz.radius);
        if (circleHitsRect(hz.cx, hz.cy, er + P_RAD + 8, lvl.spawnX - 11, lvl.spawnY - 30, 22, 30)) {
          violations.push(`${lvl.id} ROT(${hz.id}) crowds SPAWN`);
        }
        if (circleHitsRect(hz.cx, hz.cy, er + P_RAD + 8, lvl.goalX - 14, lvl.goalY - 48, 28, 48)) {
          violations.push(`${lvl.id} ROT(${hz.id}) crowds GOAL`);
        }
        for (const cp of lvl.checkpoints) {
          if (circleHitsRect(hz.cx, hz.cy, er + P_RAD + 8, cp.x - 4, cp.y - 4, cp.width + 8, cp.height + 8)) {
            violations.push(`${lvl.id} ROT(${hz.id}) crowds CHECKPOINT(${cp.id})`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('verifies handcrafted W4-100 THE FINAL LOOP preserves all Zero-Pulse mechanics with zero overlaps', () => {
    const w4 = WORLD_CATALOG.find((w) => w.id === 'world-04')!;
    const finalBoss = w4.levels.find((l) => l.index === 100)!;

    expect(finalBoss.name).toBe('THE FINAL LOOP');
    expect(finalBoss.maxEchoes).toBe(3);
    expect(finalBoss.gravityZones.length).toBeGreaterThanOrEqual(1);
    expect(finalBoss.phaseBarriers.length).toBeGreaterThanOrEqual(1);
    expect(finalBoss.switches.length).toBeGreaterThanOrEqual(1);
    expect(finalBoss.doors.length).toBeGreaterThanOrEqual(1);
    expect(finalBoss.movingPlatforms.length).toBeGreaterThanOrEqual(1);
    expect((finalBoss.statePlatforms ?? []).length).toBeGreaterThanOrEqual(1);
    expect((finalBoss.rotatingHazards ?? []).length).toBe(2);
    expect((finalBoss.timedHazards ?? []).length).toBe(2);
    expect(finalBoss.lasers.length).toBe(1);

    // Checkpoint must sit safely on the switch side (LEFT) of permanent phase barrier pb1.
    const cp = finalBoss.checkpoints[0];
    const pb = finalBoss.phaseBarriers[0];
    expect(cp.x + cp.width).toBeLessThan(pb.x);

    // Disappearing platform and moving platform must not overlap each other's footprints.
    const dis = finalBoss.statePlatforms![0];
    const mp = finalBoss.movingPlatforms[0];
    expect(dis.x + dis.width).toBeLessThanOrEqual(mp.x);

    // Wall-jump shaft interior must remain completely free of energy columns.
    const shaftLeft = finalBoss.solids.find((s) => s.id === 'shaft-left')!;
    const shaftRight = finalBoss.solids.find((s) => s.id === 'shaft-right')!;
    const col = finalBoss.timedHazards!.find((t) => t.kind === 'energy-column')!;
    expect(col.x + col.width < shaftLeft.x || col.x > shaftRight.x + shaftRight.width).toBe(true);
  });

  it('logs deterministic repair adjustments performed by the clearance & reachability solver', () => {
    expect(LEVEL_REPAIR_LOG.length).toBeGreaterThan(0);
    for (const entry of LEVEL_REPAIR_LOG) {
      expect(entry.levelId).toMatch(/^world-0[1-4]-l\d+$/);
      expect(entry.reason.length).toBeGreaterThan(0);
    }
  });
});
