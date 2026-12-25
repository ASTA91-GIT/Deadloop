export interface SpriteAssetEntry {
  readonly key: string;
  readonly path: string;
}

export interface WorldSpriteSet {
  readonly worldId: string;
  readonly floorSpike: string;
  readonly ceilingSpike: string;
  readonly rotatingPrimary: string;
  readonly rotatingAlt: string;
  readonly movingHazard: string;
  readonly fallingHazard: string;
  readonly timedHazard: string;
  readonly movingPlatform: string;
  readonly statePlatform: string;
  readonly switchObj: string;
  readonly door: string;
  readonly phaseBarrier: string;
  readonly laser: string;
  readonly thinDeck: string;
  readonly grateSurface: string;
}

const W1_FILES = [
  'spike-grate', 'lava-fissure', 'lava-pipe', 'lava-drip', 'ember-grate', 'furnace-vent', 'slag-spikes',
  'ashfall-saw', 'piston', 'chain-saw', 'mace', 'geyser', 'boulder',
  'door', 'lever', 'crumble-plank', 'hover-plat', 'thin-beam', 'cage-lift',
] as const;

const W2_FILES = [
  'icicle-top', 'frost-spikes', 'ice-blades', 'valve-pipe', 'frost-grate', 'cryo-geyser',
  'saw', 'hang-icicle', 'piston', 'drill', 'anchor', 'ice-barrier',
  'switch', 'door', 'ice-ledge', 'snow-ledge', 'steam-lift', 'cage-lift',
] as const;

const W3_FILES = [
  'thorns', 'snap-trap', 'spore-bulbs', 'vines', 'acid-pool', 'crystal-spike',
  'mace', 'chomper', 'saw', 'toxic-plume', 'spore-pod', 'dart-blade',
  'switch', 'moss-island', 'cage-lift', 'moss-ledge', 'vine-wall', 'phase-barrier',
] as const;

const W4_FILES = [
  'crystal-spikes', 'prism', 'flare', 'rift', 'void-pool', 'energy-grate',
  'plasma-ring', 'laser-beam', 'shuriken', 'energy-col', 'asteroid', 'orbital-ring',
  'switch', 'obsidian-deck', 'solar-plat', 'thin-rail', 'portal', 'gravity-pillar',
] as const;

function buildEntries(worldId: string, files: readonly string[]): SpriteAssetEntry[] {
  return files.map((name) => ({
    key: `obs-${worldId}-${name}`,
    path: `./assets/obstacles/${worldId}/${name}.png`,
  }));
}

export const OBSTACLE_SPRITE_MANIFEST: ReadonlyArray<SpriteAssetEntry> = [
  ...buildEntries('world-01', W1_FILES),
  ...buildEntries('world-02', W2_FILES),
  ...buildEntries('world-03', W3_FILES),
  ...buildEntries('world-04', W4_FILES),
];

export function getObstacleSpritesForWorld(worldId: string): ReadonlyArray<SpriteAssetEntry> {
  const prefix = `obs-${worldId}-`;
  return OBSTACLE_SPRITE_MANIFEST.filter((entry) => entry.key.startsWith(prefix));
}

export const WORLD_OBSTACLE_SPRITES: Record<string, WorldSpriteSet> = {
  'world-01': {
    worldId: 'world-01',
    floorSpike: 'obs-world-01-slag-spikes',
    ceilingSpike: 'obs-world-01-lava-drip',
    rotatingPrimary: 'obs-world-01-ashfall-saw',
    rotatingAlt: 'obs-world-01-mace',
    movingHazard: 'obs-world-01-piston',
    fallingHazard: 'obs-world-01-boulder',
    timedHazard: 'obs-world-01-geyser',
    movingPlatform: 'obs-world-01-hover-plat',
    statePlatform: 'obs-world-01-crumble-plank',
    switchObj: 'obs-world-01-lever',
    door: 'obs-world-01-door',
    phaseBarrier: 'obs-world-01-spike-grate',
    laser: 'obs-world-01-chain-saw',
    thinDeck: 'obs-world-01-thin-beam',
    grateSurface: 'obs-world-01-ember-grate',
  },
  'world-02': {
    worldId: 'world-02',
    floorSpike: 'obs-world-02-frost-spikes',
    ceilingSpike: 'obs-world-02-icicle-top',
    rotatingPrimary: 'obs-world-02-saw',
    rotatingAlt: 'obs-world-02-anchor',
    movingHazard: 'obs-world-02-piston',
    fallingHazard: 'obs-world-02-hang-icicle',
    timedHazard: 'obs-world-02-cryo-geyser',
    movingPlatform: 'obs-world-02-steam-lift',
    statePlatform: 'obs-world-02-ice-ledge',
    switchObj: 'obs-world-02-switch',
    door: 'obs-world-02-door',
    phaseBarrier: 'obs-world-02-ice-barrier',
    laser: 'obs-world-02-drill',
    thinDeck: 'obs-world-02-snow-ledge',
    grateSurface: 'obs-world-02-frost-grate',
  },
  'world-03': {
    worldId: 'world-03',
    floorSpike: 'obs-world-03-thorns',
    ceilingSpike: 'obs-world-03-vines',
    rotatingPrimary: 'obs-world-03-saw',
    rotatingAlt: 'obs-world-03-dart-blade',
    movingHazard: 'obs-world-03-chomper',
    fallingHazard: 'obs-world-03-spore-pod',
    timedHazard: 'obs-world-03-toxic-plume',
    movingPlatform: 'obs-world-03-moss-island',
    statePlatform: 'obs-world-03-moss-ledge',
    switchObj: 'obs-world-03-switch',
    door: 'obs-world-03-cage-lift',
    phaseBarrier: 'obs-world-03-phase-barrier',
    laser: 'obs-world-03-snap-trap',
    thinDeck: 'obs-world-03-moss-ledge',
    grateSurface: 'obs-world-03-acid-pool',
  },
  'world-04': {
    worldId: 'world-04',
    floorSpike: 'obs-world-04-crystal-spikes',
    ceilingSpike: 'obs-world-04-rift',
    rotatingPrimary: 'obs-world-04-plasma-ring',
    rotatingAlt: 'obs-world-04-shuriken',
    movingHazard: 'obs-world-04-energy-col',
    fallingHazard: 'obs-world-04-asteroid',
    timedHazard: 'obs-world-04-flare',
    movingPlatform: 'obs-world-04-solar-plat',
    statePlatform: 'obs-world-04-obsidian-deck',
    switchObj: 'obs-world-04-switch',
    door: 'obs-world-04-portal',
    phaseBarrier: 'obs-world-04-portal',
    laser: 'obs-world-04-laser-beam',
    thinDeck: 'obs-world-04-thin-rail',
    grateSurface: 'obs-world-04-energy-grate',
  },
};

export function getWorldObstacleSprites(worldId: string): WorldSpriteSet {
  return WORLD_OBSTACLE_SPRITES[worldId] ?? WORLD_OBSTACLE_SPRITES['world-01'];
}
