export interface AABB {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SolidRect extends AABB {
  readonly id?: string;
}

/** -1 = touching wall to the left, 1 = touching wall to the right, 0 = no wall contact. */
export type WallContactSide = -1 | 0 | 1;

export type MovementState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'wall-slide'
  | 'wall-jump';

export interface SweepHit {
  collided: boolean;
  toi: number;
  normalX: -1 | 0 | 1;
  normalY: -1 | 0 | 1;
  solidX: number;
  solidY: number;
  solidW: number;
  solidH: number;
}

export interface CollisionResult {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hitFloor: boolean;
  hitCeiling: boolean;
  hitWallLeft: boolean;
  hitWallRight: boolean;
}

export interface GroundState {
  grounded: boolean;
  contactY: number;
}

export interface WallState {
  touchingLeft: boolean;
  touchingRight: boolean;
  contactSide: WallContactSide;
  wallX: number;
}

export interface PlayerPhysicsInput {
  readonly moveX: -1 | 0 | 1;
  readonly jumpHeld: boolean;
  readonly jumpPressed: boolean;
}

export interface PlayerPhysicsState {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  facing: -1 | 1;
  grounded: boolean;
  touchingCeiling: boolean;
  touchingWallLeft: boolean;
  touchingWallRight: boolean;
  wallContactSide: WallContactSide;
  lastWallSide: WallContactSide;
  wallSliding: boolean;
  isJumping: boolean;
  jumpCutApplied: boolean;
  coyoteTimer: number;
  wallCoyoteTimer: number;
  jumpBufferTimer: number;
  wallJumpLockTimer: number;
  movementState: MovementState;
}
