export interface MountPalette {
  readonly beam: number;
  readonly trim: number;
  readonly accent: number;
  readonly track: number;
  readonly nozzle: number;
}

export interface WorldGradingProfile {
  readonly id: string;
  /** Atmospheric background scrim keeping midground art behind playable geometry. */
  readonly scrimHex: number;
  readonly scrimAlpha: number;
  /** Subtle top/bottom/edge atmospheric depth frame (never crushes blacks). */
  readonly vignetteHex: number;
  readonly vignetteAlpha: number;
  /** Solid chamber walls, floor & platforms (visually separated from both bg & hazards). */
  readonly chamberBorderHex: number;
  readonly solidFillHex: number;
  readonly solidInnerHex: number;
  readonly solidTopRimHex: number;
  readonly solidShadowHex: number;
  readonly solidOutlineHex: number;
  readonly hazardStripHex: number;
  /** Wall-jump grip rails (distinct from lethal hazard colors). */
  readonly wallGripHex: number;
  readonly wallGripStripeHex: number;
  /** Spawn pad & goal beacon flag. */
  readonly spawnPadHex: number;
  readonly goalGlowHex: number;
  readonly goalPoleHex: number;
  readonly goalFlagHex: number;
  /** Ambient biome dust/snow/spores (intentionally muted so they never mimic hazards). */
  readonly ambientA: number;
  readonly ambientB: number;
  readonly ambientAlphaBase: number;
  /** High-contrast sparks emitted directly off active lethal obstacles. */
  readonly sparkA: number;
  readonly sparkB: number;
  /** Interactive props & collectibles. */
  readonly checkpointIdleHex: number;
  readonly checkpointActiveHex: number;
  readonly shardHex: number;
  readonly shardEchoHex: number;
  /** HUD readability tuning. */
  readonly hudStatusColor: string;
  readonly hudHintColor: string;
  readonly hudTextShadow: string;
  readonly toastBgColor: string;
  /** Physical brackets, chains, tracks & nozzle fixtures. */
  readonly mountPalette: MountPalette;
}

/**
 * Professionally art-directed, per-world colour-grading profiles.
 * Background values stay muted/recessed, playable surfaces stay distinct & grounded,
 * and lethal hazards retain the highest chroma & luminance contrast.
 */
export const WORLD_GRADING: Readonly<Record<string, WorldGradingProfile>> = {
  /**
   * ASHFALL — Volcanic industrial wasteland.
   * Recessed: ash grey / charcoal / dusty mauve / dark plum.
   * Playable: warm concrete, slate steel, ochre rim highlights.
   * Hazards: bright orange, red & molten yellow (reserved for danger).
   */
  'world-01': {
    id: 'world-01',
    scrimHex: 0x1b141a,
    scrimAlpha: 0.22,
    vignetteHex: 0x120d13,
    vignetteAlpha: 0.28,
    chamberBorderHex: 0x241a1d,
    solidFillHex: 0x2f2526,
    solidInnerHex: 0x433534,
    solidTopRimHex: 0xe6ccb0,
    solidShadowHex: 0x140e10,
    solidOutlineHex: 0x161011,
    hazardStripHex: 0xe87d32,
    wallGripHex: 0x3f8a8c,
    wallGripStripeHex: 0xb7e4e2,
    spawnPadHex: 0x4da3ff,
    goalGlowHex: 0xf58835,
    goalPoleHex: 0xf2e2cb,
    goalFlagHex: 0xff9f1c,
    ambientA: 0xc9a98d,
    ambientB: 0x9c6e58,
    ambientAlphaBase: 0.24,
    sparkA: 0xffe066,
    sparkB: 0xff5a1f,
    checkpointIdleHex: 0xb8a3ab,
    checkpointActiveHex: 0x38d9a9,
    shardHex: 0xffd166,
    shardEchoHex: 0x38d9a9,
    hudStatusColor: '#d9ecee',
    hudHintColor: '#c9b8be',
    hudTextShadow: '#0d090b',
    toastBgColor: '#1f171b',
    mountPalette: { beam: 0x362827, trim: 0x744d40, accent: 0xf58835, track: 0x91604d, nozzle: 0x423331 },
  },

  /**
   * IRONWOMB — Frozen industrial tundra.
   * Recessed: deep navy, muted slate blue & cold grey (tames bright central glacier).
   * Playable: steel blue, gunmetal, crisp icy-white rim (avoids uniform blue wash).
   * Hazards: high-contrast cyan & cold white.
   */
  'world-02': {
    id: 'world-02',
    scrimHex: 0x091624,
    scrimAlpha: 0.36,
    vignetteHex: 0x050e18,
    vignetteAlpha: 0.34,
    chamberBorderHex: 0x111f2d,
    solidFillHex: 0x1c3144,
    solidInnerHex: 0x2a465e,
    solidTopRimHex: 0xdbeff5,
    solidShadowHex: 0x07121c,
    solidOutlineHex: 0x0a1724,
    hazardStripHex: 0x6fb3b8,
    wallGripHex: 0xc97b4b,
    wallGripStripeHex: 0xf4cfa8,
    spawnPadHex: 0x52c7f2,
    goalGlowHex: 0x9ce2e8,
    goalPoleHex: 0xe6f6fa,
    goalFlagHex: 0x5eead4,
    ambientA: 0xb7d2db,
    ambientB: 0x6c909c,
    ambientAlphaBase: 0.22,
    sparkA: 0xeafbff,
    sparkB: 0x4adede,
    checkpointIdleHex: 0x8ea9ba,
    checkpointActiveHex: 0x4de6c2,
    shardHex: 0xffd166,
    shardEchoHex: 0x5eead4,
    hudStatusColor: '#d7f3f7',
    hudHintColor: '#a8c2d1',
    hudTextShadow: '#050c14',
    toastBgColor: '#0e1d2b',
    mountPalette: { beam: 0x20323f, trim: 0x587d8f, accent: 0x72c5cc, track: 0x4d7487, nozzle: 0x1d303c },
  },

  /**
   * GLITCHBONE — Mutated bioluminescent jungle.
   * Recessed: deep violet, dark plum & muted moss green (tames neon river/mushrooms).
   * Playable: desaturated moss-slate, earthy purple & pale sage rim.
   * Hazards: vivid toxic green & magenta (strictly kept brighter than background).
   */
  'world-03': {
    id: 'world-03',
    scrimHex: 0x150a22,
    scrimAlpha: 0.34,
    vignetteHex: 0x0e0717,
    vignetteAlpha: 0.34,
    chamberBorderHex: 0x1b1227,
    solidFillHex: 0x281e36,
    solidInnerHex: 0x38324a,
    solidTopRimHex: 0xc2d6c4,
    solidShadowHex: 0x0d0814,
    solidOutlineHex: 0x120a1c,
    hazardStripHex: 0x32d68f,
    wallGripHex: 0xb35c9c,
    wallGripStripeHex: 0xf0c9e6,
    spawnPadHex: 0x52e0b4,
    goalGlowHex: 0x32e6a4,
    goalPoleHex: 0xe6f2ea,
    goalFlagHex: 0xff4fa3,
    ambientA: 0x5da888,
    ambientB: 0x8a528c,
    ambientAlphaBase: 0.2,
    sparkA: 0x2eff9b,
    sparkB: 0xff2e93,
    checkpointIdleHex: 0xa494b8,
    checkpointActiveHex: 0x2eff9b,
    shardHex: 0xffe066,
    shardEchoHex: 0x2eff9b,
    hudStatusColor: '#d9f5e8',
    hudHintColor: '#b7a6c9',
    hudTextShadow: '#0a0510',
    toastBgColor: '#1a1026',
    mountPalette: { beam: 0x281f33, trim: 0x4c6b58, accent: 0x1ef59b, track: 0x47735a, nozzle: 0x31203b },
  },

  /**
   * ZERO-PULSE — Cosmic dimension & loop engine.
   * Recessed: obsidian, dark bronze & near-black (calms central solar beam so hero/decks pop).
   * Playable: charcoal, muted bronze & pale warm stone rim.
   * Hazards: bright amber, controlled gold & crisp white.
   */
  'world-04': {
    id: 'world-04',
    scrimHex: 0x090810,
    scrimAlpha: 0.4,
    vignetteHex: 0x050409,
    vignetteAlpha: 0.36,
    chamberBorderHex: 0x14121c,
    solidFillHex: 0x1e1c28,
    solidInnerHex: 0x302b36,
    solidTopRimHex: 0xe8ddc8,
    solidShadowHex: 0x06050b,
    solidOutlineHex: 0x0a090f,
    hazardStripHex: 0xd9a841,
    wallGripHex: 0x5a7fa8,
    wallGripStripeHex: 0xd6e8ff,
    spawnPadHex: 0x70c7ff,
    goalGlowHex: 0xffe07d,
    goalPoleHex: 0xfff8e6,
    goalFlagHex: 0xffc845,
    ambientA: 0xb89b62,
    ambientB: 0x7d6c57,
    ambientAlphaBase: 0.18,
    sparkA: 0xfff2b2,
    sparkB: 0xffae2e,
    checkpointIdleHex: 0xa69c8e,
    checkpointActiveHex: 0xffe07d,
    shardHex: 0xffe885,
    shardEchoHex: 0x6ce5c7,
    hudStatusColor: '#f2e8cf',
    hudHintColor: '#b8b0a2',
    hudTextShadow: '#050408',
    toastBgColor: '#171420',
    mountPalette: { beam: 0x1e1a28, trim: 0x6e583a, accent: 0xf5c84c, track: 0x997a3b, nozzle: 0x241f30 },
  },
};

export function getWorldGrading(worldId: string): WorldGradingProfile {
  return WORLD_GRADING[worldId] ?? WORLD_GRADING['world-01'];
}

/** Relative luminance (WCAG 2.1) for testing foreground/background contrast. */
export function hexRelativeLuminance(hex: number): number {
  const toLinear = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = toLinear((hex >> 16) & 0xff);
  const g = toLinear((hex >> 8) & 0xff);
  const b = toLinear(hex & 0xff);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function hexContrastRatio(hexA: number, hexB: number): number {
  const l1 = hexRelativeLuminance(hexA);
  const l2 = hexRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
