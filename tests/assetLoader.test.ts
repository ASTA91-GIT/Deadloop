import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { AudioManager, TRACK_CONFIG } from '../src/audio/AudioManager';
import {
  _resetAssetLoaderForTests,
  areAllCharacterAssetsLoaded,
  ensureAllCharacterAssets,
  ensureCharacterAssets,
  ensureHubBackdrop,
  ensureWorldAssets,
  HUB_BG_KEY,
  isCharacterAssetsLoaded,
  isWorldAssetsLoaded,
} from '../src/core/AssetLoader';
import { getCharacterById } from '../src/characters/RosterCatalog';
import { getObstacleSpritesForWorld } from '../src/systems/ObstacleSpriteCatalog';

function createMockScene(options: { failFirst?: boolean } = {}) {
  const textures = new Set<string>();
  const audio = new Set<string>();
  const queuedImages: string[] = [];
  const queuedSheets: string[] = [];
  const queuedAudio: string[] = [];
  let loading = false;
  let startCount = 0;

  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  const emit = (ev: string, ...args: unknown[]) => {
    const set = listeners.get(ev);
    if (!set) return;
    for (const fn of [...set]) fn(...args);
  };

  let pendingImgs: string[] = [];
  let pendingSheets: string[] = [];
  let pendingAudio: string[] = [];

  const scene = {
    textures: {
      exists: (key: string) => textures.has(key),
    },
    cache: {
      audio: {
        exists: (key: string) => audio.has(key),
      },
    },
    load: {
      isLoading: () => loading,
      image: (key: string) => {
        queuedImages.push(key);
        pendingImgs.push(key);
      },
      spritesheet: (key: string) => {
        queuedSheets.push(key);
        pendingSheets.push(key);
      },
      audio: (key: string) => {
        queuedAudio.push(key);
        pendingAudio.push(key);
      },
      on: (ev: string, fn: (...args: unknown[]) => void) => {
        if (!listeners.has(ev)) listeners.set(ev, new Set());
        listeners.get(ev)!.add(fn);
      },
      once: (ev: string, fn: (...args: unknown[]) => void) => {
        const wrapper = (...args: unknown[]) => {
          listeners.get(ev)?.delete(wrapper);
          fn(...args);
        };
        if (!listeners.has(ev)) listeners.set(ev, new Set());
        listeners.get(ev)!.add(wrapper);
      },
      off: (ev: string, fn: (...args: unknown[]) => void) => {
        listeners.get(ev)?.delete(fn);
      },
      start: () => {
        startCount += 1;
        loading = true;
        const imgs = pendingImgs;
        const sheets = pendingSheets;
        const auds = pendingAudio;
        pendingImgs = [];
        pendingSheets = [];
        pendingAudio = [];
        queueMicrotask(() => {
          if (options.failFirst) {
            emit('loaderror', { key: imgs[0] ?? 'asset', url: './missing' });
          } else {
            for (const k of imgs) textures.add(k);
            for (const k of sheets) textures.add(k);
            for (const k of auds) audio.add(k);
          }
          loading = false;
          emit('complete');
        });
      },
    },
  } as unknown as Phaser.Scene;

  return {
    scene,
    textures,
    audio,
    queuedImages,
    queuedSheets,
    queuedAudio,
    getStartCount: () => startCount,
  };
}

describe('AssetLoader lazy loading', () => {
  beforeEach(() => {
    _resetAssetLoaderForTests();
    vi.restoreAllMocks();
  });

  it('loads world-02 assets once, deduplicates concurrent calls, and skips on revisit', async () => {
    const m = createMockScene();
    expect(isWorldAssetsLoaded('world-02', (k) => m.textures.has(k), (k) => m.audio.has(k))).toBe(false);

    // Concurrent calls for the same world share one batch and one loader.start().
    await Promise.all([
      ensureWorldAssets(m.scene, 'world-02'),
      ensureWorldAssets(m.scene, 'world-02'),
    ]);

    expect(m.getStartCount()).toBe(1);
    expect(m.textures.has('bg-world-02')).toBe(true);
    expect(m.audio.has(TRACK_CONFIG['world-02'].key)).toBe(true);
    for (const entry of getObstacleSpritesForWorld('world-02')) {
      expect(m.textures.has(entry.key)).toBe(true);
    }
    expect(isWorldAssetsLoaded('world-02', (k) => m.textures.has(k), (k) => m.audio.has(k))).toBe(true);

    // Revisit must not re-fetch or call start() again.
    await ensureWorldAssets(m.scene, 'world-02');
    expect(m.getStartCount()).toBe(1);
  });

  it('loads individual and full character rosters lazily and hub backdrop on demand', async () => {
    const m = createMockScene();
    const kai = getCharacterById('builtin-kai');
    expect(isCharacterAssetsLoaded(kai, (k) => m.textures.has(k))).toBe(false);

    await ensureCharacterAssets(m.scene, 'builtin-kai');
    expect(isCharacterAssetsLoaded(kai, (k) => m.textures.has(k))).toBe(true);
    expect(areAllCharacterAssetsLoaded((k) => m.textures.has(k))).toBe(false);

    await ensureAllCharacterAssets(m.scene);
    expect(areAllCharacterAssetsLoaded((k) => m.textures.has(k))).toBe(true);

    await ensureHubBackdrop(m.scene);
    expect(m.textures.has(HUB_BG_KEY)).toBe(true);
  });

  it('resolves gracefully without hanging when an asset fails to load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const m = createMockScene({ failFirst: true });
    await expect(ensureHubBackdrop(m.scene)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });

  it('starts a deferred AudioManager track cleanly when notifyTrackLoaded fires', () => {
    const created: Array<{ key: string; play: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn>; setVolume: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>; resume: ReturnType<typeof vi.fn>; isPlaying: boolean; isPaused: boolean }> = [];
    const available = new Set<string>();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const mgr = new AudioManager({ crossfadeMs: 0, autoSchedule: false });
    mgr.attachSoundManager(
      {
        locked: false,
        add: (key) => {
          const s = {
            key,
            isPlaying: true,
            isPaused: false,
            play: vi.fn(() => true),
            pause: vi.fn(() => true),
            resume: vi.fn(() => true),
            stop: vi.fn(() => true),
            destroy: vi.fn(),
            setVolume: vi.fn(),
          };
          created.push(s);
          return s;
        },
      },
      (key) => available.has(key),
    );

    // Requested before lazy load completes.
    mgr.playTrack('world-03');
    expect(mgr.activeTrackId).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);

    // Asset finishes loading.
    available.add(TRACK_CONFIG['world-03'].key);
    mgr.notifyTrackLoaded('world-03');
    expect(mgr.activeTrackId).toBe('world-03');
    expect(created).toHaveLength(1);

    // Duplicate notification must not spawn a second instance.
    mgr.notifyTrackLoaded('world-03');
    expect(created).toHaveLength(1);
    mgr.dispose();
  });
});
