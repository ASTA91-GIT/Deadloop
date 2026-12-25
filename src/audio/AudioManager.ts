import { gameEvents } from '../core/EventBus';
import { saveManager } from '../core/SaveManager';
import { SceneKeys } from '../core/SceneKeys';
import { soundFX } from './SoundFX';

export type TrackId = 'menu' | 'world-01' | 'world-02' | 'world-03' | 'world-04';
export type PauseReason = 'user' | 'blur' | 'ad';

export interface TrackConfig {
  id: TrackId;
  key: string;
  path: string;
  label: string;
}

export const TRACK_CONFIG: Readonly<Record<TrackId, TrackConfig>> = {
  menu: {
    id: 'menu',
    key: 'bgm-lobby',
    path: './assets/audio/lobby_theme.mp3',
    label: 'Lobby Theme',
  },
  'world-01': {
    id: 'world-01',
    key: 'bgm-ashfall',
    path: './assets/audio/ashfall_theme.mp3',
    label: 'Ashfall',
  },
  'world-02': {
    id: 'world-02',
    key: 'bgm-ironwomb',
    path: './assets/audio/ironwomb_theme.mp3',
    label: 'Ironwomb',
  },
  'world-03': {
    id: 'world-03',
    key: 'bgm-glitchbone',
    path: './assets/audio/glitchbone_theme.mp3',
    label: 'Glitchbone',
  },
  'world-04': {
    id: 'world-04',
    key: 'bgm-zero-pulse',
    path: './assets/audio/zero_pulse_theme.mp3',
    label: 'Zero-Pulse',
  },
};

export const ALL_TRACK_CONFIGS: ReadonlyArray<TrackConfig> = [
  TRACK_CONFIG.menu,
  TRACK_CONFIG['world-01'],
  TRACK_CONFIG['world-02'],
  TRACK_CONFIG['world-03'],
  TRACK_CONFIG['world-04'],
];

export const DEFAULT_CROSSFADE_MS = 850;

/** Minimal interface implemented by Phaser WebAudioSound / HTML5AudioSound and test mocks. */
export interface SoundInstanceLike {
  key: string;
  isPlaying: boolean;
  isPaused: boolean;
  play(config?: { loop?: boolean; volume?: number }): boolean;
  pause(): boolean;
  resume(): boolean;
  stop(): boolean;
  destroy(): void;
  setVolume(volume: number): unknown;
}

/** Minimal interface implemented by Phaser SoundManager and test mocks. */
export interface SoundManagerLike {
  locked: boolean;
  add(key: string, config?: { loop?: boolean; volume?: number }): SoundInstanceLike;
  unlock?(): void;
  once?(event: string, fn: () => void): unknown;
  off?(event: string, fn: () => void): unknown;
}

/** Minimal interface for Phaser Game audio/cache wiring. */
export interface AudioGameHost {
  sound: SoundManagerLike;
  cache: { audio: { exists(key: string): boolean } };
}

export interface AudioSettingsAccess {
  getSettings(): {
    musicEnabled: boolean;
    musicVolume: number;
    sfxEnabled: boolean;
    sfxVolume: number;
  };
  save(): void;
}

export interface AudioManagerOptions {
  crossfadeMs?: number;
  settingsAccess?: AudioSettingsAccess;
  onExternalMuteChange?: (muted: boolean) => void;
  autoSchedule?: boolean;
}

interface ActiveTrackEntry {
  id: TrackId;
  key: string;
  sound: SoundInstanceLike;
  volume: number;
  fadeFrom: number;
  fadeTarget: number;
  fadeElapsedMs: number;
  fadeDurationMs: number;
}

interface FadingOutEntry {
  id: TrackId;
  sound: SoundInstanceLike;
  fromVolume: number;
  elapsedMs: number;
  durationMs: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function normalizeTrackId(input?: string | null): TrackId | null {
  if (
    input === 'menu' ||
    input === 'world-01' ||
    input === 'world-02' ||
    input === 'world-03' ||
    input === 'world-04'
  ) {
    return input;
  }
  return null;
}

/**
 * Maps any DEADLOOP scene + optional world ID to its canonical soundtrack.
 * Overlay/boot scenes return null so active music continues undisturbed.
 */
export function resolveTrackForScene(sceneKey: string, worldId?: string): TrackId | null {
  switch (sceneKey) {
    case SceneKeys.MENU:
    case SceneKeys.OPTIONS_HUB:
    case SceneKeys.CHARACTER_STORY:
      return 'menu';
    case SceneKeys.NARRATIVE_ENDING:
      return 'world-04';
    case SceneKeys.PHYSICS_TEST:
    case SceneKeys.GAME:
      return normalizeTrackId(worldId) ?? 'world-01';
    case SceneKeys.BOOT:
    case SceneKeys.PRELOAD:
    case SceneKeys.PAUSE:
    case SceneKeys.UI:
    default:
      return null;
  }
}

const defaultSettingsAccess: AudioSettingsAccess = {
  getSettings: () => saveManager.current.settings,
  save: () => {
    saveManager.save();
  },
};

/**
 * Centralized Phaser 3 music manager with:
 * - Automatic scene/world track selection
 * - Duplicate playback prevention (survives death, respawn & same-world level switches)
 * - Smooth crossfades owned outside individual scenes (never killed by scene transitions)
 * - Seamless Web Audio looping
 * - Browser autoplay unlock queueing
 * - Stacked pause reasons ('user' | 'blur' | 'ad')
 * - CrazyGames SDK muteAudio override (preserves user's saved preferences)
 * - Independent music & SFX volume controls
 */
export class AudioManager {
  private soundManager: SoundManagerLike | null = null;
  private hasAssetFn: (key: string) => boolean = () => true;
  private readonly settingsAccess: AudioSettingsAccess;
  private readonly onExternalMuteChange: (muted: boolean) => void;
  private readonly crossfadeMs: number;
  private readonly autoSchedule: boolean;

  private activeEntry: ActiveTrackEntry | null = null;
  private fadingOut: FadingOutEntry[] = [];
  private pendingTrackId: TrackId | null = null;
  private desiredTrackId: TrackId | null = null;
  private readonly pauseReasons = new Set<PauseReason>();
  private platformMuted = false;
  private readonly warnedMissingKeys = new Set<string>();

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private unlockedHandler: (() => void) | null = null;
  private gestureUnlockCleanup: (() => void) | null = null;
  private blurCleanup: (() => void) | null = null;
  private focusCleanup: (() => void) | null = null;

  constructor(options: AudioManagerOptions = {}) {
    this.crossfadeMs = Math.max(0, options.crossfadeMs ?? DEFAULT_CROSSFADE_MS);
    this.settingsAccess = options.settingsAccess ?? defaultSettingsAccess;
    this.onExternalMuteChange = options.onExternalMuteChange ?? ((muted) => soundFX.setExternalMute(muted));
    this.autoSchedule = options.autoSchedule ?? true;
  }

  /** Attaches the live Phaser.Game instance (safe to call once on boot or in tests). */
  bindPhaserGame(host: AudioGameHost): void {
    this.detachHostListeners();
    this.soundManager = host.sound;
    this.hasAssetFn = (key: string) => host.cache.audio.exists(key);

    this.unlockedHandler = () => this.onAudioUnlocked();
    this.soundManager.once?.('unlocked', this.unlockedHandler);

    if (typeof window !== 'undefined' && this.soundManager.locked) {
      const unlockOnGesture = (): void => {
        if (!this.soundManager) return;
        try {
          this.soundManager.unlock?.();
        } catch {
          // Ignore unlock rejections; browser will retry on next gesture.
        }
        if (!this.soundManager.locked) {
          this.onAudioUnlocked();
          this.gestureUnlockCleanup?.();
          this.gestureUnlockCleanup = null;
        }
      };
      window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
      window.addEventListener('keydown', unlockOnGesture, { passive: true });
      window.addEventListener('touchstart', unlockOnGesture, { passive: true });
      this.gestureUnlockCleanup = () => {
        window.removeEventListener('pointerdown', unlockOnGesture);
        window.removeEventListener('keydown', unlockOnGesture);
        window.removeEventListener('touchstart', unlockOnGesture);
      };
    }

    this.blurCleanup = gameEvents.on('window:blur', () => {
      soundFX.silenceLoops();
      this.setPaused(true, 'blur');
    });
    this.focusCleanup = gameEvents.on('window:focus', () => {
      this.setPaused(false, 'blur');
    });

    // If a track was requested before binding completed, begin playback now.
    if (this.desiredTrackId && !this.activeEntry) {
      this.playTrack(this.desiredTrackId);
    }
  }

  /** Attaches a mock/custom sound manager directly (convenient for unit tests). */
  attachSoundManager(soundManager: SoundManagerLike, hasAsset: (key: string) => boolean = () => true): void {
    this.detachHostListeners();
    this.soundManager = soundManager;
    this.hasAssetFn = hasAsset;
    this.unlockedHandler = () => this.onAudioUnlocked();
    this.soundManager.once?.('unlocked', this.unlockedHandler);
  }

  get activeTrackId(): TrackId | null {
    return this.activeEntry?.id ?? null;
  }

  get queuedTrackId(): TrackId | null {
    return this.pendingTrackId;
  }

  get isPaused(): boolean {
    return this.pauseReasons.size > 0;
  }

  get isPlatformMuted(): boolean {
    return this.platformMuted;
  }

  get activeFadingOutCount(): number {
    return this.fadingOut.length;
  }

  getEffectiveMusicVolume(): number {
    const s = this.settingsAccess.getSettings();
    if (this.platformMuted || !s.musicEnabled || this.isPaused) return 0;
    return clamp01(s.musicVolume);
  }

  getEffectiveSfxVolume(): number {
    const s = this.settingsAccess.getSettings();
    if (this.platformMuted || !s.sfxEnabled) return 0;
    return clamp01(s.sfxVolume);
  }

  /** Automatically resolves and plays the correct soundtrack for a scene (+ optional world). */
  playForScene(sceneKey: string, worldId?: string, fadeMs = this.crossfadeMs): TrackId | null {
    const trackId = resolveTrackForScene(sceneKey, worldId);
    if (!trackId) return this.activeTrackId;
    this.playTrack(trackId, fadeMs);
    return trackId;
  }

  /** Starts or crossfades to a lazy-loaded track if it is currently desired. */
  notifyTrackLoaded(trackId: string): void {
    const resolved = normalizeTrackId(trackId);
    if (!resolved) return;
    const config = TRACK_CONFIG[resolved];
    this.warnedMissingKeys.delete(config.key);
    if (this.desiredTrackId === resolved && (!this.activeEntry || this.activeEntry.id !== resolved)) {
      this.playTrack(resolved);
    }
  }

  /** Starts or crossfades to the specified track, preventing duplicate playback instances. */
  playTrack(trackId: string, fadeMs = this.crossfadeMs): void {
    const resolved = normalizeTrackId(trackId) ?? 'menu';
    this.desiredTrackId = resolved;

    // Duplicate prevention: if this exact track is already active, never restart or clone it.
    if (this.activeEntry && this.activeEntry.id === resolved) {
      this.pendingTrackId = null;
      this.ensureActiveStateMatchesFlags();
      this.syncVolumes();
      return;
    }

    if (!this.soundManager) {
      this.pendingTrackId = resolved;
      return;
    }

    // Queue safely while browser autoplay lock is active.
    if (this.soundManager.locked) {
      this.pendingTrackId = resolved;
      return;
    }

    const config = TRACK_CONFIG[resolved];
    if (!this.hasAssetFn(config.key)) {
      if (!this.warnedMissingKeys.has(config.key)) {
        this.warnedMissingKeys.add(config.key);
        console.warn(`[AudioManager] Missing audio asset "${config.key}" (${config.path}).`);
      }
      this.pendingTrackId = null;
      return;
    }

    // Move outgoing active track to fadingOut (even during rapid A -> B -> C switches).
    if (this.activeEntry) {
      const outgoing = this.activeEntry;
      this.activeEntry = null;
      if (fadeMs <= 0 || outgoing.volume <= 0.001 || this.isPaused) {
        this.safeStopAndDestroy(outgoing.sound);
      } else {
        this.fadingOut.push({
          id: outgoing.id,
          sound: outgoing.sound,
          fromVolume: outgoing.volume,
          elapsedMs: 0,
          durationMs: fadeMs,
        });
      }
    }

    // If a track with the same ID was mid-fade-out, stop it cleanly before creating the fresh one.
    this.fadingOut = this.fadingOut.filter((entry) => {
      if (entry.id === resolved) {
        this.safeStopAndDestroy(entry.sound);
        return false;
      }
      return true;
    });

    const targetVolume = this.getEffectiveMusicVolume();
    const startVolume = fadeMs > 0 && !this.isPaused ? 0 : targetVolume;

    let sound: SoundInstanceLike;
    try {
      sound = this.soundManager.add(config.key, { loop: true, volume: startVolume });
      sound.play({ loop: true, volume: startVolume });
      if (this.isPaused && sound.isPlaying) {
        sound.pause();
      }
    } catch (err) {
      console.warn(`[AudioManager] Failed to play "${config.key}":`, err);
      this.pendingTrackId = null;
      return;
    }

    this.pendingTrackId = null;
    this.activeEntry = {
      id: resolved,
      key: config.key,
      sound,
      volume: startVolume,
      fadeFrom: startVolume,
      fadeTarget: targetVolume,
      fadeElapsedMs: 0,
      fadeDurationMs: fadeMs > 0 ? fadeMs : 0,
    };

    if (fadeMs > 0 && !this.isPaused) {
      this.ensureFadeLoop();
    }
  }

  /** Pauses or resumes music using independent reason flags ('user' | 'blur' | 'ad'). */
  setPaused(paused: boolean, reason: PauseReason = 'user'): void {
    const wasPaused = this.isPaused;
    if (paused) {
      this.pauseReasons.add(reason);
    } else {
      this.pauseReasons.delete(reason);
    }
    const nowPaused = this.isPaused;

    if (nowPaused === wasPaused) return;

    if (nowPaused) {
      if (this.activeEntry && this.activeEntry.sound.isPlaying && !this.activeEntry.sound.isPaused) {
        this.activeEntry.sound.pause();
      }
      // Finish any in-flight fade-outs cleanly on pause so nothing keeps playing invisibly.
      this.flushFadingOut();
      soundFX.silenceLoops();
      this.stopFadeLoop();
    } else {
      if (this.pendingTrackId && (!this.soundManager || !this.soundManager.locked)) {
        const queued = this.pendingTrackId;
        this.pendingTrackId = null;
        this.playTrack(queued);
      } else {
        this.ensureActiveStateMatchesFlags();
        this.syncVolumes();
      }
    }
  }

  /** Applies external platform mute (e.g. CrazyGames SDK muteAudio) without overwriting saved prefs. */
  setPlatformMuted(muted: boolean): void {
    const next = Boolean(muted);
    if (this.platformMuted === next) return;
    this.platformMuted = next;
    this.onExternalMuteChange(next);
    if (next) {
      soundFX.silenceLoops();
      this.flushFadingOut();
    }
    this.syncVolumes();
  }

  setMusicEnabled(enabled: boolean): void {
    this.settingsAccess.getSettings().musicEnabled = Boolean(enabled);
    this.settingsAccess.save();
    this.syncVolumes();
  }

  setMusicVolume(volume: number): void {
    this.settingsAccess.getSettings().musicVolume = Number(clamp01(volume).toFixed(2));
    this.settingsAccess.save();
    this.syncVolumes();
  }

  setSfxEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    this.settingsAccess.getSettings().sfxEnabled = next;
    this.settingsAccess.save();
    if (!next) soundFX.silenceLoops();
  }

  setSfxVolume(volume: number): void {
    this.settingsAccess.getSettings().sfxVolume = Number(clamp01(volume).toFixed(2));
    this.settingsAccess.save();
  }

  /** Syncs active music volume immediately to current settings, pause & CrazyGames mute state. */
  syncVolumes(): void {
    if (!this.activeEntry) return;
    const target = this.getEffectiveMusicVolume();
    if (this.activeEntry.fadeDurationMs > 0 && this.activeEntry.fadeElapsedMs < this.activeEntry.fadeDurationMs && target > 0) {
      this.activeEntry.fadeTarget = target;
      return;
    }
    this.activeEntry.volume = target;
    this.activeEntry.fadeFrom = target;
    this.activeEntry.fadeTarget = target;
    this.activeEntry.fadeElapsedMs = this.activeEntry.fadeDurationMs;
    this.activeEntry.sound.setVolume(target);
  }

  /** Advances active fade-in & fade-out transitions by deltaMs (also called directly by unit tests). */
  stepFades(deltaMs: number): void {
    const dt = Math.max(0, deltaMs);
    let anyActive = false;

    if (this.activeEntry && this.activeEntry.fadeDurationMs > 0 && this.activeEntry.fadeElapsedMs < this.activeEntry.fadeDurationMs) {
      this.activeEntry.fadeElapsedMs = Math.min(this.activeEntry.fadeDurationMs, this.activeEntry.fadeElapsedMs + dt);
      const t = this.activeEntry.fadeElapsedMs / this.activeEntry.fadeDurationMs;
      const eased = t * t * (3 - 2 * t); // smoothstep
      const vol = this.activeEntry.fadeFrom + (this.activeEntry.fadeTarget - this.activeEntry.fadeFrom) * eased;
      this.activeEntry.volume = vol;
      this.activeEntry.sound.setVolume(vol);
      if (this.activeEntry.fadeElapsedMs < this.activeEntry.fadeDurationMs) {
        anyActive = true;
      }
    }

    const remaining: FadingOutEntry[] = [];
    for (const out of this.fadingOut) {
      out.elapsedMs += dt;
      if (out.elapsedMs >= out.durationMs) {
        this.safeStopAndDestroy(out.sound);
      } else {
        const t = out.elapsedMs / out.durationMs;
        const vol = out.fromVolume * (1 - t);
        out.sound.setVolume(Math.max(0, vol));
        remaining.push(out);
        anyActive = true;
      }
    }
    this.fadingOut = remaining;

    if (!anyActive) {
      this.stopFadeLoop();
    }
  }

  /** Stops all active and fading music immediately and clears queued tracks. */
  stop(): void {
    this.stopFadeLoop();
    this.flushFadingOut();
    if (this.activeEntry) {
      this.safeStopAndDestroy(this.activeEntry.sound);
      this.activeEntry = null;
    }
    this.pendingTrackId = null;
    this.desiredTrackId = null;
  }

  /** Disposes listeners and stops playback (used on Vite HMR or test teardown). */
  dispose(): void {
    this.stop();
    this.pauseReasons.clear();
    this.detachHostListeners();
    this.soundManager = null;
    this.platformMuted = false;
  }

  private onAudioUnlocked(): void {
    const queued = this.pendingTrackId ?? (this.activeEntry ? null : this.desiredTrackId);
    if (queued && !this.isPaused) {
      this.pendingTrackId = null;
      this.playTrack(queued);
    }
  }

  private ensureActiveStateMatchesFlags(): void {
    if (!this.activeEntry) return;
    if (this.isPaused) {
      if (this.activeEntry.sound.isPlaying && !this.activeEntry.sound.isPaused) {
        this.activeEntry.sound.pause();
      }
      return;
    }
    if (this.activeEntry.sound.isPaused) {
      this.activeEntry.sound.resume();
    } else if (!this.activeEntry.sound.isPlaying && this.soundManager && !this.soundManager.locked) {
      this.activeEntry.sound.play({ loop: true, volume: this.getEffectiveMusicVolume() });
    }
  }

  private flushFadingOut(): void {
    for (const out of this.fadingOut) {
      this.safeStopAndDestroy(out.sound);
    }
    this.fadingOut = [];
  }

  private safeStopAndDestroy(sound: SoundInstanceLike): void {
    try {
      sound.stop();
    } catch {
      // Ignore already-stopped sound errors.
    }
    try {
      sound.destroy();
    } catch {
      // Ignore already-destroyed sound errors.
    }
  }

  private ensureFadeLoop(): void {
    if (!this.autoSchedule || this.rafId !== null || typeof requestAnimationFrame === 'undefined') return;
    this.lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tick = (now: number): void => {
      this.rafId = null;
      const dt = Math.min(100, Math.max(0, now - this.lastFrameMs));
      this.lastFrameMs = now;
      this.stepFades(dt);
      if (
        this.fadingOut.length > 0 ||
        (this.activeEntry !== null && this.activeEntry.fadeElapsedMs < this.activeEntry.fadeDurationMs)
      ) {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopFadeLoop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private detachHostListeners(): void {
    if (this.unlockedHandler && this.soundManager?.off) {
      this.soundManager.off('unlocked', this.unlockedHandler);
    }
    this.unlockedHandler = null;
    this.gestureUnlockCleanup?.();
    this.gestureUnlockCleanup = null;
    this.blurCleanup?.();
    this.blurCleanup = null;
    this.focusCleanup?.();
    this.focusCleanup = null;
  }
}

export const audioManager = new AudioManager();
