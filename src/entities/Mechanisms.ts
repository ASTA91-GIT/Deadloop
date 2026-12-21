import { AABB, SolidRect } from '../physics/CollisionTypes';

export interface SpikeHazard extends AABB {
  readonly id: string;
  readonly orientation: 'up' | 'down' | 'left' | 'right';
}

export interface LaserHazard extends AABB {
  readonly id: string;
  readonly periodSec: number;
  readonly onDurationSec: number;
  readonly phaseOffsetSec?: number;
}

export interface PressureSwitch extends AABB {
  readonly id: string;
  readonly targetDoorId: string;
}

export interface LinkedDoor extends AABB {
  readonly id: string;
}

export interface MovingPlatformDef {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly endX: number;
  readonly endY: number;
  readonly speedPxPerSec: number;
}

export interface PhaseBarrier extends AABB {
  readonly id: string;
}

export interface CheckpointDef extends AABB {
  readonly id: string;
}

export interface GravityZone extends AABB {
  readonly id: string;
  /** Multiplier applied to gravity inside this zone (e.g. 0.55 low-g, 1.35 heavy-g). */
  readonly gravityScale: number;
}

export interface RuntimeMovingPlatform {
  readonly def: MovingPlatformDef;
  x: number;
  y: number;
  dx: number;
  dy: number;
  t: number; // 0..1 ping-pong parameter
  dir: 1 | -1;
}

export interface MechanismState {
  elapsedSec: number;
  lasersActive: Record<string, boolean>;
  switchesPressed: Record<string, boolean>;
  doorsOpen: Record<string, boolean>;
  checkpointsActivated: Record<string, boolean>;
  movingPlatforms: RuntimeMovingPlatform[];
  activeRespawnX: number;
  activeRespawnY: number;
}

export function rectsOverlap(a: AABB, b: AABB): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/** Slightly forgiving inset hitbox for spikes so near-misses feel fair like Celeste. */
export function playerHitsSpike(player: AABB, spike: SpikeHazard): boolean {
  const pad = 4;
  return rectsOverlap(player, {
    x: spike.x + pad,
    y: spike.y + pad,
    width: Math.max(2, spike.width - pad * 2),
    height: Math.max(2, spike.height - pad * 2),
  });
}

export function createMechanismState(
  spawnX: number,
  spawnY: number,
  movingDefs: readonly MovingPlatformDef[],
): MechanismState {
  return {
    elapsedSec: 0,
    lasersActive: {},
    switchesPressed: {},
    doorsOpen: {},
    checkpointsActivated: {},
    movingPlatforms: movingDefs.map((def) => ({
      def,
      x: def.x,
      y: def.y,
      dx: 0,
      dy: 0,
      t: 0,
      dir: 1,
    })),
    activeRespawnX: spawnX,
    activeRespawnY: spawnY,
  };
}

/**
 * Deterministic fixed-tick step for moving platforms, timed lasers, switches, doors,
 * checkpoints, and phase-barrier/gravity queries.
 */
export function stepMechanisms(
  state: MechanismState,
  dtSec: number,
  playerBox: AABB,
  anyEchoOverlaps: (box: AABB) => boolean,
  lasers: readonly LaserHazard[],
  switches: readonly PressureSwitch[],
  doors: readonly LinkedDoor[],
  checkpoints: readonly CheckpointDef[],
): { checkpointTriggered: string | null; switchFlipped: boolean } {
  state.elapsedSec += dtSec;

  // 1. Update ping-pong moving platforms deterministically.
  for (let i = 0; i < state.movingPlatforms.length; i += 1) {
    const mp = state.movingPlatforms[i];
    const dist = Math.hypot(mp.def.endX - mp.def.x, mp.def.endY - mp.def.y);
    if (dist <= 0.001 || mp.def.speedPxPerSec <= 0) {
      mp.dx = 0;
      mp.dy = 0;
      continue;
    }
    const prevX = mp.x;
    const prevY = mp.y;
    mp.t += (mp.def.speedPxPerSec / dist) * dtSec * mp.dir;
    if (mp.t >= 1) {
      mp.t = 1;
      mp.dir = -1;
    } else if (mp.t <= 0) {
      mp.t = 0;
      mp.dir = 1;
    }
    mp.x = mp.def.x + (mp.def.endX - mp.def.x) * mp.t;
    mp.y = mp.def.y + (mp.def.endY - mp.def.y) * mp.t;
    mp.dx = mp.x - prevX;
    mp.dy = mp.y - prevY;
  }

  // 2. Update timed laser beams.
  for (let i = 0; i < lasers.length; i += 1) {
    const l = lasers[i];
    const period = Math.max(0.2, l.periodSec);
    const local = ((state.elapsedSec + (l.phaseOffsetSec ?? 0)) % period + period) % period;
    state.lasersActive[l.id] = local < l.onDurationSec;
  }

  // 3. Evaluate pressure switches (player OR any active Echo holds a switch down).
  let switchFlipped = false;
  const doorShouldOpen: Record<string, boolean> = {};
  for (let i = 0; i < doors.length; i += 1) {
    doorShouldOpen[doors[i].id] = false;
  }
  for (let i = 0; i < switches.length; i += 1) {
    const sw = switches[i];
    const pressed = rectsOverlap(playerBox, sw) || anyEchoOverlaps(sw);
    if (Boolean(state.switchesPressed[sw.id]) !== pressed) {
      switchFlipped = true;
    }
    state.switchesPressed[sw.id] = pressed;
    if (pressed) {
      doorShouldOpen[sw.targetDoorId] = true;
    }
  }
  for (let i = 0; i < doors.length; i += 1) {
    state.doorsOpen[doors[i].id] = Boolean(doorShouldOpen[doors[i].id]);
  }

  // 4. Evaluate checkpoints.
  let checkpointTriggered: string | null = null;
  for (let i = 0; i < checkpoints.length; i += 1) {
    const cp = checkpoints[i];
    if (!state.checkpointsActivated[cp.id] && rectsOverlap(playerBox, cp)) {
      state.checkpointsActivated[cp.id] = true;
      state.activeRespawnX = cp.x + Math.max(0, (cp.width - playerBox.width) * 0.5);
      state.activeRespawnY = cp.y + cp.height - playerBox.height;
      checkpointTriggered = cp.id;
    }
  }

  return { checkpointTriggered, switchFlipped };
}

/** Builds the effective solid collision list for the current tick. */
export function buildActiveSolids(
  baseSolids: readonly SolidRect[],
  state: MechanismState,
  doors: readonly LinkedDoor[],
  phaseBarriers: readonly PhaseBarrier[],
  canCrossPhaseBarrier: boolean,
): SolidRect[] {
  const result: SolidRect[] = [];
  for (let i = 0; i < baseSolids.length; i += 1) {
    result.push(baseSolids[i]);
  }
  for (let i = 0; i < state.movingPlatforms.length; i += 1) {
    const mp = state.movingPlatforms[i];
    result.push({
      id: mp.def.id,
      x: mp.x,
      y: mp.y,
      width: mp.def.width,
      height: mp.def.height,
    });
  }
  for (let i = 0; i < doors.length; i += 1) {
    const d = doors[i];
    if (!state.doorsOpen[d.id]) {
      result.push(d);
    }
  }
  if (!canCrossPhaseBarrier) {
    for (let i = 0; i < phaseBarriers.length; i += 1) {
      result.push(phaseBarriers[i]);
    }
  }
  return result;
}
