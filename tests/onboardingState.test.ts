import { describe, expect, it } from 'vitest';
import {
  createOnboardingFlags,
  getActiveOnboardingPrompt,
} from '../src/core/OnboardingState';

describe('OnboardingState first-minute progression', () => {
  it('shows move/jump + objective cue to fresh players on W1-01 until both actions occur', () => {
    const flags = createOnboardingFlags();
    const p1 = getActiveOnboardingPrompt({
      worldId: 'world-01',
      levelIndex: 1,
      hasPriorProgress: false,
      highestUnlockedLevel: 1,
      hasSwitchesAndDoors: false,
      maxEchoes: 1,
      totalEchoesUsed: 0,
      abilityKind: 'dash',
      ...flags,
    });
    expect(p1?.id).toBe('move-jump');
    expect(p1?.objectiveBadge).toBe('REACH THE FLAG →');

    // Moving alone keeps prompt visible until player also jumps.
    flags.moved = true;
    const p2 = getActiveOnboardingPrompt({
      worldId: 'world-01',
      levelIndex: 1,
      hasPriorProgress: false,
      highestUnlockedLevel: 1,
      hasSwitchesAndDoors: false,
      maxEchoes: 1,
      totalEchoesUsed: 0,
      abilityKind: 'dash',
      ...flags,
    });
    expect(p2?.id).toBe('move-jump');

    // Once both move and jump happen, prompt dismisses cleanly (and survives death/respawn).
    flags.jumped = true;
    const p3 = getActiveOnboardingPrompt({
      worldId: 'world-01',
      levelIndex: 1,
      hasPriorProgress: false,
      highestUnlockedLevel: 1,
      hasSwitchesAndDoors: false,
      maxEchoes: 1,
      totalEchoesUsed: 0,
      abilityKind: 'dash',
      ...flags,
    });
    expect(p3).toBeNull();
  });

  it('skips move/jump tutorial for returning players', () => {
    const p = getActiveOnboardingPrompt({
      worldId: 'world-01',
      levelIndex: 1,
      hasPriorProgress: true,
      highestUnlockedLevel: 3,
      hasSwitchesAndDoors: false,
      maxEchoes: 1,
      totalEchoesUsed: 0,
      abilityKind: 'dash',
      ...createOnboardingFlags(),
    });
    expect(p).toBeNull();
  });

  it('shows Dash prompt strictly when Dash is equipped on W1-02 / W1-04 and hides after use', () => {
    const base = {
      worldId: 'world-01',
      levelIndex: 2,
      hasPriorProgress: true,
      highestUnlockedLevel: 2,
      hasSwitchesAndDoors: false,
      maxEchoes: 1,
      totalEchoesUsed: 0,
      ...createOnboardingFlags(),
    };

    expect(getActiveOnboardingPrompt({ ...base, abilityKind: 'dash' })?.id).toBe('dash');
    expect(getActiveOnboardingPrompt({ ...base, abilityKind: 'phase' })).toBeNull();
    expect(getActiveOnboardingPrompt({ ...base, abilityKind: 'dash', highestUnlockedLevel: 12 })).toBeNull();
    expect(getActiveOnboardingPrompt({ ...base, abilityKind: 'dash', dashed: true })).toBeNull();
  });

  it('introduces Echo strictly on switch/door rooms where Echo is available and unused', () => {
    const base = {
      worldId: 'world-02',
      levelIndex: 1,
      hasPriorProgress: true,
      highestUnlockedLevel: 1,
      hasSwitchesAndDoors: true,
      maxEchoes: 1,
      totalEchoesUsed: 0,
      abilityKind: 'dash' as const,
      ...createOnboardingFlags(),
    };

    expect(getActiveOnboardingPrompt(base)?.id).toBe('echo');
    expect(getActiveOnboardingPrompt({ ...base, hasSwitchesAndDoors: false })).toBeNull();
    expect(getActiveOnboardingPrompt({ ...base, totalEchoesUsed: 1 })).toBeNull();
    expect(getActiveOnboardingPrompt({ ...base, echoed: true })).toBeNull();
    expect(getActiveOnboardingPrompt({ ...base, maxEchoes: 0 })).toBeNull();
  });
});
