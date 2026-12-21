export const GAME_TITLE = 'DEADLOOP';
export const GAME_TAGLINE = 'Every failure brings you closer to the truth.';
export const GAME_VERSION = '0.1.0';
export const GAME_BUILD_LABEL = 'M1 FOUNDATION';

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

export const PALETTE = {
  bgVoid: '#080b10',
  bgVoidHex: 0x080b10,
  deepSteel: '#0f151e',
  deepSteelHex: 0x0f151e,
  structure: '#1b2432',
  structureHex: 0x1b2432,
  edge: '#2c3a4f',
  edgeHex: 0x2c3a4f,
  gridLine: '#152030',
  gridLineHex: 0x152030,

  /** Male protagonist visual identity. */
  cyan: '#00e5ff',
  cyanHex: 0x00e5ff,
  cyanDim: '#006d7d',
  cyanDimHex: 0x006d7d,

  /** Female protagonist visual identity. */
  magenta: '#ff2e97',
  magentaHex: 0xff2e97,
  magentaDim: '#7a194a',
  magentaDimHex: 0x7a194a,

  /** Hazard & feedback accents. */
  danger: '#ff3b4d',
  dangerHex: 0xff3b4d,
  amber: '#ffb020',
  amberHex: 0xffb020,
  success: '#2ee59d',
  successHex: 0x2ee59d,

  /** Typography tones. */
  textPrimary: '#e6edf7',
  textSecondary: '#9fb0c7',
  textMuted: '#64748b',
} as const;

export const FONT_FAMILY = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
