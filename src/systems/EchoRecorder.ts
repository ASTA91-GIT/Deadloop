import { CharacterId } from '../core/GameState';

export interface EchoFrame {
  readonly tick: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly facing: -1 | 1;
  readonly animState: string;
  readonly abilityKind: 'none' | 'dash' | 'phase';
}

export interface EchoRecording {
  readonly id: number;
  readonly characterId: CharacterId;
  readonly accentHex: number;
  readonly textureKey: string;
  readonly frames: EchoFrame[];
  readonly totalTicks: number;
}

/**
 * Deterministic fixed-timestep Echo input/state recorder.
 * Captures compact immutable snapshots on each simulation tick regardless of render FPS.
 */
export class EchoRecorder {
  private readonly maxFrames: number;
  private frames: EchoFrame[] = [];
  private recording = false;
  private startCharacter: CharacterId = 'male';
  private startAccent = 0x00e5ff;
  private startTexture = 'sheet-builtin-kai';
  private nextId = 1;

  /** Default cap: 1,800 ticks = 30 seconds at 60 Hz. */
  constructor(maxFrames = 1800) {
    this.maxFrames = maxFrames;
  }

  get isRecording(): boolean {
    return this.recording;
  }

  get frameCount(): number {
    return this.frames.length;
  }

  start(characterId: CharacterId, accentHex: number, textureKey: string): void {
    this.frames = [];
    this.recording = true;
    this.startCharacter = characterId;
    this.startAccent = accentHex;
    this.startTexture = textureKey;
  }

  recordFrame(
    x: number,
    y: number,
    width: number,
    height: number,
    facing: -1 | 1,
    animState: string,
    abilityKind: 'none' | 'dash' | 'phase',
  ): void {
    if (!this.recording) return;
    if (this.frames.length >= this.maxFrames) {
      return;
    }
    this.frames.push({
      tick: this.frames.length,
      x,
      y,
      width,
      height,
      facing,
      animState,
      abilityKind,
    });
  }

  stop(): EchoRecording | null {
    if (!this.recording) return null;
    this.recording = false;
    if (this.frames.length < 3) {
      this.frames = [];
      return null;
    }
    const result: EchoRecording = {
      id: this.nextId,
      characterId: this.startCharacter,
      accentHex: this.startAccent,
      textureKey: this.startTexture,
      frames: this.frames,
      totalTicks: this.frames.length,
    };
    this.nextId += 1;
    this.frames = [];
    return result;
  }

  cancel(): void {
    this.recording = false;
    this.frames = [];
  }
}
