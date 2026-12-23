import { describe, expect, it, vi } from 'vitest';
import {
  ALL_TRACK_CONFIGS,
  AudioManager,
  AudioSettingsAccess,
  resolveTrackForScene,
  SoundInstanceLike,
  SoundManagerLike,
  TRACK_CONFIG,
} from '../src/audio/AudioManager';
import { SceneKeys } from '../src/core/SceneKeys';

interface MockSound extends SoundInstanceLike {
  volume: number;
  loop: boolean;
  stopped: boolean;
  destroyed: boolean;
  playCount: number;
}

function createMockSoundManager(locked = false) {
  const created: MockSound[] = [];
  const listeners = new Map<string, Array<() => void>>();

  const manager: SoundManagerLike = {
    locked,
    add(key: string, config?: { loop?: boolean; volume?: number }): SoundInstanceLike {
      const inst: MockSound = {
        key,
        isPlaying: false,
        isPaused: false,
        volume: config?.volume ?? 1,
        loop: Boolean(config?.loop),
        stopped: false,
        destroyed: false,
        playCount: 0,
        play(playCfg) {
          this.isPlaying = true;
          this.isPaused = false;
          this.stopped = false;
          this.playCount += 1;
          if (typeof playCfg?.loop === 'boolean') this.loop = playCfg.loop;
          if (typeof playCfg?.volume === 'number') this.volume = playCfg.volume;
          return true;
        },
        pause() {
          if (!this.isPlaying) return false;
          this.isPaused = true;
          return true;
        },
        resume() {
          if (!this.isPaused) return false;
          this.isPaused = false;
          return true;
        },
        stop() {
          this.isPlaying = false;
          this.isPaused = false;
          this.stopped = true;
          return true;
        },
        destroy() {
          this.destroyed = true;
          this.isPlaying = false;
        },
        setVolume(v: number) {
          this.volume = v;
        },
      };
      created.push(inst);
      return inst;
    },
    once(event: string, fn: () => void) {
      const list = listeners.get(event) ?? [];
      list.push(fn);
      listeners.set(event, list);
    },
    off(event: string, fn: () => void) {
      const list = listeners.get(event) ?? [];
      listeners.set(event, list.filter((cb) => cb !== fn));
    },
  };

  return {
    manager,
    created,
    unlock() {
      manager.locked = false;
      const list = listeners.get('unlocked') ?? [];
      listeners.delete('unlocked');
      for (const fn of list) fn();
    },
  };
}

function createTestSettings() {
  const settings = {
    musicEnabled: true,
    musicVolume: 0.5,
    sfxEnabled: true,
    sfxVolume: 0.6,
  };
  const save = vi.fn();
  const access: AudioSettingsAccess = {
    getSettings: () => settings,
    save,
  };
  return { settings, save, access };
}

describe('AudioManager', () => {
  it('defines all 5 canonical music assets with unique keys and MP3 paths', () => {
    expect(ALL_TRACK_CONFIGS).toHaveLength(5);
    const keys = new Set(ALL_TRACK_CONFIGS.map((t) => t.key));
    const paths = new Set(ALL_TRACK_CONFIGS.map((t) => t.path));
    expect(keys.size).toBe(5);
    expect(paths.size).toBe(5);
    expect(TRACK_CONFIG.menu.path).toMatch(/lobby_theme\.mp3$/);
    expect(TRACK_CONFIG['world-01'].path).toMatch(/ashfall_theme\.mp3$/);
    expect(TRACK_CONFIG['world-02'].path).toMatch(/ironwomb_theme\.mp3$/);
    expect(TRACK_CONFIG['world-03'].path).toMatch(/glitchbone_theme\.mp3$/);
    expect(TRACK_CONFIG['world-04'].path).toMatch(/zero_pulse_theme\.mp3$/);
  });

  it('resolves the correct track for every scene and world', () => {
    expect(resolveTrackForScene(SceneKeys.MENU)).toBe('menu');
    expect(resolveTrackForScene(SceneKeys.OPTIONS_HUB)).toBe('menu');
    expect(resolveTrackForScene(SceneKeys.CHARACTER_STORY)).toBe('menu');
    expect(resolveTrackForScene(SceneKeys.NARRATIVE_ENDING)).toBe('world-04');
    expect(resolveTrackForScene(SceneKeys.PHYSICS_TEST, 'world-01')).toBe('world-01');
    expect(resolveTrackForScene(SceneKeys.PHYSICS_TEST, 'world-02')).toBe('world-02');
    expect(resolveTrackForScene(SceneKeys.PHYSICS_TEST, 'world-03')).toBe('world-03');
    expect(resolveTrackForScene(SceneKeys.PHYSICS_TEST, 'world-04')).toBe('world-04');
    expect(resolveTrackForScene(SceneKeys.GAME, 'world-03')).toBe('world-03');
    // Overlay / boot scenes preserve current soundtrack.
    expect(resolveTrackForScene(SceneKeys.BOOT)).toBeNull();
    expect(resolveTrackForScene(SceneKeys.PRELOAD)).toBeNull();
    expect(resolveTrackForScene(SceneKeys.PAUSE)).toBeNull();
    expect(resolveTrackForScene(SceneKeys.UI)).toBeNull();
  });

  it('prevents duplicate playback instances when switching between scenes sharing a track', () => {
    const mock = createMockSoundManager(false);
    const { access } = createTestSettings();
    const am = new AudioManager({ settingsAccess: access, autoSchedule: false, onExternalMuteChange: vi.fn() });
    am.attachSoundManager(mock.manager);

    am.playForScene(SceneKeys.MENU);
    am.playForScene(SceneKeys.OPTIONS_HUB);
    am.playForScene(SceneKeys.CHARACTER_STORY);
    am.playForScene(SceneKeys.MENU);

    expect(mock.created).toHaveLength(1);
    expect(mock.created[0].key).toBe('bgm-lobby');
    expect(mock.created[0].loop).toBe(true);
    expect(mock.created[0].playCount).toBe(1);
    expect(mock.created[0].destroyed).toBe(false);
    am.dispose();
  });

  it('keeps music playing continuously across same-world level transitions and respawns', () => {
    const mock = createMockSoundManager(false);
    const { access } = createTestSettings();
    const am = new AudioManager({ settingsAccess: access, autoSchedule: false, onExternalMuteChange: vi.fn() });
    am.attachSoundManager(mock.manager);

    am.playForScene(SceneKeys.PHYSICS_TEST, 'world-02');
    am.stepFades(1000);
    // Repeated play requests simulating level 2, level 3, respawn, overlay pause check.
    am.playForScene(SceneKeys.PHYSICS_TEST, 'world-02');
    am.playForScene(SceneKeys.PHYSICS_TEST, 'world-02');
    am.playForScene(SceneKeys.PAUSE);

    expect(mock.created).toHaveLength(1);
    expect(mock.created[0].key).toBe('bgm-ironwomb');
    expect(mock.created[0].playCount).toBe(1);
    expect(mock.created[0].isPlaying).toBe(true);
    am.dispose();
  });

  it('crossfades smoothly between tracks and cleans up outgoing sound instances', () => {
    const mock = createMockSoundManager(false);
    const { access } = createTestSettings();
    const am = new AudioManager({ crossfadeMs: 800, settingsAccess: access, autoSchedule: false, onExternalMuteChange: vi.fn() });
    am.attachSoundManager(mock.manager);

    am.playForScene(SceneKeys.MENU);
    am.stepFades(800);
    const lobby = mock.created[0];
    expect(lobby.volume).toBeCloseTo(0.5, 4);

    am.playForScene(SceneKeys.PHYSICS_TEST, 'world-01');
    const ashfall = mock.created[1];
    expect(ashfall.volume).toBe(0);
    expect(lobby.destroyed).toBe(false);
    expect(am.activeFadingOutCount).toBe(1);

    am.stepFades(400);
    expect(lobby.volume).toBeCloseTo(0.25, 2);
    expect(ashfall.volume).toBeCloseTo(0.25, 2);

    am.stepFades(400);
    expect(lobby.stopped).toBe(true);
    expect(lobby.destroyed).toBe(true);
    expect(ashfall.volume).toBeCloseTo(0.5, 4);
    expect(am.activeFadingOutCount).toBe(0);
    am.dispose();
  });

  it('handles rapid A -> B -> C switches without leaking sound instances', () => {
    const mock = createMockSoundManager(false);
    const { access } = createTestSettings();
    const am = new AudioManager({ crossfadeMs: 600, settingsAccess: access, autoSchedule: false, onExternalMuteChange: vi.fn() });
    am.attachSoundManager(mock.manager);

    am.playForScene(SceneKeys.MENU);
    am.stepFades(600);
    am.playForScene(SceneKeys.PHYSICS_TEST, 'world-01');
    am.stepFades(100);
    am.playForScene(SceneKeys.PHYSICS_TEST, 'world-03');
    am.stepFades(600);

    expect(mock.created).toHaveLength(3);
    expect(mock.created[0].destroyed).toBe(true);
    expect(mock.created[1].destroyed).toBe(true);
    expect(mock.created[2].destroyed).toBe(false);
    expect(mock.created[2].key).toBe('bgm-glitchbone');
    expect(am.activeTrackId).toBe('world-03');
    expect(am.activeFadingOutCount).toBe(0);
    am.dispose();
  });

  it('queues music while locked by browser autoplay policy and starts once unlocked', () => {
    const mock = createMockSoundManager(true);
    const { access } = createTestSettings();
    const am = new AudioManager({ settingsAccess: access, autoSchedule: false, onExternalMuteChange: vi.fn() });
    am.attachSoundManager(mock.manager);

    am.playForScene(SceneKeys.MENU);
    expect(mock.created).toHaveLength(0);
    expect(am.queuedTrackId).toBe('menu');

    mock.unlock();
    expect(mock.created).toHaveLength(1);
    expect(mock.created[0].key).toBe('bgm-lobby');
    expect(am.activeTrackId).toBe('menu');
    expect(am.queuedTrackId).toBeNull();
    am.dispose();
  });

  it('tracks independent pause reasons so tab refocus does not override user pause', () => {
    const mock = createMockSoundManager(false);
    const { access } = createTestSettings();
    const am = new AudioManager({ crossfadeMs: 0, settingsAccess: access, autoSchedule: false, onExternalMuteChange: vi.fn() });
    am.attachSoundManager(mock.manager);

    am.playForScene(SceneKeys.PHYSICS_TEST, 'world-04');
    const track = mock.created[0];
    expect(track.isPaused).toBe(false);

    am.setPaused(true, 'user');
    am.setPaused(true, 'blur');
    expect(track.isPaused).toBe(true);

    am.setPaused(false, 'blur');
    expect(am.isPaused).toBe(true);
    expect(track.isPaused).toBe(true);

    am.setPaused(false, 'user');
    expect(am.isPaused).toBe(false);
    expect(track.isPaused).toBe(false);
    am.dispose();
  });

  it('respects independent music & SFX volumes and CrazyGames muteAudio without erasing prefs', () => {
    const mock = createMockSoundManager(false);
    const { settings, save, access } = createTestSettings();
    const onMute = vi.fn();
    const am = new AudioManager({ crossfadeMs: 0, settingsAccess: access, autoSchedule: false, onExternalMuteChange: onMute });
    am.attachSoundManager(mock.manager);

    am.playForScene(SceneKeys.MENU);
    const track = mock.created[0];
    expect(track.volume).toBeCloseTo(0.5, 4);

    am.setMusicVolume(0.8);
    expect(track.volume).toBeCloseTo(0.8, 4);
    expect(settings.sfxVolume).toBeCloseTo(0.6, 4);
    expect(save).toHaveBeenCalled();

    am.setSfxEnabled(false);
    expect(am.getEffectiveSfxVolume()).toBe(0);
    expect(am.getEffectiveMusicVolume()).toBeCloseTo(0.8, 4);

    am.setPlatformMuted(true);
    expect(onMute).toHaveBeenCalledWith(true);
    expect(track.volume).toBe(0);
    expect(am.getEffectiveMusicVolume()).toBe(0);
    expect(settings.musicEnabled).toBe(true);
    expect(settings.musicVolume).toBeCloseTo(0.8, 4);

    am.setPlatformMuted(false);
    expect(onMute).toHaveBeenCalledWith(false);
    expect(track.volume).toBeCloseTo(0.8, 4);
    am.dispose();
  });

  it('fails safely without throwing when an audio asset is missing from cache', () => {
    const mock = createMockSoundManager(false);
    const { access } = createTestSettings();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const am = new AudioManager({ settingsAccess: access, autoSchedule: false, onExternalMuteChange: vi.fn() });
    am.attachSoundManager(mock.manager, () => false);

    expect(() => am.playForScene(SceneKeys.PHYSICS_TEST, 'world-01')).not.toThrow();
    expect(mock.created).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    am.dispose();
  });
});
