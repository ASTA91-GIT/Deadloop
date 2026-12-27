import { CinematicAnimClip } from '../characters/CharacterStories';
import {
  CinematicActorDef,
  CinematicActorKeyframe,
  CinematicCue,
  CinematicDefinition,
  CinematicFacingDirection,
  CinematicFxEvent,
  CinematicInteractionEvent,
} from './CinematicTypes';

export interface ActorSample {
  readonly x: number;
  readonly y: number;
  readonly anim: CinematicAnimClip;
  readonly flipX: boolean;
  readonly alpha: number;
  readonly scale: number;
  readonly tintHex?: number;
  readonly holdOrbHex?: number;
  readonly ghostTrail: boolean;
}

/**
 * Minimum displacement (px) across a keyframe span required for `run`/`walk`
 * to stay active unless `allowInPlaceMotion` is explicitly set.
 */
export const STATIONARY_MOVE_EPS_PX = 12;

/**
 * DEADLOOP spritesheet facing convention:
 *   - `flipX === false` faces RIGHT
 *   - `flipX === true`  faces LEFT
 */
export function setFacingDirection(direction: CinematicFacingDirection): boolean {
  return direction === 'left';
}

/** Computes `flipX` so an actor at `actorX` faces world coordinate `targetX`. */
export function facePosition(actorX: number, targetX: number, fallbackFlipX = false): boolean {
  if (Math.abs(targetX - actorX) < 1) return fallbackFlipX;
  return targetX < actorX;
}

/** Computes `flipX` so an actor at `actorX` faces another actor at `targetX`. */
export function faceCharacter(actorX: number, targetX: number, fallbackFlipX = false): boolean {
  return facePosition(actorX, targetX, fallbackFlipX);
}

function isLocomotionClip(anim: CinematicAnimClip): boolean {
  return anim === 'run' || anim === 'walk';
}

function resolveKeyframeBaseFlip(frames: ReadonlyArray<CinematicActorKeyframe>, index: number): boolean {
  const cur = frames[index];
  if (cur.facing?.mode === 'direction') return setFacingDirection(cur.facing.direction);
  if (cur.flipX !== undefined) return cur.flipX;

  if (index < frames.length - 1) {
    const next = frames[index + 1];
    if (Math.abs(next.x - cur.x) >= 1 && (isLocomotionClip(cur.anim) || cur.anim === 'jump' || cur.anim === 'fall')) {
      return facePosition(cur.x, next.x, false);
    }
  }

  for (let i = index - 1; i >= 0; i -= 1) {
    const prev = frames[i];
    if (prev.facing?.mode === 'direction') return setFacingDirection(prev.facing.direction);
    if (prev.flipX !== undefined) return prev.flipX;
    const prevNext = frames[i + 1];
    if (prevNext && Math.abs(prevNext.x - prev.x) >= 1) {
      return facePosition(prev.x, prevNext.x, false);
    }
  }

  return false;
}

function findActiveKeyframeIndex(frames: ReadonlyArray<CinematicActorKeyframe>, t: number): number {
  if (frames.length <= 1 || t <= frames[0].t) return 0;
  if (t >= frames[frames.length - 1].t) return frames.length - 1;
  for (let i = 0; i < frames.length - 1; i += 1) {
    if (t >= frames[i].t && t < frames[i + 1].t) return i;
  }
  return frames.length - 1;
}

/** Smoothly interpolates a multi-keyframe actor track at time `t` (seconds). */
export function sampleActorAtTime(actor: CinematicActorDef, t: number): ActorSample {
  const frames = actor.keyframes;
  if (frames.length === 0) {
    return { x: 640, y: 500, anim: 'idle', flipX: false, alpha: 0, scale: 1, ghostTrail: false };
  }
  const first = frames[0];
  if (t <= first.t) {
    const anim = isLocomotionClip(first.anim) && !first.allowInPlaceMotion ? 'idle' : first.anim;
    return toSample(first, anim, resolveKeyframeBaseFlip(frames, 0));
  }
  const lastIdx = frames.length - 1;
  const last = frames[lastIdx];
  if (t >= last.t) {
    const anim = isLocomotionClip(last.anim) && !last.allowInPlaceMotion ? 'idle' : last.anim;
    return toSample(last, anim, resolveKeyframeBaseFlip(frames, lastIdx));
  }

  const idx = findActiveKeyframeIndex(frames, t);
  const a = frames[idx];
  const b = frames[idx + 1];

  const span = Math.max(0.0001, b.t - a.t);
  const raw = Math.max(0, Math.min(1, (t - a.t) / span));
  const k = raw * raw * (3 - 2 * raw);

  // Prevent stale walk/run animations when an actor is effectively stationary across [a.t, b.t).
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const anim: CinematicAnimClip =
    isLocomotionClip(a.anim) && dist < STATIONARY_MOVE_EPS_PX && !a.allowInPlaceMotion
      ? 'idle'
      : a.anim;

  const flipX = resolveKeyframeBaseFlip(frames, idx);
  const ghostTrail = Boolean(a.ghostTrail) && (anim === 'run' || anim === 'jump' || anim === 'fall');

  return {
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    anim,
    flipX,
    alpha: (a.alpha ?? 1) + ((b.alpha ?? 1) - (a.alpha ?? 1)) * k,
    scale: (a.scale ?? 1) + ((b.scale ?? 1) - (a.scale ?? 1)) * k,
    tintHex: a.tintHex,
    holdOrbHex: a.holdOrbHex,
    ghostTrail,
  };
}

function toSample(kf: CinematicActorKeyframe, anim: CinematicAnimClip, flipX: boolean): ActorSample {
  return {
    x: kf.x,
    y: kf.y,
    anim,
    flipX,
    alpha: kf.alpha ?? 1,
    scale: kf.scale ?? 1,
    tintHex: kf.tintHex,
    holdOrbHex: kf.holdOrbHex,
    ghostTrail: Boolean(kf.ghostTrail) && (anim === 'run' || anim === 'jump' || anim === 'fall'),
  };
}

export function getActiveInteractions(
  interactions: ReadonlyArray<CinematicInteractionEvent> | undefined,
  elapsedSec: number,
): CinematicInteractionEvent[] {
  if (!interactions || interactions.length === 0) return [];
  const active: CinematicInteractionEvent[] = [];
  for (const event of interactions) {
    if (elapsedSec >= event.startSec && elapsedSec < event.endSec) {
      active.push(event);
    }
  }
  return active;
}

/**
 * Resolves final animation state and orientation for one actor without ever
 * altering its interpolated world coordinates `(x, y)`.
 */
export function resolveActorState(
  actor: CinematicActorDef,
  t: number,
  actorPositions: Readonly<Record<string, { readonly x: number; readonly y: number }>>,
  interactions?: ReadonlyArray<CinematicInteractionEvent>,
): ActorSample {
  const base = sampleActorAtTime(actor, t);
  if (actor.keyframes.length === 0) return base;

  const idx = findActiveKeyframeIndex(actor.keyframes, t);
  const kf = actor.keyframes[idx];

  let anim = base.anim;
  let flipX = base.flipX;

  // Resolve keyframe-level dynamic facing targets (actor or world position).
  if (kf.facing?.mode === 'direction') {
    flipX = setFacingDirection(kf.facing.direction);
  } else if (kf.facing?.mode === 'position') {
    flipX = facePosition(base.x, kf.facing.x, flipX);
  } else if (kf.facing?.mode === 'actor') {
    const target = actorPositions[kf.facing.targetActorId];
    if (target) flipX = faceCharacter(base.x, target.x, flipX);
  }

  // Apply active interaction events in timeline order.
  for (const ev of getActiveInteractions(interactions, t)) {
    if (!ev.actorIds.includes(actor.actorId)) continue;

    const animOverride = ev.animOverrides?.[actor.actorId];
    if (animOverride) anim = animOverride;

    const facingOverride = ev.facingOverrides?.[actor.actorId];
    if (facingOverride) {
      flipX = setFacingDirection(facingOverride);
    } else if (ev.faceEachOther) {
      const otherId =
        ev.targetActorId && ev.targetActorId !== actor.actorId
          ? ev.targetActorId
          : ev.actorIds.find((id) => id !== actor.actorId);
      const other = otherId ? actorPositions[otherId] : undefined;
      if (other) flipX = faceCharacter(base.x, other.x, flipX);
    } else if (ev.faceTarget) {
      if (ev.targetActorId && ev.targetActorId !== actor.actorId) {
        const target = actorPositions[ev.targetActorId];
        if (target) flipX = faceCharacter(base.x, target.x, flipX);
      } else if (ev.targetPos) {
        flipX = facePosition(base.x, ev.targetPos.x, flipX);
      }
    }
  }

  return {
    x: base.x,
    y: base.y,
    anim,
    flipX,
    alpha: base.alpha,
    scale: base.scale,
    tintHex: base.tintHex,
    holdOrbHex: base.holdOrbHex,
    ghostTrail: base.ghostTrail && (anim === 'run' || anim === 'jump' || anim === 'fall'),
  };
}

/**
 * Two-pass scene evaluator so every actor's `faceCharacter` / `faceEachOther`
 * calculation sees the complete frame positions of all other actors at time `t`.
 */
export function resolveAllActorsAtTime(
  def: CinematicDefinition,
  t: number,
): Record<string, ActorSample> {
  const positions: Record<string, { x: number; y: number }> = {};
  for (const actor of def.actors) {
    const sample = sampleActorAtTime(actor, t);
    positions[actor.actorId] = { x: sample.x, y: sample.y };
  }
  const out: Record<string, ActorSample> = {};
  for (const actor of def.actors) {
    out[actor.actorId] = resolveActorState(actor, t, positions, def.interactions);
  }
  return out;
}

export function findActiveCue(
  cues: ReadonlyArray<CinematicCue>,
  elapsedSec: number,
): { cue: CinematicCue; alpha: number } | null {
  for (const cue of cues) {
    if (elapsedSec >= cue.startSec && elapsedSec <= cue.endSec) {
      const fadeIn = Math.min(1, (elapsedSec - cue.startSec) / 0.25);
      const fadeOut = Math.min(1, (cue.endSec - elapsedSec) / 0.35);
      return { cue, alpha: Math.max(0, Math.min(fadeIn, fadeOut)) };
    }
  }
  return null;
}

export function getActiveFxEvents(
  events: ReadonlyArray<CinematicFxEvent>,
  elapsedSec: number,
): Array<{ event: CinematicFxEvent; progress: number }> {
  const out: Array<{ event: CinematicFxEvent; progress: number }> = [];
  for (const event of events) {
    if (elapsedSec >= event.t && elapsedSec <= event.t + event.durationSec) {
      const progress = Math.max(
        0,
        Math.min(1, (elapsedSec - event.t) / Math.max(0.001, event.durationSec)),
      );
      out.push({ event, progress });
    }
  }
  return out;
}
