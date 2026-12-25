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
    id: `world-01-l${num}`,
    worldId: 'world-01',
    index,
    name,
    hint,
    parTimeSec,
    maxEchoes: extra.maxEchoes ?? 1,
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
    rotatingHazards: extra.rotatingHazards ?? [],
  };
}

export const WORLD_01_LEVELS: ReadonlyArray<LevelDefinition> = [
  mk(1, 'IGNITION SPRINT', 'Reach the flag — clear the spikes and time the spinning saw!', 6, 582, 1112, 438, {
    solids: [
      { id: 'p1', x: 268, y: 544, width: 104, height: 8 },
      { id: 'p2', x: 452, y: 492, width: 88, height: 8 },
      { id: 'p3', x: 646, y: 468, width: 92, height: 8 },
      { id: 'p4', x: 842, y: 452, width: 80, height: 8 },
      { id: 'high-goal-deck', x: 998, y: 438, width: 184, height: 20 },
    ],
    spikes: [
      // Safe landing zone beneath first jump (x=48..340) lets new players calibrate jump height.
      { id: 's1', x: 340, y: 596, width: 840, height: 16, orientation: 'up' },
    ],
    rotatingHazards: [
      {
        id: 'w1-l1-saw-1',
        kind: 'vent-fan',
        cx: 593,
        cy: 386,
        radius: 34,
        angularSpeedRad: 3.2,
        bladeCount: 8,
      },
    ],
  }),
  mk(2, 'RAZOR OVERHANG', 'Low ceiling + timed beam — tap jump, dash right!', 7, 582, 1116, 336, {
    solids: [
      { id: 'beam-1', x: 180, y: 520, width: 136, height: 24 },
      { id: 'step-1', x: 356, y: 538, width: 86, height: 8 },
      { id: 'step-2', x: 528, y: 472, width: 84, height: 8 },
      { id: 'step-3', x: 706, y: 404, width: 84, height: 8 },
      { id: 'step-4', x: 874, y: 360, width: 76, height: 8 },
      { id: 'high-goal-deck', x: 996, y: 336, width: 192, height: 20 },
    ],
    spikes: [
      { id: 's1', x: 240, y: 596, width: 940, height: 16, orientation: 'up' },
      { id: 's2', x: 558, y: 456, width: 20, height: 16, orientation: 'up' },
    ],
    lasers: [{ id: 'l1', x: 660, y: 48, width: 12, height: 548, periodSec: 1.9, onDurationSec: 0.8 }],
  }),
  mk(3, 'ASHFALL CHIMNEY', 'Chain wall-kicks past the floor spikes — don’t drop!', 8, 582, 1088, 210, {
    solids: [
      { id: 'shaft-left', x: 430, y: 210, width: 30, height: 330 },
      { id: 'shaft-right', x: 548, y: 210, width: 30, height: 330 },
      { id: 'bridge', x: 578, y: 210, width: 136, height: 16 },
      { id: 'thin-1', x: 804, y: 222, width: 78, height: 8 },
      { id: 'high-goal-deck', x: 1004, y: 210, width: 168, height: 20 },
    ],
    spikes: [
      { id: 's1', x: 230, y: 596, width: 950, height: 16, orientation: 'up' },
      { id: 's2', x: 642, y: 194, width: 24, height: 16, orientation: 'up' },
    ],
    lasers: [{ id: 'l1', x: 750, y: 48, width: 12, height: 260, periodSec: 1.75, onDurationSec: 0.78 }],
    checkpoints: [{ id: 'cp1', x: 596, y: 162, width: 24, height: 48 }],
  }),
  mk(4, 'DASH GAUNTLET', 'SHIFT / X / J — thread gaps & beat the beam!', 7, 582, 1124, 392, {
    solids: [
      { id: 'l1', x: 246, y: 534, width: 90, height: 8 },
      { id: 'l2', x: 500, y: 472, width: 88, height: 8 },
      { id: 'l3', x: 760, y: 428, width: 82, height: 8 },
      { id: 'high-goal-deck', x: 1004, y: 392, width: 184, height: 20 },
    ],
    spikes: [{ id: 's1', x: 220, y: 596, width: 960, height: 16, orientation: 'up' }],
    lasers: [
      { id: 'las-1', x: 424, y: 48, width: 12, height: 548, periodSec: 1.8, onDurationSec: 0.76 },
      { id: 'las-2', x: 676, y: 48, width: 12, height: 548, periodSec: 1.95, onDurationSec: 0.82 },
    ],
  }),
  mk(5, 'STEEL RUNWAY', 'Spike hops + Dash timing on thin catwalks', 11, 582, 1130, 320, {
    solids: [
      { id: 'p1', x: 240, y: 540, width: 96, height: 8 },
      { id: 'p2', x: 430, y: 480, width: 84, height: 8 },
      { id: 'p3', x: 620, y: 420, width: 96, height: 8 },
      { id: 'p4', x: 840, y: 368, width: 84, height: 8 },
      { id: 'high-goal-deck', x: 1040, y: 320, width: 160, height: 20 },
    ],
    spikes: [
      { id: 's1', x: 220, y: 596, width: 980, height: 16, orientation: 'up' },
      { id: 's2', x: 656, y: 404, width: 24, height: 16, orientation: 'up' },
    ],
    checkpoints: [{ id: 'cp1', x: 630, y: 372, width: 24, height: 48 }],
  }),
  mk(6, 'MOVING GIRDERS', 'Ride moving decks over the spike floor', 13, 582, 1130, 260, {
    solids: [
      { id: 'start', x: 220, y: 540, width: 100, height: 18 },
      { id: 'mid', x: 610, y: 390, width: 110, height: 18 },
      { id: 'high-goal-deck', x: 1030, y: 260, width: 170, height: 20 },
    ],
    movingPlatforms: [
      { id: 'm1', x: 350, y: 490, width: 96, height: 14, endX: 500, endY: 410, speedPxPerSec: 110 },
      { id: 'm2', x: 750, y: 360, width: 96, height: 14, endX: 910, endY: 280, speedPxPerSec: 120 },
    ],
    spikes: [{ id: 's1', x: 240, y: 596, width: 960, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 650, y: 342, width: 24, height: 48 }],
  }),
  mk(7, 'DOUBLE CHIMNEY', 'Chain two wall-jump shafts cleanly', 14, 582, 1110, 176, {
    solids: [
      { id: 'shaft-left', x: 280, y: 240, width: 32, height: 300 },
      { id: 'shaft-right', x: 404, y: 240, width: 32, height: 300 },
      { id: 'mid-pad', x: 436, y: 240, width: 150, height: 18 },
      { id: 'shaft-b-l', x: 690, y: 176, width: 32, height: 364 },
      { id: 'shaft-b-r', x: 814, y: 176, width: 32, height: 364 },
      { id: 'high-goal-deck', x: 960, y: 176, width: 220, height: 20 },
    ],
    spikes: [{ id: 's1', x: 460, y: 596, width: 720, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 500, y: 192, width: 24, height: 48 }],
  }),
  mk(8, 'COLLAPSE OVERPASS', 'Fast low-ceiling dash sequence', 12, 582, 1140, 480, {
    solids: [
      { id: 'ov1', x: 200, y: 452, width: 260, height: 32 },
      { id: 'p1', x: 240, y: 548, width: 180, height: 18 },
      { id: 'ov2', x: 580, y: 420, width: 260, height: 32 },
      { id: 'p2', x: 620, y: 520, width: 180, height: 18 },
      { id: 'high-goal-deck', x: 1020, y: 480, width: 180, height: 20 },
    ],
    spikes: [
      { id: 's1', x: 200, y: 596, width: 980, height: 16, orientation: 'up' },
      { id: 's2', x: 310, y: 532, width: 28, height: 16, orientation: 'up' },
      { id: 's3', x: 690, y: 504, width: 28, height: 16, orientation: 'up' },
    ],
    checkpoints: [{ id: 'cp1', x: 640, y: 472, width: 24, height: 48 }],
  }),
  mk(9, 'THIN DECK DESCENT', 'Watch your fall height or flatten for 0.5s!', 15, 582, 1130, 560, {
    solids: [
      { id: 'shaft-left', x: 210, y: 152, width: 32, height: 390 },
      { id: 'shaft-right', x: 332, y: 152, width: 32, height: 390 },
      { id: 'top-run', x: 364, y: 152, width: 260, height: 18 },
      { id: 't1', x: 690, y: 260, width: 88, height: 6 },
      { id: 't2', x: 830, y: 368, width: 88, height: 6 },
      { id: 't3', x: 960, y: 468, width: 88, height: 6 },
      { id: 'high-goal-deck', x: 1070, y: 560, width: 120, height: 20 },
    ],
    spikes: [{ id: 's1', x: 380, y: 596, width: 690, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 460, y: 104, width: 24, height: 48 }],
  }),
  mk(10, 'SUNBURST SUMMIT', 'World 1 Finale — Climb, dash, survive!', 18, 582, 1110, 168, {
    solids: [
      { id: 'step-1', x: 230, y: 540, width: 76, height: 16 },
      { id: 'step-2', x: 380, y: 472, width: 76, height: 8 },
      { id: 'shaft-left', x: 520, y: 184, width: 30, height: 360 },
      { id: 'shaft-right', x: 644, y: 184, width: 30, height: 360 },
      { id: 'mid-top', x: 674, y: 184, width: 100, height: 18 },
      { id: 'thin-final', x: 860, y: 240, width: 72, height: 6 },
      { id: 'high-goal-deck', x: 990, y: 168, width: 196, height: 20 },
    ],
    movingPlatforms: [
      { id: 'm1', x: 750, y: 360, width: 84, height: 12, endX: 900, endY: 280, speedPxPerSec: 130 },
    ],
    spikes: [
      { id: 's1', x: 210, y: 596, width: 990, height: 16, orientation: 'up' },
      { id: 's2', x: 258, y: 524, width: 20, height: 16, orientation: 'up' },
    ],
    checkpoints: [{ id: 'cp1', x: 710, y: 136, width: 24, height: 48 }],
  }),
];
