import { describe, expect, it } from 'vitest';
import { CollisionResolver } from '../src/physics/CollisionResolver';
import { CollisionResult, SolidRect } from '../src/physics/CollisionTypes';
import { DEFAULT_PHYSICS_CONFIG } from '../src/physics/PhysicsConfig';

function makeResult(): CollisionResult {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    hitFloor: false,
    hitCeiling: false,
    hitWallLeft: false,
    hitWallRight: false,
  };
}

describe('CollisionResolver (swept AABB)', () => {
  const resolver = new CollisionResolver();
  const eps = DEFAULT_PHYSICS_CONFIG.sweepEpsilon;

  it('stops flush on floor collision and zeroes vertical velocity', () => {
    const floor: SolidRect[] = [{ x: 0, y: 200, width: 400, height: 32 }];
    const out = makeResult();

    resolver.resolve(100, 160, 22, 30, 0, 600, 0, 20, floor, 4, eps, out);

    expect(out.hitFloor).toBe(true);
    expect(out.hitCeiling).toBe(false);
    expect(out.y).toBe(170);
    expect(out.vy).toBe(0);
  });

  it('stops flush on ceiling collision and zeroes upward velocity', () => {
    const ceiling: SolidRect[] = [{ x: 0, y: 100, width: 400, height: 24 }];
    const out = makeResult();

    resolver.resolve(100, 130, 22, 30, 0, -500, 0, -25, ceiling, 4, eps, out);

    expect(out.hitCeiling).toBe(true);
    expect(out.hitFloor).toBe(false);
    expect(out.y).toBe(124);
    expect(out.vy).toBe(0);
  });

  it('stops flush on left and right walls and zeroes horizontal velocity', () => {
    const walls: SolidRect[] = [
      { x: 0, y: 0, width: 32, height: 300 },
      { x: 200, y: 0, width: 32, height: 300 },
    ];
    const outRight = makeResult();
    resolver.resolve(170, 100, 22, 30, 300, 0, 20, 0, walls, 4, eps, outRight);
    expect(outRight.hitWallRight).toBe(true);
    expect(outRight.x).toBe(178);
    expect(outRight.vx).toBe(0);

    const outLeft = makeResult();
    resolver.resolve(40, 100, 22, 30, -300, 0, -20, 0, walls, 4, eps, outLeft);
    expect(outLeft.hitWallLeft).toBe(true);
    expect(outLeft.x).toBe(32);
    expect(outLeft.vx).toBe(0);
  });

  it('prevents high-speed tunneling through ultra-thin platforms', () => {
    const thinPlatform: SolidRect[] = [{ x: 0, y: 200, width: 400, height: 4 }];
    const out = makeResult();

    // Moving downward 120px in a single tick across a 4px platform.
    resolver.resolve(100, 120, 22, 30, 0, 7200, 0, 120, thinPlatform, 4, eps, out);
    expect(out.hitFloor).toBe(true);
    expect(out.y).toBe(170);
    expect(out.vy).toBe(0);

    // Moving horizontally 150px across a 4px thin wall.
    const thinWall: SolidRect[] = [{ x: 200, y: 0, width: 4, height: 400 }];
    resolver.resolve(100, 100, 22, 30, 9000, 0, 150, 0, thinWall, 4, eps, out);
    expect(out.hitWallRight).toBe(true);
    expect(out.x).toBe(178);
    expect(out.vx).toBe(0);
  });

  it('resolves exact corner collision deterministically without clipping', () => {
    const block: SolidRect[] = [{ x: 100, y: 100, width: 50, height: 50 }];
    const out = makeResult();

    // Diagonal approach hitting exact top-left corner (78, 70) -> (100 - 22, 100 - 30).
    resolver.resolve(68, 60, 22, 30, 200, 200, 20, 20, block, 4, eps, out);

    // With |dy| >= |dx|, resolver favors landing cleanly on top edge without overlapping.
    expect(out.hitFloor).toBe(true);
    expect(out.y).toBe(70);
    expect(out.vy).toBe(0);

    // Confirm zero penetration inside block.
    const overlapsX = out.x < block[0].x + block[0].width && out.x + 22 > block[0].x;
    const overlapsY = out.y < block[0].y + block[0].height && out.y + 30 > block[0].y;
    expect(overlapsX && overlapsY).toBe(false);
  });

  it('resolves simultaneous floor and wall collision cleanly', () => {
    const solids: SolidRect[] = [
      { x: 0, y: 200, width: 400, height: 32 },
      { x: 200, y: 0, width: 32, height: 232 },
    ];
    const out = makeResult();

    resolver.resolve(170, 165, 22, 30, 300, 300, 20, 20, solids, 4, eps, out);

    expect(out.hitFloor).toBe(true);
    expect(out.hitWallRight).toBe(true);
    expect(out.x).toBe(178);
    expect(out.y).toBe(170);
    expect(out.vx).toBe(0);
    expect(out.vy).toBe(0);
  });

  it('slides cleanly across adjacent tiled floor seams without snagging', () => {
    const tiles: SolidRect[] = [
      { x: 0, y: 200, width: 32, height: 32 },
      { x: 32, y: 200, width: 32, height: 32 },
      { x: 64, y: 200, width: 32, height: 32 },
    ];
    const out = makeResult();
    let x = 20;
    let y = 170;

    for (let i = 0; i < 15; i += 1) {
      resolver.resolve(x, y, 22, 30, 240, 25, 4, 0.4, tiles, 4, eps, out);
      x = out.x;
      y = out.y;
      expect(out.hitWallRight).toBe(false);
      expect(out.y).toBe(170);
    }
    expect(x).toBeCloseTo(80, 5);
  });
});
