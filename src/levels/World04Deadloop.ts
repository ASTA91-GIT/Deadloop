import { DISPLAY } from '../core/Constants';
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

function mk(
  index: number,
  name: string,
  hint: string,
  parTimeSec: number,
  spawnY: number,
  goalX: number,
  goalY: number,
  extra: Partial<LevelDefinition>,
): LevelDefinition {
  const num = String(index).padStart(2, '0');
  return {
    id: `world-04-l${num}`,
    worldId: 'world-04',
    index,
    name,
    hint,
    parTimeSec,
    maxEchoes: extra.maxEchoes ?? 3,
    allowCharacterSwitch: extra.allowCharacterSwitch ?? true,
    spawnX: extra.spawnX ?? 96,
    spawnY,
    goalX,
    goalY,
    solids: [...bounds(), ...(extra.solids ?? [])],
    spikes: extra.spikes ?? [],
    lasers: extra.lasers ?? [],
    switches: extra.switches ?? [],
    doors: extra.doors ?? [],
    movingPlatforms: extra.movingPlatforms ?? [],
    phaseBarriers: extra.phaseBarriers ?? [],
    checkpoints: extra.checkpoints ?? [],
    gravityZones: extra.gravityZones ?? [],
  };
}

export const WORLD_04_LEVELS: ReadonlyArray<LevelDefinition> = [
  mk(1, 'SOLAR GAUNTLET', 'Precision thin decks + timed lasers', 15, 582, 1140, 260, {
    solids: [
      { id: 't1', x: 220, y: 530, width: 48, height: 6 },
      { id: 't2', x: 380, y: 450, width: 48, height: 6 },
      { id: 't3', x: 540, y: 370, width: 48, height: 6 },
      { id: 't4', x: 740, y: 310, width: 56, height: 6 },
      { id: 'high-goal-deck', x: 1020, y: 260, width: 170, height: 20 },
    ],
    lasers: [
      { id: 'l1', x: 480, y: 48, width: 14, height: 564, periodSec: 1.9, onDurationSec: 0.8 },
      { id: 'l2', x: 880, y: 48, width: 14, height: 564, periodSec: 1.9, onDurationSec: 0.8, phaseOffsetSec: 0.9 },
    ],
    spikes: [{ id: 's1', x: 200, y: 596, width: 990, height: 16, orientation: 'up' }],
  }),
  mk(2, 'CRIMSON SHAFT', 'Tight wall chimney with pulsing horizontal beams', 16, 582, 1130, 170, {
    solids: [
      { id: 'shaft-left', x: 340, y: 170, width: 28, height: 370 },
      { id: 'shaft-right', x: 456, y: 170, width: 28, height: 370 },
      { id: 'mid', x: 484, y: 170, width: 150, height: 18 },
      { id: 't1', x: 780, y: 220, width: 64, height: 6 },
      { id: 'high-goal-deck', x: 1010, y: 170, width: 180, height: 20 },
    ],
    lasers: [
      { id: 'l1', x: 368, y: 420, width: 88, height: 12, periodSec: 1.8, onDurationSec: 0.75 },
      { id: 'l2', x: 368, y: 280, width: 88, height: 12, periodSec: 1.8, onDurationSec: 0.75, phaseOffsetSec: 0.9 },
    ],
    phaseBarriers: [{ id: 'pb1', x: 920, y: 48, width: 20, height: 564 }],
    spikes: [{ id: 's1', x: 490, y: 596, width: 700, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 540, y: 122, width: 24, height: 48 }],
  }),
  mk(3, 'TRIPLE ECHO', 'Coordinate up to 3 Echoes through the vault!', 28, 582, 1140, 560, {
    solids: [
      { id: 'w1', x: 780, y: 48, width: 26, height: 460 },
      { id: 'w2', x: 880, y: 48, width: 26, height: 460 },
      { id: 'w3', x: 980, y: 48, width: 26, height: 460 },
      { id: 'high-goal-deck', x: 1060, y: 560, width: 140, height: 20 },
    ],
    switches: [
      { id: 'sw1', x: 200, y: 598, width: 46, height: 14, targetDoorId: 'd1' },
      { id: 'sw2', x: 390, y: 598, width: 46, height: 14, targetDoorId: 'd2' },
      { id: 'sw3', x: 580, y: 598, width: 46, height: 14, targetDoorId: 'd3' },
    ],
    doors: [
      { id: 'd1', x: 780, y: 508, width: 26, height: 104 },
      { id: 'd2', x: 880, y: 508, width: 26, height: 104 },
      { id: 'd3', x: 980, y: 508, width: 26, height: 104 },
    ],
  }),
  mk(4, 'CORE PENDULUM', 'Moving decks + spike ceilings + tight gaps', 17, 582, 1130, 320, {
    solids: [
      { id: 'p1', x: 220, y: 500, width: 84, height: 16 },
      { id: 'p2', x: 610, y: 380, width: 84, height: 16 },
      { id: 'high-goal-deck', x: 1030, y: 320, width: 160, height: 20 },
    ],
    movingPlatforms: [
      { id: 'm1', x: 360, y: 470, width: 78, height: 12, endX: 500, endY: 370, speedPxPerSec: 150 },
      { id: 'm2', x: 760, y: 360, width: 78, height: 12, endX: 900, endY: 290, speedPxPerSec: 155 },
    ],
    lasers: [{ id: 'l1', x: 650, y: 48, width: 14, height: 332, periodSec: 1.7, onDurationSec: 0.7 }],
    spikes: [{ id: 's1', x: 200, y: 596, width: 990, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 640, y: 332, width: 24, height: 48 }],
  }),
  mk(5, 'PHASE LABYRINTH', 'Stand on each deck, press C to switch to Female, then SHIFT to Phase!', 18, 582, 1130, 394, {
    solids: [
      { id: 'p1', x: 220, y: 528, width: 300, height: 16 },
      { id: 'p2', x: 600, y: 458, width: 280, height: 16 },
      { id: 'high-goal-deck', x: 960, y: 394, width: 230, height: 20 },
    ],
    phaseBarriers: [
      { id: 'pb1', x: 410, y: 48, width: 20, height: 480 },
      { id: 'pb2', x: 790, y: 48, width: 20, height: 410 },
    ],
    lasers: [{ id: 'l1', x: 700, y: 48, width: 14, height: 410, periodSec: 1.8, onDurationSec: 0.75 }],
    spikes: [{ id: 's1', x: 220, y: 596, width: 970, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 616, y: 410, width: 24, height: 48 }],
  }),
  mk(6, 'GRAVITY WHIPLASH', 'Alternate low-g climbs with heavy-g drops', 19, 582, 1130, 170, {
    solids: [
      { id: 'p1', x: 260, y: 360, width: 80, height: 14 },
      { id: 'p2', x: 520, y: 420, width: 80, height: 14 },
      { id: 'p3', x: 760, y: 240, width: 80, height: 14 },
      { id: 'high-goal-deck', x: 1010, y: 170, width: 180, height: 20 },
    ],
    gravityZones: [
      { id: 'gz1', x: 140, y: 48, width: 280, height: 564, gravityScale: 0.45 },
      { id: 'gz2', x: 420, y: 48, width: 240, height: 564, gravityScale: 1.4 },
      { id: 'gz3', x: 660, y: 48, width: 320, height: 564, gravityScale: 0.48 },
    ],
    spikes: [{ id: 's1', x: 220, y: 596, width: 970, height: 16, orientation: 'up' }],
  }),
  mk(7, 'LASER GRID', 'Four synchronized beams over micro-platforms', 17, 582, 1140, 500, {
    solids: [
      { id: 'p1', x: 240, y: 520, width: 64, height: 8 },
      { id: 'p2', x: 460, y: 490, width: 64, height: 8 },
      { id: 'p3', x: 680, y: 490, width: 64, height: 8 },
      { id: 'p4', x: 900, y: 500, width: 64, height: 8 },
      { id: 'high-goal-deck', x: 1050, y: 500, width: 140, height: 20 },
    ],
    lasers: [
      { id: 'l1', x: 360, y: 48, width: 14, height: 564, periodSec: 1.6, onDurationSec: 0.7, phaseOffsetSec: 0 },
      { id: 'l2', x: 580, y: 48, width: 14, height: 564, periodSec: 1.6, onDurationSec: 0.7, phaseOffsetSec: 0.4 },
      { id: 'l3', x: 800, y: 48, width: 14, height: 564, periodSec: 1.6, onDurationSec: 0.7, phaseOffsetSec: 0.8 },
      { id: 'l4', x: 1000, y: 48, width: 14, height: 564, periodSec: 1.6, onDurationSec: 0.7, phaseOffsetSec: 1.2 },
    ],
    spikes: [{ id: 's1', x: 200, y: 596, width: 990, height: 16, orientation: 'up' }],
  }),
  mk(8, 'ECHO ASCENT', 'Record Echo on upper lock, ride through lasers', 24, 582, 1130, 168, {
    solids: [
      { id: 'sw-plat', x: 240, y: 390, width: 130, height: 16 },
      { id: 'shaft-left', x: 540, y: 168, width: 28, height: 370 },
      { id: 'shaft-right', x: 656, y: 168, width: 28, height: 370 },
      { id: 'gate-wall', x: 930, y: 48, width: 28, height: 120 },
      { id: 'high-goal-deck', x: 930, y: 168, width: 260, height: 20 },
    ],
    gravityZones: [{ id: 'gz1', x: 120, y: 48, width: 280, height: 564, gravityScale: 0.5 }],
    switches: [{ id: 'sw1', x: 286, y: 376, width: 48, height: 14, targetDoorId: 'd1' }],
    doors: [{ id: 'd1', x: 930, y: 48, width: 28, height: 120 }],
    lasers: [{ id: 'l1', x: 568, y: 300, width: 88, height: 12, periodSec: 1.8, onDurationSec: 0.7 }],
    spikes: [{ id: 's1', x: 700, y: 596, width: 490, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 260, y: 342, width: 24, height: 48 }],
  }),
  mk(9, 'THIN WIRE', 'Razor-thin 6px platforms & double phase gates', 20, 582, 1130, 210, {
    solids: [
      { id: 't1', x: 220, y: 520, width: 34, height: 6 },
      { id: 't2', x: 350, y: 440, width: 34, height: 6 },
      { id: 't3', x: 480, y: 360, width: 34, height: 6 },
      { id: 't4', x: 640, y: 300, width: 34, height: 6 },
      { id: 't5', x: 820, y: 240, width: 34, height: 6 },
      { id: 'high-goal-deck', x: 1020, y: 210, width: 170, height: 20 },
    ],
    phaseBarriers: [
      { id: 'pb1', x: 560, y: 48, width: 20, height: 564 },
      { id: 'pb2', x: 920, y: 48, width: 20, height: 564 },
    ],
    spikes: [{ id: 's1', x: 200, y: 596, width: 990, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 646, y: 252, width: 24, height: 48 }],
  }),
  mk(10, 'DEADLOOP', 'FINAL TRIAL — Everything converges. Break the loop!', 30, 582, 1136, 150, {
    solids: [
      { id: 't1', x: 210, y: 520, width: 44, height: 6 },
      { id: 'sw-plat', x: 340, y: 410, width: 110, height: 16 },
      { id: 'shaft-left', x: 580, y: 150, width: 28, height: 380 },
      { id: 'shaft-right', x: 696, y: 150, width: 28, height: 380 },
      { id: 'mid-deck', x: 724, y: 150, width: 92, height: 16 },
      { id: 'gate-wall', x: 990, y: 48, width: 28, height: 102 },
      { id: 'high-goal-deck', x: 990, y: 150, width: 210, height: 20 },
    ],
    gravityZones: [{ id: 'gz1', x: 140, y: 48, width: 320, height: 564, gravityScale: 0.52 }],
    switches: [{ id: 'sw1', x: 374, y: 396, width: 48, height: 14, targetDoorId: 'd1' }],
    doors: [{ id: 'd1', x: 990, y: 48, width: 28, height: 102 }],
    phaseBarriers: [{ id: 'pb1', x: 880, y: 48, width: 20, height: 564 }],
    lasers: [
      { id: 'l1', x: 608, y: 290, width: 88, height: 12, periodSec: 1.7, onDurationSec: 0.65 },
      { id: 'l2', x: 938, y: 48, width: 14, height: 564, periodSec: 1.7, onDurationSec: 0.65, phaseOffsetSec: 0.85 },
    ],
    spikes: [{ id: 's1', x: 200, y: 596, width: 990, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 748, y: 102, width: 24, height: 48 }],
  }),
];
