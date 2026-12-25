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
    subtitle: 'Scorched Megacity & Volcanic Wasteland · Saws, magma vents & collapsing decks',
    difficulty: 'BRUTAL',
    accent: '#f58835',
    spawnX: WORLD_01_LEVELS[0].spawnX,
    spawnY: WORLD_01_LEVELS[0].spawnY,
    goalX: WORLD_01_LEVELS[0].goalX,
    goalY: WORLD_01_LEVELS[0].goalY,
    nextWorldId: 'world-02',
    levels: W1_100,
    theme: {
      skyTop: 0x181118,
      skyMid: 0x3b3133,
      skyWarm: 0x623b2d,
      skyHorizon: 0xb55939,
      sunHex: 0xf58835,
      accentHex: 0xf58835,
      farCityHex: 0x3a2826,
      midCityHex: 0x24191b,
    },
    solids: () => WORLD_01_LEVELS[0].solids,
  },
  {
    id: 'world-02',
    index: 2,
    name: 'IRONWOMB',
    subtitle: 'Frozen Arctic Tundra & Ice Caverns · Cryo pistons, icicles & foundry lifts',
    difficulty: 'SAVAGE',
    accent: '#6fb3b8',
    spawnX: WORLD_02_LEVELS[0].spawnX,
    spawnY: WORLD_02_LEVELS[0].spawnY,
    goalX: WORLD_02_LEVELS[0].goalX,
    goalY: WORLD_02_LEVELS[0].goalY,
    nextWorldId: 'world-03',
    levels: W2_100,
    theme: {
      skyTop: 0x071524,
      skyMid: 0x19354d,
      skyWarm: 0x326278,
      skyHorizon: 0x5f9ea6,
      sunHex: 0xdbeff5,
      accentHex: 0x6fb3b8,
      farCityHex: 0x12293d,
      midCityHex: 0x0b1c2c,
    },
    solids: () => WORLD_02_LEVELS[0].solids,
  },
  {
    id: 'world-03',
    index: 3,
    name: 'GLITCHBONE',
    subtitle: 'Mutated Alien Jungle · Bioluminescent spores, bio-saws & crystal rifts',
    difficulty: 'LETHAL',
    accent: '#00ff99',
    spawnX: WORLD_03_LEVELS[0].spawnX,
    spawnY: WORLD_03_LEVELS[0].spawnY,
    goalX: WORLD_03_LEVELS[0].goalX,
    goalY: WORLD_03_LEVELS[0].goalY,
    nextWorldId: 'world-04',
    levels: W3_100,
    theme: {
      skyTop: 0x140a21,
      skyMid: 0x2f1847,
      skyWarm: 0x215442,
      skyHorizon: 0x993567,
      sunHex: 0x32e69c,
      accentHex: 0x00ff99,
      farCityHex: 0x221033,
      midCityHex: 0x150a22,
    },
    solids: () => WORLD_03_LEVELS[0].solids,
  },
  {
    id: 'world-04',
    index: 4,
    name: 'ZERO-PULSE',
    subtitle: 'Cosmic Void & Loop Engine · Plasma rings, void blades & celestial trials',
    difficulty: 'INSANE',
    accent: '#ffe377',
    spawnX: WORLD_04_LEVELS[0].spawnX,
    spawnY: WORLD_04_LEVELS[0].spawnY,
    goalX: WORLD_04_LEVELS[0].goalX,
    goalY: WORLD_04_LEVELS[0].goalY,
    levels: W4_100,
    theme: {
      skyTop: 0x09080f,
      skyMid: 0x1e1928,
      skyWarm: 0x664622,
      skyHorizon: 0xb38a2e,
      sunHex: 0xffe07d,
      accentHex: 0xffe377,
      farCityHex: 0x16121e,
      midCityHex: 0x0d0b14,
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
