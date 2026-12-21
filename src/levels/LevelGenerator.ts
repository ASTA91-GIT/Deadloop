import { DISPLAY } from '../core/Constants';
import {
  CheckpointDef,
  ConduitLink,
  ConveyorBeltDef,
  FallingHazardDef,
  GravityZone,
  LaserHazard,
  LinkedDoor,
  MovingHazardDef,
  MovingPlatformDef,
  PhaseBarrier,
  PressureSwitch,
  RotatingHazardDef,
  SpikeHazard,
  StatePlatformDef,
  TimedHazardDef,
} from '../entities/Mechanisms';
import { SolidRect } from '../physics/CollisionTypes';
import { LevelDefinition } from './LevelTypes';

function bounds(): SolidRect[] {
  return [
    { id: 'floor-main', x: 0, y: 612, width: DISPLAY.WIDTH, height: DISPLAY.HEIGHT - 612 },
    { id: 'ceiling-main', x: 0, y: 0, width: DISPLAY.WIDTH, height: 48 },
    { id: 'wall-left', x: 0, y: 48, width: 48, height: 564 },
    { id: 'wall-right', x: DISPLAY.WIDTH - 48, y: 48, width: 48, height: 564 },
  ];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(worldId: string, index: number): number {
  let h = 2166136261;
  const s = `${worldId}#${index}`;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

type Archetype =
  | 'stair-dash'
  | 'shaft-ascent'
  | 'moving-express'
  | 'laser-corridor'
  | 'echo-vault'
  | 'phase-airlock'
  | 'gravity-well'
  | 'grand-gauntlet';

const ADJECTIVES: Record<string, ReadonlyArray<string>> = {
  'world-01': ['CINDER', 'SCORCHED', 'ASHEN', 'EMBER', 'BRUTAL', 'MOLTEN', 'BLAZING', 'FALLING', 'RUTHLESS', 'SEARED'],
  'world-02': ['IRON', 'SAVAGE', 'BLOOD', 'FORGED', 'SEALED', 'CRUSHING', 'PISTON', 'ECHO', 'GRIM', 'COLD'],
  'world-03': ['FRACTAL', 'GLITCHED', 'WARPED', 'SHATTER', 'PHASE', 'LETHAL', 'MIRAGE', 'TWISTED', 'ZERO', 'HOLLOW'],
  'world-04': ['APEX', 'FATAL', 'OMEGA', 'CRIMSON', 'SAVAGE', 'FINAL', 'VOID', 'INFINITE', 'DEADLINE', 'ZERO-PULSE'],
};

const NOUNS: Record<Archetype, ReadonlyArray<string>> = {
  'stair-dash': ['RUNWAY', 'OVERPASS', 'CATWALK', 'SPAN', 'LEDGE'],
  'shaft-ascent': ['CHIMNEY', 'SHAFT', 'SPIRE', 'WELL', 'ASCENT'],
  'moving-express': ['TRANSIT', 'FERRY', 'GANTRY', 'RAIL', 'EXPRESS'],
  'laser-corridor': ['BEAMWAY', 'CORRIDOR', 'GRID', 'PURGE', 'GATE'],
  'echo-vault': ['VAULT', 'CHAMBER', 'RELAY', 'ARCHIVE', 'LOCK'],
  'phase-airlock': ['AIRLOCK', 'BARRIER', 'VEIL', 'RIFT', 'PORTAL'],
  'gravity-well': ['WELL', 'TILT', 'LIFT', 'UPDRAFT', 'DRIFT'],
  'grand-gauntlet': ['GAUNTLET', 'TRIAL', 'CRUCIBLE', 'NEXUS', 'LOOP'],
};

function pickArchetype(worldId: string, index: number, rand: () => number): Archetype {
  if (index === 100 || index === 50 || index === 99) return 'grand-gauntlet';
  const pools: Record<string, Archetype[]> = {
    'world-01': [
      'stair-dash', 'stair-dash', 'shaft-ascent', 'shaft-ascent',
      'moving-express', 'moving-express',
      ...(index >= 41 ? (['laser-corridor'] as Archetype[]) : []),
      ...(index >= 61 ? (['echo-vault', 'phase-airlock'] as Archetype[]) : []),
    ],
    'world-02': [
      'laser-corridor', 'laser-corridor', 'moving-express',
      ...(index >= 21 ? (['shaft-ascent'] as Archetype[]) : []),
      ...(index >= 41 ? (['echo-vault'] as Archetype[]) : []),
      ...(index >= 61 ? (['phase-airlock'] as Archetype[]) : []),
    ],
    'world-03': [
      'phase-airlock', 'phase-airlock', 'gravity-well', 'gravity-well',
      ...(index >= 41 ? (['moving-express'] as Archetype[]) : []),
      ...(index >= 61 ? (['echo-vault'] as Archetype[]) : []),
      ...(index >= 81 ? (['grand-gauntlet'] as Archetype[]) : []),
    ],
    'world-04': [
      'laser-corridor', 'gravity-well', 'phase-airlock', 'shaft-ascent',
      ...(index >= 41 ? (['moving-express'] as Archetype[]) : []),
      ...(index >= 61 ? (['echo-vault', 'grand-gauntlet'] as Archetype[]) : []),
    ],
  };
  const pool = pools[worldId] ?? pools['world-01'];
  return pool[Math.floor(rand() * pool.length)];
}

/**
 * Adds world-matched signature environmental obstacles deterministically following
 * the 6-tier difficulty curve:
 *   1-20   individual signature hazards
 *   21-40  combine two hazard types
 *   41-60  moving & timed hazards
 *   61-80  advanced combos & Echo challenges
 *   81-99  high-difficulty mastery
 *   100    boss arena pinnacle
 */
function buildSpecialEncounter(worldId: string, index: number): LevelDefinition {
  const solids: SolidRect[] = [...bounds()];
  const spikes: SpikeHazard[] = [];
  const lasers: LaserHazard[] = [];
  const switches: PressureSwitch[] = [];
  const doors: LinkedDoor[] = [];
  const movingPlatforms: MovingPlatformDef[] = [];
  const phaseBarriers: PhaseBarrier[] = [];
  const checkpoints: CheckpointDef[] = [];
  const gravityZones: GravityZone[] = [];
  const timedHazards: TimedHazardDef[] = [];
  const movingHazards: MovingHazardDef[] = [];
  const fallingHazards: FallingHazardDef[] = [];
  const rotatingHazards: RotatingHazardDef[] = [];
  const statePlatforms: StatePlatformDef[] = [];
  const conveyors: ConveyorBeltDef[] = [];
  const conduits: ConduitLink[] = [];

  const isFinale = index >= 99;
  let name = 'SPECIAL ENCOUNTER';
  let hint = '';
  let parTimeSec = 20;
  let maxEchoes = 2;
  let goalX = 1116;
  let goalY = 300;

  if (worldId === 'world-01') {
    name = isFinale ? 'COLLAPSING TOWER' : 'ESCAPE THE RUINS';
    hint = 'ASHFALL ESCAPE: Don’t linger — crumbling decks, falling slabs & electric arcs!';
    goalY = 310;
    statePlatforms.push(
      { id: 'c1', x: 210, y: 540, width: 112, height: 18, kind: 'crumbling', triggerDelaySec: 0.55, respawnSec: 2.8 },
      { id: 'c2', x: 378, y: 486, width: 108, height: 18, kind: 'unstable-bridge', triggerDelaySec: 0.5, respawnSec: 2.8 },
      { id: 'c3', x: 548, y: 428, width: 108, height: 18, kind: 'crumbling', triggerDelaySec: 0.5, respawnSec: 2.8 },
      { id: 'c4', x: 742, y: 374, width: 112, height: 18, kind: 'unstable-bridge', triggerDelaySec: 0.45, respawnSec: 2.8 },
    );
    solids.push({ id: 'high-goal-deck', x: 990, y: goalY, width: 196, height: 20 });
    checkpoints.push({ id: 'cp1', x: 590, y: 380, width: 24, height: 48 });
    fallingHazards.push(
      { id: 'fs1', kind: 'falling-slab', x: 270, y: 120, width: 58, height: 26, triggerRadiusX: 90, warningDurationSec: 0.5, fallSpeedPxPerSec: 460, stopY: 584 },
      { id: 'fs2', kind: 'falling-debris', x: 640, y: 96, width: 34, height: 24, triggerRadiusX: 110, warningDurationSec: 0.45, fallSpeedPxPerSec: 520, stopY: 588 },
    );
    timedHazards.push(
      { id: 'ea1', kind: 'electrical-arc', x: 506, y: 260, width: 20, height: 220, periodSec: 2.2, warningDurationSec: 0.5, onDurationSec: 0.75 },
    );
    movingHazards.push(
      { id: 'sb1', kind: 'swing-beam', x: 868, y: 180, width: 64, height: 18, endX: 868, endY: 320, speedPxPerSec: 125 },
    );
    rotatingHazards.push(
      { id: 'vf1', kind: 'vent-fan', cx: 432, cy: 268, radius: 42, angularSpeedRad: 2.5, bladeCount: 4 },
    );
    spikes.push({ id: 's-floor', x: 200, y: 596, width: 990, height: 16, orientation: 'up' });
  } else if (worldId === 'world-02') {
    name = isFinale ? 'THE ASSEMBLY LINE' : 'FOUNDRY GAUNTLET';
    hint = 'IRONWOMB: Ride conveyors, dodge crushing pistons, steam vents & saws!';
    goalY = 390;
    conveyors.push(
      { id: 'cv1', x: 220, y: 540, width: 210, height: 18, speedPxPerSec: 105 },
      { id: 'cv2', x: 520, y: 472, width: 210, height: 18, speedPxPerSec: -95 },
    );
    movingPlatforms.push(
      { id: 'm1', x: 790, y: 448, width: 96, height: 14, endX: 900, endY: 392, speedPxPerSec: 130, variant: 'hydraulic' },
    );
    solids.push({ id: 'high-goal-deck', x: 990, y: goalY, width: 196, height: 20 });
    checkpoints.push({ id: 'cp1', x: 590, y: 424, width: 24, height: 48 });
    movingHazards.push(
      { id: 'p1', kind: 'piston', x: 310, y: 180, width: 58, height: 34, endX: 310, endY: 452, speedPxPerSec: 165 },
      { id: 'p2', kind: 'piston', x: 610, y: 140, width: 58, height: 34, endX: 610, endY: 388, speedPxPerSec: 175, phaseOffsetSec: 1.0 },
    );
    timedHazards.push(
      { id: 'sv1', kind: 'steam-vent', x: 456, y: 360, width: 32, height: 236, periodSec: 2.4, warningDurationSec: 0.55, onDurationSec: 0.85 },
      { id: 'cb1', kind: 'cutting-beam', x: 760, y: 48, width: 14, height: 490, periodSec: 2.2, warningDurationSec: 0.5, onDurationSec: 0.8, phaseOffsetSec: 0.9 },
    );
    rotatingHazards.push(
      { id: 'g1', kind: 'industrial-gear', cx: 520, cy: 560, radius: 34, angularSpeedRad: 3.0, bladeCount: 6 },
      { id: 'g2', kind: 'industrial-gear', cx: 920, cy: 540, radius: 36, angularSpeedRad: -2.8, bladeCount: 6 },
    );
    spikes.push({ id: 's-floor', x: 220, y: 596, width: 960, height: 16, orientation: 'up' });
  } else if (worldId === 'world-03') {
    name = isFinale ? 'FRACTURED TIMELINE' : 'PHASE SHIFT TRIAL';
    hint = 'GLITCHBONE: Alternating crystalline decks, phase barriers & dual Echo locks!';
    maxEchoes = 2;
    goalY = 440;
    solids.push(
      { id: 'sw-deck', x: 240, y: 544, width: 120, height: 18 },
      { id: 'door-cap', x: 960, y: 48, width: 24, height: 300 },
      { id: 'high-goal-deck', x: 984, y: goalY, width: 204, height: 20 },
    );
    statePlatforms.push(
      { id: 'up1', x: 420, y: 500, width: 112, height: 14, kind: 'unstable-phase', periodSec: 3.2, solidDurationSec: 2.0, warningDurationSec: 0.5, phaseOffsetSec: 0 },
      { id: 'up2', x: 600, y: 470, width: 112, height: 14, kind: 'temporary', periodSec: 3.2, solidDurationSec: 2.0, warningDurationSec: 0.5, phaseOffsetSec: 1.4 },
      { id: 'up3', x: 780, y: 454, width: 112, height: 14, kind: 'unstable-phase', periodSec: 3.2, solidDurationSec: 2.0, warningDurationSec: 0.5, phaseOffsetSec: 0.6 },
    );
    phaseBarriers.push(
      { id: 'pb1', x: 560, y: 48, width: 20, height: 564, periodSec: 4.0, onDurationSec: 2.4 },
      { id: 'pb2', x: 740, y: 48, width: 20, height: 564, periodSec: 4.0, onDurationSec: 2.4, phaseOffsetSec: 2.0 },
    );
    gravityZones.push({ id: 'gz1', x: 380, y: 60, width: 520, height: 530, gravityScale: 0.52 });
    timedHazards.push(
      { id: 'tf1', kind: 'timeline-fracture', x: 646, y: 80, width: 28, height: 390, periodSec: 2.6, warningDurationSec: 0.6, onDurationSec: 0.8 },
    );
    switches.push(
      { id: 'sw1', x: 276, y: 530, width: 48, height: 14, targetDoorId: 'd1' },
      { id: 'sw2', x: 632, y: 456, width: 48, height: 14, targetDoorId: 'd2' },
    );
    doors.push(
      { id: 'd1', x: 960, y: 348, width: 24, height: 110 },
      { id: 'd2', x: 932, y: 348, width: 22, height: 110 },
    );
    conduits.push(
      { id: 'cd1', fromX: 300, fromY: 544, toX: 960, toY: 400, switchId: 'sw1' },
      { id: 'cd2', fromX: 656, fromY: 470, toX: 932, toY: 380, switchId: 'sw2' },
    );
    checkpoints.push({ id: 'cp1', x: 606, y: 422, width: 24, height: 48 });
    spikes.push({ id: 's-floor', x: 260, y: 596, width: 920, height: 16, orientation: 'up' });
  } else {
    // ZERO-PULSE ultimate core preparation (3-Echo relay, rings, gates, blades, gravity).
    name = isFinale ? 'ARCHITECT’S PRELUDE' : 'SOLAR CORE RELAY';
    hint = 'ZERO-PULSE: 3-Echo relay · rotating energy rings · synchronized gates!';
    maxEchoes = 3;
    parTimeSec = 28;
    goalY = 392;
    gravityZones.push({ id: 'gz1', x: 200, y: 60, width: 320, height: 530, gravityScale: 0.56 });
    solids.push(
      { id: 'sw-deck-1', x: 180, y: 548, width: 96, height: 18 },
      { id: 'sw-deck-2', x: 340, y: 512, width: 96, height: 18 },
      { id: 'sw-deck-3', x: 520, y: 468, width: 108, height: 18 },
      { id: 'door-cap', x: 970, y: 48, width: 22, height: 244 },
      { id: 'high-goal-deck', x: 992, y: goalY, width: 196, height: 20 },
    );
    statePlatforms.push(
      { id: 'dp1', x: 700, y: 432, width: 104, height: 12, kind: 'disappearing', periodSec: 3.4, solidDurationSec: 2.1, warningDurationSec: 0.55 },
      { id: 'dp2', x: 840, y: 410, width: 104, height: 12, kind: 'disappearing', periodSec: 3.4, solidDurationSec: 2.1, warningDurationSec: 0.55, phaseOffsetSec: 1.3 },
    );
    switches.push(
      { id: 'sw1', x: 204, y: 534, width: 46, height: 14, targetDoorId: 'd1' },
      { id: 'sw2', x: 364, y: 498, width: 46, height: 14, targetDoorId: 'd2' },
      { id: 'sw3', x: 550, y: 454, width: 46, height: 14, targetDoorId: 'd3' },
    );
    doors.push(
      { id: 'd1', x: 912, y: 292, width: 18, height: 120 },
      { id: 'd2', x: 940, y: 292, width: 18, height: 120 },
      { id: 'd3', x: 970, y: 292, width: 22, height: 120 },
    );
    conduits.push(
      { id: 'c1', fromX: 227, fromY: 548, toX: 912, toY: 312, switchId: 'sw1' },
      { id: 'c2', fromX: 387, fromY: 512, toX: 940, toY: 332, switchId: 'sw2' },
      { id: 'c3', fromX: 573, fromY: 468, toX: 970, toY: 352, switchId: 'sw3' },
    );
    timedHazards.push(
      { id: 'eg1', kind: 'energy-gate', x: 468, y: 48, width: 14, height: 540, periodSec: 2.0, warningDurationSec: 0.5, onDurationSec: 0.72 },
      { id: 'ec1', kind: 'energy-column', x: 660, y: 48, width: 22, height: 540, periodSec: 2.3, warningDurationSec: 0.55, onDurationSec: 0.78, phaseOffsetSec: 1.0 },
    );
    rotatingHazards.push(
      { id: 'er1', kind: 'energy-ring', cx: 790, cy: 240, radius: 58, angularSpeedRad: 1.4, bladeCount: 2, ringThickness: 9 },
      { id: 'gb1', kind: 'geometric-blade', cx: 480, cy: 220, radius: 42, angularSpeedRad: -2.6, bladeCount: 4 },
    );
    checkpoints.push({ id: 'cp1', x: 526, y: 420, width: 24, height: 48 });
    spikes.push({ id: 's-floor', x: 220, y: 596, width: 970, height: 16, orientation: 'up' });
  }

  return {
    id: `${worldId}-l${String(index).padStart(2, '0')}`,
    worldId,
    index,
    name,
    hint,
    parTimeSec,
    maxEchoes,
    allowCharacterSwitch: true,
    spawnX: 92,
    spawnY: 582,
    goalX,
    goalY,
    solids,
    spikes,
    lasers,
    switches,
    doors,
    movingPlatforms,
    phaseBarriers,
    checkpoints,
    gravityZones,
    timedHazards,
    movingHazards,
    fallingHazards,
    rotatingHazards,
    statePlatforms,
    conveyors,
    conduits,
  };
}

function attachWorldSignatureObstacles(
  worldId: string,
  index: number,
  rand: () => number,
  timedHazards: TimedHazardDef[],
  movingHazards: MovingHazardDef[],
  fallingHazards: FallingHazardDef[],
  rotatingHazards: RotatingHazardDef[],
  statePlatforms: StatePlatformDef[],
  conveyors: ConveyorBeltDef[],
): void {
  const tier = index <= 20 ? 1 : index <= 40 ? 2 : index <= 60 ? 3 : index <= 80 ? 4 : 5;
  const cxA = 410 + Math.round(rand() * 110);
  const cxB = 730 + Math.round(rand() * 110);

  if (worldId === 'world-01') {
    // ASHFALL: Collapsing architecture (falling slabs, electrical arcs, fans, swinging beams, crumbling decks).
    if (tier >= 1) {
      fallingHazards.push({
        id: `ash-slab-${index}`,
        kind: index % 2 === 0 ? 'falling-slab' : 'falling-debris',
        x: cxA,
        y: 88,
        width: index % 2 === 0 ? 52 : 34,
        height: 24,
        triggerRadiusX: 95,
        warningDurationSec: 0.52,
        fallSpeedPxPerSec: 420 + tier * 25,
        stopY: 584,
      });
    }
    if (tier >= 2) {
      rotatingHazards.push({
        id: `ash-fan-${index}`,
        kind: 'vent-fan',
        cx: cxB,
        cy: 196 + Math.round(rand() * 70),
        radius: 38,
        angularSpeedRad: 1.9 + tier * 0.25,
        bladeCount: 4,
      });
    }
    if (tier >= 3) {
      timedHazards.push({
        id: `ash-arc-${index}`,
        kind: 'electrical-arc',
        x: 560 + Math.round(rand() * 90),
        y: 120,
        width: 18,
        height: 200,
        periodSec: Math.max(1.8, 2.7 - tier * 0.14),
        warningDurationSec: 0.5,
        onDurationSec: 0.72,
      });
    }
    if (tier >= 4) {
      movingHazards.push({
        id: `ash-beam-${index}`,
        kind: 'swing-beam',
        x: cxB - 20,
        y: 130,
        width: 58,
        height: 16,
        endX: cxB - 20,
        endY: 265,
        speedPxPerSec: 110 + tier * 10,
      });
    }
    if (tier >= 5) {
      statePlatforms.push({
        id: `ash-crumble-${index}`,
        kind: 'crumbling',
        x: 540,
        y: 344,
        width: 96,
        height: 14,
        triggerDelaySec: 0.55,
        respawnSec: 2.8,
      });
    }
    return;
  }

  if (worldId === 'world-02') {
    // IRONWOMB: Industrial machinery (pistons, gears, steam vents, cutting beams, conveyor belts).
    if (tier >= 1) {
      rotatingHazards.push({
        id: `irn-gear-${index}`,
        kind: 'industrial-gear',
        cx: cxA,
        cy: 556,
        radius: 30 + (tier >= 4 ? 6 : 0),
        angularSpeedRad: 2.4 + tier * 0.22,
        bladeCount: 6,
      });
    }
    if (tier >= 2) {
      timedHazards.push({
        id: `irn-steam-${index}`,
        kind: 'steam-vent',
        x: cxB,
        y: 360,
        width: 28,
        height: 236,
        periodSec: Math.max(1.9, 2.7 - tier * 0.12),
        warningDurationSec: 0.55,
        onDurationSec: 0.8,
      });
    }
    if (tier >= 3) {
      movingHazards.push({
        id: `irn-piston-${index}`,
        kind: 'piston',
        x: 495 + Math.round(rand() * 80),
        y: 120,
        width: 54,
        height: 30,
        endX: 495 + Math.round(rand() * 80),
        endY: 320,
        speedPxPerSec: 135 + tier * 12,
      });
    }
    if (tier >= 4) {
      timedHazards.push({
        id: `irn-cut-${index}`,
        kind: 'cutting-beam',
        x: 680,
        y: 48,
        width: 12,
        height: 240,
        periodSec: 2.1,
        warningDurationSec: 0.5,
        onDurationSec: 0.72,
        phaseOffsetSec: 0.8,
      });
    }
    if (tier >= 5) {
      conveyors.push({
        id: `irn-conv-${index}`,
        x: 240,
        y: 594,
        width: 140,
        height: 18,
        speedPxPerSec: index % 2 === 0 ? 85 : -85,
      });
    }
    return;
  }

  if (worldId === 'world-03') {
    // GLITCHBONE: Unstable reality (timeline fractures, unstable crystalline platforms, temporary decks).
    if (tier >= 1) {
      timedHazards.push({
        id: `glb-frac-${index}`,
        kind: 'timeline-fracture',
        x: cxA,
        y: 80,
        width: 24,
        height: 250,
        periodSec: Math.max(2.0, 2.9 - tier * 0.14),
        warningDurationSec: 0.6,
        onDurationSec: 0.72,
      });
    }
    if (tier >= 2) {
      statePlatforms.push({
        id: `glb-plat-${index}`,
        kind: index % 2 === 0 ? 'unstable-phase' : 'temporary',
        x: 520 + Math.round(rand() * 60),
        y: 356,
        width: 100,
        height: 14,
        periodSec: 3.4,
        solidDurationSec: 2.2,
        warningDurationSec: 0.55,
      });
    }
    if (tier >= 3) {
      timedHazards.push({
        id: `glb-frac-b-${index}`,
        kind: 'timeline-fracture',
        x: cxB,
        y: 120,
        width: 24,
        height: 220,
        periodSec: 2.5,
        warningDurationSec: 0.55,
        onDurationSec: 0.7,
        phaseOffsetSec: 1.1,
      });
    }
    if (tier >= 4) {
      statePlatforms.push({
        id: `glb-plat-b-${index}`,
        kind: 'unstable-phase',
        x: 780,
        y: 300,
        width: 92,
        height: 14,
        periodSec: 3.2,
        solidDurationSec: 2.0,
        warningDurationSec: 0.5,
        phaseOffsetSec: 1.2,
      });
    }
    return;
  }

  // ZERO-PULSE: Cosmic energy & precision engineering (energy rings, gates, columns, blades, disappearing decks).
  if (tier >= 1) {
    rotatingHazards.push({
      id: `zp-ring-${index}`,
      kind: 'energy-ring',
      cx: cxA,
      cy: 210 + Math.round(rand() * 60),
      radius: 52,
      angularSpeedRad: 1.15 + tier * 0.16,
      bladeCount: 2,
      ringThickness: 9,
    });
  }
  if (tier >= 2) {
    timedHazards.push({
      id: `zp-gate-${index}`,
      kind: 'energy-gate',
      x: cxB,
      y: 48,
      width: 14,
      height: 260,
      periodSec: Math.max(1.7, 2.4 - tier * 0.12),
      warningDurationSec: 0.48,
      onDurationSec: 0.7,
    });
  }
  if (tier >= 3) {
    rotatingHazards.push({
      id: `zp-blade-${index}`,
      kind: 'geometric-blade',
      cx: 600,
      cy: 168,
      radius: 38,
      angularSpeedRad: -2.2 - tier * 0.2,
      bladeCount: 4,
    });
  }
  if (tier >= 4) {
    timedHazards.push({
      id: `zp-col-${index}`,
      kind: 'energy-column',
      x: 470,
      y: 48,
      width: 20,
      height: 240,
      periodSec: 2.2,
      warningDurationSec: 0.5,
      onDurationSec: 0.68,
      phaseOffsetSec: 0.9,
    });
  }
  if (tier >= 5) {
    statePlatforms.push({
      id: `zp-dis-${index}`,
      kind: 'disappearing',
      x: 690,
      y: 332,
      width: 96,
      height: 12,
      periodSec: 3.1,
      solidDurationSec: 1.9,
      warningDurationSec: 0.5,
    });
  }
}

function buildGeneratedLevel(worldId: string, index: number): LevelDefinition {
  if (index === 50 || index === 99) {
    return buildSpecialEncounter(worldId, index);
  }

  const rand = mulberry32(hashSeed(worldId, index));
  const diff = Math.min(1, 0.36 + ((index - 1) / 99) * 0.64);
  const worldTier = worldId === 'world-04' ? 3 : worldId === 'world-03' ? 2 : worldId === 'world-02' ? 1 : 0;
  const archetype = pickArchetype(worldId, index, rand);

  const adjPool = ADJECTIVES[worldId] ?? ADJECTIVES['world-01'];
  const nounPool = NOUNS[archetype];
  const name =
    index === 100
      ? worldId === 'world-04'
        ? 'THE FINAL LOOP'
        : 'SECTOR FINALE'
      : `${adjPool[Math.floor(rand() * adjPool.length)]} ${nounPool[Math.floor(rand() * nounPool.length)]}`;

  const solids: SolidRect[] = [...bounds()];
  const spikes: SpikeHazard[] = [];
  const lasers: LaserHazard[] = [];
  const switches: PressureSwitch[] = [];
  const doors: LinkedDoor[] = [];
  const movingPlatforms: MovingPlatformDef[] = [];
  const phaseBarriers: PhaseBarrier[] = [];
  const checkpoints: CheckpointDef[] = [];
  const gravityZones: GravityZone[] = [];
  const timedHazards: TimedHazardDef[] = [];
  const movingHazards: MovingHazardDef[] = [];
  const fallingHazards: FallingHazardDef[] = [];
  const rotatingHazards: RotatingHazardDef[] = [];
  const statePlatforms: StatePlatformDef[] = [];
  const conveyors: ConveyorBeltDef[] = [];
  const conduits: ConduitLink[] = [];

  const spawnX = 92;
  const spawnY = 582;
  let goalX = 1106;
  let goalY = 440;
  let maxEchoes = worldTier >= 2 ? (worldTier === 3 ? 3 : 2) : 1;
  let parTimeSec = 8 + worldTier * 2 + Math.round(diff * 5);
  let hint = 'A/D Move · Space Jump · Shift Dash/Phase · C Switch · E Echo';

  if (archetype === 'stair-dash') {
    const steps = 4 + (diff > 0.55 ? 1 : 0);
    const stepH = Math.round(52 + rand() * 16);
    let px = 220;
    let py = 548;
    const stepSpan = Math.floor(720 / steps);
    for (let i = 0; i < steps; i += 1) {
      const w = Math.max(76, Math.min(stepSpan - 54, Math.round(118 - diff * 28 - worldTier * 6 + rand() * 14)));
      const jitterX = Math.round((rand() - 0.5) * 16);
      const sx = Math.max(200, Math.min(910 - w, px + jitterX));
      const isThin = i % 2 === 1 || (diff > 0.45 && rand() > 0.45);
      solids.push({ id: `p${i + 1}`, x: sx, y: py, width: w, height: isThin ? 8 : 20 });
      if (i === 1 && diff > 0.35) {
        checkpoints.push({ id: `cp1`, x: sx + 14, y: py - 48, width: 24, height: 48 });
      }
      if (i >= 1 && i < steps - 1 && diff + worldTier * 0.2 > 0.4 && rand() > 0.35) {
        spikes.push({ id: `sp-top-${i}`, x: sx + Math.round(w * 0.5) - 12, y: py - 16, width: 24, height: 16, orientation: 'up' });
      }
      px += stepSpan;
      py = Math.max(204, py - stepH);
    }
    goalY = Math.max(196, py + 12);
    goalX = 1106;
    solids.push({ id: 'high-goal-deck', x: 990, y: goalY, width: 196, height: 20 });
    spikes.push({ id: 's-floor', x: 240, y: 596, width: 920, height: 16, orientation: 'up' });
    hint = 'Dash across thin catwalks and stick the landing!';
  } else if (archetype === 'shaft-ascent') {
    const shaftX = 330 + Math.round(rand() * 180);
    const shaftGap = Math.max(106, Math.round(138 - diff * 20));
    const shaftTop = 196 + Math.round(rand() * 52);
    const shaftH = 540 - shaftTop;
    solids.push(
      { id: 'shaft-left', x: shaftX, y: shaftTop, width: 32, height: shaftH },
      { id: 'shaft-right', x: shaftX + shaftGap, y: shaftTop, width: 32, height: shaftH },
    );
    const bridgeX = shaftX + shaftGap + 32;
    solids.push({ id: 'mid-bridge', x: bridgeX, y: shaftTop, width: 150, height: 20 });
    checkpoints.push({ id: 'cp1', x: bridgeX + 60, y: shaftTop - 48, width: 24, height: 48 });

    if (worldTier >= 1 || diff > 0.5) {
      const shaftB = Math.min(820, bridgeX + 190 + Math.round(rand() * 40));
      solids.push(
        { id: 'shaft-b-l', x: shaftB, y: shaftTop - 20, width: 28, height: shaftH + 20 },
        { id: 'shaft-b-r', x: shaftB + shaftGap, y: shaftTop - 20, width: 28, height: shaftH + 20 },
      );
      goalY = Math.max(168, shaftTop - 20);
      goalX = 1112;
      solids.push({ id: 'high-goal-deck', x: Math.min(1010, shaftB + shaftGap + 28), y: goalY, width: 180, height: 20 });
    } else {
      const thinX = Math.min(840, bridgeX + 200);
      solids.push({ id: 'thin-1', x: thinX, y: shaftTop + 14, width: 92, height: 8 });
      goalY = shaftTop;
      goalX = 1106;
      solids.push({ id: 'high-goal-deck', x: 990, y: goalY, width: 190, height: 20 });
    }
    spikes.push({ id: 's-floor', x: Math.min(720, bridgeX + 12), y: 596, width: 460, height: 16, orientation: 'up' });
    hint = 'Wall-slide on coral grips & chain wall jumps up!';
  } else if (archetype === 'moving-express') {
    const startY = 540;
    const midY = 390 + Math.round(rand() * 34 - 17);
    goalY = 260 + Math.round(rand() * 44 - 22);
    const speed = Math.round(118 + diff * 72 + worldTier * 18);
    solids.push(
      { id: 'start-pad', x: 210, y: startY, width: 108, height: 20 },
      { id: 'mid-island', x: 584, y: midY, width: 118, height: 20 },
      { id: 'high-goal-deck', x: 1004, y: goalY, width: 182, height: 20 },
    );
    checkpoints.push({ id: 'cp1', x: 630, y: midY - 48, width: 24, height: 48 });
    movingPlatforms.push(
      { id: 'm1', x: 336, y: 492, width: Math.max(76, 102 - Math.round(diff * 22)), height: 14, endX: 472, endY: midY + 18, speedPxPerSec: speed },
      { id: 'm2', x: 724, y: midY - 12, width: Math.max(76, 98 - Math.round(diff * 20)), height: 14, endX: 888, endY: goalY + 16, speedPxPerSec: speed + 14 },
    );
    spikes.push({ id: 's-floor', x: 230, y: 596, width: 940, height: 16, orientation: 'up' });
    if (worldTier >= 1 || diff > 0.6) {
      lasers.push({ id: 'l1', x: 638, y: 48, width: 12, height: midY - 48, periodSec: 2.2 - diff * 0.4, onDurationSec: 0.95 });
    }
    hint = 'Ride moving girders over the chasm · mind the timing!';
  } else if (archetype === 'laser-corridor') {
    goalY = 420;
    goalX = 1110;
    solids.push(
      { id: 'p1', x: 250, y: 540, width: 130, height: 20 },
      { id: 'p2', x: 480, y: 496, width: 130, height: 20 },
      { id: 'p3', x: 720, y: 458, width: 130, height: 20 },
      { id: 'high-goal-deck', x: 990, y: goalY, width: 196, height: 20 },
    );
    const count = 2 + (diff > 0.35 ? 1 : 0) + (diff > 0.7 ? 1 : 0);
    const period = Math.max(1.25, 2.05 - diff * 0.6 - worldTier * 0.12);
    const onDur = Number((period * 0.48).toFixed(2));
    for (let i = 0; i < count; i += 1) {
      const lx = 390 + i * Math.floor(540 / count);
      lasers.push({
        id: `las-${i + 1}`,
        x: lx,
        y: 48,
        width: 12,
        height: 544,
        periodSec: Number((period + (i % 2) * 0.25).toFixed(2)),
        onDurationSec: onDur,
      });
    }
    checkpoints.push({ id: 'cp1', x: 530, y: 448, width: 24, height: 48 });
    spikes.push({ id: 's-floor', x: 260, y: 596, width: 910, height: 16, orientation: 'up' });
    hint = 'Watch laser cycles & Dash cleanly between pulses!';
  } else if (archetype === 'echo-vault') {
    maxEchoes = worldTier >= 2 ? (worldTier === 3 ? 3 : 2) : 2;
    goalY = 484;
    goalX = 1110;
    const swX = 320 + Math.round(rand() * 140);
    solids.push(
      { id: 'sw-deck', x: swX - 40, y: 540, width: 132, height: 20 },
      { id: 'mid-deck', x: 560, y: 512, width: 160, height: 20 },
      { id: 'high-goal-deck', x: 960, y: goalY, width: 224, height: 20 },
      { id: 'door-cap', x: 940, y: 48, width: 24, height: 344 },
    );
    switches.push({ id: 'sw1', x: swX, y: 526, width: 48, height: 14, targetDoorId: 'd1' });
    doors.push({ id: 'd1', x: 940, y: 392, width: 24, height: 220 });
    conduits.push({ id: 'cd1', fromX: swX + 24, fromY: 540, toX: 940, toY: 420, switchId: 'sw1' });

    if (worldTier >= 2 && diff > 0.4) {
      solids.push({ id: 'sw2-deck', x: 640, y: 380, width: 120, height: 16 });
      switches.push({ id: 'sw2', x: 676, y: 366, width: 48, height: 14, targetDoorId: 'd2' });
      doors.push({ id: 'd2', x: 890, y: 392, width: 20, height: 220 });
      conduits.push({ id: 'cd2', fromX: 700, fromY: 380, toX: 890, toY: 400, switchId: 'sw2' });
    }
    checkpoints.push({ id: 'cp1', x: 620, y: 464, width: 24, height: 48 });
    if (diff > 0.35) {
      lasers.push({ id: 'l-guard', x: 760, y: 48, width: 12, height: 548, periodSec: 2.3, onDurationSec: 0.9 });
    }
    hint = 'Press E to record standing on the switch, E again to deploy Echo!';
  } else if (archetype === 'phase-airlock') {
    goalY = 392;
    goalX = 1110;
    const bx1 = 470 + Math.round(rand() * 80);
    const bx2 = 790 + Math.round(rand() * 60);
    solids.push(
      { id: 'p1', x: 240, y: 536, width: 170, height: 20 },
      { id: 'p2', x: bx1 - 30, y: 468, width: 260, height: 20 },
      { id: 'p3', x: bx2 - 30, y: 428, width: 170, height: 20 },
      { id: 'high-goal-deck', x: 980, y: goalY, width: 206, height: 20 },
    );
    phaseBarriers.push(
      { id: 'pb1', x: bx1 + 80, y: 48, width: 20, height: 420, periodSec: worldId === 'world-03' ? 4.2 : undefined, onDurationSec: worldId === 'world-03' ? 2.5 : undefined },
      { id: 'pb2', x: bx2 + 40, y: 48, width: 20, height: 380, periodSec: worldId === 'world-03' ? 4.2 : undefined, onDurationSec: worldId === 'world-03' ? 2.5 : undefined, phaseOffsetSec: worldId === 'world-03' ? 2.0 : 0 },
    );
    checkpoints.push({ id: 'cp1', x: bx1 + 140, y: 420, width: 24, height: 48 });
    spikes.push({ id: 's-floor', x: 240, y: 596, width: 920, height: 16, orientation: 'up' });
    if (diff > 0.45) {
      lasers.push({ id: 'l1', x: 640, y: 48, width: 12, height: 420, periodSec: 2.0, onDurationSec: 0.85 });
    }
    hint = 'Press C to Phase through crystalline magenta barriers!';
  } else if (archetype === 'gravity-well') {
    goalY = 290;
    goalX = 1112;
    const lowG = Number((0.36 + rand() * 0.14).toFixed(2));
    const heavyG = Number((1.3 + rand() * 0.28).toFixed(2));
    gravityZones.push(
      { id: 'gz-low', x: 220, y: 80, width: 410, height: 520, gravityScale: lowG },
      { id: 'gz-heavy', x: 660, y: 80, width: 290, height: 520, gravityScale: heavyG },
    );
    solids.push(
      { id: 'pillar-1', x: 350, y: 460, width: 52, height: 152 },
      { id: 'pillar-2', x: 520, y: 360, width: 52, height: 252 },
      { id: 'mid-deck', x: 650, y: 340, width: 130, height: 16 },
      { id: 'thin-1', x: 840, y: 318, width: 92, height: 8 },
      { id: 'high-goal-deck', x: 996, y: goalY, width: 192, height: 20 },
    );
    checkpoints.push({ id: 'cp1', x: 702, y: 292, width: 24, height: 48 });
    spikes.push(
      { id: 's-floor', x: 220, y: 596, width: 960, height: 16, orientation: 'up' },
      { id: 's-p1', x: 356, y: 444, width: 40, height: 16, orientation: 'up' },
    );
    hint = 'Float high in low-gravity zones · drop fast in heavy zones!';
  } else {
    maxEchoes = 3;
    goalY = index === 100 ? 228 : 292;
    goalX = 1116;
    gravityZones.push({ id: 'gz1', x: 210, y: 120, width: 240, height: 480, gravityScale: 0.48 });
    solids.push(
      { id: 'start-pad', x: 220, y: 520, width: 96, height: 18 },
      { id: 'shaft-left', x: 420, y: 268, width: 28, height: 260 },
      { id: 'shaft-right', x: 536, y: 268, width: 28, height: 260 },
      { id: 'mid-deck', x: 564, y: 332, width: 180, height: 20 },
      { id: 'door-cap', x: 970, y: 48, width: 22, height: goalY - 128 },
      { id: 'high-goal-deck', x: 992, y: goalY, width: 196, height: 20 },
    );
    movingPlatforms.push({
      id: 'm1',
      x: 760,
      y: 352,
      width: 84,
      height: 14,
      endX: 880,
      endY: goalY + 12,
      speedPxPerSec: 122 + Math.round(diff * 45),
    });
    phaseBarriers.push({ id: 'pb1', x: 650, y: 48, width: 18, height: 284 });
    switches.push({ id: 'sw1', x: 586, y: 318, width: 44, height: 14, targetDoorId: 'd1' });
    doors.push({ id: 'd1', x: 970, y: goalY - 80, width: 22, height: 80 });
    conduits.push({ id: 'c1', fromX: 608, fromY: 332, toX: 970, toY: goalY - 40, switchId: 'sw1' });
    lasers.push({ id: 'l1', x: 716, y: 48, width: 12, height: 284, periodSec: 1.9, onDurationSec: 0.85 });
    checkpoints.push({ id: 'cp1', x: 690, y: 284, width: 24, height: 48 });
    spikes.push({ id: 's-floor', x: 240, y: 596, width: 950, height: 16, orientation: 'up' });
    parTimeSec = index === 100 ? 22 : 18;
    hint = index === 100
      ? 'FINAL LOOP: Boss chamber — survive every mechanic!'
      : 'Unite Dash, Phase, Wall-Jumps & Echo replay!';
  }

  attachWorldSignatureObstacles(
    worldId,
    index,
    rand,
    timedHazards,
    movingHazards,
    fallingHazards,
    rotatingHazards,
    statePlatforms,
    conveyors,
  );

  return {
    id: `${worldId}-l${String(index).padStart(2, '0')}`,
    worldId,
    index,
    name,
    hint,
    parTimeSec,
    maxEchoes,
    allowCharacterSwitch: true,
    spawnX,
    spawnY,
    goalX,
    goalY,
    solids,
    spikes,
    lasers,
    switches,
    doors,
    movingPlatforms,
    phaseBarriers,
    checkpoints,
    gravityZones,
    timedHazards,
    movingHazards,
    fallingHazards,
    rotatingHazards,
    statePlatforms,
    conveyors,
    conduits,
  };
}

/** Ensures even handcrafted openers (L1-L10) display their world's signature obstacle identity safely. */
function augmentHandcraftedLevel(worldId: string, lvl: LevelDefinition): LevelDefinition {
  const rand = mulberry32(hashSeed(worldId, lvl.index));
  const timedHazards: TimedHazardDef[] = [...(lvl.timedHazards ?? [])];
  const movingHazards: MovingHazardDef[] = [...(lvl.movingHazards ?? [])];
  const fallingHazards: FallingHazardDef[] = [...(lvl.fallingHazards ?? [])];
  const rotatingHazards: RotatingHazardDef[] = [...(lvl.rotatingHazards ?? [])];
  const statePlatforms: StatePlatformDef[] = [...(lvl.statePlatforms ?? [])];
  const conveyors: ConveyorBeltDef[] = [...(lvl.conveyors ?? [])];

  if (worldId === 'world-01' && lvl.index >= 2) {
    fallingHazards.push({
      id: `hc-slab-${lvl.index}`,
      kind: lvl.index % 2 === 0 ? 'falling-slab' : 'falling-debris',
      x: 420 + Math.round(rand() * 240),
      y: 78,
      width: 48,
      height: 22,
      triggerRadiusX: 90,
      warningDurationSec: 0.55,
      fallSpeedPxPerSec: 420,
      stopY: 584,
    });
    if (lvl.index >= 5) {
      rotatingHazards.push({
        id: `hc-fan-${lvl.index}`,
        kind: 'vent-fan',
        cx: 760,
        cy: 164,
        radius: 34,
        angularSpeedRad: 2.0,
        bladeCount: 4,
      });
    }
  } else if (worldId === 'world-02' && lvl.index >= 2) {
    rotatingHazards.push({
      id: `hc-gear-${lvl.index}`,
      kind: 'industrial-gear',
      cx: 480 + Math.round(rand() * 140),
      cy: 120,
      radius: 28,
      angularSpeedRad: 2.4,
      bladeCount: 6,
    });
    if (lvl.index >= 4) {
      timedHazards.push({
        id: `hc-steam-${lvl.index}`,
        kind: 'steam-vent',
        x: 780,
        y: 380,
        width: 26,
        height: 216,
        periodSec: 2.6,
        warningDurationSec: 0.55,
        onDurationSec: 0.78,
      });
    }
  } else if (worldId === 'world-03' && lvl.index >= 2) {
    timedHazards.push({
      id: `hc-frac-${lvl.index}`,
      kind: 'timeline-fracture',
      x: 540 + Math.round(rand() * 120),
      y: 68,
      width: 22,
      height: 210,
      periodSec: 2.8,
      warningDurationSec: 0.6,
      onDurationSec: 0.72,
    });
  } else if (worldId === 'world-04' && lvl.index >= 1) {
    rotatingHazards.push({
      id: `hc-ring-${lvl.index}`,
      kind: 'energy-ring',
      cx: 640,
      cy: 162,
      radius: 46,
      angularSpeedRad: 1.25,
      bladeCount: 2,
      ringThickness: 8,
    });
  }

  return {
    ...lvl,
    timedHazards,
    movingHazards,
    fallingHazards,
    rotatingHazards,
    statePlatforms,
    conveyors,
  };
}

/**
 * Expands a world's handcrafted opening levels (1..10) to a full 100-level campaign
 * using deterministic, verified architectural templates tuned to each world's obstacles.
 */
export function expandWorldTo100(
  worldId: string,
  handcrafted: ReadonlyArray<LevelDefinition>,
): ReadonlyArray<LevelDefinition> {
  const result: LevelDefinition[] = handcrafted.map((l) => augmentHandcraftedLevel(worldId, l));
  for (let i = handcrafted.length + 1; i <= 100; i += 1) {
    result.push(buildGeneratedLevel(worldId, i));
  }
  return result;
}
