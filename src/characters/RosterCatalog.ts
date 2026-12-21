export type RunnerKind = 'roster' | 'animated';

export interface CharacterEntry {
  readonly id: string;
  readonly name: string;
  readonly tag: string;
  readonly group: 'male' | 'female';
  readonly kind: RunnerKind;
  readonly accent: string;
  readonly accentHex: number;
  readonly textureKey: string;
  readonly previewTextureKey?: string;
  readonly path: string;
  readonly width: number;
  readonly height: number;
}

/** 20 pixel-art roster runners imported from the character pack. */
export const ROSTER_SKINS: ReadonlyArray<CharacterEntry> = [
  { id: 'roster-01', name: 'NYX', tag: 'CYAN', group: 'male', kind: 'roster', accent: '#00e5ff', accentHex: 0x00e5ff, textureKey: 'roster-01', path: './assets/characters/roster/01_nyx_cyan.png', width: 55, height: 128 },
  { id: 'roster-02', name: 'VEX', tag: 'BLUE', group: 'male', kind: 'roster', accent: '#3a86ff', accentHex: 0x3a86ff, textureKey: 'roster-02', path: './assets/characters/roster/02_vex_blue.png', width: 46, height: 128 },
  { id: 'roster-03', name: 'RIVEN', tag: 'CRIMSON', group: 'male', kind: 'roster', accent: '#ff4d6d', accentHex: 0xff4d6d, textureKey: 'roster-03', path: './assets/characters/roster/03_riven_crimson.png', width: 59, height: 128 },
  { id: 'roster-04', name: 'KAIRO', tag: 'VIOLET', group: 'male', kind: 'roster', accent: '#8338ec', accentHex: 0x8338ec, textureKey: 'roster-04', path: './assets/characters/roster/04_kairo_violet.png', width: 55, height: 128 },
  { id: 'roster-05', name: 'AXIOM', tag: 'AMBER', group: 'male', kind: 'roster', accent: '#ffbe0b', accentHex: 0xffbe0b, textureKey: 'roster-05', path: './assets/characters/roster/05_axiom_amber.png', width: 48, height: 128 },
  { id: 'roster-06', name: 'GHOST', tag: 'OBSIDIAN', group: 'male', kind: 'roster', accent: '#c0cad8', accentHex: 0xc0cad8, textureKey: 'roster-06', path: './assets/characters/roster/06_ghost_obsidian.png', width: 57, height: 128 },
  { id: 'roster-07', name: 'ZENITH', tag: 'CYAN', group: 'male', kind: 'roster', accent: '#2ec4b6', accentHex: 0x2ec4b6, textureKey: 'roster-07', path: './assets/characters/roster/07_zenith_cyan.png', width: 55, height: 128 },
  { id: 'roster-08', name: 'VOLT', tag: 'LIME', group: 'male', kind: 'roster', accent: '#a8e600', accentHex: 0xa8e600, textureKey: 'roster-08', path: './assets/characters/roster/08_volt_lime.png', width: 45, height: 128 },
  { id: 'roster-09', name: 'PHANTOM', tag: 'PURPLE', group: 'male', kind: 'roster', accent: '#9b5de5', accentHex: 0x9b5de5, textureKey: 'roster-09', path: './assets/characters/roster/09_phantom_purple.png', width: 46, height: 128 },
  { id: 'roster-10', name: 'ATLAS', tag: 'ICE', group: 'male', kind: 'roster', accent: '#9bf6ff', accentHex: 0x9bf6ff, textureKey: 'roster-10', path: './assets/characters/roster/10_atlas_ice.png', width: 54, height: 128 },

  { id: 'roster-11', name: 'NOVA', tag: 'CYAN', group: 'female', kind: 'roster', accent: '#00e5ff', accentHex: 0x00e5ff, textureKey: 'roster-11', path: './assets/characters/roster/11_nova_cyan.png', width: 60, height: 128 },
  { id: 'roster-12', name: 'ASTRA', tag: 'ICE', group: 'female', kind: 'roster', accent: '#9bf6ff', accentHex: 0x9bf6ff, textureKey: 'roster-12', path: './assets/characters/roster/12_astra_ice.png', width: 55, height: 128 },
  { id: 'roster-13', name: 'ROGUE', tag: 'CRIMSON', group: 'female', kind: 'roster', accent: '#ff4d6d', accentHex: 0xff4d6d, textureKey: 'roster-13', path: './assets/characters/roster/13_rogue_crimson.png', width: 51, height: 128 },
  { id: 'roster-14', name: 'WRAITH', tag: 'VIOLET', group: 'female', kind: 'roster', accent: '#8338ec', accentHex: 0x8338ec, textureKey: 'roster-14', path: './assets/characters/roster/14_wraith_violet.png', width: 56, height: 128 },
  { id: 'roster-15', name: 'LYRA', tag: 'MAGENTA', group: 'female', kind: 'roster', accent: '#ff2e97', accentHex: 0xff2e97, textureKey: 'roster-15', path: './assets/characters/roster/15_lyra_magenta.png', width: 50, height: 128 },
  { id: 'roster-16', name: 'ONYX', tag: 'AMBER', group: 'female', kind: 'roster', accent: '#ffbe0b', accentHex: 0xffbe0b, textureKey: 'roster-16', path: './assets/characters/roster/16_onyx_amber.png', width: 49, height: 128 },
  { id: 'roster-17', name: 'ARIA', tag: 'BLUE', group: 'female', kind: 'roster', accent: '#3a86ff', accentHex: 0x3a86ff, textureKey: 'roster-17', path: './assets/characters/roster/17_aria_blue.png', width: 49, height: 128 },
  { id: 'roster-18', name: 'ECHO', tag: 'LIME', group: 'female', kind: 'roster', accent: '#a8e600', accentHex: 0xa8e600, textureKey: 'roster-18', path: './assets/characters/roster/18_echo_lime.png', width: 49, height: 128 },
  { id: 'roster-19', name: 'SABLE', tag: 'PURPLE', group: 'female', kind: 'roster', accent: '#9b5de5', accentHex: 0x9b5de5, textureKey: 'roster-19', path: './assets/characters/roster/19_sable_purple.png', width: 51, height: 128 },
  { id: 'roster-20', name: 'KIRA', tag: 'ROSE', group: 'female', kind: 'roster', accent: '#ff758f', accentHex: 0xff758f, textureKey: 'roster-20', path: './assets/characters/roster/20_kira_rose.png', width: 63, height: 128 },
];

/** 2 built-in 24-frame articulated cyber-armor suits. */
export const ANIMATED_SUITS: ReadonlyArray<CharacterEntry> = [
  {
    id: 'builtin-kai',
    name: 'KAI',
    tag: 'CYBER CYAN',
    group: 'male',
    kind: 'animated',
    accent: '#22e8ff',
    accentHex: 0x22e8ff,
    textureKey: 'hero-cyber-sheet',
    previewTextureKey: 'hero-cyber',
    path: './assets/characters/hero-cyber.png',
    width: 93,
    height: 234,
  },
  {
    id: 'builtin-nova',
    name: 'NOVA-X',
    tag: 'CYBER CORAL',
    group: 'female',
    kind: 'animated',
    accent: '#ff4d6d',
    accentHex: 0xff4d6d,
    textureKey: 'hero-cyber-nova-sheet',
    previewTextureKey: 'hero-cyber-nova',
    path: './assets/characters/hero-cyber-nova.png',
    width: 93,
    height: 234,
  },
];

export const ALL_CHARACTERS: ReadonlyArray<CharacterEntry> = [
  ...ROSTER_SKINS,
  ...ANIMATED_SUITS,
];

export const DEFAULT_CHARACTER_ID = 'builtin-kai';

export function getCharacterById(id: string): CharacterEntry {
  return ALL_CHARACTERS.find((c) => c.id === id) ?? ANIMATED_SUITS[0];
}
