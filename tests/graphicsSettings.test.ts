import { describe, expect, it, vi } from 'vitest';
import { gameEvents } from '../src/core/EventBus';
import {
  detectRecommendedPreset,
  FpsTracker,
  getEffectiveDpr,
  getGraphicsProfile,
  GRAPHICS_PRESET_ORDER,
  nextGraphicsPreset,
} from '../src/core/GraphicsSettings';
import { createDefaultSave, saveManager } from '../src/core/SaveManager';

describe('GraphicsSettings & Performance Mode', () => {
  it('defines quality, balanced, and performance presets with monotonic scaling', () => {
    expect(GRAPHICS_PRESET_ORDER).toEqual(['quality', 'balanced', 'performance']);

    const q = getGraphicsProfile('quality');
    const b = getGraphicsProfile('balanced');
    const p = getGraphicsProfile('performance');

    expect(q.renderScale).toBeGreaterThan(b.renderScale);
    expect(b.renderScale).toBeGreaterThan(p.renderScale);
    expect(q.particleFactor).toBeGreaterThan(b.particleFactor);
    expect(b.particleFactor).toBeGreaterThan(p.particleFactor);
    expect(p.particleFactor).toBe(0);
    expect(p.menuMotesDesktop).toBe(0);
    expect(p.decorativeGlow).toBe(false);
    expect(p.ambientMotion).toBe(false);
  });

  it('computes safe effective DPR bounded between 0.65 and preset maxDpr', () => {
    expect(getEffectiveDpr('quality', 3)).toBe(2);
    expect(getEffectiveDpr('balanced', 2)).toBeCloseTo(1.27, 1);
    expect(getEffectiveDpr('performance', 2)).toBeCloseTo(0.72, 2);
    expect(getEffectiveDpr('performance', 0.5)).toBe(0.65);
    expect(getEffectiveDpr('quality', Number.NaN)).toBe(1);
  });

  it('cycles presets deterministically', () => {
    expect(nextGraphicsPreset('quality')).toBe('balanced');
    expect(nextGraphicsPreset('balanced')).toBe('performance');
    expect(nextGraphicsPreset('performance')).toBe('quality');
  });

  it('recommends presets conservatively without penalizing capable devices', () => {
    expect(
      detectRecommendedPreset({ devicePixelRatio: 1, screenWidth: 1920, screenHeight: 1080, isTouch: false, hardwareConcurrency: 8, deviceMemoryGb: 16 }),
    ).toBe('quality');
    expect(
      detectRecommendedPreset({ devicePixelRatio: 3, screenWidth: 390, screenHeight: 844, isTouch: true, hardwareConcurrency: 8, deviceMemoryGb: 8 }),
    ).toBe('balanced');
    expect(
      detectRecommendedPreset({ devicePixelRatio: 2, screenWidth: 360, screenHeight: 800, isTouch: true, hardwareConcurrency: 2, deviceMemoryGb: 2 }),
    ).toBe('performance');
  });

  it('tracks FPS, rolling average, and frame time with throttled emission', () => {
    const tracker = new FpsTracker(10, 300);
    expect(tracker.recordFrame(16.67, 100)).toBeNull(); // before 300ms emit window
    const snap = tracker.recordFrame(16.67, 350);
    expect(snap).not.toBeNull();
    expect(snap!.currentFps).toBe(60);
    expect(snap!.avgFps).toBe(60);
    expect(snap!.frameTimeMs).toBeCloseTo(16.7, 1);

    tracker.reset();
    expect(tracker.snapshot()).toEqual({ currentFps: 0, avgFps: 0, frameTimeMs: 0 });
  });

  it('defaults safely in SaveData and emits graphics:changed live on updates', () => {
    const def = createDefaultSave();
    expect(def.settings.graphicsPreset).toBe('quality');
    expect(def.settings.showFpsCounter).toBe(false);

    const listener = vi.fn();
    const unsub = gameEvents.on('graphics:changed', listener);
    saveManager.setGraphicsPreset('performance');
    saveManager.setShowFpsCounter(true);

    expect(saveManager.current.settings.graphicsPreset).toBe('performance');
    expect(saveManager.current.settings.showFpsCounter).toBe(true);
    expect(listener).toHaveBeenCalledWith({ preset: 'performance', showFpsCounter: true });

    // Restore defaults cleanly
    saveManager.setGraphicsPreset('quality');
    saveManager.setShowFpsCounter(false);
    unsub();
  });
});
