import { saveManager } from '../core/SaveManager';

type TrackId = 'menu' | 'world-01' | 'world-02' | 'world-03' | 'world-04';

interface TrackDef {
  bpm: number;
  bassNotes: number[];
  arpNotes: number[];
  arpWave: OscillatorType;
  bassWave: OscillatorType;
}

const TRACKS: Record<TrackId, TrackDef> = {
  menu: {
    bpm: 92,
    bassNotes: [174.61, 174.61, 196.0, 196.0, 146.83, 146.83, 130.81, 130.81], // F G Dm C
    arpNotes: [349.23, 440.0, 523.25, 659.25, 523.25, 440.0, 392.0, 523.25],
    arpWave: 'triangle',
    bassWave: 'sine',
  },
  'world-01': {
    bpm: 118,
    bassNotes: [110.0, 110.0, 87.31, 87.31, 130.81, 130.81, 98.0, 98.0], // Am F C G
    arpNotes: [220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 392.0, 329.63],
    arpWave: 'triangle',
    bassWave: 'sawtooth',
  },
  'world-02': {
    bpm: 110,
    bassNotes: [73.42, 73.42, 87.31, 87.31, 65.41, 65.41, 82.41, 82.41], // Dm F C E
    arpNotes: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 293.66],
    arpWave: 'sine',
    bassWave: 'triangle',
  },
  'world-03': {
    bpm: 126,
    bassNotes: [82.41, 82.41, 98.0, 98.0, 123.47, 123.47, 110.0, 110.0], // Em G Bm Am
    arpNotes: [329.63, 392.0, 493.88, 659.25, 493.88, 392.0, 440.0, 587.33],
    arpWave: 'square',
    bassWave: 'sawtooth',
  },
  'world-04': {
    bpm: 136,
    bassNotes: [65.41, 77.78, 87.31, 98.0, 65.41, 77.78, 103.83, 98.0], // Cm Eb F G / Ab G
    arpNotes: [261.63, 311.13, 392.0, 523.25, 466.16, 392.0, 349.23, 311.13],
    arpWave: 'square',
    bassWave: 'sawtooth',
  },
};

/**
 * Procedural Web Audio looping soundtrack engine.
 * Plays distinct atmospheric synth grooves for the Menu and all 4 Worlds.
 * Unlocks safely on first user gesture and respects Settings toggle/volume.
 */
class MusicEngineImpl {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeTrack: TrackId | null = null;
  private timerId: number | null = null;
  private step = 0;
  private paused = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.001;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  play(trackId: string): void {
    const id: TrackId =
      trackId === 'world-01' ||
      trackId === 'world-02' ||
      trackId === 'world-03' ||
      trackId === 'world-04'
        ? trackId
        : 'menu';

    if (this.activeTrack === id && this.timerId !== null) {
      this.paused = false;
      this.updateVolume();
      return;
    }

    this.stop();
    this.activeTrack = id;
    this.paused = false;
    this.step = 0;

    const track = TRACKS[id];
    const stepMs = Math.round((60_000 / track.bpm) / 2); // 8th notes

    this.timerId = window.setInterval(() => {
      if (this.paused || !saveManager.current.settings.musicEnabled) return;
      this.tick(track);
    }, stepMs);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (this.masterGain && this.ctx) {
      const target = paused ? 0.001 : this.targetMasterVol();
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  updateVolume(): void {
    if (!this.masterGain || !this.ctx) return;
    const target =
      !this.paused && saveManager.current.settings.musicEnabled ? this.targetMasterVol() : 0.001;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
  }

  private targetMasterVol(): number {
    return Math.max(0.001, saveManager.current.settings.musicVolume * 0.42);
  }

  private tick(track: TrackDef): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') return;

    this.masterGain.gain.setTargetAtTime(this.targetMasterVol(), ctx.currentTime, 0.04);

    const now = ctx.currentTime;
    const idx = this.step;
    this.step += 1;

    // 1. Bass note on even beats.
    if (idx % 2 === 0) {
      const bFreq = track.bassNotes[(idx >> 1) % track.bassNotes.length];
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = track.bassWave;
      osc.frequency.setValueAtTime(bFreq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    // 2. Melodic synth arpeggio pulse.
    const aFreq = track.arpNotes[idx % track.arpNotes.length];
    const arp = ctx.createOscillator();
    const ag = ctx.createGain();
    arp.type = track.arpWave;
    arp.frequency.setValueAtTime(aFreq, now);
    ag.gain.setValueAtTime(track.arpWave === 'square' ? 0.065 : 0.14, now);
    ag.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    arp.connect(ag);
    ag.connect(this.masterGain);
    arp.start(now);
    arp.stop(now + 0.22);

    // 3. Soft kick pulse every 4 eighth-notes (on gameplay tracks).
    if (this.activeTrack !== 'menu' && idx % 4 === 0) {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(118, now);
      kick.frequency.exponentialRampToValueAtTime(40, now + 0.11);
      kg.gain.setValueAtTime(0.36, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      kick.connect(kg);
      kg.connect(this.masterGain);
      kick.start(now);
      kick.stop(now + 0.14);
    }

    // 4. Crisp hi-hat shimmer on off-beats.
    if (this.activeTrack !== 'menu' && idx % 2 === 1) {
      const hat = ctx.createOscillator();
      const hg = ctx.createGain();
      hat.type = 'triangle';
      hat.frequency.setValueAtTime(5200, now);
      hg.gain.setValueAtTime(0.025, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      hat.connect(hg);
      hg.connect(this.masterGain);
      hat.start(now);
      hat.stop(now + 0.035);
    }
  }

  stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.activeTrack = null;
  }
}

export const musicEngine = new MusicEngineImpl();
