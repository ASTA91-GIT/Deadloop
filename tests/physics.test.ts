import { describe, expect, it } from 'vitest';
import { FixedTimestep } from '../src/core/FixedTimestep';
import { PlayerPhysicsInput, SolidRect } from '../src/physics/CollisionTypes';
import { DEFAULT_PHYSICS_CONFIG } from '../src/physics/PhysicsConfig';
import { PlayerPhysics } from '../src/physics/PlayerPhysics';

const DT = 1 / 60;
const IDLE: PlayerPhysicsInput = { moveX: 0, jumpHeld: false, jumpPressed: false };
const FLOOR: SolidRect[] = [{ id: 'floor', x: -500, y: 300, width: 2000, height: 64 }];

function createGroundedPlayer(x = 100, solids: readonly SolidRect[] = FLOOR): PlayerPhysics {
  const player = new PlayerPhysics(x, 300 - DEFAULT_PHYSICS_CONFIG.height, DEFAULT_PHYSICS_CONFIG);
  player.refreshContacts(solids);
  return player;
}

describe('PlayerPhysics', () => {
  it('accelerates smoothly on ground and caps at maxRunSpeed', () => {
    const p = createGroundedPlayer();
    const moveRight: PlayerPhysicsInput = { moveX: 1, jumpHeld: false, jumpPressed: false };

    p.step(moveRight, FLOOR, DT);
    // Should not jump straight to max speed on the first tick.
    expect(p.state.vx).toBeGreaterThan(0);
    expect(p.state.vx).toBeLessThan(DEFAULT_PHYSICS_CONFIG.maxRunSpeed);

    for (let i = 0; i < 60; i += 1) {
      p.step(moveRight, FLOOR, DT);
    }
    expect(p.state.vx).toBeCloseTo(DEFAULT_PHYSICS_CONFIG.maxRunSpeed, 4);
    expect(p.state.movementState).toBe('run');
  });

  it('accelerates more gradually in mid-air than on ground', () => {
    const groundP = createGroundedPlayer();
    const airP = new PlayerPhysics(100, 100, DEFAULT_PHYSICS_CONFIG);

    const moveRight: PlayerPhysicsInput = { moveX: 1, jumpHeld: false, jumpPressed: false };
    groundP.step(moveRight, FLOOR, DT);
    airP.step(moveRight, FLOOR, DT);

    expect(airP.state.vx).toBeGreaterThan(0);
    expect(airP.state.vx).toBeLessThan(groundP.state.vx);
  });

  it('decelerates predictably to rest on ground', () => {
    const p = createGroundedPlayer();
    const moveRight: PlayerPhysicsInput = { moveX: 1, jumpHeld: false, jumpPressed: false };
    for (let i = 0; i < 20; i += 1) {
      p.step(moveRight, FLOOR, DT);
    }
    const peakVx = p.state.vx;
    expect(peakVx).toBeGreaterThan(200);

    p.step(IDLE, FLOOR, DT);
    expect(p.state.vx).toBeLessThan(peakVx);

    for (let i = 0; i < 20; i += 1) {
      p.step(IDLE, FLOOR, DT);
    }
    expect(p.state.vx).toBe(0);
    expect(p.state.movementState).toBe('idle');
  });

  it('initiates jump with configured velocity and lifts off floor', () => {
    const p = createGroundedPlayer();
    p.step({ moveX: 0, jumpHeld: true, jumpPressed: true }, FLOOR, DT);

    expect(p.state.grounded).toBe(false);
    expect(p.state.vy).toBeLessThan(0);
    expect(p.state.y).toBeLessThan(300 - DEFAULT_PHYSICS_CONFIG.height);
    expect(p.state.movementState).toBe('jump');
  });

  it('supports variable jump height when releasing jump early vs holding', () => {
    const holdP = createGroundedPlayer();
    const tapP = createGroundedPlayer();

    holdP.step({ moveX: 0, jumpHeld: true, jumpPressed: true }, FLOOR, DT);
    tapP.step({ moveX: 0, jumpHeld: true, jumpPressed: true }, FLOOR, DT);

    // Release jump after 3 ticks for tapP.
    for (let i = 0; i < 3; i += 1) {
      holdP.step({ moveX: 0, jumpHeld: true, jumpPressed: false }, FLOOR, DT);
      tapP.step({ moveX: 0, jumpHeld: true, jumpPressed: false }, FLOOR, DT);
    }

    let holdMinY = holdP.state.y;
    let tapMinY = tapP.state.y;

    for (let i = 0; i < 45; i += 1) {
      holdP.step({ moveX: 0, jumpHeld: true, jumpPressed: false }, FLOOR, DT);
      tapP.step({ moveX: 0, jumpHeld: false, jumpPressed: false }, FLOOR, DT);
      holdMinY = Math.min(holdMinY, holdP.state.y);
      tapMinY = Math.min(tapMinY, tapP.state.y);
    }

    const groundTopY = 300 - DEFAULT_PHYSICS_CONFIG.height;
    const holdHeight = groundTopY - holdMinY;
    const tapHeight = groundTopY - tapMinY;

    expect(holdHeight).toBeGreaterThan(tapHeight + 25);
    expect(tapHeight).toBeGreaterThan(15);
  });

  it('executes buffered jump immediately upon landing', () => {
    const p = new PlayerPhysics(100, 240, DEFAULT_PHYSICS_CONFIG);
    // Falling toward floor y=300 (bottom y=270, 30px above floor).
    p.state.vy = 450;

    // Press jump mid-air just before landing.
    p.step({ moveX: 0, jumpHeld: true, jumpPressed: true }, FLOOR, DT);
    expect(p.state.jumpBufferTimer).toBeGreaterThan(0);

    let jumpedAfterLanding = false;
    let touchedFloor = false;
    for (let i = 0; i < 15; i += 1) {
      p.step({ moveX: 0, jumpHeld: true, jumpPressed: false }, FLOOR, DT);
      if (p.state.grounded) touchedFloor = true;
      if (touchedFloor && p.state.vy < -300) {
        jumpedAfterLanding = true;
        break;
      }
    }
    expect(jumpedAfterLanding).toBe(true);
  });

  it('allows jumping during coyote time after walking off a ledge, then expires', () => {
    const ledge: SolidRect[] = [{ x: 0, y: 300, width: 100, height: 32 }];
    const p = createGroundedPlayer(90, ledge);
    expect(p.state.grounded).toBe(true);

    // Move right off the edge (past x=100).
    for (let i = 0; i < 8; i += 1) {
      p.step({ moveX: 1, jumpHeld: false, jumpPressed: false }, ledge, DT);
    }
    expect(p.state.grounded).toBe(false);
    expect(p.state.coyoteTimer).toBeGreaterThan(0);

    // Coyote jump succeeds while timer > 0.
    p.step({ moveX: 1, jumpHeld: true, jumpPressed: true }, ledge, DT);
    expect(p.state.vy).toBeLessThan(-300);

    // Verify coyote timer expires cleanly when falling without jumping.
    const pExpire = createGroundedPlayer(90, ledge);
    for (let i = 0; i < 20; i += 1) {
      pExpire.step({ moveX: 1, jumpHeld: false, jumpPressed: false }, ledge, DT);
    }
    expect(pExpire.state.grounded).toBe(false);
    expect(pExpire.state.coyoteTimer).toBe(0);
    const vyBefore = pExpire.state.vy;
    pExpire.step({ moveX: 0, jumpHeld: true, jumpPressed: true }, ledge, DT);
    expect(pExpire.state.vy).toBeGreaterThanOrEqual(vyBefore);
  });

  it('detects walls, clamps downward speed during wall slide, and wall-jumps away', () => {
    const chamber: SolidRect[] = [
      { x: 0, y: 500, width: 500, height: 32 },
      { x: 200, y: 0, width: 32, height: 500 },
    ];
    // Start airborne right next to right wall at x = 200 - 22 = 178.
    const p = new PlayerPhysics(178, 150, DEFAULT_PHYSICS_CONFIG);
    p.state.vy = 400;
    p.refreshContacts(chamber);

    expect(p.state.touchingWallRight).toBe(true);
    expect(p.state.wallContactSide).toBe(1);

    // Hold toward the wall -> should wall-slide at <= wallSlideSpeed.
    for (let i = 0; i < 10; i += 1) {
      p.step({ moveX: 1, jumpHeld: false, jumpPressed: false }, chamber, DT);
    }
    expect(p.state.wallSliding).toBe(true);
    expect(p.state.movementState).toBe('wall-slide');
    expect(p.state.vy).toBeLessThanOrEqual(DEFAULT_PHYSICS_CONFIG.wallSlideSpeed + 1e-4);

    // Wall jump -> launches left (-X) and upward (-Y).
    p.step({ moveX: 1, jumpHeld: true, jumpPressed: true }, chamber, DT);
    expect(p.state.vx).toBeLessThan(-200);
    expect(p.state.vy).toBeLessThan(-400);
    expect(p.state.movementState).toBe('wall-jump');
  });

  it('stays deterministic across 30 FPS, 60 FPS, and 144 FPS render loops', () => {
    const chamber: SolidRect[] = [
      { x: 0, y: 400, width: 1000, height: 32 },
      { x: 350, y: 200, width: 32, height: 200 },
    ];

    function simulate(frameDeltaMs: number, frameCount: number): PlayerPhysics {
      const ts = new FixedTimestep(1000 / 60, 100, 6);
      const player = new PlayerPhysics(100, 400 - DEFAULT_PHYSICS_CONFIG.height, DEFAULT_PHYSICS_CONFIG);
      player.refreshContacts(chamber);

      let pendingJump = false;
      for (let f = 0; f < frameCount; f += 1) {
        // Trigger a single jump right at frame boundary matching ~0.25s elapsed.
        const elapsedMs = f * frameDeltaMs;
        const prevMs = (f - 1) * frameDeltaMs;
        if (elapsedMs >= 250 && prevMs < 250) {
          pendingJump = true;
        }
        const moveX: -1 | 0 | 1 = elapsedMs < 900 ? 1 : 0;
        const jumpHeld = elapsedMs >= 250 && elapsedMs < 550;

        ts.advance(frameDeltaMs, (dtSec) => {
          player.step({ moveX, jumpHeld, jumpPressed: pendingJump }, chamber, dtSec);
          pendingJump = false;
        });
      }
      return player;
    }

    // Run exactly 1.2s (1200ms) at 30 FPS, 60 FPS, and 144 FPS.
    const p30 = simulate(1000 / 30, 36);
    const p60 = simulate(1000 / 60, 72);
    const p144 = simulate(1000 / 144, 173);

    expect(Math.abs(p30.state.x - p60.state.x)).toBeLessThan(6);
    expect(Math.abs(p144.state.x - p60.state.x)).toBeLessThan(6);
    expect(Math.abs(p30.state.y - p60.state.y)).toBeLessThan(6);
    expect(Math.abs(p144.state.y - p60.state.y)).toBeLessThan(6);
  });
});
