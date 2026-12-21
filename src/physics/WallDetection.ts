import { SolidRect, WallState } from './CollisionTypes';

/**
 * Queries left and right solid wall contact along an AABB's vertical flanks.
 * Uses a slight vertical inset so standing on flat floor seams never reports false wall contact.
 */
export function detectWalls(
  x: number,
  y: number,
  width: number,
  height: number,
  solids: readonly SolidRect[],
  probeDistance: number,
  epsilon: number,
  out: WallState,
): WallState {
  const vInset = 1.5;
  const pTop = y + vInset;
  const pBottom = y + height - vInset;

  const leftProbeMin = x - probeDistance;
  const leftProbeMax = x + epsilon;
  const rightProbeMin = x + width - epsilon;
  const rightProbeMax = x + width + probeDistance;

  out.touchingLeft = false;
  out.touchingRight = false;
  out.contactSide = 0;
  out.wallX = 0;

  for (let i = 0; i < solids.length; i += 1) {
    const s = solids[i];
    if (pBottom <= s.y || pTop >= s.y + s.height) continue;

    const sRight = s.x + s.width;
    if (!out.touchingLeft && sRight >= leftProbeMin && sRight <= leftProbeMax + epsilon * 10) {
      out.touchingLeft = true;
      out.contactSide = -1;
      out.wallX = sRight;
    }

    if (!out.touchingRight && s.x >= rightProbeMin - epsilon * 10 && s.x <= rightProbeMax) {
      out.touchingRight = true;
      // Prefer right side only if left is not simultaneously touching.
      if (!out.touchingLeft) {
        out.contactSide = 1;
        out.wallX = s.x;
      }
    }
  }

  return out;
}
