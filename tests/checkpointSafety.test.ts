import { describe, expect, it } from 'vitest';
import { WORLD_CATALOG } from '../src/levels/WorldCatalog';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function overlaps(a: Rect, b: Rect, padX = 0, padY = 0): boolean {
  return (
    a.x - padX < b.x + b.w &&
    a.x + a.w + padX > b.x &&
    a.y - padY < b.y + b.h &&
    a.y + a.h + padY > b.y
  );
}

describe('All 400 Levels — Checkpoint & Spawn Safety (Zero Spawn-Kill Traps)', () => {
  it('ensures no hazard overlaps or drops directly onto any checkpoint or initial spawn across all 4 worlds', () => {
    const violations: string[] = [];

    for (const world of WORLD_CATALOG) {
      for (const lvl of world.levels) {
        const safePoints: Array<{ label: string; rect: Rect }> = [
          { label: 'spawn', rect: { x: lvl.spawnX - 10, y: lvl.spawnY - 8, w: 46, h: 48 } },
          ...lvl.checkpoints.map((cp) => ({
            label: cp.id,
            rect: { x: cp.x - 10, y: cp.y, w: cp.width + 20, h: cp.height },
          })),
        ];

        for (const sp of safePoints) {
          // 1. Spikes must not overlap safe zone.
          for (const h of lvl.spikes) {
            if (overlaps(sp.rect, { x: h.x, y: h.y, w: h.width, h: h.height }, 4, 4)) {
              violations.push(`${lvl.id} [${sp.label}] overlaps spike ${h.id}`);
            }
          }
          // 2. Lasers must not cut directly through safe zone.
          for (const h of lvl.lasers) {
            if (overlaps(sp.rect, { x: h.x, y: h.y, w: h.width, h: h.height }, 4, 0)) {
              violations.push(`${lvl.id} [${sp.label}] hit by laser ${h.id}`);
            }
          }
          // 3. Timed hazards must not overlap safe zone.
          for (const h of lvl.timedHazards ?? []) {
            if (overlaps(sp.rect, { x: h.x, y: h.y, w: h.width, h: h.height }, 8, 6)) {
              violations.push(`${lvl.id} [${sp.label}] hit by timedHazard ${h.id}`);
            }
          }
          // 4. Falling hazards must NOT hang directly above safe zone (drop lane check!).
          for (const h of lvl.fallingHazards ?? []) {
            const lane: Rect = {
              x: h.x,
              y: h.y,
              w: h.width,
              h: Math.max(h.height, h.stopY - h.y + h.height),
            };
            if (overlaps(sp.rect, lane, 12, 0)) {
              violations.push(`${lvl.id} [${sp.label}] under fallingHazard ${h.id} (x=${h.x}, y=${h.y}..${h.stopY})`);
            }
          }
          // 5. Moving hazards must not sweep through safe zone.
          for (const h of lvl.movingHazards ?? []) {
            const minX = Math.min(h.x, h.endX);
            const minY = Math.min(h.y, h.endY);
            const maxX = Math.max(h.x + h.width, h.endX + h.width);
            const maxY = Math.max(h.y + h.height, h.endY + h.height);
            if (overlaps(sp.rect, { x: minX, y: minY, w: maxX - minX, h: maxY - minY }, 8, 8)) {
              violations.push(`${lvl.id} [${sp.label}] hit by movingHazard ${h.id}`);
            }
          }
          // 6. Rotating hazards must not overlap safe zone.
          for (const h of lvl.rotatingHazards ?? []) {
            const rBox: Rect = {
              x: h.cx - h.radius,
              y: h.cy - h.radius,
              w: h.radius * 2,
              h: h.radius * 2,
            };
            if (overlaps(sp.rect, rBox, 8, 8)) {
              violations.push(`${lvl.id} [${sp.label}] hit by rotatingHazard ${h.id}`);
            }
          }
        }
      }
    }

    if (violations.length > 0) {
      console.log(`TOTAL VIOLATIONS: ${violations.length}`);
      console.log(violations.slice(0, 60).join('\n'));
    }
    expect(violations).toEqual([]);
  });
});
