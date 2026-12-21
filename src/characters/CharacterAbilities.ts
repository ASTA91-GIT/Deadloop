import { CharacterId } from '../core/GameState';

export interface AbilityConfig {
  // Male protagonist — directional Dash.
  readonly dashSpeed: number;
  readonly dashDurationSec: number;
  readonly dashCooldownSec: number;

  // Female protagonist — short-range Phase-Shift through designated barriers.
  readonly phaseSpeed: number;
  readonly phaseDurationSec: number;
  readonly phaseCooldownSec: number;
}

export const DEFAULT_ABILITY_CONFIG: AbilityConfig = {
  dashSpeed: 640,
  dashDurationSec: 0.14,
  dashCooldownSec: 0.55,

  phaseSpeed: 520,
  phaseDurationSec: 0.18,
  phaseCooldownSec: 0.65,
};

export interface AbilityState {
  characterId: CharacterId;
  active: boolean;
  kind: 'none' | 'dash' | 'phase';
  dirX: number;
  dirY: number;
  activeTimer: number;
  cooldownTimer: number;
  airChargeAvailable: boolean;
  /** True while Female protagonist is phasing and may pass designated phase barriers. */
  canCrossPhaseBarrier: boolean;
}

export function createAbilityState(characterId: CharacterId): AbilityState {
  return {
    characterId,
    active: false,
    kind: 'none',
    dirX: 1,
    dirY: 0,
    activeTimer: 0,
    cooldownTimer: 0,
    airChargeAvailable: true,
    canCrossPhaseBarrier: false,
  };
}

/**
 * Pure deterministic ability controller for Male (Directional Dash) and Female (Phase-Shift).
 * Called once per fixed simulation tick so behavior stays identical for live players and Echoes.
 */
export class CharacterAbilities {
  readonly config: AbilityConfig;

  constructor(config: AbilityConfig = DEFAULT_ABILITY_CONFIG) {
    this.config = config;
  }

  reset(state: AbilityState, characterId: CharacterId): void {
    state.characterId = characterId;
    state.active = false;
    state.kind = 'none';
    state.dirX = 1;
    state.dirY = 0;
    state.activeTimer = 0;
    state.cooldownTimer = 0;
    state.airChargeAvailable = true;
    state.canCrossPhaseBarrier = false;
  }

  /** Refreshes air charge upon touching ground or wall. */
  refreshCharge(state: AbilityState): void {
    if (!state.active) {
      state.airChargeAvailable = true;
    }
  }

  /**
   * Advances timers and activates Dash (male) or Phase-Shift (female) when pressed.
   * Returns `'dash' | 'phase' | 'none'` if an ability newly triggered on this tick.
   */
  step(
    state: AbilityState,
    pressed: boolean,
    moveX: -1 | 0 | 1,
    moveY: -1 | 0 | 1,
    facing: -1 | 1,
    grounded: boolean,
    dtSec: number,
  ): 'none' | 'dash' | 'phase' {
    state.cooldownTimer = Math.max(0, state.cooldownTimer - dtSec);

    if (grounded && !state.active) {
      state.airChargeAvailable = true;
    }

    if (state.active) {
      state.activeTimer = Math.max(0, state.activeTimer - dtSec);
      if (state.activeTimer <= 0) {
        state.active = false;
        state.kind = 'none';
        state.canCrossPhaseBarrier = false;
      }
      return 'none';
    }

    if (!pressed || state.cooldownTimer > 0 || (!grounded && !state.airChargeAvailable)) {
      return 'none';
    }

    if (!grounded) {
      state.airChargeAvailable = false;
    }

    if (state.characterId === 'male') {
      // 8-way directional Dash; defaults to facing direction when no direction held.
      let dx: number = moveX;
      let dy: number = moveY;
      if (dx === 0 && dy === 0) dx = facing;
      const len = Math.hypot(dx, dy) || 1;
      state.active = true;
      state.kind = 'dash';
      state.dirX = dx / len;
      state.dirY = dy / len;
      state.activeTimer = this.config.dashDurationSec;
      state.cooldownTimer = this.config.dashCooldownSec;
      state.canCrossPhaseBarrier = false;
      return 'dash';
    }

    // Female Phase-Shift: horizontal short-range shift capable of crossing phase barriers.
    state.active = true;
    state.kind = 'phase';
    state.dirX = moveX !== 0 ? moveX : facing;
    state.dirY = 0;
    state.activeTimer = this.config.phaseDurationSec;
    state.cooldownTimer = this.config.phaseCooldownSec;
    state.canCrossPhaseBarrier = true;
    return 'phase';
  }

  getActiveVelocity(state: AbilityState): { vx: number; vy: number } {
    if (!state.active) return { vx: 0, vy: 0 };
    const speed = state.kind === 'dash' ? this.config.dashSpeed : this.config.phaseSpeed;
    return {
      vx: state.dirX * speed,
      vy: state.dirY * speed,
    };
  }
}
