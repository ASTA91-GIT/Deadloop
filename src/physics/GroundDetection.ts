import { GroundState, SolidRect } from './CollisionTypes';

/**
 * Queries solid floor contact directly beneath an AABB.
 * Uses a slight horizontal inset so brushing flush against vertical walls never reports grounded.
 */
export function detectGround(
  x: number,
  y: number,
  width: number,
  height: number,
  solids: readonly SolidRect[],
  probeDistance: number,
  epsilon: number,
  out: GroundState,
): GroundState {
  const inset = 0.5;
  const pLeft = x + inset;
  const pRight = x + width - inset;
  const pTop = y + height - epsilon;
  const pBottom = y + height + probeDistance;

  out.grounded = false;
  out.contactY = Number.POSITIVE_INFINITY;

  for (let i = 0; i < solids.length; i += 1) {
    const s = solids[i];
    if (pRight <= s.x || pLeft >= s.x + s.width) continue;
    if (s.y >= pTop - probeDistance && s.y <= pBottom && s.y >= y + height - epsilon * 10) {
      if (s.y < out.contactY) {
        out.grounded = true;
        out.contactY = s.y;
      }
    }
  }

  return out;
}
