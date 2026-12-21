import { CharacterId } from '../core/GameState';
import { AABB } from '../physics/CollisionTypes';
import { anyEchoOverlapsRect } from './EchoInteraction';
import { EchoPlayback } from './EchoPlayback';
import { EchoFrame, EchoRecorder, EchoRecording } from './EchoRecorder';

/**
 * Manages simultaneous Echo recordings and active playbacks for a level.
 * Pure TypeScript so Echo replay tests execute deterministically in Node/Vitest.
 */
export class EchoManager {
  readonly recorder = new EchoRecorder();
  private playbacks: EchoPlayback[] = [];
  private maxEchoes: number;

  constructor(maxEchoes = 2) {
    this.maxEchoes = Math.max(0, maxEchoes);
  }

  get echoCount(): number {
    return this.playbacks.length;
  }

  get maxAllowedEchoes(): number {
    return this.maxEchoes;
  }

  get isRecording(): boolean {
    return this.recorder.isRecording;
  }

  get activePlaybacks(): readonly EchoPlayback[] {
    return this.playbacks;
  }

  setMaxEchoes(limit: number): void {
    this.maxEchoes = Math.max(0, limit);
    while (this.playbacks.length > this.maxEchoes) {
      this.playbacks.shift();
    }
  }

  /**
   * Toggles recording: starts if idle, or stops and spawns a looping playback Echo if recording.
   * Returns `'started' | 'spawned' | 'disabled'`.
   */
  toggleRecording(
    characterId: CharacterId,
    accentHex: number,
    textureKey: string,
  ): 'started' | 'spawned' | 'disabled' {
    if (this.maxEchoes <= 0) return 'disabled';
    if (!this.recorder.isRecording) {
      this.recorder.start(characterId, accentHex, textureKey);
      return 'started';
    }
    const rec = this.recorder.stop();
    if (!rec) return 'disabled';
    this.addRecording(rec);
    return 'spawned';
  }

  addRecording(recording: EchoRecording): void {
    if (this.maxEchoes <= 0) return;
    while (this.playbacks.length >= this.maxEchoes) {
      this.playbacks.shift();
    }
    this.playbacks.push(new EchoPlayback(recording, true));
  }

  recordPlayerTick(
    x: number,
    y: number,
    width: number,
    height: number,
    facing: -1 | 1,
    animState: string,
    abilityKind: 'none' | 'dash' | 'phase',
  ): void {
    this.recorder.recordFrame(x, y, width, height, facing, animState, abilityKind);
  }

  stepAll(): EchoFrame[] {
    const frames: EchoFrame[] = [];
    for (let i = 0; i < this.playbacks.length; i += 1) {
      const f = this.playbacks[i].step();
      if (f) frames.push(f);
    }
    return frames;
  }

  anyEchoPressing(rect: AABB): boolean {
    return anyEchoOverlapsRect(this.playbacks, rect);
  }

  resetPlaybacks(): void {
    for (let i = 0; i < this.playbacks.length; i += 1) {
      this.playbacks[i].reset();
    }
  }

  clearAll(): void {
    this.recorder.cancel();
    this.playbacks = [];
  }
}
