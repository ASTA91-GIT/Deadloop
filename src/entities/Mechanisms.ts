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
  readonly variant?: 'girder' | 'hydraulic' | 'fragment' | 'precision';
}

export interface PhaseBarrier extends AABB {
  readonly id: string;
  /** Optional cycle: if omitted, barrier stays permanently active unless phased through. */
  readonly periodSec?: number;
  readonly onDurationSec?: number;
  readonly phaseOffsetSec?: number;
}

export interface CheckpointDef extends AABB {
  readonly id: string;
}

export interface GravityZone extends AABB {
  readonly id: string;
  /** Multiplier applied to gravity inside this zone (e.g. 0.55 low-g, 1.35 heavy-g). */
  readonly gravityScale: number;
}

// ---------------------------------------------------------------------------
// Reusable World-Specific Obstacle Controllers (Pure, Deterministic, 60 Hz)
// ---------------------------------------------------------------------------

export type TimedHazardKind =
  | 'electrical-arc'
  | 'steam-vent'
  | 'cutting-beam'
  | 'timeline-fracture'
  | 'energy-gate'
  | 'energy-column';

export type TimedPhase = 'idle' | 'warning' | 'active';

export interface TimedHazardDef extends AABB {
  readonly id: string;
  readonly kind: TimedHazardKind;
  readonly periodSec: number;
  readonly warningDurationSec: number;
  readonly onDurationSec: number;
  readonly phaseOffsetSec?: number;
}

export type MovingHazardKind = 'piston' | 'swing-beam';

export interface MovingHazardDef extends AABB {
  readonly id: string;
  readonly kind: MovingHazardKind;
  readonly endX: number;
  readonly endY: number;
  readonly speedPxPerSec: number;
  readonly phaseOffsetSec?: number;
}

export interface RuntimeMovingHazard {
  readonly def: MovingHazardDef;
  x: number;
  y: number;
  t: number;
  dir: 1 | -1;
}

export type FallingHazardKind = 'falling-slab' | 'falling-debris';
export type FallingPhase = 'armed' | 'warning' | 'falling' | 'impacted';

export interface FallingHazardDef extends AABB {
  readonly id: string;
  readonly kind: FallingHazardKind;
  readonly triggerRadiusX: number;
  readonly warningDurationSec: number;
  readonly fallSpeedPxPerSec: number;
  readonly stopY: number;
}

export interface RuntimeFallingHazard {
  readonly def: FallingHazardDef;
  x: number;
  y: number;
  phase: FallingPhase;
  timer: number;
}

export type RotatingHazardKind =
  | 'vent-fan'
  | 'industrial-gear'
  | 'energy-ring'
  | 'geometric-blade';

export interface RotatingHazardDef {
  readonly id: string;
  readonly kind: RotatingHazardKind;
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  readonly angularSpeedRad: number;
  readonly bladeCount: number;
  readonly phaseOffsetRad?: number;
  /** For energy rings: solid angular arc hazard band around the ring edge. */
  readonly ringThickness?: number;
}

export type StatePlatformKind =
  | 'crumbling'
  | 'unstable-bridge'
  | 'unstable-phase'
  | 'temporary'
  | 'disappearing';

export type StatePlatformPhase = 'solid' | 'warning' | 'gone';

export interface StatePlatformDef extends AABB {
  readonly id: string;
  readonly kind: StatePlatformKind;
  /** Touch-triggered collapse settings (crumbling / unstable-bridge). */
  readonly triggerDelaySec?: number;
  readonly respawnSec?: number;
  /** Cyclic settings (unstable-phase / temporary / disappearing). */
  readonly periodSec?: number;
  readonly solidDurationSec?: number;
  readonly warningDurationSec?: number;
  readonly phaseOffsetSec?: number;
}

export interface RuntimeStatePlatform {
  readonly def: StatePlatformDef;
  phase: StatePlatformPhase;
  timer: number;
  triggered: boolean;
}

export interface ConveyorBeltDef extends AABB {
  readonly id: string;
  /** Positive pushes right, negative pushes left (px/s). */
  readonly speedPxPerSec: number;
}

export interface ConduitLink {
  readonly id: string;
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
  readonly switchId: string;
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
  phaseBarriersActive: Record<string, boolean>;
  timedHazardPhases: Record<string, TimedPhase>;
  switchesPressed: Record<string, boolean>;
  doorsOpen: Record<string, boolean>;
  checkpointsActivated: Record<string, boolean>;
  movingPlatforms: RuntimeMovingPlatform[];
  movingHazards: RuntimeMovingHazard[];
  fallingHazards: RuntimeFallingHazard[];
  statePlatforms: RuntimeStatePlatform[];
  activeRespawnX: number;
  activeRespawnY: number;
}

export interface ExtraObstacleDefs {
  readonly timedHazards?: readonly TimedHazardDef[];
  readonly movingHazards?: readonly MovingHazardDef[];
  readonly fallingHazards?: readonly FallingHazardDef[];
  readonly statePlatforms?: readonly StatePlatformDef[];
  readonly conveyors?: readonly ConveyorBeltDef[];
  readonly phaseBarriers?: readonly PhaseBarrier[];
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

/** Forgiving inset check for active rectangular energy/machinery hazards. */
export function playerHitsHazardRect(player: AABB, rect: AABB, pad = 3): boolean {
  return rectsOverlap(player, {
    x: rect.x + pad,
    y: rect.y + pad,
    width: Math.max(2, rect.width - pad * 2),
    height: Math.max(2, rect.height - pad * 2),
  });
}

/**
 * Deterministic collision check for rotating hazards:
 *  - `industrial-gear`: inner circular core damage zone (slightly inset for fairness)
 *  - `vent-fan` / `geometric-blade`: hub + sweeping blade segments
 *  - `energy-ring`: thin circular arc band leaving safe core/gaps
 */
export function playerHitsRotatingHazard(
  player: AABB,
  haz: RotatingHazardDef,
  elapsedSec: number,
): boolean {
  const px = player.x + player.width * 0.5;
  const py = player.y + player.height * 0.5;
  const pRad = Math.min(player.width, player.height) * 0.44;
  const dx = px - haz.cx;
  const dy = py - haz.cy;
  const dist = Math.hypot(dx, dy);

  // Solid spinning wheels/saws/gears: hurt anywhere touching the visible wheel rim
  // (previously vent-fan used 4 thin spoke rays leaving huge dead zones between teeth).
  if (haz.kind === 'industrial-gear' || haz.kind === 'vent-fan') {
    return dist < haz.radius * 0.88 + pRad;
  }

  const angle = elapsedSec * haz.angularSpeedRad + (haz.phaseOffsetRad ?? 0);

  if (haz.kind === 'energy-ring') {
    const thickness = haz.ringThickness ?? 8;
    const onRing = Math.abs(dist - haz.radius) <= thickness * 0.5 + pRad;
    if (!onRing) return false;
    // Leave 2 predictable safe gaps around the rotating ring so players can slip through.
    const pointAngle = Math.atan2(dy, dx);
    const local = ((pointAngle - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const halfGap = 0.55;
    if (local < halfGap || local > Math.PI * 2 - halfGap) return false;
    if (Math.abs(local - Math.PI) < halfGap) return false;
    return true;
  }

  // Geometric blade hazards: center hub + sweeping blades matching visible sprite thickness.
  if (dist < 10 + pRad) return true;
  if (dist > haz.radius + pRad) return false;

  const blades = Math.max(2, haz.bladeCount);
  const bladeHalfThick = 7.5;
  for (let i = 0; i < blades; i += 1) {
    const a = angle + (i * Math.PI * 2) / blades;
    const bx = Math.cos(a);
    const by = Math.sin(a);
    const proj = dx * bx + dy * by;
    if (proj < 0 || proj > haz.radius) continue;
    const perp = Math.abs(-dx * by + dy * bx);
    if (perp <= bladeHalfThick + pRad) return true;
  }
  return false;
}

/** Deterministic helper: computes ping-pong t in [0,1] from elapsed time & phase offset. */
function initPingPong(dist: number, speed: number, phaseOffsetSec: number): { t: number; dir: 1 | -1 } {
  if (dist <= 0.001 || speed <= 0 || phaseOffsetSec === 0) return { t: 0, dir: 1 };
  const travel = (Math.abs(phaseOffsetSec) * speed) / dist;
  const cycle = travel % 2;
  return cycle <= 1 ? { t: cycle, dir: 1 } : { t: 2 - cycle, dir: -1 };
}

export function createMechanismState(
  spawnX: number,
  spawnY: number,
  movingDefs: readonly MovingPlatformDef[],
  extras: ExtraObstacleDefs = {},
): MechanismState {
  const movingHazards: RuntimeMovingHazard[] = (extras.movingHazards ?? []).map((def) => {
    const dist = Math.hypot(def.endX - def.x, def.endY - def.y);
    const init = initPingPong(dist, def.speedPxPerSec, def.phaseOffsetSec ?? 0);
    return {
      def,
      x: def.x + (def.endX - def.x) * init.t,
      y: def.y + (def.endY - def.y) * init.t,
      t: init.t,
      dir: init.dir,
    };
  });

  const fallingHazards: RuntimeFallingHazard[] = (extras.fallingHazards ?? []).map((def) => ({
    def,
    x: def.x,
    y: def.y,
    phase: 'armed',
    timer: 0,
  }));

  const statePlatforms: RuntimeStatePlatform[] = (extras.statePlatforms ?? []).map((def) => ({
    def,
    phase: 'solid',
    timer: 0,
    triggered: false,
  }));

  const phaseBarriersActive: Record<string, boolean> = {};
  for (const pb of extras.phaseBarriers ?? []) {
    phaseBarriersActive[pb.id] = true;
  }

  return {
    elapsedSec: 0,
    lasersActive: {},
    phaseBarriersActive,
    timedHazardPhases: {},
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
    movingHazards,
    fallingHazards,
    statePlatforms,
    activeRespawnX: spawnX,
    activeRespawnY: spawnY,
  };
}

/**
 * Resets transient hazard states (falling slabs, crumbling platforms, timers)
 * on instant respawn or level restart while keeping activated checkpoints if requested.
 */
export function resetTransientObstacles(state: MechanismState, keepCheckpoints = false): void {
  for (let i = 0; i < state.fallingHazards.length; i += 1) {
    const fh = state.fallingHazards[i];
    fh.x = fh.def.x;
    fh.y = fh.def.y;
    fh.phase = 'armed';
    fh.timer = 0;
  }
  for (let i = 0; i < state.statePlatforms.length; i += 1) {
    const sp = state.statePlatforms[i];
    sp.phase = 'solid';
    sp.timer = 0;
    sp.triggered = false;
  }
  if (!keepCheckpoints) {
    state.elapsedSec = 0;
    state.checkpointsActivated = {};
  }
}

/** Evaluates a timed hazard's phase deterministically: warning -> active -> idle. */
export function evaluateTimedPhase(
  elapsedSec: number,
  periodSec: number,
  warningDurationSec: number,
  onDurationSec: number,
  phaseOffsetSec = 0,
): TimedPhase {
  const period = Math.max(0.4, periodSec);
  const warn = Math.max(0, Math.min(period * 0.45, warningDurationSec));
  const on = Math.max(0.1, Math.min(period - warn, onDurationSec));
  const local = ((elapsedSec + phaseOffsetSec) % period + period) % period;
  if (local < warn) return 'warning';
  if (local < warn + on) return 'active';
  return 'idle';
}

/**
 * Deterministic fixed-tick step for all world mechanisms and reusable obstacle families.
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
  extras: ExtraObstacleDefs = {},
): { checkpointTriggered: string | null; switchFlipped: boolean; slabFell: boolean; platformCrumbled: boolean } {
  state.elapsedSec += dtSec;
  let slabFell = false;
  let platformCrumbled = false;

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

  // 2. Update ping-pong moving hazards (pistons, swinging beams).
  for (let i = 0; i < state.movingHazards.length; i += 1) {
    const mh = state.movingHazards[i];
    const dist = Math.hypot(mh.def.endX - mh.def.x, mh.def.endY - mh.def.y);
    if (dist <= 0.001 || mh.def.speedPxPerSec <= 0) continue;
    mh.t += (mh.def.speedPxPerSec / dist) * dtSec * mh.dir;
    if (mh.t >= 1) {
      mh.t = 1;
      mh.dir = -1;
    } else if (mh.t <= 0) {
      mh.t = 0;
      mh.dir = 1;
    }
    mh.x = mh.def.x + (mh.def.endX - mh.def.x) * mh.t;
    mh.y = mh.def.y + (mh.def.endY - mh.def.y) * mh.t;
  }

  // 3. Update timed lasers.
  for (let i = 0; i < lasers.length; i += 1) {
    const l = lasers[i];
    const period = Math.max(0.2, l.periodSec);
    const local = ((state.elapsedSec + (l.phaseOffsetSec ?? 0)) % period + period) % period;
    state.lasersActive[l.id] = local < l.onDurationSec;
  }

  // 4. Update alternating phase barriers (permanently active if periodSec omitted).
  const barriers = extras.phaseBarriers ?? [];
  for (let i = 0; i < barriers.length; i += 1) {
    const pb = barriers[i];
    if (!pb.periodSec || !pb.onDurationSec) {
      state.phaseBarriersActive[pb.id] = true;
    } else {
      const local = ((state.elapsedSec + (pb.phaseOffsetSec ?? 0)) % pb.periodSec + pb.periodSec) % pb.periodSec;
      state.phaseBarriersActive[pb.id] = local < pb.onDurationSec;
    }
  }

  // 5. Update shared timed hazards (electrical arcs, steam vents, cutting beams, timeline fractures, energy gates/columns).
  const timedList = extras.timedHazards ?? [];
  for (let i = 0; i < timedList.length; i += 1) {
    const th = timedList[i];
    state.timedHazardPhases[th.id] = evaluateTimedPhase(
      state.elapsedSec,
      th.periodSec,
      th.warningDurationSec,
      th.onDurationSec,
      th.phaseOffsetSec ?? 0,
    );
  }

  // 6. Update proximity-triggered falling slabs & debris.
  const playerCenterX = playerBox.x + playerBox.width * 0.5;
  for (let i = 0; i < state.fallingHazards.length; i += 1) {
    const fh = state.fallingHazards[i];
    if (fh.phase === 'armed') {
      const centerX = fh.def.x + fh.def.width * 0.5;
      if (Math.abs(playerCenterX - centerX) <= fh.def.triggerRadiusX && playerBox.y >= fh.def.y - 16) {
        fh.phase = 'warning';
        fh.timer = 0;
      }
    } else if (fh.phase === 'warning') {
      fh.timer += dtSec;
      if (fh.timer >= fh.def.warningDurationSec) {
        fh.phase = 'falling';
        fh.timer = 0;
        slabFell = true;
      }
    } else if (fh.phase === 'falling') {
      fh.y += fh.def.fallSpeedPxPerSec * dtSec;
      if (fh.y >= fh.def.stopY) {
        fh.y = fh.def.stopY;
        fh.phase = 'impacted';
        fh.timer = 0;
      }
    }
  }

  // 7. Update state-switching platforms (touch-crumble AND cyclic timeline/disappearing).
  for (let i = 0; i < state.statePlatforms.length; i += 1) {
    const sp = state.statePlatforms[i];
    const def = sp.def;
    const isTouchBased = def.kind === 'crumbling' || def.kind === 'unstable-bridge';

    if (isTouchBased) {
      if (sp.phase === 'solid') {
        const footY = playerBox.y + playerBox.height;
        const onTop =
          playerBox.x + playerBox.width > def.x + 2 &&
          playerBox.x < def.x + def.width - 2 &&
          Math.abs(footY - def.y) <= 5;
        if (onTop) {
          sp.triggered = true;
          sp.phase = 'warning';
          sp.timer = 0;
        }
      } else if (sp.phase === 'warning') {
        sp.timer += dtSec;
        if (sp.timer >= (def.triggerDelaySec ?? 0.55)) {
          sp.phase = 'gone';
          sp.timer = 0;
          platformCrumbled = true;
        }
      } else if (sp.phase === 'gone') {
        if ((def.respawnSec ?? 0) > 0) {
          sp.timer += dtSec;
          if (sp.timer >= (def.respawnSec ?? 3.0)) {
            sp.phase = 'solid';
            sp.timer = 0;
            sp.triggered = false;
          }
        }
      }
    } else {
      const period = Math.max(1.2, def.periodSec ?? 3.6);
      const solidDur = Math.max(0.4, def.solidDurationSec ?? 1.8);
      const warnDur = Math.max(0.2, Math.min(solidDur * 0.5, def.warningDurationSec ?? 0.55));
      const local = ((state.elapsedSec + (def.phaseOffsetSec ?? 0)) % period + period) % period;
      if (local < solidDur - warnDur) {
        sp.phase = 'solid';
      } else if (local < solidDur) {
        sp.phase = 'warning';
      } else {
        sp.phase = 'gone';
      }
    }
  }

  // 8. Evaluate pressure switches (player OR any active Echo holds a switch down).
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

  // 9. Evaluate checkpoints.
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

  return { checkpointTriggered, switchFlipped, slabFell, platformCrumbled };
}

/** Returns horizontal conveyor push (px/s) if grounded player stands on a conveyor belt. */
export function getConveyorPushSpeed(
  playerBox: AABB,
  grounded: boolean,
  conveyors: readonly ConveyorBeltDef[],
): number {
  if (!grounded || conveyors.length === 0) return 0;
  const footY = playerBox.y + playerBox.height;
  for (let i = 0; i < conveyors.length; i += 1) {
    const cb = conveyors[i];
    const horiz = playerBox.x + playerBox.width > cb.x + 2 && playerBox.x < cb.x + cb.width - 2;
    if (horiz && Math.abs(footY - cb.y) <= 5) {
      return cb.speedPxPerSec;
    }
  }
  return 0;
}

/** Builds the effective solid collision list for the current tick. */
export function buildActiveSolids(
  baseSolids: readonly SolidRect[],
  state: MechanismState,
  doors: readonly LinkedDoor[],
  phaseBarriers: readonly PhaseBarrier[],
  canCrossPhaseBarrier: boolean,
  conveyors: readonly ConveyorBeltDef[] = [],
): SolidRect[] {
  const result: SolidRect[] = [];
  for (let i = 0; i < baseSolids.length; i += 1) {
    result.push(baseSolids[i]);
  }
  for (let i = 0; i < conveyors.length; i += 1) {
    result.push(conveyors[i]);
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
  for (let i = 0; i < state.statePlatforms.length; i += 1) {
    const sp = state.statePlatforms[i];
    if (sp.phase !== 'gone') {
      result.push({
        id: sp.def.id,
        x: sp.def.x,
        y: sp.def.y,
        width: sp.def.width,
        height: sp.def.height,
      });
    }
  }
  for (let i = 0; i < doors.length; i += 1) {
    const d = doors[i];
    if (!state.doorsOpen[d.id]) {
      result.push(d);
    }
  }
  if (!canCrossPhaseBarrier) {
    for (let i = 0; i < phaseBarriers.length; i += 1) {
      const pb = phaseBarriers[i];
      if (state.phaseBarriersActive[pb.id] !== false) {
        result.push(pb);
      }
    }
  }
  return result;
}
