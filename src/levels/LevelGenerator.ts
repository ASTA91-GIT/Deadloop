import { DISPLAY } from '../core/Constants';
import {
  CheckpointDef,
  GravityZone,
  LaserHazard,
  LinkedDoor,
  MovingPlatformDef,
  PhaseBarrier,
  PressureSwitch,
  SpikeHazard,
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
  if (index === 100) return 'grand-gauntlet';
  const pools: Record<string, Archetype[]> = {
    'world-01': [
      'stair-dash', 'stair-dash', 'shaft-ascent', 'shaft-ascent',
      'moving-express', 'moving-express',
      ...(index >= 18 ? (['laser-corridor'] as Archetype[]) : []),
      ...(index >= 40 ? (['echo-vault', 'phase-airlock'] as Archetype[]) : []),
    ],
    'world-02': [
      'laser-corridor', 'laser-corridor', 'echo-vault', 'echo-vault',
      'moving-express', 'shaft-ascent', 'phase-airlock',
    ],
    'world-03': [
      'gravity-well', 'gravity-well', 'phase-airlock', 'phase-airlock',
      'echo-vault', 'moving-express', 'grand-gauntlet',
    ],
    'world-04': [
      'grand-gauntlet', 'grand-gauntlet', 'gravity-well',
      'laser-corridor', 'echo-vault', 'phase-airlock', 'shaft-ascent',
    ],
  };
  const pool = pools[worldId] ?? pools['world-01'];
  return pool[Math.floor(rand() * pool.length)];
}

function buildGeneratedLevel(worldId: string, index: number): LevelDefinition {
  const rand = mulberry32(hashSeed(worldId, index));
  // Start sharper right out of the gate and scale relentlessly toward L100.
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

  const spawnX = 92;
  const spawnY = 582;
  let goalX = 1106;
  let goalY = 440;
  let maxEchoes = worldTier >= 2 ? 2 : 1;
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
    maxEchoes = worldTier >= 2 ? 3 : 2;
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

    if (worldTier >= 2 && diff > 0.4) {
      solids.push({ id: 'sw2-deck', x: 640, y: 380, width: 120, height: 16 });
      switches.push({ id: 'sw2', x: 676, y: 366, width: 48, height: 14, targetDoorId: 'd2' });
      doors.push({ id: 'd2', x: 890, y: 392, width: 20, height: 220 });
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
    phaseBarriers.push({ id: 'pb1', x: bx1 + 80, y: 48, width: 20, height: 420 });
    phaseBarriers.push({ id: 'pb2', x: bx2 + 40, y: 48, width: 20, height: 380 });
    checkpoints.push({ id: 'cp1', x: bx1 + 140, y: 420, width: 24, height: 48 });
    spikes.push({ id: 's-floor', x: 240, y: 596, width: 920, height: 16, orientation: 'up' });
    if (diff > 0.45) {
      lasers.push({ id: 'l1', x: 640, y: 48, width: 12, height: 420, periodSec: 2.0, onDurationSec: 0.85 });
    }
    hint = 'Press C for Female runner · SHIFT/X to Phase through magenta barriers!';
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
    // grand-gauntlet (climax & finale)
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
    lasers.push({ id: 'l1', x: 716, y: 48, width: 12, height: 284, periodSec: 1.9, onDurationSec: 0.85 });
    checkpoints.push({ id: 'cp1', x: 690, y: 284, width: 24, height: 48 });
    spikes.push({ id: 's-floor', x: 240, y: 596, width: 950, height: 16, orientation: 'up' });
    parTimeSec = index === 100 ? 22 : 18;
    hint = index === 100
      ? 'FINAL LOOP: Low-G · Wall Shaft · Echo Switch · Phase Barrier · Laser!'
      : 'Unite Dash, Phase, Wall-Jumps & Echo replay!';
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
  };
}

/**
 * Expands a world's handcrafted opening levels (1..10) to a full 100-level campaign
 * using deterministic, verified architectural templates tuned to the world's mechanics.
 */
export function expandWorldTo100(
  worldId: string,
  handcrafted: ReadonlyArray<LevelDefinition>,
): ReadonlyArray<LevelDefinition> {
  const result: LevelDefinition[] = [...handcrafted];
  for (let i = handcrafted.length + 1; i <= 100; i += 1) {
    result.push(buildGeneratedLevel(worldId, i));
  }
  return result;
}
