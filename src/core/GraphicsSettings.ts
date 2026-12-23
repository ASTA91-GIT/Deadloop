import { gameEvents } from './EventBus';

export type GraphicsPreset = 'quality' | 'balanced' | 'performance';

export interface GraphicsProfile {
  readonly id: GraphicsPreset;
  readonly label: string;
  readonly summary: string;
  /** Resolution multiplier applied to capped DPR (gameplay world stays 1280x720). */
  readonly renderScale: number;
  /** Hard cap on effective device pixel ratio. */
  readonly maxDpr: number;
  /** Multiplier for gameplay dust/spark particle counts (0 disables decorative bursts). */
  readonly particleFactor: number;
  /** Floating decorative background motes (desktop / touch). */
  readonly menuMotesDesktop: number;
  readonly menuMotesTouch: number;
  /** Controls non-gameplay ambient bobbing/swaying animations. */
  readonly ambientMotion: boolean;
  /** Controls decorative radial halo/glow fills. */
  readonly decorativeGlow: boolean;
  /** Whether optional camera shake is allowed (still respects user's screenShake toggle). */
  readonly allowScreenShake: boolean;
}

export const GRAPHICS_PRESETS: Readonly<Record<GraphicsPreset, GraphicsProfile>> = {
  quality: {
    id: 'quality',
    label: 'QUALITY',
    summary: 'Full particles, ambient motion, halos & sharpest Retina resolution.',
    renderScale: 1.0,
    maxDpr: 2.0,
    particleFactor: 1.0,
    menuMotesDesktop: 38,
    menuMotesTouch: 14,
    ambientMotion: true,
    decorativeGlow: true,
    allowScreenShake: true,
  },
  balanced: {
    id: 'balanced',
    label: 'BALANCED',
    summary: 'Reduced particles & moderate render scale for smooth 60 FPS.',
    renderScale: 0.85,
    maxDpr: 1.5,
    particleFactor: 0.5,
    menuMotesDesktop: 14,
    menuMotesTouch: 8,
    ambientMotion: true,
    decorativeGlow: true,
    allowScreenShake: true,
  },
  performance: {
    id: 'performance',
    label: 'PERFORMANCE',
    summary: 'No decorative particles/halos & lower render scale for max frame stability.',
    renderScale: 0.72,
    maxDpr: 1.0,
    particleFactor: 0,
    menuMotesDesktop: 0,
    menuMotesTouch: 0,
    ambientMotion: false,
    decorativeGlow: false,
    allowScreenShake: false,
  },
};

export const GRAPHICS_PRESET_ORDER: ReadonlyArray<GraphicsPreset> = [
  'quality',
  'balanced',
  'performance',
];

export function isValidGraphicsPreset(value: unknown): value is GraphicsPreset {
  return value === 'quality' || value === 'balanced' || value === 'performance';
}

export function getGraphicsProfile(preset?: string | null): GraphicsProfile {
  if (isValidGraphicsPreset(preset)) {
    return GRAPHICS_PRESETS[preset];
  }
  return GRAPHICS_PRESETS.quality;
}

/**
 * Computes safe effective canvas DPR for the chosen preset without altering
 * the 1280x720 simulation coordinates or physics calculations.
 */
export function getEffectiveDpr(preset: GraphicsPreset, rawDeviceDpr = 1): number {
  const profile = getGraphicsProfile(preset);
  const safeRaw = Number.isFinite(rawDeviceDpr) && rawDeviceDpr > 0 ? rawDeviceDpr : 1;
  const scaled = Math.min(safeRaw, profile.maxDpr) * profile.renderScale;
  return Number(Math.max(0.65, Math.min(profile.maxDpr, scaled)).toFixed(2));
}

export function nextGraphicsPreset(current: GraphicsPreset): GraphicsPreset {
  const idx = GRAPHICS_PRESET_ORDER.indexOf(current);
  return GRAPHICS_PRESET_ORDER[(idx + 1) % GRAPHICS_PRESET_ORDER.length];
}

export interface DeviceCapabilities {
  readonly devicePixelRatio: number;
  readonly screenWidth: number;
  readonly screenHeight: number;
  readonly isTouch: boolean;
  readonly hardwareConcurrency?: number;
  readonly deviceMemoryGb?: number;
}

/**
 * Lightweight advisory preset recommendation (never forces a player's choice).
 * Avoids assuming every phone is weak or every desktop is fast.
 */
export function detectRecommendedPreset(caps: DeviceCapabilities): GraphicsPreset {
  const cores = caps.hardwareConcurrency ?? 0;
  const ram = caps.deviceMemoryGb ?? 0;

  if ((cores > 0 && cores <= 2) || (ram > 0 && ram <= 2)) {
    return 'performance';
  }
  if (cores >= 6 && (ram === 0 || ram >= 6) && !caps.isTouch) {
    return 'quality';
  }
  if (caps.isTouch && (ram >= 6 || (cores >= 6 && caps.devicePixelRatio >= 2))) {
    return 'balanced';
  }
  if (caps.devicePixelRatio > 2.25 && caps.screenWidth * caps.screenHeight >= 900_000) {
    return 'balanced';
  }
  return caps.isTouch ? 'balanced' : 'quality';
}

export function readBrowserCapabilities(): DeviceCapabilities {
  if (typeof window === 'undefined') {
    return { devicePixelRatio: 1, screenWidth: 1280, screenHeight: 720, isTouch: false };
  }
  const nav = typeof navigator !== 'undefined'
    ? (navigator as Navigator & { deviceMemory?: number })
    : undefined;
  const isTouch =
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
    (nav?.maxTouchPoints ?? 0) > 0;
  return {
    devicePixelRatio: window.devicePixelRatio || 1,
    screenWidth: window.screen?.width || window.innerWidth || 1280,
    screenHeight: window.screen?.height || window.innerHeight || 720,
    isTouch,
    hardwareConcurrency: nav?.hardwareConcurrency,
    deviceMemoryGb: nav?.deviceMemory,
  };
}

export function notifyGraphicsChanged(preset: GraphicsPreset, showFpsCounter: boolean): void {
  gameEvents.emit('graphics:changed', { preset, showFpsCounter });
}

export interface FpsSnapshot {
  readonly currentFps: number;
  readonly avgFps: number;
  readonly frameTimeMs: number;
}

/**
 * Allocation-free rolling frame-time sampler with throttled UI readout interval.
 */
export class FpsTracker {
  private readonly samples: Float32Array;
  private writeIdx = 0;
  private count = 0;
  private sumMs = 0;
  private lastSampleMs = 0;
  private lastEmitMs = 0;
  private readonly emitIntervalMs: number;

  constructor(windowSize = 60, emitIntervalMs = 350) {
    this.samples = new Float32Array(Math.max(10, windowSize));
    this.emitIntervalMs = Math.max(100, emitIntervalMs);
  }

  recordFrame(deltaMs: number, nowMs: number): FpsSnapshot | null {
    if (!Number.isFinite(deltaMs) || deltaMs <= 0.1 || deltaMs > 1000) return null;

    this.lastSampleMs = deltaMs;
    if (this.count < this.samples.length) {
      this.samples[this.writeIdx] = deltaMs;
      this.sumMs += deltaMs;
      this.count += 1;
    } else {
      this.sumMs -= this.samples[this.writeIdx];
      this.samples[this.writeIdx] = deltaMs;
      this.sumMs += deltaMs;
    }
    this.writeIdx = (this.writeIdx + 1) % this.samples.length;

    if (nowMs - this.lastEmitMs < this.emitIntervalMs) {
      return null;
    }
    this.lastEmitMs = nowMs;
    return this.snapshot();
  }

  snapshot(): FpsSnapshot {
    if (this.count === 0) {
      return { currentFps: 0, avgFps: 0, frameTimeMs: 0 };
    }
    const avgMs = this.sumMs / this.count;
    const currentFps = this.lastSampleMs > 0 ? Math.min(240, Math.round(1000 / this.lastSampleMs)) : 0;
    const avgFps = avgMs > 0 ? Math.min(240, Math.round(1000 / avgMs)) : 0;
    return {
      currentFps,
      avgFps,
      frameTimeMs: Number(avgMs.toFixed(1)),
    };
  }

  reset(): void {
    this.samples.fill(0);
    this.writeIdx = 0;
    this.count = 0;
    this.sumMs = 0;
    this.lastSampleMs = 0;
    this.lastEmitMs = 0;
  }
}
