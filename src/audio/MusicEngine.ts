import { audioManager, PauseReason } from './AudioManager';

/**
 * Backwards-compatible facade delegating all soundtrack playback, crossfades,
 * pause/resume, autoplay unlock, and CrazyGames mute handling to AudioManager.
 */
class MusicEngineImpl {
  play(trackId: string): void {
    audioManager.playTrack(trackId);
  }

  playForScene(sceneKey: string, worldId?: string): void {
    audioManager.playForScene(sceneKey, worldId);
  }

  setPaused(paused: boolean, reason: PauseReason = 'user'): void {
    audioManager.setPaused(paused, reason);
  }

  updateVolume(): void {
    audioManager.syncVolumes();
  }

  stop(): void {
    audioManager.stop();
  }
}

export const musicEngine = new MusicEngineImpl();
