import { EchoFrame, EchoRecording } from './EchoRecorder';

/**
 * Deterministic fixed-timestep Echo playback cursor.
 * Steps strictly one recorded frame per fixed simulation tick (loops seamlessly).
 */
export class EchoPlayback {
  readonly recording: EchoRecording;
  private cursor = 0;
  private active = true;
  private loops = true;

  constructor(recording: EchoRecording, loops = true) {
    this.recording = recording;
    this.loops = loops;
  }

  get isActive(): boolean {
    return this.active;
  }

  get currentTick(): number {
    return this.cursor;
  }

  get currentFrame(): EchoFrame | null {
    if (!this.active || this.recording.frames.length === 0) return null;
    return this.recording.frames[Math.min(this.cursor, this.recording.frames.length - 1)];
  }

  step(): EchoFrame | null {
    if (!this.active || this.recording.frames.length === 0) return null;
    const frame = this.recording.frames[this.cursor];
    this.cursor += 1;
    if (this.cursor >= this.recording.frames.length) {
      if (this.loops) {
        this.cursor = 0;
      } else {
        this.cursor = this.recording.frames.length - 1;
        this.active = false;
      }
    }
    return frame;
  }

  reset(): void {
    this.cursor = 0;
    this.active = true;
  }
}
