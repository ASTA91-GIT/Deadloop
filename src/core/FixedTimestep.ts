import { SIMULATION } from './Constants';

export interface TimestepResult {
  /** Number of deterministic fixed ticks executed during this advance call. */
  steps: number;
  /** Interpolation alpha in [0, 1) representing remainder between ticks. */
  alpha: number;
  /** Total cumulative fixed ticks executed since creation or reset. */
  tick: number;
  /** Whether frame delta was clamped due to a stall or tab switch. */
  clamped: boolean;
}

/**
 * Deterministic fixed-timestep accumulator.
 * Isolates physics and Echo recording from variable browser frame rates.
 */
export class FixedTimestep {
  readonly fixedDtMs: number;
  readonly fixedDtSec: number;
  readonly maxFrameDeltaMs: number;
  readonly maxStepsPerFrame: number;

  private accumulatorMs = 0;
  private tickCount = 0;

  constructor(
    fixedDtMs: number = SIMULATION.FIXED_DT_MS,
    maxFrameDeltaMs: number = SIMULATION.MAX_FRAME_DELTA_MS,
    maxStepsPerFrame: number = SIMULATION.MAX_STEPS_PER_FRAME,
  ) {
    if (fixedDtMs <= 0 || !Number.isFinite(fixedDtMs)) {
      throw new RangeError(`fixedDtMs must be a positive finite number, received ${fixedDtMs}`);
    }
    this.fixedDtMs = fixedDtMs;
    this.fixedDtSec = fixedDtMs / 1000;
    this.maxFrameDeltaMs = Math.max(fixedDtMs, maxFrameDeltaMs);
    this.maxStepsPerFrame = Math.max(1, Math.floor(maxStepsPerFrame));
  }

  get tick(): number {
    return this.tickCount;
  }

  get alpha(): number {
    return this.accumulatorMs / this.fixedDtMs;
  }

  get pendingMs(): number {
    return this.accumulatorMs;
  }

  /**
   * Advances the accumulator by `rawDeltaMs`, executing `stepFn` once per
   * fixed interval up to `maxStepsPerFrame`.
   */
  advance(rawDeltaMs: number, stepFn: (dtSec: number, tick: number) => void): TimestepResult {
    const safeDelta = Number.isFinite(rawDeltaMs) && rawDeltaMs > 0 ? rawDeltaMs : 0;
    const clamped = safeDelta > this.maxFrameDeltaMs;
    const delta = clamped ? this.maxFrameDeltaMs : safeDelta;

    this.accumulatorMs += delta;

    let steps = 0;
    while (this.accumulatorMs >= this.fixedDtMs && steps < this.maxStepsPerFrame) {
      this.accumulatorMs -= this.fixedDtMs;
      this.tickCount += 1;
      steps += 1;
      stepFn(this.fixedDtSec, this.tickCount);
    }

    // If we hit the step cap, drop leftover backlog to avoid permanent catch-up lag.
    if (steps === this.maxStepsPerFrame && this.accumulatorMs >= this.fixedDtMs) {
      this.accumulatorMs = this.accumulatorMs % this.fixedDtMs;
    }

    return {
      steps,
      alpha: this.accumulatorMs / this.fixedDtMs,
      tick: this.tickCount,
      clamped,
    };
  }

  /** Resets accumulator and tick counter (e.g. on level start or hard reset). */
  reset(): void {
    this.accumulatorMs = 0;
    this.tickCount = 0;
  }

  /** Clears pending fractional delta without resetting tick count (e.g. on resume from pause). */
  flushAccumulator(): void {
    this.accumulatorMs = 0;
  }
}
