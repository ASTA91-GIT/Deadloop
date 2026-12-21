import { describe, expect, it } from 'vitest';
import {
  CharacterAbilities,
  createAbilityState,
  DEFAULT_ABILITY_CONFIG,
} from '../src/characters/CharacterAbilities';

describe('CharacterAbilities (M3)', () => {
  const abilities = new CharacterAbilities(DEFAULT_ABILITY_CONFIG);
  const dt = 1 / 60;

  it('triggers directional Dash for male protagonist and enforces cooldown', () => {
    const state = createAbilityState('male');
    const fired = abilities.step(state, true, 1, -1, 1, true, dt);
    expect(fired).toBe('dash');
    expect(state.active).toBe(true);
    expect(state.canCrossPhaseBarrier).toBe(false);

    const vel = abilities.getActiveVelocity(state);
    expect(vel.vx).toBeGreaterThan(0);
    expect(vel.vy).toBeLessThan(0);

    // Exhaust active duration.
    for (let i = 0; i < 12; i += 1) {
      abilities.step(state, false, 0, 0, 1, true, dt);
    }
    expect(state.active).toBe(false);
    // Cooldown still blocks immediate re-dash.
    expect(abilities.step(state, true, 1, 0, 1, true, dt)).toBe('none');
  });

  it('triggers horizontal Phase-Shift for female protagonist allowing barrier crossing', () => {
    const state = createAbilityState('female');
    const fired = abilities.step(state, true, -1, -1, -1, true, dt);
    expect(fired).toBe('phase');
    expect(state.canCrossPhaseBarrier).toBe(true);

    const vel = abilities.getActiveVelocity(state);
    expect(vel.vx).toBeLessThan(0);
    expect(vel.vy).toBe(0);

    for (let i = 0; i < 15; i += 1) {
      abilities.step(state, false, 0, 0, -1, true, dt);
    }
    expect(state.active).toBe(false);
    expect(state.canCrossPhaseBarrier).toBe(false);
  });

  it('consumes single air charge until refreshed on ground/wall', () => {
    const state = createAbilityState('male');
    expect(abilities.step(state, true, 1, 0, 1, false, dt)).toBe('dash');
    for (let i = 0; i < 45; i += 1) {
      abilities.step(state, false, 0, 0, 1, false, dt);
    }
    // Cooldown done, still airborne -> blocked until charge refreshed.
    expect(abilities.step(state, true, 1, 0, 1, false, dt)).toBe('none');
    abilities.refreshCharge(state);
    expect(abilities.step(state, true, 1, 0, 1, false, dt)).toBe('dash');
  });
});
