import { describe, expect, it } from 'vitest';
import { ALL_LEVELS, WORLD_CATALOG } from '../src/levels/WorldCatalog';
import { SolidRect } from '../src/physics/CollisionTypes';

const CEIL_BOTTOM = 48;

function hasSolidSupportAt(x: number, w: number, y: number, solids: readonly SolidRect[], tol = 3): boolean {
  const cx = x + w * 0.5;
  for (const s of solids) {
    if (s.id === 'ceiling-main' || s.id === 'wall-left' || s.id === 'wall-right') continue;
    if (Math.abs(s.y - y) <= tol && cx >= s.x - 4 && cx <= s.x + s.width + 4) return true;
  }
  return false;
}

describe('All 400 Levels — Uniqueness & Physical Grounding', () => {
  it('ensures every single one of the 400 levels has a unique structural layout fingerprint', () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];

    for (const lvl of ALL_LEVELS) {
      const solidSig = lvl.solids
        .filter((s) => s.id !== 'floor-main' && s.id !== 'ceiling-main' && s.id !== 'wall-left' && s.id !== 'wall-right')
        .map((s) => `${s.x},${s.y},${s.width},${s.height}`)
        .join('|');
      const spSig = (lvl.statePlatforms ?? []).map((p) => `${p.x},${p.y},${p.width},${p.kind}`).join('|');
      const mpSig = lvl.movingPlatforms.map((m) => `${m.x},${m.y},${m.endX},${m.endY}`).join('|');
      const hazSig = [
        ...(lvl.fallingHazards ?? []).map((h) => `f:${h.x},${h.y},${h.width}`),
        ...(lvl.timedHazards ?? []).map((h) => `t:${h.kind},${h.x},${h.y},${h.height}`),
        ...(lvl.movingHazards ?? []).map((h) => `m:${h.kind},${h.x},${h.endY}`),
        ...(lvl.rotatingHazards ?? []).map((h) => `r:${h.kind},${h.cx},${h.cy},${h.radius}`),
        ...lvl.lasers.map((h) => `l:${h.x},${h.y},${h.height}`),
      ].join(';');
      const fp = `${lvl.worldId}::${lvl.goalY}::${solidSig}::${spSig}::${mpSig}::${hazSig}`;

      const prev = seen.get(fp);
      if (prev) dupes.push(`${lvl.id} duplicates ${prev}`);
      else seen.set(fp, lvl.id);
    }

    expect(dupes).toEqual([]);
    expect(seen.size).toBe(400);
  });

  it('ensures no two generated consecutive levels repeat the same L50/L99 encounter layout', () => {
    for (const w of WORLD_CATALOG) {
      const l50 = w.levels[49];
      const l99 = w.levels[98];
      expect(l50.name).not.toBe(l99.name);
      expect(l50.goalY !== l99.goalY || l50.checkpoints[0]?.x !== l99.checkpoints[0]?.x).toBe(true);
    }
  });

  it('keeps falling hazards anchored at ceiling, erupting vents flush on floor, and beams spanned solid-to-solid', () => {
    const floating: string[] = [];

    for (const lvl of ALL_LEVELS) {
      for (const fh of lvl.fallingHazards ?? []) {
        if (fh.y !== CEIL_BOTTOM) {
          floating.push(`${lvl.id}: fallingHazard ${fh.id} at y=${fh.y} (expected ${CEIL_BOTTOM})`);
        }
      }
      for (const th of lvl.timedHazards ?? []) {
        if (th.kind === 'steam-vent') {
          if (!hasSolidSupportAt(th.x, th.width, th.y + th.height, lvl.solids, 4)) {
            floating.push(`${lvl.id}: steam-vent ${th.id} bottom=${th.y + th.height} has no solid deck or floor below`);
          }
        } else {
          if (th.y !== CEIL_BOTTOM) {
            floating.push(`${lvl.id}: beam ${th.id} top=${th.y} (expected ${CEIL_BOTTOM})`);
          }
          if (!hasSolidSupportAt(th.x, th.width, th.y + th.height, lvl.solids, 4)) {
            floating.push(`${lvl.id}: beam ${th.id} bottom=${th.y + th.height} has no solid below`);
          }
        }
      }
      for (const l of lvl.lasers) {
        if (l.width >= l.height) continue;
        if (l.y !== CEIL_BOTTOM) {
          floating.push(`${lvl.id}: laser ${l.id} top=${l.y} (expected ${CEIL_BOTTOM})`);
        }
        if (!hasSolidSupportAt(l.x, l.width, l.y + l.height, lvl.solids, 4)) {
          floating.push(`${lvl.id}: laser ${l.id} bottom=${l.y + l.height} has no solid below`);
        }
      }
      for (const pb of lvl.phaseBarriers) {
        if (pb.y !== CEIL_BOTTOM) {
          floating.push(`${lvl.id}: phaseBarrier ${pb.id} top=${pb.y} (expected ${CEIL_BOTTOM})`);
        }
        if (!hasSolidSupportAt(pb.x, pb.width, pb.y + pb.height, lvl.solids, 4)) {
          floating.push(`${lvl.id}: phaseBarrier ${pb.id} bottom=${pb.y + pb.height} has no solid below`);
        }
      }
      for (const sw of lvl.switches) {
        if (!hasSolidSupportAt(sw.x, sw.width, sw.y + sw.height, lvl.solids, 4)) {
          floating.push(`${lvl.id}: switch ${sw.id} at y=${sw.y + sw.height} has no solid deck below`);
        }
      }
    }

    if (floating.length > 0) {
      console.log(`FLOATING (${floating.length}):\n` + floating.slice(0, 40).join('\n'));
    }
    expect(floating).toEqual([]);
  });
});
