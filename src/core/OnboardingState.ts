export type OnboardingStepId = 'move-jump' | 'dash' | 'echo';

export interface OnboardingPrompt {
  readonly id: OnboardingStepId;
  readonly desktopText: string;
  readonly touchText: string;
  readonly objectiveBadge?: string;
}

export interface OnboardingContext {
  readonly worldId: string;
  readonly levelIndex: number;
  readonly hasPriorProgress: boolean;
  readonly highestUnlockedLevel: number;
  readonly hasSwitchesAndDoors: boolean;
  readonly maxEchoes: number;
  readonly totalEchoesUsed: number;
  readonly abilityKind: 'dash' | 'phase' | 'none';
  readonly moved: boolean;
  readonly jumped: boolean;
  readonly dashed: boolean;
  readonly echoed: boolean;
}

/**
 * Pure session-level tracker so death/respawn never resets already-learned prompts.
 */
export interface OnboardingSessionFlags {
  moved: boolean;
  jumped: boolean;
  dashed: boolean;
  echoed: boolean;
}

export function createOnboardingFlags(): OnboardingSessionFlags {
  return { moved: false, jumped: false, dashed: false, echoed: false };
}

/**
 * Selects at most ONE concise contextual onboarding prompt for the current moment.
 * - Fresh players on W1-01 learn move & jump with an obvious goal cue.
 * - Dash is introduced strictly when equipped and on the first Dash levels (W1-02 / W1-04).
 * - Echo is introduced strictly on levels with switches & doors (e.g. W1-60, W2-01)
 *   when Echo is available and not yet used.
 * - Returning players past each stage are never shown stale tutorials.
 */
export function getActiveOnboardingPrompt(ctx: OnboardingContext): OnboardingPrompt | null {
  // 1. Movement & jump on W1-01 for fresh players only.
  if (
    ctx.worldId === 'world-01' &&
    ctx.levelIndex === 1 &&
    !ctx.hasPriorProgress &&
    (!ctx.moved || !ctx.jumped)
  ) {
    return {
      id: 'move-jump',
      desktopText: 'A / D  MOVE   ·   SPACE  JUMP',
      touchText: '◀ / ▶  MOVE   ·   TAP JUMP',
      objectiveBadge: 'REACH THE FLAG →',
    };
  }

  // 2. Dash cue on W1-02 or W1-04 only if Dash is equipped and player is new to Dash stages.
  if (
    ctx.worldId === 'world-01' &&
    (ctx.levelIndex === 2 || ctx.levelIndex === 4) &&
    ctx.abilityKind === 'dash' &&
    ctx.highestUnlockedLevel <= 5 &&
    !ctx.dashed
  ) {
    return {
      id: 'dash',
      desktopText: 'SHIFT / X  —  DASH ACROSS GAPS',
      touchText: 'TAP DASH  —  BURST ACROSS GAPS',
    };
  }

  // 3. Echo cue strictly when a room actually requires/benefits from switches & doors.
  if (
    ctx.hasSwitchesAndDoors &&
    ctx.maxEchoes > 0 &&
    ctx.totalEchoesUsed === 0 &&
    !ctx.echoed
  ) {
    return {
      id: 'echo',
      desktopText: 'E  —  RECORD & DEPLOY ECHO ON SWITCH',
      touchText: 'TAP ECHO  —  HOLD SWITCH WITH CLONE',
    };
  }

  return null;
}
