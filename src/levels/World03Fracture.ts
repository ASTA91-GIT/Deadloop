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
    id: `world-03-l${num}`,
    worldId: 'world-03',
    index,
    name,
    hint,
    parTimeSec,
    maxEchoes: extra.maxEchoes ?? 2,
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

export const WORLD_03_LEVELS: ReadonlyArray<LevelDefinition> = [
  mk(1, 'PHASE GATE', 'Press C/TAB to switch to Female, then SHIFT/X to Phase through the barrier!', 10, 582, 1120, 560, {
    solids: [{ id: 'high-goal-deck', x: 1000, y: 560, width: 180, height: 20 }],
    phaseBarriers: [
      { id: 'pb1', x: 520, y: 48, width: 22, height: 564 },
      { id: 'pb2', x: 840, y: 48, width: 22, height: 564 },
    ],
  }),
  mk(2, 'LOW GRAVITY', 'Float upward through the teal low-gravity column', 12, 582, 1110, 180, {
    solids: [
      { id: 'mid-1', x: 540, y: 340, width: 120, height: 16 },
      { id: 'high-goal-deck', x: 960, y: 180, width: 220, height: 20 },
    ],
    gravityZones: [{ id: 'gz1', x: 260, y: 48, width: 640, height: 564, gravityScale: 0.48 }],
    spikes: [{ id: 's1', x: 320, y: 596, width: 860, height: 16, orientation: 'up' }],
  }),
  mk(3, 'FRACTURED SHIFT', 'Combine Dash (Male) & Phase (Female)!', 14, 582, 1130, 420, {
    solids: [
      { id: 'p1', x: 250, y: 520, width: 120, height: 18 },
      { id: 'p1b', x: 468, y: 492, width: 92, height: 16 },
      { id: 'p2', x: 640, y: 460, width: 140, height: 18 },
      { id: 'high-goal-deck', x: 1000, y: 420, width: 190, height: 20 },
    ],
    phaseBarriers: [{ id: 'pb1', x: 700, y: 48, width: 22, height: 412 }],
    spikes: [{ id: 's1', x: 220, y: 596, width: 970, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 660, y: 412, width: 24, height: 48 }],
  }),
  mk(4, 'HEAVY FALL', 'Watch the dense gravity zone — high drops flatten!', 14, 582, 1130, 560, {
    solids: [
      { id: 'p1', x: 220, y: 440, width: 120, height: 16 },
      { id: 'p2', x: 460, y: 280, width: 120, height: 16 },
      { id: 'p3', x: 760, y: 280, width: 120, height: 16 },
      { id: 'high-goal-deck', x: 1030, y: 560, width: 160, height: 20 },
    ],
    gravityZones: [
      { id: 'gz1', x: 180, y: 48, width: 420, height: 564, gravityScale: 0.52 },
      { id: 'gz2', x: 700, y: 48, width: 480, height: 564, gravityScale: 1.45 },
    ],
    spikes: [{ id: 's1', x: 340, y: 596, width: 650, height: 16, orientation: 'up' }],
  }),
  mk(5, 'MIRROR ECHOES', '2 Echoes required — hold both pressure switches!', 22, 582, 1130, 580, {
    maxEchoes: 2,
    solids: [
      { id: 'wall-a', x: 860, y: 48, width: 28, height: 460 },
      { id: 'wall-b', x: 960, y: 48, width: 28, height: 460 },
      { id: 'high-goal-deck', x: 1040, y: 580, width: 160, height: 20 },
    ],
    switches: [
      { id: 'sw1', x: 280, y: 598, width: 48, height: 14, targetDoorId: 'd1' },
      { id: 'sw2', x: 560, y: 598, width: 48, height: 14, targetDoorId: 'd2' },
    ],
    doors: [
      { id: 'd1', x: 860, y: 508, width: 28, height: 104 },
      { id: 'd2', x: 960, y: 508, width: 28, height: 104 },
    ],
  }),
  mk(6, 'PHASE RUNWAY', 'Phase through barriers between laser bursts', 14, 582, 1130, 480, {
    solids: [
      { id: 'p1', x: 220, y: 540, width: 180, height: 16 },
      { id: 'p2', x: 500, y: 510, width: 180, height: 16 },
      { id: 'p3', x: 780, y: 490, width: 160, height: 16 },
      { id: 'high-goal-deck', x: 1020, y: 480, width: 180, height: 20 },
    ],
    phaseBarriers: [
      { id: 'pb1', x: 320, y: 48, width: 20, height: 492 },
      { id: 'pb2', x: 600, y: 48, width: 20, height: 462 },
    ],
    lasers: [
      { id: 'l1', x: 440, y: 48, width: 14, height: 564, periodSec: 2.1, onDurationSec: 0.9 },
      { id: 'l2', x: 720, y: 48, width: 14, height: 564, periodSec: 2.1, onDurationSec: 0.9, phaseOffsetSec: 1.0 },
    ],
    spikes: [{ id: 's1', x: 200, y: 596, width: 990, height: 16, orientation: 'up' }],
  }),
  mk(7, 'ZERO-G CHIMNEY', 'Low-gravity vertical maze with phase doors', 16, 582, 1100, 170, {
    solids: [
      { id: 'shaft-left', x: 480, y: 170, width: 30, height: 350 },
      { id: 'shaft-right', x: 640, y: 170, width: 30, height: 350 },
      { id: 'high-goal-deck', x: 980, y: 170, width: 200, height: 20 },
    ],
    gravityZones: [{ id: 'gz1', x: 240, y: 48, width: 760, height: 564, gravityScale: 0.45 }],
    phaseBarriers: [{ id: 'pb1', x: 820, y: 48, width: 24, height: 564 }],
    spikes: [{ id: 's1', x: 260, y: 596, width: 920, height: 16, orientation: 'up' }],
  }),
  mk(8, 'GLITCH DECKS', 'Tiny 6px thin decks suspended in variable gravity', 16, 582, 1130, 220, {
    solids: [
      { id: 't1', x: 260, y: 490, width: 52, height: 6 },
      { id: 't2', x: 430, y: 380, width: 52, height: 6 },
      { id: 't3', x: 620, y: 290, width: 52, height: 6 },
      { id: 't4', x: 820, y: 250, width: 52, height: 6 },
      { id: 'high-goal-deck', x: 1020, y: 220, width: 170, height: 20 },
    ],
    gravityZones: [{ id: 'gz1', x: 200, y: 48, width: 560, height: 564, gravityScale: 0.55 }],
    spikes: [{ id: 's1', x: 220, y: 596, width: 970, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 632, y: 242, width: 24, height: 48 }],
  }),
  mk(9, 'DUAL CONDUIT', 'Phase past barrier, trigger Echo, escape moving laser', 20, 582, 1130, 280, {
    maxEchoes: 2,
    solids: [
      { id: 'upper', x: 300, y: 320, width: 220, height: 18 },
      { id: 'wall-d', x: 920, y: 48, width: 28, height: 232 },
      { id: 'high-goal-deck', x: 920, y: 280, width: 270, height: 20 },
    ],
    gravityZones: [{ id: 'gz1', x: 160, y: 48, width: 280, height: 564, gravityScale: 0.5 }],
    switches: [{ id: 'sw1', x: 380, y: 306, width: 52, height: 14, targetDoorId: 'd1' }],
    doors: [{ id: 'd1', x: 920, y: 48, width: 28, height: 232 }],
    phaseBarriers: [{ id: 'pb1', x: 700, y: 48, width: 22, height: 564 }],
    lasers: [{ id: 'l1', x: 800, y: 48, width: 14, height: 564, periodSec: 2.0, onDurationSec: 0.85 }],
    checkpoints: [{ id: 'cp1', x: 320, y: 272, width: 24, height: 48 }],
  }),
  mk(10, 'FRACTURE APEX', 'World 3 Finale — Gravity, phase, Echo & laser mastery', 24, 582, 1130, 180, {
    maxEchoes: 2,
    solids: [
      { id: 'p1', x: 240, y: 490, width: 80, height: 8 },
      { id: 'p2', x: 460, y: 340, width: 140, height: 16 },
      { id: 'gate', x: 900, y: 48, width: 28, height: 132 },
      { id: 'high-goal-deck', x: 900, y: 180, width: 290, height: 20 },
    ],
    gravityZones: [{ id: 'gz1', x: 160, y: 48, width: 560, height: 564, gravityScale: 0.5 }],
    phaseBarriers: [{ id: 'pb1', x: 720, y: 48, width: 22, height: 564 }],
    switches: [{ id: 'sw1', x: 500, y: 326, width: 52, height: 14, targetDoorId: 'd1' }],
    doors: [{ id: 'd1', x: 900, y: 48, width: 28, height: 132 }],
    lasers: [{ id: 'l1', x: 820, y: 48, width: 14, height: 564, periodSec: 1.9, onDurationSec: 0.8 }],
    spikes: [{ id: 's1', x: 220, y: 596, width: 970, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 472, y: 292, width: 24, height: 48 }],
  }),
];
