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
      skyTop: 0x110016,
      skyMid: 0x3a3430,
      skyWarm: 0x5e3a2b,
      skyHorizon: 0xc25634,
      sunHex: 0xf58835,
      accentHex: 0xf58835,
      farCityHex: 0x3a241f,
      midCityHex: 0x241618,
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
      skyTop: 0x00182a,
      skyMid: 0x183855,
      skyWarm: 0x38708a,
      skyHorizon: 0x6fb3b8,
      sunHex: 0xddeff2,
      accentHex: 0x6fb3b8,
      farCityHex: 0x122b42,
      midCityHex: 0x0a1c2d,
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
      skyTop: 0x180a28,
      skyMid: 0x38125c,
      skyWarm: 0x176845,
      skyHorizon: 0xd12574,
      sunHex: 0x00ff99,
      accentHex: 0x00ff99,
      farCityHex: 0x260d3d,
      midCityHex: 0x180a28,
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
      skyTop: 0x080b0f,
      skyMid: 0x21192b,
      skyWarm: 0x784e1a,
      skyHorizon: 0xc99826,
      sunHex: 0xffe377,
      accentHex: 0xffe377,
      farCityHex: 0x171120,
      midCityHex: 0x0d0e16,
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
