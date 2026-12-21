import { saveManager } from '../core/SaveManager';

/**
 * Lightweight procedural Web Audio synthesizer for crisp tactile feedback.
 * Zero external audio assets required; unlocks automatically on first user gesture.
 */
class SoundFXImpl {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (!saveManager.current.settings.sfxEnabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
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

  jump(): void {
    this.tone(240, 520, 0.11, 'triangle', 0.22);
  }

  wallJump(): void {
    this.tone(310, 680, 0.12, 'square', 0.1);
  }

  land(): void {
    this.tone(130, 55, 0.07, 'sine', 0.18);
  }

  reset(): void {
    this.tone(260, 110, 0.14, 'sawtooth', 0.08);
  }

  hurt(): void {
    this.tone(190, 62, 0.16, 'sawtooth', 0.18);
  }

  click(): void {
    this.tone(520, 640, 0.05, 'triangle', 0.12);
  }

  clear(): void {
    this.tone(392, 523, 0.12, 'triangle', 0.2);
    setTimeout(() => this.tone(523, 659, 0.14, 'triangle', 0.2), 110);
    setTimeout(() => this.tone(659, 784, 0.28, 'triangle', 0.22), 230);
  }

  achievement(): void {
    this.tone(587, 880, 0.12, 'triangle', 0.16);
    setTimeout(() => this.tone(880, 1175, 0.22, 'triangle', 0.16), 95);
  }
}

export const soundFX = new SoundFXImpl();
