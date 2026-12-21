import { CollisionResolver } from './CollisionResolver';
import {
  CollisionResult,
  GroundState,
  MovementState,
  PlayerPhysicsInput,
  PlayerPhysicsState,
  SolidRect,
  WallState,
} from './CollisionTypes';
import { detectGround } from './GroundDetection';
import { DEFAULT_PHYSICS_CONFIG, PhysicsConfig } from './PhysicsConfig';
import { detectWalls } from './WallDetection';

function moveToward(current: number, target: number, maxDelta: number): number {
  const diff = target - current;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

/**
 * Pure, deterministic precision-platformer player physics controller.
 * Independent of Phaser so it can be stepped identically in browser and Vitest.
 * All per-tick scratch structures are pre-allocated to avoid GC pressure.
 */
export class PlayerPhysics {
  readonly config: PhysicsConfig;
  readonly state: PlayerPhysicsState;

  private readonly resolver = new CollisionResolver();
  private readonly collisionResult: CollisionResult = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    hitFloor: false,
    hitCeiling: false,
    hitWallLeft: false,
    hitWallRight: false,
  };
  private readonly groundState: GroundState = {
    grounded: false,
    contactY: 0,
  };
  private readonly wallState: WallState = {
    touchingLeft: false,
    touchingRight: false,
    contactSide: 0,
    wallX: 0,
  };

  constructor(
    spawnX: number,
    spawnY: number,
    config: PhysicsConfig = DEFAULT_PHYSICS_CONFIG,
  ) {
    this.config = config;
    this.state = {
      x: spawnX,
      y: spawnY,
      prevX: spawnX,
      prevY: spawnY,
      width: config.width,
      height: config.height,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      touchingCeiling: false,
      touchingWallLeft: false,
      touchingWallRight: false,
      wallContactSide: 0,
      lastWallSide: 0,
      wallSliding: false,
      isJumping: false,
      jumpCutApplied: false,
      coyoteTimer: 0,
      wallCoyoteTimer: 0,
      jumpBufferTimer: 0,
      wallJumpLockTimer: 0,
      movementState: 'idle',
    };
  }

  /** Shifts player position (and prev position for smooth interpolation), e.g., when riding a moving platform. */
  translate(dx: number, dy: number): void {
    const s = this.state;
    s.x += dx;
    s.y += dy;
    s.prevX += dx;
    s.prevY += dy;
  }

  /** Resets position, velocity, contacts, and timers cleanly. */
  reset(spawnX: number, spawnY: number): void {
    const s = this.state;
    s.x = spawnX;
    s.y = spawnY;
    s.prevX = spawnX;
    s.prevY = spawnY;
    s.vx = 0;
    s.vy = 0;
    s.facing = 1;
    s.grounded = false;
    s.touchingCeiling = false;
    s.touchingWallLeft = false;
    s.touchingWallRight = false;
    s.wallContactSide = 0;
    s.lastWallSide = 0;
    s.wallSliding = false;
    s.isJumping = false;
    s.jumpCutApplied = false;
    s.coyoteTimer = 0;
    s.wallCoyoteTimer = 0;
    s.jumpBufferTimer = 0;
    s.wallJumpLockTimer = 0;
    s.movementState = 'idle';
  }

  /** Re-evaluates contact state without advancing time (useful immediately after spawn/reset). */
  refreshContacts(solids: readonly SolidRect[]): void {
    const s = this.state;
    const cfg = this.config;

    const g = detectGround(
      s.x,
      s.y,
      s.width,
      s.height,
      solids,
      cfg.groundProbeDistance,
      cfg.sweepEpsilon,
      this.groundState,
    );
    const w = detectWalls(
      s.x,
      s.y,
      s.width,
      s.height,
      solids,
      cfg.wallProbeDistance,
      cfg.sweepEpsilon,
      this.wallState,
    );

    s.grounded = g.grounded && s.vy >= 0;
    s.touchingWallLeft = w.touchingLeft;
    s.touchingWallRight = w.touchingRight;
    s.wallContactSide = w.contactSide;
    if (s.grounded) {
      s.coyoteTimer = cfg.coyoteTime;
    }
    if (s.wallContactSide !== 0) {
      s.lastWallSide = s.wallContactSide;
      s.wallCoyoteTimer = cfg.wallCoyoteTime;
    }
  }

  /**
   * Advances simulation by a single fixed timestep `dtSec`.
   * Optional `gravityScale` supports World 3/4 variable gravity zones.
   */
  step(
    input: PlayerPhysicsInput,
    solids: readonly SolidRect[],
    dtSec: number,
    gravityScale = 1,
  ): void {
    const s = this.state;
    const cfg = this.config;

    s.prevX = s.x;
    s.prevY = s.y;

    // 1. Update forgiveness & lock timers.
    s.coyoteTimer = Math.max(0, s.coyoteTimer - dtSec);
    s.wallCoyoteTimer = Math.max(0, s.wallCoyoteTimer - dtSec);
    s.jumpBufferTimer = Math.max(0, s.jumpBufferTimer - dtSec);
    s.wallJumpLockTimer = Math.max(0, s.wallJumpLockTimer - dtSec);

    if (input.jumpPressed) {
      s.jumpBufferTimer = cfg.jumpBufferTime;
    }

    // Maintain coyote timers from active contacts before evaluating jump.
    if (s.grounded) {
      s.coyoteTimer = cfg.coyoteTime;
    }
    if (s.wallContactSide !== 0) {
      s.wallCoyoteTimer = cfg.wallCoyoteTime;
      s.lastWallSide = s.wallContactSide;
    }

    // 2. Process buffered ground/coyote jump or wall jump.
    let didWallJump = false;
    if (s.jumpBufferTimer > 0) {
      if (s.grounded || s.coyoteTimer > 0) {
        s.vy = cfg.jumpVelocity;
        s.grounded = false;
        s.coyoteTimer = 0;
        s.jumpBufferTimer = 0;
        s.isJumping = true;
        s.jumpCutApplied = false;
        s.wallSliding = false;
        s.wallJumpLockTimer = 0;
      } else if (s.wallCoyoteTimer > 0 && s.lastWallSide !== 0) {
        // Launch away from the wall.
        s.vx = -s.lastWallSide * cfg.wallJumpVelocityX;
        s.vy = cfg.wallJumpVelocityY;
        s.facing = s.vx >= 0 ? 1 : -1;
        s.wallCoyoteTimer = 0;
        s.jumpBufferTimer = 0;
        s.wallJumpLockTimer = cfg.wallJumpLockTime;
        s.isJumping = true;
        s.jumpCutApplied = false;
        s.wallSliding = false;
        didWallJump = true;
      }
    }

    // 3. Variable jump height: release jump while ascending to cut upward momentum once.
    if (!input.jumpHeld && s.vy < 0 && s.isJumping && !s.jumpCutApplied) {
      s.vy *= cfg.jumpCutMultiplier;
      s.jumpCutApplied = true;
    }

    // 4. Horizontal acceleration / deceleration / turn boost.
    if (s.wallJumpLockTimer <= 0) {
      if (input.moveX !== 0) {
        s.facing = input.moveX;
        const targetVx = input.moveX * cfg.maxRunSpeed;
        const reversing = s.vx !== 0 && Math.sign(s.vx) !== input.moveX;
        const rate = s.grounded
          ? reversing
            ? cfg.groundTurnAcceleration
            : cfg.groundAcceleration
          : reversing
            ? cfg.airTurnAcceleration
            : cfg.airAcceleration;
        s.vx = moveToward(s.vx, targetVx, rate * dtSec);
      } else {
        const decel = s.grounded ? cfg.groundDeceleration : cfg.airDeceleration;
        s.vx = moveToward(s.vx, 0, decel * dtSec);
      }
    }

    // 5. Gravity & wall-slide clamping.
    let gravMultiplier = 1;
    if (!s.grounded && Math.abs(s.vy) < cfg.apexSpeedThreshold) {
      gravMultiplier = cfg.apexGravityMultiplier;
    } else if (s.vy > 0) {
      gravMultiplier = cfg.fallGravityMultiplier;
    }
    s.vy += cfg.gravity * gravMultiplier * gravityScale * dtSec;

    const pressingIntoWall =
      (s.touchingWallLeft && input.moveX < 0) ||
      (s.touchingWallRight && input.moveX > 0);

    if (!s.grounded && pressingIntoWall && s.vy > 0) {
      s.wallSliding = true;
      if (s.vy > cfg.wallSlideSpeed) {
        s.vy = cfg.wallSlideSpeed;
      }
    } else {
      s.wallSliding = false;
      if (s.vy > cfg.maxFallSpeed) {
        s.vy = cfg.maxFallSpeed;
      }
    }

    // 6. Swept AABB collision resolution.
    const dx = s.vx * dtSec;
    const dy = s.vy * dtSec;
    const col = this.resolver.resolve(
      s.x,
      s.y,
      s.width,
      s.height,
      s.vx,
      s.vy,
      dx,
      dy,
      solids,
      cfg.maxSweepIterations,
      cfg.sweepEpsilon,
      this.collisionResult,
    );

    s.x = col.x;
    s.y = col.y;
    s.vx = col.vx;
    s.vy = col.vy;
    s.touchingCeiling = col.hitCeiling;

    // 7. Update post-resolution contacts & timers.
    const groundProbe = detectGround(
      s.x,
      s.y,
      s.width,
      s.height,
      solids,
      cfg.groundProbeDistance,
      cfg.sweepEpsilon,
      this.groundState,
    );
    const wallProbe = detectWalls(
      s.x,
      s.y,
      s.width,
      s.height,
      solids,
      cfg.wallProbeDistance,
      cfg.sweepEpsilon,
      this.wallState,
    );

    s.grounded = (col.hitFloor || groundProbe.grounded) && s.vy >= 0;
    s.touchingWallLeft = col.hitWallLeft || wallProbe.touchingLeft;
    s.touchingWallRight = col.hitWallRight || wallProbe.touchingRight;

    if (s.touchingWallLeft && !s.touchingWallRight) {
      s.wallContactSide = -1;
    } else if (s.touchingWallRight && !s.touchingWallLeft) {
      s.wallContactSide = 1;
    } else if (s.touchingWallLeft && s.touchingWallRight) {
      s.wallContactSide = wallProbe.contactSide !== 0 ? wallProbe.contactSide : -1;
    } else {
      s.wallContactSide = 0;
    }

    if (s.grounded) {
      s.coyoteTimer = cfg.coyoteTime;
      s.isJumping = false;
      s.jumpCutApplied = false;
      s.wallSliding = false;
    }

    if (col.hitCeiling) {
      s.isJumping = false;
    }

    if (s.wallContactSide !== 0) {
      s.wallCoyoteTimer = cfg.wallCoyoteTime;
      s.lastWallSide = s.wallContactSide;
    }

    // Re-evaluate wallSliding cleanly if contact was lost during movement.
    if (s.grounded || s.wallContactSide === 0 || s.vy <= 0) {
      s.wallSliding = false;
    } else if (
      (s.touchingWallLeft && input.moveX < 0) ||
      (s.touchingWallRight && input.moveX > 0)
    ) {
      s.wallSliding = true;
    }

    // 8. Derive human-readable movement state.
    s.movementState = this.resolveMovementState(didWallJump);
  }

  private resolveMovementState(didWallJump: boolean): MovementState {
    const s = this.state;
    if (didWallJump || (!s.grounded && s.wallJumpLockTimer > 0)) {
      return 'wall-jump';
    }
    if (s.wallSliding) {
      return 'wall-slide';
    }
    if (!s.grounded) {
      return s.vy < 0 ? 'jump' : 'fall';
    }
    if (Math.abs(s.vx) > 8) {
      return 'run';
    }
    return 'idle';
  }
}
