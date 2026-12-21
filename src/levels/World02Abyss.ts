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
    id: `world-02-l${num}`,
    worldId: 'world-02',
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

export const WORLD_02_LEVELS: ReadonlyArray<LevelDefinition> = [
  mk(1, 'ECHO BOOT', 'Press E to record an Echo on the switch, press E again to replay!', 14, 582, 1120, 560, {
    solids: [
      { id: 'wall-sep', x: 860, y: 48, width: 28, height: 460 },
      { id: 'high-goal-deck', x: 1020, y: 560, width: 170, height: 20 },
    ],
    switches: [{ id: 'sw1', x: 340, y: 598, width: 52, height: 14, targetDoorId: 'd1' }],
    doors: [{ id: 'd1', x: 860, y: 508, width: 28, height: 104 }],
  }),
  mk(2, 'LASER GATE', 'Time your run through the pulsing beam', 12, 582, 1130, 540, {
    solids: [
      { id: 'p1', x: 300, y: 540, width: 110, height: 18 },
      { id: 'p2', x: 640, y: 500, width: 120, height: 18 },
      { id: 'high-goal-deck', x: 1020, y: 540, width: 180, height: 20 },
    ],
    lasers: [
      { id: 'l1', x: 480, y: 48, width: 14, height: 564, periodSec: 2.4, onDurationSec: 1.0, phaseOffsetSec: 0 },
      { id: 'l2', x: 840, y: 48, width: 14, height: 564, periodSec: 2.4, onDurationSec: 1.0, phaseOffsetSec: 1.2 },
    ],
  }),
  mk(3, 'DUAL PULSE', 'Laser rhythm + wall climb', 14, 582, 1110, 220, {
    solids: [
      { id: 'shaft-left', x: 460, y: 220, width: 32, height: 320 },
      { id: 'shaft-right', x: 590, y: 220, width: 32, height: 320 },
      { id: 'top-mid', x: 622, y: 220, width: 180, height: 18 },
      { id: 'high-goal-deck', x: 990, y: 220, width: 190, height: 20 },
    ],
    lasers: [
      { id: 'l1', x: 340, y: 48, width: 14, height: 564, periodSec: 2.2, onDurationSec: 0.9 },
      { id: 'l2', x: 880, y: 48, width: 14, height: 300, periodSec: 2.0, onDurationSec: 0.9, phaseOffsetSec: 1.0 },
    ],
    spikes: [{ id: 's1', x: 650, y: 596, width: 520, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 690, y: 172, width: 24, height: 48 }],
  }),
  mk(4, 'UPPER SWITCH', 'Record an Echo holding the top switch, then pass the gate', 18, 582, 1130, 580, {
    solids: [
      { id: 'p1', x: 240, y: 530, width: 120, height: 16 },
      { id: 'p2', x: 420, y: 450, width: 120, height: 16 },
      { id: 'sw-deck', x: 600, y: 370, width: 160, height: 18 },
      { id: 'gate-wall', x: 880, y: 48, width: 28, height: 460 },
      { id: 'high-goal-deck', x: 1020, y: 580, width: 180, height: 20 },
    ],
    switches: [{ id: 'sw1', x: 660, y: 356, width: 48, height: 14, targetDoorId: 'd1' }],
    doors: [{ id: 'd1', x: 880, y: 508, width: 28, height: 104 }],
    checkpoints: [{ id: 'cp1', x: 620, y: 322, width: 24, height: 48 }],
  }),
  mk(5, 'ABYSS CORRIDOR', 'Three alternating lasers across narrow decks', 14, 582, 1140, 440, {
    solids: [
      { id: 'p1', x: 240, y: 540, width: 140, height: 16 },
      { id: 'p2', x: 470, y: 500, width: 140, height: 16 },
      { id: 'p3', x: 700, y: 470, width: 140, height: 16 },
      { id: 'high-goal-deck', x: 1020, y: 440, width: 180, height: 20 },
    ],
    lasers: [
      { id: 'l1', x: 420, y: 48, width: 14, height: 564, periodSec: 2.0, onDurationSec: 0.9, phaseOffsetSec: 0 },
      { id: 'l2', x: 650, y: 48, width: 14, height: 564, periodSec: 2.0, onDurationSec: 0.9, phaseOffsetSec: 0.7 },
      { id: 'l3', x: 920, y: 48, width: 14, height: 564, periodSec: 2.0, onDurationSec: 0.9, phaseOffsetSec: 1.4 },
    ],
    spikes: [{ id: 's1', x: 220, y: 596, width: 980, height: 16, orientation: 'up' }],
  }),
  mk(6, 'ELEVATOR LOCK', 'Echo holds door while you ride the moving lift', 19, 582, 1130, 240, {
    solids: [
      { id: 'gate-wall', x: 920, y: 240, width: 28, height: 372 },
      { id: 'high-goal-deck', x: 920, y: 240, width: 270, height: 20 },
    ],
    movingPlatforms: [
      { id: 'm1', x: 540, y: 540, width: 110, height: 16, endX: 740, endY: 260, speedPxPerSec: 110 },
    ],
    switches: [{ id: 'sw1', x: 280, y: 598, width: 52, height: 14, targetDoorId: 'd1' }],
    doors: [{ id: 'd1', x: 920, y: 48, width: 28, height: 192 }],
  }),
  mk(7, 'SHAFT SCANNER', 'Climb between horizontal laser pulses', 15, 582, 1110, 176, {
    solids: [
      { id: 'shaft-left', x: 420, y: 176, width: 32, height: 360 },
      { id: 'shaft-right', x: 552, y: 176, width: 32, height: 360 },
      { id: 'bridge', x: 584, y: 176, width: 140, height: 18 },
      { id: 'thin-1', x: 820, y: 240, width: 90, height: 6 },
      { id: 'high-goal-deck', x: 1000, y: 176, width: 190, height: 20 },
    ],
    lasers: [
      { id: 'l1', x: 452, y: 380, width: 100, height: 12, periodSec: 2.2, onDurationSec: 0.9 },
      { id: 'l2', x: 452, y: 250, width: 100, height: 12, periodSec: 2.2, onDurationSec: 0.9, phaseOffsetSec: 1.1 },
    ],
    spikes: [{ id: 's1', x: 600, y: 596, width: 580, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 640, y: 128, width: 24, height: 48 }],
  }),
  mk(8, 'TIMED VAULT', 'Two doors, one Echo switch, fast laser dash', 18, 582, 1140, 560, {
    maxEchoes: 2,
    solids: [
      { id: 'w1', x: 640, y: 48, width: 28, height: 460 },
      { id: 'w2', x: 960, y: 48, width: 28, height: 460 },
      { id: 'high-goal-deck', x: 1040, y: 560, width: 160, height: 20 },
    ],
    switches: [
      { id: 'sw1', x: 260, y: 598, width: 48, height: 14, targetDoorId: 'd1' },
      { id: 'sw2', x: 760, y: 598, width: 48, height: 14, targetDoorId: 'd2' },
    ],
    doors: [
      { id: 'd1', x: 640, y: 508, width: 28, height: 104 },
      { id: 'd2', x: 960, y: 508, width: 28, height: 104 },
    ],
    lasers: [{ id: 'l1', x: 460, y: 48, width: 14, height: 564, periodSec: 2.3, onDurationSec: 0.9 }],
    checkpoints: [{ id: 'cp1', x: 690, y: 564, width: 24, height: 48 }],
  }),
  mk(9, 'SUBTERRANEAN DROP', 'Weave across moving bridges under pulsing beams', 17, 582, 1120, 260, {
    solids: [
      { id: 'start-plat', x: 180, y: 520, width: 100, height: 16 },
      { id: 'mid-plat', x: 600, y: 380, width: 100, height: 16 },
      { id: 'high-goal-deck', x: 1020, y: 260, width: 180, height: 20 },
    ],
    movingPlatforms: [
      { id: 'm1', x: 340, y: 480, width: 92, height: 14, endX: 480, endY: 380, speedPxPerSec: 120 },
      { id: 'm2', x: 740, y: 340, width: 92, height: 14, endX: 900, endY: 260, speedPxPerSec: 130 },
    ],
    lasers: [
      { id: 'l1', x: 440, y: 48, width: 14, height: 564, periodSec: 2.1, onDurationSec: 0.85 },
      { id: 'l2', x: 850, y: 48, width: 14, height: 564, periodSec: 2.1, onDurationSec: 0.85, phaseOffsetSec: 1.0 },
    ],
    spikes: [{ id: 's1', x: 200, y: 596, width: 990, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 640, y: 332, width: 24, height: 48 }],
  }),
  mk(10, 'ABYSS CORE', 'World 2 Finale — Echoes, lasers & precision shaft', 22, 582, 1130, 176, {
    maxEchoes: 2,
    solids: [
      { id: 'wall-gate', x: 890, y: 48, width: 28, height: 260 },
      { id: 'shaft-left', x: 340, y: 240, width: 30, height: 300 },
      { id: 'shaft-right', x: 468, y: 240, width: 30, height: 300 },
      { id: 'mid-ledge', x: 498, y: 240, width: 220, height: 18 },
      { id: 'high-goal-deck', x: 1000, y: 176, width: 190, height: 20 },
    ],
    switches: [{ id: 'sw1', x: 590, y: 226, width: 48, height: 14, targetDoorId: 'd1' }],
    doors: [{ id: 'd1', x: 890, y: 48, width: 28, height: 260 }],
    lasers: [
      { id: 'l1', x: 370, y: 360, width: 98, height: 12, periodSec: 2.0, onDurationSec: 0.8 },
      { id: 'l2', x: 780, y: 48, width: 14, height: 360, periodSec: 1.9, onDurationSec: 0.8 },
    ],
    spikes: [{ id: 's1', x: 520, y: 596, width: 660, height: 16, orientation: 'up' }],
    checkpoints: [{ id: 'cp1', x: 540, y: 192, width: 24, height: 48 }],
  }),
];
