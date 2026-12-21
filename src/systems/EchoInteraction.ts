import { AABB } from '../physics/CollisionTypes';
import { EchoPlayback } from './EchoPlayback';
import { EchoFrame } from './EchoRecorder';

/**
 * Deterministic interaction helper for Echoes pressing switches, triggers, or phase sensors.
 * Keeps Echo collision & interaction semantics identical to the live player.
 */
export function echoOverlapsRect(frame: EchoFrame | null, rect: AABB): boolean {
  if (!frame) return false;
  return (
    frame.x < rect.x + rect.width &&
    frame.x + frame.width > rect.x &&
    frame.y < rect.y + rect.height &&
    frame.y + frame.height > rect.y
  );
}

export function anyEchoOverlapsRect(playbacks: readonly EchoPlayback[], rect: AABB): boolean {
  for (let i = 0; i < playbacks.length; i += 1) {
    if (echoOverlapsRect(playbacks[i].currentFrame, rect)) {
      return true;
    }
  }
  return false;
}
