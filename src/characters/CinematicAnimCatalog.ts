import { BaseAnimClip, CineAnimClip, CinematicAnimClip } from './CharacterStories';

/**
 * Uniform cell & grid specification for all 22 characters' lazy-loaded
 * cinematic extension spritesheets (`public/assets/characters/sheets/<base>-cine-sheet.png`).
 *
 * Matches the existing 22 base sheets' cell geometry (80x74 px, RGBA transparent,
 * feet baseline y = 70 / botPad = 4 px, horizontally centered at x = 40, facing RIGHT).
 */
export const CINE_SHEET_LAYOUT = {
  frameWidth: 80,
  frameHeight: 74,
  cols: 6,
  rows: 6,
  totalFrames: 36,
  sheetWidth: 480,
  sheetHeight: 444,
  centerX: 40,
  baselineY: 70,
  bottomPad: 4,
  targetCharHeight: 56,
} as const;

export interface CineClipDef {
  readonly clip: CineAnimClip;
  readonly start: number;
  readonly end: number;
  readonly frameRate: number;
  readonly repeat: number;
  /** Honest verified base-sheet fallback used ONLY when a character's cine sheet is not yet created. */
  readonly fallbackBaseClip: BaseAnimClip;
  readonly description: string;
}

export const CINE_CLIP_DEFS: ReadonlyArray<CineClipDef> = [
  {
    clip: 'talk',
    start: 0,
    end: 3,
    frameRate: 6,
    repeat: -1,
    fallbackBaseClip: 'idle',
    description: 'Conversational head nod and subtle lifted hand gesture.',
  },
  {
    clip: 'reach',
    start: 4,
    end: 7,
    frameRate: 8,
    repeat: 0,
    fallbackBaseClip: 'idle',
    description: 'Leans forward extending front arm out to chest/object height.',
  },
  {
    clip: 'handoff',
    start: 8,
    end: 11,
    frameRate: 8,
    repeat: 0,
    fallbackBaseClip: 'idle',
    description: 'Extends open palms forward offering an object to a partner.',
  },
  {
    clip: 'receive',
    start: 12,
    end: 15,
    frameRate: 8,
    repeat: 0,
    fallbackBaseClip: 'idle',
    description: 'Extends cupped hands forward to accept and cushion an object.',
  },
  {
    clip: 'point',
    start: 16,
    end: 19,
    frameRate: 8,
    repeat: 0,
    fallbackBaseClip: 'idle',
    description: 'Extends straight pointing arm toward a target or revelation.',
  },
  {
    clip: 'kneel',
    start: 20,
    end: 23,
    frameRate: 7,
    repeat: 0,
    fallbackBaseClip: 'idle',
    description: 'Drops onto one knee leaning forward to inspect ground or ally.',
  },
  {
    clip: 'shield',
    start: 24,
    end: 27,
    frameRate: 9,
    repeat: 0,
    fallbackBaseClip: 'hurt',
    description: 'Braces wide defensive stance with both arms raised in front.',
  },
  {
    clip: 'gasp',
    start: 28,
    end: 31,
    frameRate: 9,
    repeat: 0,
    fallbackBaseClip: 'hurt',
    description: 'Jolts backward with hands raised near chest/face in shock.',
  },
  {
    clip: 'celebrate',
    start: 32,
    end: 35,
    frameRate: 8,
    repeat: -1,
    fallbackBaseClip: 'jump',
    description: 'Raises clenched fist triumphantly with energetic bounce.',
  },
];

export const CINE_CLIP_MAP: Readonly<Record<CineAnimClip, CineClipDef>> = Object.fromEntries(
  CINE_CLIP_DEFS.map((d) => [d.clip, d]),
) as Record<CineAnimClip, CineClipDef>;

export interface CharacterExtraClipSpec {
  readonly clip: CineAnimClip;
  readonly textureKey: string;
  readonly sheetPath: string;
  readonly frameCount: number;
  readonly frameRate: number;
  readonly repeat: number;
  readonly fallbackBaseClip: BaseAnimClip;
}

export interface CharacterCineSheetSpec {
  readonly characterId: string;
  readonly textureKey: string;
  readonly sheetPath: string;
  readonly clips: ReadonlyArray<CineAnimClip>;
  /** Optional dedicated single-row polish strips (e.g. clean `recover` with zero damage flash). */
  readonly extraClips?: ReadonlyArray<CharacterExtraClipSpec>;
}

/**
 * Explicit registry of characters whose REAL `*-cine-sheet.png` artwork has been
 * produced, visually inspected, and saved under `public/assets/characters/sheets/`.
 *
 * Never add an entry here until its actual PNG asset exists and passes verification.
 */
export const CHARACTER_CINE_SHEETS: Record<string, CharacterCineSheetSpec> = {
  'roster-01': {
    characterId: 'roster-01',
    textureKey: 'sheet-roster-01-cine',
    sheetPath: './assets/characters/sheets/01_nyx_cyan-cine-sheet.png',
    clips: ['talk', 'reach', 'handoff', 'receive', 'point', 'kneel', 'shield', 'gasp', 'celebrate'],
    extraClips: [
      {
        clip: 'recover',
        textureKey: 'sheet-roster-01-cine-recover',
        sheetPath: './assets/characters/sheets/01_nyx_cyan-cine-recover.png',
        frameCount: 4,
        frameRate: 5,
        repeat: 0,
        fallbackBaseClip: 'idle',
      },
    ],
  },
  'roster-02': {
    characterId: 'roster-02',
    textureKey: 'sheet-roster-02-cine',
    sheetPath: './assets/characters/sheets/02_vex_blue-cine-sheet.png',
    clips: ['talk', 'reach', 'handoff', 'receive', 'point', 'kneel', 'shield', 'gasp', 'celebrate'],
  },
  'roster-03': {
    characterId: 'roster-03',
    textureKey: 'sheet-roster-03-cine',
    sheetPath: './assets/characters/sheets/03_riven_crimson-cine-sheet.png',
    // Strictly the 7 verified clips packed in this sheet (handoff/receive left unregistered).
    clips: ['talk', 'reach', 'point', 'kneel', 'shield', 'gasp', 'celebrate'],
  },
  'roster-04': {
    characterId: 'roster-04',
    textureKey: 'sheet-roster-04-cine',
    sheetPath: './assets/characters/sheets/04_kairo_violet-cine-sheet.png',
    // Strictly the 7 verified clips packed in this sheet (handoff/shield left unregistered).
    clips: ['talk', 'reach', 'receive', 'point', 'kneel', 'gasp', 'celebrate'],
  },
  'roster-05': {
    characterId: 'roster-05',
    textureKey: 'sheet-roster-05-cine',
    sheetPath: './assets/characters/sheets/05_axiom_amber-cine-sheet.png',
    // Strictly the 7 verified clips packed in this sheet (receive/shield left unregistered).
    clips: ['talk', 'reach', 'handoff', 'point', 'kneel', 'gasp', 'celebrate'],
  },
  'roster-06': {
    characterId: 'roster-06',
    textureKey: 'sheet-roster-06-cine',
    sheetPath: './assets/characters/sheets/06_ghost_obsidian-cine-sheet.png',
    // Strictly the 6 verified clips packed in this sheet (handoff/receive/shield left unregistered).
    clips: ['talk', 'reach', 'point', 'kneel', 'gasp', 'celebrate'],
  },
  'roster-07': {
    characterId: 'roster-07',
    textureKey: 'sheet-roster-07-cine',
    sheetPath: './assets/characters/sheets/07_zenith_cyan-cine-sheet.png',
    // Strictly the 6 verified clips packed in this sheet (handoff/receive/shield left unregistered).
    clips: ['talk', 'reach', 'point', 'kneel', 'gasp', 'celebrate'],
  },
  'roster-08': {
    characterId: 'roster-08',
    textureKey: 'sheet-roster-08-cine',
    sheetPath: './assets/characters/sheets/08_volt_lime-cine-sheet.png',
    // Strictly the 6 verified clips packed in this sheet (handoff/receive/shield left unregistered).
    clips: ['talk', 'reach', 'point', 'kneel', 'gasp', 'celebrate'],
  },
  'roster-09': {
    characterId: 'roster-09',
    textureKey: 'sheet-roster-09-cine',
    sheetPath: './assets/characters/sheets/09_phantom_purple-cine-sheet.png',
    // Strictly the 4 verified mandatory clips packed in this sheet (no fake entries).
    clips: ['talk', 'point', 'shield', 'gasp'],
  },
  'roster-10': {
    characterId: 'roster-10',
    textureKey: 'sheet-roster-10-cine',
    sheetPath: './assets/characters/sheets/10_atlas_ice-cine-sheet.png',
    // Strictly the 7 verified clips packed in this sheet (unused receive/celebrate left unregistered).
    clips: ['talk', 'reach', 'handoff', 'point', 'kneel', 'shield', 'gasp'],
  },
  'roster-11': {
    characterId: 'roster-11',
    textureKey: 'sheet-roster-11-cine',
    sheetPath: './assets/characters/sheets/11_nova_cyan-cine-sheet.png',
    // Strictly the 7 verified clips packed in this sheet (unused point/celebrate left unregistered).
    clips: ['talk', 'reach', 'handoff', 'receive', 'kneel', 'shield', 'gasp'],
  },
  'roster-12': {
    characterId: 'roster-12',
    textureKey: 'sheet-roster-12-cine',
    sheetPath: './assets/characters/sheets/12_astra_ice-cine-sheet.png',
    // Strictly the 4 verified mandatory clips packed in this sheet (no fake entries).
    clips: ['talk', 'reach', 'point', 'kneel'],
  },
  'roster-13': {
    characterId: 'roster-13',
    textureKey: 'sheet-roster-13-cine',
    sheetPath: './assets/characters/sheets/13_rogue_crimson-cine-sheet.png',
    // Strictly the 4 verified mandatory clips packed in this sheet (no fake entries).
    clips: ['talk', 'reach', 'point', 'kneel'],
  },
  'roster-14': {
    characterId: 'roster-14',
    textureKey: 'sheet-roster-14-cine',
    sheetPath: './assets/characters/sheets/14_wraith_violet-cine-sheet.png',
    // Strictly the 4 verified mandatory clips packed in this sheet (no fake entries).
    clips: ['talk', 'reach', 'point', 'kneel'],
  },
  'roster-15': {
    characterId: 'roster-15',
    textureKey: 'sheet-roster-15-cine',
    sheetPath: './assets/characters/sheets/15_lyra_magenta-cine-sheet.png',
    // Strictly the 4 verified mandatory clips packed in this sheet (no fake entries).
    clips: ['talk', 'reach', 'point', 'kneel'],
  },
  'roster-16': {
    characterId: 'roster-16',
    textureKey: 'sheet-roster-16-cine',
    sheetPath: './assets/characters/sheets/16_onyx_amber-cine-sheet.png',
    // Strictly the 4 verified mandatory clips packed in this sheet (no fake entries).
    clips: ['talk', 'reach', 'point', 'kneel'],
  },
  'roster-17': {
    characterId: 'roster-17',
    textureKey: 'sheet-roster-17-cine',
    sheetPath: './assets/characters/sheets/17_aria_blue-cine-sheet.png',
    // Strictly the 4 verified mandatory clips packed in this sheet (no fake entries).
    clips: ['talk', 'reach', 'gasp', 'kneel'],
  },
  'roster-18': {
    characterId: 'roster-18',
    textureKey: 'sheet-roster-18-cine',
    sheetPath: './assets/characters/sheets/18_echo_lime-cine-sheet.png',
    // Strictly the 4 verified mandatory clips packed in this sheet (no fake entries).
    clips: ['talk', 'reach', 'point', 'kneel'],
  },
  'roster-19': {
    characterId: 'roster-19',
    textureKey: 'sheet-roster-19-cine',
    sheetPath: './assets/characters/sheets/19_sable_purple-cine-sheet.png',
    // Strictly the 4 verified mandatory clips packed in this sheet (no fake entries).
    clips: ['talk', 'handoff', 'point', 'gasp'],
  },
  'roster-20': {
    characterId: 'roster-20',
    textureKey: 'sheet-roster-20-cine',
    sheetPath: './assets/characters/sheets/20_kira_rose-cine-sheet.png',
    clips: ['talk', 'reach', 'handoff', 'receive', 'point', 'kneel', 'shield', 'gasp', 'celebrate'],
  },
  'builtin-kai': {
    characterId: 'builtin-kai',
    textureKey: 'sheet-builtin-kai-cine',
    sheetPath: './assets/characters/sheets/builtin-kai-cine-sheet.png',
    // Strictly the 4 verified mandatory clips packed in this sheet (no fake entries).
    clips: ['talk', 'reach', 'point', 'celebrate'],
  },
  'builtin-nova': {
    characterId: 'builtin-nova',
    textureKey: 'sheet-builtin-nova-cine',
    sheetPath: './assets/characters/sheets/builtin-nova-cine-sheet.png',
    // Strictly the 4 verified mandatory clips packed in this sheet (no fake entries).
    clips: ['talk', 'reach', 'point', 'kneel'],
  },
};

export function isCineAnimClip(clip: CinematicAnimClip): clip is CineAnimClip {
  if (clip in CINE_CLIP_MAP) return true;
  for (const spec of Object.values(CHARACTER_CINE_SHEETS)) {
    if (spec.extraClips?.some((e) => e.clip === clip)) return true;
  }
  return false;
}

export function getCineSheetSpec(characterId: string): CharacterCineSheetSpec | null {
  return CHARACTER_CINE_SHEETS[characterId] ?? null;
}

export function getExtraClipSpec(characterId: string, clip: CineAnimClip): CharacterExtraClipSpec | null {
  const spec = getCineSheetSpec(characterId);
  return spec?.extraClips?.find((e) => e.clip === clip) ?? null;
}

export function hasCineClip(characterId: string, clip: CineAnimClip): boolean {
  const spec = getCineSheetSpec(characterId);
  if (!spec) return false;
  return spec.clips.includes(clip) || Boolean(spec.extraClips?.some((e) => e.clip === clip));
}

export interface PlayableClipResolution {
  readonly anim: CinematicAnimClip;
  readonly useCineSheet: boolean;
  readonly overrideTextureKey?: string;
  readonly fellBackFrom?: CineAnimClip;
}

/**
 * Resolves a requested cinematic clip against verified character assets.
 * Never claims a missing expressive animation played — reports `fellBackFrom` honestly.
 */
export function resolvePlayableClip(
  characterId: string,
  requested: CinematicAnimClip,
  hasCineTexture: boolean,
  hasExtraTexture?: (textureKey: string) => boolean,
): PlayableClipResolution {
  if (!isCineAnimClip(requested)) {
    return { anim: requested, useCineSheet: false };
  }
  const extra = getExtraClipSpec(characterId, requested);
  if (extra) {
    if (hasExtraTexture ? hasExtraTexture(extra.textureKey) : hasCineTexture) {
      return { anim: requested, useCineSheet: true, overrideTextureKey: extra.textureKey };
    }
    return { anim: extra.fallbackBaseClip, useCineSheet: false, fellBackFrom: requested };
  }
  if (hasCineTexture && hasCineClip(characterId, requested)) {
    return { anim: requested, useCineSheet: true };
  }
  const def = CINE_CLIP_MAP[requested];
  return {
    anim: def ? def.fallbackBaseClip : 'idle',
    useCineSheet: false,
    fellBackFrom: requested,
  };
}
