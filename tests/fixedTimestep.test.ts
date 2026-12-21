import { describe, expect, it } from 'vitest';
import { FixedTimestep } from '../src/core/FixedTimestep';

describe('FixedTimestep', () => {
  it('executes identical ticks across different frame rates for the same elapsed duration', () => {
    const stepMs = 1000 / 60;

    const sim60 = new FixedTimestep(stepMs, 100, 6);
    const sim30 = new FixedTimestep(stepMs, 100, 6);
    const sim144 = new FixedTimestep(stepMs, 100, 6);

    let sum60 = 0;
    let sum30 = 0;
    let sum144 = 0;

    // Simulate 1.0s at 60 FPS (60 frames * 16.6667ms)
    for (let i = 0; i < 60; i += 1) {
      sim60.advance(1000 / 60, (dt) => {
        sum60 += dt;
      });
    }

    // Simulate 1.0s at 30 FPS (30 frames * 33.3333ms)
    for (let i = 0; i < 30; i += 1) {
      sim30.advance(1000 / 30, (dt) => {
        sum30 += dt;
      });
    }

    // Simulate 1.0s at 144 FPS (144 frames * 6.9444ms)
    for (let i = 0; i < 144; i += 1) {
      sim144.advance(1000 / 144, (dt) => {
        sum144 += dt;
      });
    }

    // Allow ±1 tick due to IEEE-754 floating-point boundary accumulation
    expect(Math.abs(sim60.tick - 60)).toBeLessThanOrEqual(1);
    expect(Math.abs(sim30.tick - 60)).toBeLessThanOrEqual(1);
    expect(Math.abs(sim144.tick - 60)).toBeLessThanOrEqual(1);
    expect(Math.abs(sum60 - sum30)).toBeLessThan(0.02);
    expect(Math.abs(sum60 - sum144)).toBeLessThan(0.02);
  });

  it('clamps huge deltas to prevent spiral of death', () => {
    const sim = new FixedTimestep(1000 / 60, 100, 6);
    const result = sim.advance(5000, () => {});

    expect(result.clamped).toBe(true);
    expect(result.steps).toBeLessThanOrEqual(6);
    expect(result.alpha).toBeGreaterThanOrEqual(0);
    expect(result.alpha).toBeLessThan(1);
  });

  it('ignores non-positive and non-finite frame deltas safely', () => {
    const sim = new FixedTimestep(1000 / 60, 100, 6);
    expect(sim.advance(-20, () => {}).steps).toBe(0);
    expect(sim.advance(Number.NaN, () => {}).steps).toBe(0);
    expect(sim.advance(Number.POSITIVE_INFINITY, () => {}).steps).toBe(0);
    expect(sim.tick).toBe(0);
  });

  it('flushes fractional accumulator without losing tick count', () => {
    const sim = new FixedTimestep(1000 / 60, 100, 6);
    sim.advance(25, () => {});
    expect(sim.tick).toBe(1);
    expect(sim.pendingMs).toBeGreaterThan(0);

    sim.flushAccumulator();
    expect(sim.tick).toBe(1);
    expect(sim.pendingMs).toBe(0);

    sim.reset();
    expect(sim.tick).toBe(0);
  });

  it('rejects invalid fixedDtMs values', () => {
    expect(() => new FixedTimestep(0)).toThrow(RangeError);
    expect(() => new FixedTimestep(-16)).toThrow(RangeError);
    expect(() => new FixedTimestep(Number.NaN)).toThrow(RangeError);
  });
});
