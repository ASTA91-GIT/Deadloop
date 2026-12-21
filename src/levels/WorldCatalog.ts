import { SolidRect } from '../physics/CollisionTypes';
import { expandWorldTo100 } from './LevelGenerator';
import { LevelDefinition } from './LevelTypes';
import { WORLD_01_LEVELS } from './World01Collapse';
import { WORLD_02_LEVELS } from './World02Abyss';
import { WORLD_03_LEVELS } from './World03Fracture';
import { WORLD_04_LEVELS } from './World04Deadloop';

const W1_100 = expandWorldTo100('world-01', WORLD_01_LEVELS);
const W2_100 = expandWorldTo100('world-02', WORLD_02_LEVELS);
const W3_100 = expandWorldTo100('world-03', WORLD_03_LEVELS);
const W4_100 = expandWorldTo100('world-04', WORLD_04_LEVELS);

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
  difficulty: 'BRUTAL' | 'SAVAGE' | 'LETHAL' | 'INSANE';
  accent: string;
  spawnX: number;
  spawnY: number;
  goalX: number;
  goalY: number;
  theme: WorldTheme;
  levels: ReadonlyArray<LevelDefinition>;
  solids: () => SolidRect[];
  nextWorldId?: string;
}

export const WORLD_CATALOG: ReadonlyArray<WorldDefinition> = [
  {
    id: 'world-01',
    index: 1,
    name: 'ASHFALL',
    subtitle: 'Ember Ruins · Spike sprints, coral wall-kicks & tight dashes',
    difficulty: 'BRUTAL',
    accent: '#ffbe0b',
    spawnX: WORLD_01_LEVELS[0].spawnX,
    spawnY: WORLD_01_LEVELS[0].spawnY,
    goalX: WORLD_01_LEVELS[0].goalX,
    goalY: WORLD_01_LEVELS[0].goalY,
    nextWorldId: 'world-02',
    levels: W1_100,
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
    solids: () => WORLD_01_LEVELS[0].solids,
  },
  {
    id: 'world-02',
    index: 2,
    name: 'IRONWOMB',
    subtitle: 'Deep Foundry · Laser gauntlets, Echo vaults & moving girders',
    difficulty: 'SAVAGE',
    accent: '#2ec4b6',
    spawnX: WORLD_02_LEVELS[0].spawnX,
    spawnY: WORLD_02_LEVELS[0].spawnY,
    goalX: WORLD_02_LEVELS[0].goalX,
    goalY: WORLD_02_LEVELS[0].goalY,
    nextWorldId: 'world-03',
    levels: W2_100,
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
    solids: () => WORLD_02_LEVELS[0].solids,
  },
  {
    id: 'world-03',
    index: 3,
    name: 'GLITCHBONE',
    subtitle: 'Warped Mirage · Gravity flips, phase airlocks & multi-Echoes',
    difficulty: 'LETHAL',
    accent: '#ff4d6d',
    spawnX: WORLD_03_LEVELS[0].spawnX,
    spawnY: WORLD_03_LEVELS[0].spawnY,
    goalX: WORLD_03_LEVELS[0].goalX,
    goalY: WORLD_03_LEVELS[0].goalY,
    nextWorldId: 'world-04',
    levels: W3_100,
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
    solids: () => WORLD_03_LEVELS[0].solids,
  },
  {
    id: 'world-04',
    index: 4,
    name: 'ZERO-PULSE',
    subtitle: 'Solar Core · Relentless apex gauntlet uniting every mechanic',
    difficulty: 'INSANE',
    accent: '#ff924c',
    spawnX: WORLD_04_LEVELS[0].spawnX,
    spawnY: WORLD_04_LEVELS[0].spawnY,
    goalX: WORLD_04_LEVELS[0].goalX,
    goalY: WORLD_04_LEVELS[0].goalY,
    levels: W4_100,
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
    solids: () => WORLD_04_LEVELS[0].solids,
  },
];

export const ALL_LEVELS: ReadonlyArray<LevelDefinition> = WORLD_CATALOG.flatMap((w) => w.levels);

export function getWorldById(id: string): WorldDefinition {
  return WORLD_CATALOG.find((w) => w.id === id) ?? WORLD_CATALOG[0];
}

export function getLevel(worldId: string, levelIndex = 1): LevelDefinition {
  const world = getWorldById(worldId);
  const clamped = Math.max(1, Math.min(world.levels.length, Math.round(levelIndex)));
  return world.levels[clamped - 1];
}
