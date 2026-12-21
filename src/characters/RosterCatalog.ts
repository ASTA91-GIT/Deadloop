export type RunnerKind = 'roster' | 'animated';

export interface CharacterEntry {
  readonly id: string;
  readonly name: string;
  readonly tag: string;
  readonly group: 'male' | 'female';
  readonly kind: RunnerKind;
  readonly accent: string;
  readonly accentHex: number;
  /** Unified 24-frame spritesheet key (80x74 px cells, frames 0..23). */
  readonly textureKey: string;
  readonly sheetPath: string;
  /** Crisp single-frame portrait thumbnail texture key for cards. */
  readonly previewTextureKey: string;
  readonly path: string;
  readonly width: number;
  readonly height: number;
}

function makeRoster(
  num: string,
  slug: string,
  name: string,
  tag: string,
  group: 'male' | 'female',
  accent: string,
  width: number,
): CharacterEntry {
  const base = `${num}_${slug}`;
  return {
    id: `roster-${num}`,
    name,
    tag,
    group,
    kind: 'roster',
    accent,
    accentHex: Number.parseInt(accent.slice(1), 16),
    textureKey: `sheet-roster-${num}`,
    sheetPath: `./assets/characters/sheets/${base}-sheet.png`,
    previewTextureKey: `roster-${num}`,
    path: `./assets/characters/roster/${base}.png`,
    width,
    height: 128,
  };
}

/** 20 pixel-art roster runners — all with full 24-frame animated sheets (incl. FLAT). */
export const ROSTER_SKINS: ReadonlyArray<CharacterEntry> = [
  makeRoster('01', 'nyx_cyan', 'NYX', 'CYAN', 'male', '#00e5ff', 55),
  makeRoster('02', 'vex_blue', 'VEX', 'BLUE', 'male', '#3a86ff', 46),
  makeRoster('03', 'riven_crimson', 'RIVEN', 'CRIMSON', 'male', '#ff4d6d', 59),
  makeRoster('04', 'kairo_violet', 'KAIRO', 'VIOLET', 'male', '#8338ec', 55),
  makeRoster('05', 'axiom_amber', 'AXIOM', 'AMBER', 'male', '#ffbe0b', 48),
  makeRoster('06', 'ghost_obsidian', 'GHOST', 'OBSIDIAN', 'male', '#c0cad8', 57),
  makeRoster('07', 'zenith_cyan', 'ZENITH', 'CYAN', 'male', '#2ec4b6', 55),
  makeRoster('08', 'volt_lime', 'VOLT', 'LIME', 'male', '#a8e600', 45),
  makeRoster('09', 'phantom_purple', 'PHANTOM', 'PURPLE', 'male', '#9b5de5', 46),
  makeRoster('10', 'atlas_ice', 'ATLAS', 'ICE', 'male', '#9bf6ff', 54),

  makeRoster('11', 'nova_cyan', 'NOVA', 'CYAN', 'female', '#00e5ff', 60),
  makeRoster('12', 'astra_ice', 'ASTRA', 'ICE', 'female', '#9bf6ff', 55),
  makeRoster('13', 'rogue_crimson', 'ROGUE', 'CRIMSON', 'female', '#ff4d6d', 51),
  makeRoster('14', 'wraith_violet', 'WRAITH', 'VIOLET', 'female', '#8338ec', 56),
  makeRoster('15', 'lyra_magenta', 'LYRA', 'MAGENTA', 'female', '#ff2e97', 50),
  makeRoster('16', 'onyx_amber', 'ONYX', 'AMBER', 'female', '#ffbe0b', 49),
  makeRoster('17', 'aria_blue', 'ARIA', 'BLUE', 'female', '#3a86ff', 49),
  makeRoster('18', 'echo_lime', 'ECHO', 'LIME', 'female', '#a8e600', 49),
  makeRoster('19', 'sable_purple', 'SABLE', 'PURPLE', 'female', '#9b5de5', 51),
  makeRoster('20', 'kira_rose', 'KIRA', 'ROSE', 'female', '#ff758f', 63),
];

/** 2 cyber-armor suits — unified 24-frame animated sheets (incl. FLAT). */
export const ANIMATED_SUITS: ReadonlyArray<CharacterEntry> = [
  {
    id: 'builtin-kai',
    name: 'KAI',
    tag: 'CYBER CYAN',
    group: 'male',
    kind: 'animated',
    accent: '#22e8ff',
    accentHex: 0x22e8ff,
    textureKey: 'sheet-builtin-kai',
    sheetPath: './assets/characters/sheets/builtin-kai-sheet.png',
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
    textureKey: 'sheet-builtin-nova',
    sheetPath: './assets/characters/sheets/builtin-nova-sheet.png',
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
