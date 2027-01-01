import { CinematicAnimClip } from '../characters/CharacterStories';

export type CinematicTransition = 'cut' | 'fade' | 'flash-white' | 'flash-cyan' | 'dissolve';

export type CinematicFacingDirection = 'left' | 'right';

export type CinematicFacingSpec =
  | { readonly mode: 'direction'; readonly direction: CinematicFacingDirection }
  | { readonly mode: 'actor'; readonly targetActorId: string }
  | { readonly mode: 'position'; readonly x: number; readonly y: number };

export type CinematicInteractionKind =
  | 'move-start'
  | 'move-stop'
  | 'communicate'
  | 'handoff'
  | 'discovery'
  | 'reaction'
  | 'protect'
  | 'alarm-react'
  | 'custom';

export interface CinematicInteractionEvent {
  readonly id: string;
  readonly startSec: number;
  readonly endSec: number;
  readonly kind: CinematicInteractionKind;
  readonly actorIds: ReadonlyArray<string>;
  readonly targetActorId?: string;
  readonly targetPos?: { readonly x: number; readonly y: number };
  readonly faceEachOther?: boolean;
  readonly faceTarget?: boolean;
  readonly animOverrides?: Readonly<Record<string, CinematicAnimClip>>;
  readonly facingOverrides?: Readonly<Record<string, CinematicFacingDirection>>;
}

export type CinematicEnvironmentSetId = 'tower' | 'foundry' | 'furnace' | 'archive' | 'silo' | 'capacitor' | 'ironwomb' | 'core';

export interface CinematicCameraShot {
  readonly id: string;
  readonly startSec: number;
  readonly endSec: number;
  /** World/environment key shown during this shot. */
  readonly worldId: string;
  /** Optional explicit environment set (defaults to `'core'` for world-04, else `'tower'`). */
  readonly environmentSetId?: CinematicEnvironmentSetId;
  readonly locationLabel: string;
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
  readonly fromZoom: number;
  readonly toZoom: number;
  readonly ease?: 'linear' | 'smooth' | 'push';
  readonly transitionIn?: CinematicTransition;
  readonly tintHex?: number;
  readonly tintAlpha?: number;
}

export interface CinematicActorKeyframe {
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly anim: CinematicAnimClip;
  readonly flipX?: boolean;
  /** Explicit facing target (direction, another actor, or world position). */
  readonly facing?: CinematicFacingSpec;
  /** Opt-in to allow walk/run animation while stationary (e.g. treadmill/forcefield). */
  readonly allowInPlaceMotion?: boolean;
  readonly alpha?: number;
  readonly scale?: number;
  readonly tintHex?: number;
  /** Optional glowing object held near chest/hands (e.g. cyan relay orb, starlight). */
  readonly holdOrbHex?: number;
  readonly ghostTrail?: boolean;
}

export interface CinematicActorDef {
  readonly actorId: string;
  readonly characterId: string;
  readonly isHologram?: boolean;
  readonly keyframes: ReadonlyArray<CinematicActorKeyframe>;
}

export interface CinematicCue {
  readonly startSec: number;
  readonly endSec: number;
  readonly speaker: string;
  readonly line: string;
  readonly accent: string;
  readonly x: number;
  readonly y: number;
}

export interface CinematicFxEvent {
  readonly t: number;
  readonly durationSec: number;
  readonly kind:
    | 'shake'
    | 'alarm'
    | 'eruption'
    | 'girder-fall'
    | 'bulkhead-slam'
    | 'lever-pull'
    | 'cable-snap'
    | 'forge-beam'
    | 'forge-barrier'
    | 'cassette-transfer'
    | 'tape-wave'
    | 'shard-feed'
    | 'memory-split'
    | 'capacitor-surge'
    | 'log-transfer'
    | 'cryo-alarm'
    | 'low-grav-trail'
    | 'triage-tear'
    | 'rose-sunlight'
    | 'lullaby-rings'
    | 'gravity-slam'
    | 'starfield-photo'
    | 'phase-barrier'
    | 'memory-orb-slip'
    | 'chalk-draw'
    | 'echo-rise'
    | 'convergence-beams'
    | 'orb-transfer'
    | 'title-card';
  readonly x?: number;
  readonly y?: number;
  readonly colorHex?: number;
  readonly intensity?: number;
  readonly title?: string;
  readonly subtitle?: string;
}

export interface CinematicDefinition {
  readonly characterId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly durationSec: number;
  readonly worldsUsed: ReadonlyArray<string>;
  readonly shots: ReadonlyArray<CinematicCameraShot>;
  readonly actors: ReadonlyArray<CinematicActorDef>;
  readonly cues: ReadonlyArray<CinematicCue>;
  readonly events: ReadonlyArray<CinematicFxEvent>;
  readonly interactions?: ReadonlyArray<CinematicInteractionEvent>;
  readonly nextCharacterHint?: string;
}
