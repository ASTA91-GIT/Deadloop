export const GAME_TITLE = 'DEADLOOP';
export const GAME_TAGLINE = 'Every failure brings you closer to the truth.';
export const GAME_VERSION = '1.0.0';
export const GAME_BUILD_LABEL = 'THE LAST RESET';

export const DISPLAY = {
  WIDTH: 1280,
  HEIGHT: 720,
  TILE_SIZE: 32,
  ASPECT_RATIO: 16 / 9,
} as const;

export const SIMULATION = {
  /** Deterministic simulation frequency in ticks per second. */
  TICK_RATE_HZ: 60,
  /** Fixed simulation timestep in seconds. */
  FIXED_DT: 1 / 60,
  /** Fixed simulation timestep in milliseconds. */
  FIXED_DT_MS: 1000 / 60,
  /** Maximum frame delta accepted before clamping to prevent spiral of death. */
  MAX_FRAME_DELTA_MS: 100,
  /** Safety cap on simulation ticks executed in a single render frame. */
  MAX_STEPS_PER_FRAME: 6,
} as const;

/**
 * SUNBURST INDUSTRIAL palette.
 * Warm twilight plum-to-apricot skies paired with cream concrete, coral grip walls,
 * emerald thin decks, solar-gold accents, and bold ink outlines.
 */
export const PALETTE = {
  // Sky & atmospheric backdrop.
  bgVoid: '#21183b',
  bgVoidHex: 0x21183b,
  skyTopHex: 0x21183b,
  skyMidHex: 0x4b285a,
  skyWarmHex: 0xb94d58,
  skyHorizonHex: 0xf4976c,
  skySunHex: 0xffd166,

  // Solid architectural geometry (warm concrete & plum-slate).
  deepSteel: '#2d233d',
  deepSteelHex: 0x2d233d,
  structure: '#3d3152',
  structureHex: 0x3d3152,
  concreteTopHex: 0xffe4b8,
  concreteShadowHex: 0x181126,
  edge: '#705882',
  edgeHex: 0x705882,
  gridLine: '#38224f',
  gridLineHex: 0x38224f,

  // Primary visual identities.
  // Runner / Male: cobalt-sky jacket + warm cream + solar amber scarf.
  cyan: '#3a86ff',
  cyanHex: 0x3a86ff,
  cyanDim: '#1e4b99',
  cyanDimHex: 0x1e4b99,
  heroHairHex: 0xff595e,
  heroHairLightHex: 0xff924c,
  heroCoatHex: 0xfff3e0,
  heroCoatShadeHex: 0xdcc4a8,
  heroScarfHex: 0xffbe0b,
  heroScarfDarkHex: 0xfb8500,
  heroPantsHex: 0x2b2d42,
  heroSkinHex: 0xffd7ba,

  // Second / Female identity: crimson coral + ivory + warm gold.
  magenta: '#ff4d6d',
  magentaHex: 0xff4d6d,
  magentaDim: '#8f243b',
  magentaDimHex: 0x8f243b,

  // Interactive & readable world surfaces.
  wallGripHex: 0xff6b4a,
  wallGripStripeHex: 0xffd166,
  thinDeckHex: 0x2ec4b6,
  thinDeckLightHex: 0x9bf6ff,
  thinDeckDarkHex: 0x157a70,

  // Feedback & accents.
  danger: '#ff4d6d',
  dangerHex: 0xff4d6d,
  amber: '#ffbe0b',
  amberHex: 0xffbe0b,
  coral: '#ff7b54',
  coralHex: 0xff7b54,
  success: '#38d9a9',
  successHex: 0x38d9a9,

  // Warm high-contrast typography.
  textPrimary: '#fff6e9',
  textSecondary: '#f3d8b8',
  textMuted: '#c2a6c9',
} as const;

export const FONT_FAMILY = '"Aero", "Oxanium", "Segoe UI", system-ui, -apple-system, sans-serif';
/** Crisp, upright, high-legibility font for small UI labels, numbers, pills, specs & descriptions. */
export const UI_FONT_FAMILY = '"Oxanium", "Segoe UI", system-ui, -apple-system, sans-serif';
