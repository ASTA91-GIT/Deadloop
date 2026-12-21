import { DISPLAY } from '../core/Constants';
import { SolidRect } from '../physics/CollisionTypes';

export interface WorldTheme {
  skyTop: number;
  skyMid: number;
  skyWarm: number;
  skyHorizon: number;
  sunHex: number;
  accentHex: number;
  farCityHex: number;
  midCityHex: number;
}

export interface WorldDefinition {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  difficulty: 'EASY' | 'HARD' | 'BRUTAL' | 'INSANE';
  accent: string;
  spawnX: number;
  spawnY: number;
  goalX: number;
  goalY: number;
  theme: WorldTheme;
  solids: () => SolidRect[];
  nextWorldId?: string;
}

function perimeter(): SolidRect[] {
  const W = DISPLAY.WIDTH;
  const H = DISPLAY.HEIGHT;
  return [
    { id: 'floor-main', x: 0, y: 612, width: W, height: H - 612 },
    { id: 'ceiling-main', x: 0, y: 0, width: W, height: 48 },
    { id: 'wall-left', x: 0, y: 48, width: 48, height: 564 },
    { id: 'wall-right', x: W - 48, y: 48, width: 48, height: 564 },
  ];
}

export const WORLD_CATALOG: ReadonlyArray<WorldDefinition> = [
  {
    id: 'world-01',
    index: 1,
    name: 'THE COLLAPSE',
    subtitle: 'Sunburst Ruins · Movement, wall-jump shaft & thin decks',
    difficulty: 'EASY',
    accent: '#ffbe0b',
    spawnX: 96,
    spawnY: 582,
    goalX: 1106,
    goalY: 168,
    nextWorldId: 'world-02',
    theme: {
      skyTop: 0x1f163b,
      skyMid: 0x46265c,
      skyWarm: 0xa6445f,
      skyHorizon: 0xee8561,
      sunHex: 0xffd166,
      accentHex: 0xffbe0b,
      farCityHex: 0x5d2e5c,
      midCityHex: 0x3a234d,
    },
    solids: () => [
      ...perimeter(),
      { id: 'low-ceiling-runway', x: 120, y: 528, width: 108, height: 22 },
      { id: 'step-1', x: 268, y: 548, width: 88, height: 20 },
      { id: 'step-2', x: 396, y: 484, width: 72, height: 20 },
      { id: 'step-3', x: 500, y: 420, width: 64, height: 18 },
      { id: 'shaft-left', x: 616, y: 200, width: 32, height: 340 },
      { id: 'shaft-right', x: 752, y: 168, width: 32, height: 372 },
      { id: 'shaft-exit-ledge', x: 784, y: 168, width: 112, height: 20 },
      { id: 'thin-deck-1', x: 848, y: 296, width: 120, height: 8 },
      { id: 'thin-deck-2', x: 868, y: 412, width: 112, height: 6 },
      { id: 'thin-deck-3', x: 844, y: 520, width: 128, height: 6 },
      { id: 'narrow-1', x: 1036, y: 520, width: 32, height: 16 },
      { id: 'narrow-2', x: 1120, y: 444, width: 32, height: 16 },
      { id: 'narrow-3', x: 1032, y: 364, width: 36, height: 16 },
      { id: 'narrow-4', x: 1116, y: 280, width: 44, height: 16 },
      { id: 'high-goal-deck', x: 964, y: 168, width: 184, height: 20 },
      { id: 'upper-mid-1', x: 420, y: 200, width: 120, height: 16 },
      { id: 'upper-mid-2', x: 140, y: 248, width: 140, height: 16 },
      { id: 'upper-ceiling-beam', x: 140, y: 152, width: 140, height: 20 },
    ],
  },
  {
    id: 'world-02',
    index: 2,
    name: 'THE ABYSS',
    subtitle: 'Teal Facility · Dual chimneys & precision thin catwalks',
    difficulty: 'HARD',
    accent: '#2ec4b6',
    spawnX: 96,
    spawnY: 582,
    goalX: 1118,
    goalY: 168,
    nextWorldId: 'world-03',
    theme: {
      skyTop: 0x0f2433,
      skyMid: 0x16425b,
      skyWarm: 0x2f6690,
      skyHorizon: 0x81c3d7,
      sunHex: 0x9bf6ff,
      accentHex: 0x2ec4b6,
      farCityHex: 0x15394f,
      midCityHex: 0x0d2738,
    },
    solids: () => [
      ...perimeter(),
      { id: 'shaft-left', x: 240, y: 220, width: 32, height: 320 },
      { id: 'shaft-right', x: 376, y: 220, width: 32, height: 320 },
      { id: 'step-a', x: 408, y: 220, width: 92, height: 18 },
      { id: 'thin-1', x: 540, y: 280, width: 78, height: 6 },
      { id: 'thin-2', x: 660, y: 340, width: 72, height: 6 },
      { id: 'thin-3', x: 774, y: 400, width: 64, height: 6 },
      { id: 'shaft-b-l', x: 892, y: 168, width: 32, height: 370 },
      { id: 'shaft-b-r', x: 1020, y: 240, width: 32, height: 300 },
      { id: 'narrow-r1', x: 1104, y: 500, width: 42, height: 16 },
      { id: 'narrow-r2', x: 1104, y: 416, width: 42, height: 16 },
      { id: 'narrow-r3', x: 1104, y: 332, width: 42, height: 16 },
      { id: 'narrow-r4', x: 1104, y: 248, width: 42, height: 16 },
      { id: 'high-goal-deck', x: 1020, y: 168, width: 170, height: 20 },
    ],
  },
  {
    id: 'world-03',
    index: 3,
    name: 'THE FRACTURE',
    subtitle: 'Berry Mirage · Staggered vertical islands & tight ceilings',
    difficulty: 'BRUTAL',
    accent: '#ff4d6d',
    spawnX: 96,
    spawnY: 582,
    goalX: 616,
    goalY: 148,
    nextWorldId: 'world-04',
    theme: {
      skyTop: 0x2a0f2e,
      skyMid: 0x6b1d47,
      skyWarm: 0xc93b5b,
      skyHorizon: 0xff8fab,
      sunHex: 0xffccd5,
      accentHex: 0xff4d6d,
      farCityHex: 0x52183a,
      midCityHex: 0x331026,
    },
    solids: () => [
      ...perimeter(),
      { id: 'thin-a', x: 196, y: 528, width: 48, height: 6 },
      { id: 'thin-b', x: 304, y: 452, width: 44, height: 6 },
      { id: 'thin-c', x: 196, y: 376, width: 44, height: 6 },
      { id: 'thin-d', x: 312, y: 300, width: 48, height: 6 },
      { id: 'ceiling-mid', x: 430, y: 180, width: 110, height: 24 },
      { id: 'shaft-left', x: 468, y: 268, width: 30, height: 270 },
      { id: 'shaft-right', x: 800, y: 268, width: 30, height: 270 },
      { id: 'mid-bridge-1', x: 540, y: 340, width: 64, height: 14 },
      { id: 'mid-bridge-2', x: 688, y: 280, width: 64, height: 14 },
      { id: 'high-goal-deck', x: 556, y: 148, width: 168, height: 20 },
      { id: 'right-step-1', x: 960, y: 520, width: 46, height: 14 },
      { id: 'right-step-2', x: 1080, y: 440, width: 46, height: 14 },
      { id: 'right-step-3', x: 952, y: 360, width: 46, height: 14 },
      { id: 'right-step-4', x: 1072, y: 276, width: 46, height: 14 },
      { id: 'right-step-5', x: 892, y: 200, width: 84, height: 14 },
    ],
  },
  {
    id: 'world-04',
    index: 4,
    name: 'DEADLOOP',
    subtitle: 'Solar Core · Ultra-narrow gauntlets & full chimney ascent',
    difficulty: 'INSANE',
    accent: '#ff924c',
    spawnX: 96,
    spawnY: 582,
    goalX: 1134,
    goalY: 142,
    theme: {
      skyTop: 0x1a1423,
      skyMid: 0x5c2c1d,
      skyWarm: 0xc8553d,
      skyHorizon: 0xffd166,
      sunHex: 0xfff3b0,
      accentHex: 0xff924c,
      farCityHex: 0x422019,
      midCityHex: 0x261414,
    },
    solids: () => [
      ...perimeter(),
      { id: 'p1', x: 200, y: 536, width: 32, height: 14 },
      { id: 'p2', x: 306, y: 468, width: 28, height: 6 },
      { id: 'p3', x: 408, y: 396, width: 28, height: 6 },
      { id: 'p4', x: 508, y: 324, width: 28, height: 6 },
      { id: 'shaft-left', x: 604, y: 120, width: 28, height: 420 },
      { id: 'shaft-right', x: 732, y: 196, width: 28, height: 344 },
      { id: 'drop-thin-1', x: 816, y: 496, width: 34, height: 6 },
      { id: 'drop-thin-2', x: 912, y: 420, width: 34, height: 6 },
      { id: 'drop-thin-3', x: 1004, y: 344, width: 34, height: 6 },
      { id: 'drop-thin-4', x: 904, y: 268, width: 34, height: 6 },
      { id: 'drop-thin-5', x: 988, y: 192, width: 34, height: 6 },
      { id: 'high-goal-deck', x: 1074, y: 142, width: 136, height: 20 },
    ],
  },
];

export function getWorldById(id: string): WorldDefinition {
  return WORLD_CATALOG.find((w) => w.id === id) ?? WORLD_CATALOG[0];
}
