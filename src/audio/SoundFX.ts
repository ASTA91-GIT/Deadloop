import { saveManager } from '../core/SaveManager';

/**
 * Procedural Web Audio SFX engine featuring:
 * - Dynamic continuous falling wind rush (scales pitch & volume with fall speed)
 * - Continuous wall-slide scrape texture
 * - Crisp footsteps, jump, wall-jump, soft landing, heavy 0.5s flat-splat impact,
 *   hurt recoil, reset sweep, UI click, clear fanfare, and achievement chime.
 */
class SoundFXImpl {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous ambient/physics nodes (created lazily on first gesture).
  private fallGain: GainNode | null = null;
  private fallFilter: BiquadFilterNode | null = null;
  private slideGain: GainNode | null = null;
  private externalMuted = false;

  get isExternallyMuted(): boolean {
    return this.externalMuted;
  }

  setExternalMute(muted: boolean): void {
    this.externalMuted = Boolean(muted);
    if (this.externalMuted) this.silenceLoops();
  }

  private isAudible(): boolean {
    return !this.externalMuted && saveManager.current.settings.sfxEnabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.isAudible()) {
      this.silenceLoops();
      return null;
    }
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.buildNoiseBuffer(this.ctx);
      this.setupContinuousLoops(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildNoiseBuffer(ctx: AudioContext): void {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private setupContinuousLoops(ctx: AudioContext): void {
    if (!this.noiseBuffer) return;

    // Falling wind rush loop.
    const fallSrc = ctx.createBufferSource();
    fallSrc.buffer = this.noiseBuffer;
    fallSrc.loop = true;

    const fallFilter = ctx.createBiquadFilter();
    fallFilter.type = 'bandpass';
    fallFilter.frequency.value = 340;
    fallFilter.Q.value = 1.6;

    const fallGain = ctx.createGain();
    fallGain.gain.value = 0;

    fallSrc.connect(fallFilter);
    fallFilter.connect(fallGain);
    fallGain.connect(ctx.destination);
    fallSrc.start();

    this.fallFilter = fallFilter;
    this.fallGain = fallGain;

    // Wall slide friction hiss loop.
    const slideSrc = ctx.createBufferSource();
    slideSrc.buffer = this.noiseBuffer;
    slideSrc.loop = true;

    const slideFilter = ctx.createBiquadFilter();
    slideFilter.type = 'highpass';
    slideFilter.frequency.value = 1800;

    const slideGain = ctx.createGain();
    slideGain.gain.value = 0;

    slideSrc.connect(slideFilter);
    slideFilter.connect(slideGain);
    slideGain.connect(ctx.destination);
    slideSrc.start();

    this.slideGain = slideGain;
  }

  /** Modulates continuous falling wind sound smoothly (ratio in [0..1]). */
  updateFallWind(ratio: number): void {
    if (!this.isAudible() || !this.ctx || !this.fallGain || !this.fallFilter) {
      if (this.fallGain && this.ctx) {
        this.fallGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      return;
    }
    const r = Math.max(0, Math.min(1, ratio));
    const vol = saveManager.current.settings.sfxVolume;
    const targetGain = r * r * 0.24 * vol;
    const targetFreq = 260 + r * 980;
    this.fallGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.05);
    this.fallFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.05);
  }

  /** Toggles continuous soft wall-slide scrape texture. */
  updateWallSlide(active: boolean): void {
    if (!this.ctx || !this.slideGain) return;
    const vol = this.isAudible() ? saveManager.current.settings.sfxVolume : 0;
    this.slideGain.gain.setTargetAtTime(active ? 0.055 * vol : 0, this.ctx.currentTime, 0.04);
  }

  silenceLoops(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.fallGain?.gain.setTargetAtTime(0, now, 0.03);
    this.slideGain?.gain.setTargetAtTime(0, now, 0.03);
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainScale: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const vol = saveManager.current.settings.sfxVolume * gainScale;

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  private noiseBurst(durationSec: number, filterFreq: number, gainScale: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, filterFreq * 0.25), now + durationSec);

    const gain = ctx.createGain();
    const vol = saveManager.current.settings.sfxVolume * gainScale;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + durationSec + 0.02);
  }

  jump(): void {
    this.tone(250, 560, 0.11, 'triangle', 0.22);
    this.noiseBurst(0.05, 1600, 0.05);
  }

  wallJump(): void {
    this.tone(330, 720, 0.12, 'square', 0.09);
    this.noiseBurst(0.06, 2200, 0.07);
  }

  footstep(running: boolean): void {
    this.noiseBurst(running ? 0.045 : 0.032, running ? 1100 : 750, running ? 0.065 : 0.035);
    if (running) {
      this.tone(110, 68, 0.035, 'triangle', 0.04);
    }
  }

  land(impact = 0.5): void {
    const s = Math.max(0.25, Math.min(1, impact));
    this.tone(145, 52, 0.08, 'sine', 0.19 * s);
    this.noiseBurst(0.06, 600 + s * 450, 0.09 * s);
  }

  /** Heavy comic-arcade pancake splat impact when falling from height. */
  flatSplat(): void {
    this.tone(160, 38, 0.22, 'sawtooth', 0.22);
    this.tone(95, 42, 0.26, 'sine', 0.28);
    this.noiseBurst(0.18, 950, 0.22);
    // Subtle springy wobble after flatten.
    setTimeout(() => this.tone(190, 290, 0.14, 'triangle', 0.08), 380);
  }

  hurt(): void {
    this.tone(210, 64, 0.16, 'sawtooth', 0.19);
    this.noiseBurst(0.09, 1400, 0.11);
  }

  dash(): void {
    this.tone(420, 140, 0.12, 'sawtooth', 0.14);
    this.noiseBurst(0.09, 2600, 0.14);
  }

  phase(): void {
    this.tone(620, 980, 0.14, 'sine', 0.16);
    this.tone(310, 520, 0.14, 'triangle', 0.12);
  }

  death(): void {
    this.silenceLoops();
    this.tone(280, 48, 0.24, 'sawtooth', 0.22);
    this.noiseBurst(0.18, 900, 0.18);
  }

  switchOn(): void {
    this.tone(392, 587, 0.08, 'triangle', 0.15);
  }

  checkpoint(): void {
    this.tone(523, 784, 0.1, 'triangle', 0.16);
  }

  echoToggle(recording: boolean): void {
    if (recording) {
      this.tone(330, 440, 0.08, 'sine', 0.14);
    } else {
      this.tone(440, 660, 0.11, 'sine', 0.16);
    }
  }

  reset(): void {
    this.silenceLoops();
    this.tone(290, 110, 0.15, 'sawtooth', 0.08);
  }

  click(): void {
    this.tone(540, 660, 0.05, 'triangle', 0.12);
  }

  clear(): void {
    this.silenceLoops();
    this.tone(392, 523, 0.12, 'triangle', 0.2);
    setTimeout(() => this.tone(523, 659, 0.14, 'triangle', 0.2), 110);
    setTimeout(() => this.tone(659, 784, 0.3, 'triangle', 0.22), 230);
  }

  achievement(): void {
    this.tone(587, 880, 0.12, 'triangle', 0.16);
    setTimeout(() => this.tone(880, 1175, 0.22, 'triangle', 0.16), 95);
  }
}

export const soundFX = new SoundFXImpl();
