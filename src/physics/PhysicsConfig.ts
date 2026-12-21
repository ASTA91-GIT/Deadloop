/**
 * Centralized, deterministic precision-platformer physics tuning parameters.
 * Units: pixels (px), seconds (s), px/s, px/s².
 * Zero Phaser dependencies so physics runs identically in browser and Node tests.
 */
export interface PhysicsConfig {
  // Player hitbox dimensions (top-left AABB).
  readonly width: number;
  readonly height: number;

  // Horizontal movement.
  readonly maxRunSpeed: number;
  readonly groundAcceleration: number;
  readonly groundDeceleration: number;
  readonly groundTurnAcceleration: number;
  readonly airAcceleration: number;
  readonly airDeceleration: number;
  readonly airTurnAcceleration: number;

  // Vertical movement & gravity.
  readonly gravity: number;
  readonly fallGravityMultiplier: number;
  readonly apexGravityMultiplier: number;
  readonly apexSpeedThreshold: number;
  readonly maxFallSpeed: number;

  // Jumping & forgiveness windows.
  readonly jumpVelocity: number;
  readonly jumpCutMultiplier: number;
  readonly jumpBufferTime: number;
  readonly coyoteTime: number;

  // Wall interaction.
  readonly wallSlideSpeed: number;
  readonly wallJumpVelocityX: number;
  readonly wallJumpVelocityY: number;
  readonly wallJumpLockTime: number;
  readonly wallCoyoteTime: number;

  // Collision & probe tolerances.
  readonly groundProbeDistance: number;
  readonly wallProbeDistance: number;
  readonly sweepEpsilon: number;
  readonly maxSweepIterations: number;
}

export const DEFAULT_PHYSICS_CONFIG: PhysicsConfig = {
  width: 22,
  height: 30,

  maxRunSpeed: 280,
  groundAcceleration: 2600,
  groundDeceleration: 3200,
  groundTurnAcceleration: 3800,
  airAcceleration: 1850,
  airDeceleration: 1200,
  airTurnAcceleration: 2400,

  gravity: 1650,
  fallGravityMultiplier: 1.35,
  apexGravityMultiplier: 0.72,
  apexSpeedThreshold: 65,
  maxFallSpeed: 760,

  jumpVelocity: -545,
  jumpCutMultiplier: 0.48,
  jumpBufferTime: 0.12,
  coyoteTime: 0.1,

  wallSlideSpeed: 125,
  wallJumpVelocityX: 315,
  wallJumpVelocityY: -520,
  wallJumpLockTime: 0.11,
  wallCoyoteTime: 0.1,

  groundProbeDistance: 2,
  wallProbeDistance: 2,
  sweepEpsilon: 1e-6,
  maxSweepIterations: 4,
};
