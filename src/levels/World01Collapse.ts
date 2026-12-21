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
  };
}

export const WORLD_01_LEVELS: ReadonlyArray<LevelDefinition> = [
  mk(1, 'FIRST STEP', 'A/D Move · Space Jump to the beacon flag', 8, 582, 1106, 484, {
    solids: [
      { id: 'p1', x: 300, y: 556, width: 140, height: 20 },
      { id: 'p2', x: 520, y: 520, width: 140, height: 20 },
      { id: 'p3', x: 760, y: 500, width: 140, height: 20 },
      { id: 'high-goal-deck', x: 990, y: 484, width: 190, height: 20 },
    ],
  }),
  mk(2, 'LOW CLEARANCE', 'Tap jump under overhangs · Hold jump to climb', 10, 582, 1110, 356, {
    solids: [
      { id: 'beam-1', x: 180, y: 524, width: 140, height: 24 },
      { id: 'step-1', x: 380, y: 548, width: 100, height: 20 },
      { id: 'step-2', x: 560, y: 484, width: 100, height: 20 },
      { id: 'step-3', x: 740, y: 420, width: 100, height: 20 },
      { id: 'high-goal-deck', x: 940, y: 356, width: 230, height: 20 },
    ],
    spikes: [{ id: 's1', x: 460, y: 596, width: 96, height: 16, orientation: 'up' }],
  }),
  mk(3, 'SUNBURST SHAFT', 'Hold toward coral wall to slide · Jump to climb', 12, 582, 1080, 220, {
    solids: [
      { id: 'shaft-left', x: 480, y: 220, width: 32, height: 320 },
      { id: 'shaft-right', x: 612, y: 220, width: 32, height: 320 },
      { id: 'bridge', x: 644, y: 220, width: 140, height: 20 },
      { id: 'thin-1', x: 856, y: 220, width: 88, height: 8 },
      { id: 'high-goal-deck', x: 1004, y: 220, width: 160, height: 20 },
    ],
    spikes: [{ id: 's1', x: 690, y: 596, width: 420, height: 16, orientation: 'up' }],
  }),
  mk(4, 'DASH IGNITION', 'Press SHIFT / X / J to Dash across wide gaps', 9, 582, 1120, 420, {
    solids: [
      { id: 'l1', x: 260, y: 540, width: 120, height: 20 },
      { id: 'l2', x: 610, y: 480, width: 120, height: 20 },
      { id: 'high-goal-deck', x: 980, y: 420, width: 200, height: 20 },
    ],
    spikes: [{ id: 's1', x: 220, y: 596, width: 960, height: 16, orientation: 'up' }],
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
