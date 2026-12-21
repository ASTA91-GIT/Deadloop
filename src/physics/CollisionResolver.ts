import { CollisionResult, SolidRect, SweepHit } from './CollisionTypes';

/**
 * Deterministic continuous swept AABB collision resolver.
 * Uses Minkowski-sum raycasting (slab method) in an iterative TOI loop so high-speed
 * movement never tunnels through thin platforms and sliding resolves simultaneous axes cleanly.
 *
 * Designed for zero per-call heap allocations when callers reuse `outResult`.
 */
export class CollisionResolver {
  private readonly sweepHit: SweepHit = {
    collided: false,
    toi: 1,
    normalX: 0,
    normalY: 0,
    solidX: 0,
    solidY: 0,
    solidW: 0,
    solidH: 0,
  };

  /**
   * Resolves swept movement `(dx, dy)` for box `(x, y, width, height)` against `solids`.
   * Writes the final position, adjusted velocity, and directional hit flags into `out`.
   */
  resolve(
    x: number,
    y: number,
    width: number,
    height: number,
    vx: number,
    vy: number,
    dx: number,
    dy: number,
    solids: readonly SolidRect[],
    maxIterations: number,
    epsilon: number,
    out: CollisionResult,
  ): CollisionResult {
    out.x = x;
    out.y = y;
    out.vx = vx;
    out.vy = vy;
    out.hitFloor = false;
    out.hitCeiling = false;
    out.hitWallLeft = false;
    out.hitWallRight = false;

    let remDx = dx;
    let remDy = dy;

    for (let iter = 0; iter < maxIterations; iter += 1) {
      if (Math.abs(remDx) <= epsilon && Math.abs(remDy) <= epsilon) {
        break;
      }

      const hit = this.findEarliestHit(
        out.x,
        out.y,
        width,
        height,
        remDx,
        remDy,
        solids,
        epsilon,
      );

      if (!hit.collided) {
        out.x += remDx;
        out.y += remDy;
        break;
      }

      // Advance cleanly to the earliest impact time and snap flush on the blocked axis.
      out.x += remDx * hit.toi;
      out.y += remDy * hit.toi;

      const remainingFraction = 1 - hit.toi;
      if (hit.normalX !== 0) {
        // Snap exactly to the solid face to eliminate floating-point drift.
        out.x = hit.normalX < 0 ? hit.solidX - width : hit.solidX + hit.solidW;
        if (hit.normalX < 0) {
          out.hitWallRight = true;
        } else {
          out.hitWallLeft = true;
        }
        out.vx = 0;
        remDx = 0;
        remDy *= remainingFraction;
      } else if (hit.normalY !== 0) {
        out.y = hit.normalY < 0 ? hit.solidY - height : hit.solidY + hit.solidH;
        if (hit.normalY < 0) {
          out.hitFloor = true;
        } else {
          out.hitCeiling = true;
        }
        out.vy = 0;
        remDy = 0;
        remDx *= remainingFraction;
      }
    }

    // Defensive depenetration for edge cases (e.g., overlapping initial spawn or rounding).
    this.resolveStaticOverlaps(width, height, solids, epsilon, out);

    return out;
  }

  private findEarliestHit(
    x: number,
    y: number,
    width: number,
    height: number,
    dx: number,
    dy: number,
    solids: readonly SolidRect[],
    epsilon: number,
  ): SweepHit {
    const best = this.sweepHit;
    best.collided = false;
    best.toi = 1;
    best.normalX = 0;
    best.normalY = 0;

    for (let i = 0; i < solids.length; i += 1) {
      const s = solids[i];
      // Minkowski expansion of solid by moving box dimensions.
      const minX = s.x - width;
      const maxX = s.x + s.width;
      const minY = s.y - height;
      const maxY = s.y + s.height;

      let entryX: number;
      let exitX: number;
      if (dx === 0) {
        // Strict interior check prevents false wall-blocking when sliding flush along a seam.
        if (x <= minX + epsilon || x >= maxX - epsilon) continue;
        entryX = Number.NEGATIVE_INFINITY;
        exitX = Number.POSITIVE_INFINITY;
      } else {
        const invX = 1 / dx;
        const t1 = (minX - x) * invX;
        const t2 = (maxX - x) * invX;
        entryX = t1 < t2 ? t1 : t2;
        exitX = t1 < t2 ? t2 : t1;
      }

      let entryY: number;
      let exitY: number;
      if (dy === 0) {
        if (y <= minY + epsilon || y >= maxY - epsilon) continue;
        entryY = Number.NEGATIVE_INFINITY;
        exitY = Number.POSITIVE_INFINITY;
      } else {
        const invY = 1 / dy;
        const t1 = (minY - y) * invY;
        const t2 = (maxY - y) * invY;
        entryY = t1 < t2 ? t1 : t2;
        exitY = t1 < t2 ? t2 : t1;
      }

      const tEntry = entryX > entryY ? entryX : entryY;
      const tExit = exitX < exitY ? exitX : exitY;

      if (tEntry > tExit || tEntry < -epsilon || tEntry > 1 || tExit <= epsilon) {
        continue;
      }

      // Skip grazing contacts where the box is already exiting on the perpendicular axis.
      const effectiveToi = tEntry < 0 ? 0 : tEntry;
      if (effectiveToi > best.toi) {
        continue;
      }

      // Ignore already-separating zero-time contacts (e.g., walking off or jumping away from a face).
      let nx: -1 | 0 | 1 = 0;
      let ny: -1 | 0 | 1 = 0;
      if (Math.abs(entryX - entryY) <= epsilon) {
        // Simultaneous exact corner collision: favor vertical landing/ceiling when |dy| >= |dx|
        // so landing cleanly onto ledge corners feels fair and predictable.
        if (Math.abs(dy) >= Math.abs(dx) && dy !== 0) {
          ny = dy > 0 ? -1 : 1;
        } else if (dx !== 0) {
          nx = dx > 0 ? -1 : 1;
        }
      } else if (entryX > entryY) {
        nx = dx > 0 ? -1 : 1;
      } else {
        ny = dy > 0 ? -1 : 1;
      }

      if (nx === 0 && ny === 0) continue;
      // Only treat as a collision when moving into the face normal.
      if (nx !== 0 && dx * nx >= 0) continue;
      if (ny !== 0 && dy * ny >= 0) continue;

      best.collided = true;
      best.toi = effectiveToi;
      best.normalX = nx;
      best.normalY = ny;
      best.solidX = s.x;
      best.solidY = s.y;
      best.solidW = s.width;
      best.solidH = s.height;
    }

    return best;
  }

  private resolveStaticOverlaps(
    width: number,
    height: number,
    solids: readonly SolidRect[],
    epsilon: number,
    out: CollisionResult,
  ): void {
    for (let i = 0; i < solids.length; i += 1) {
      const s = solids[i];
      const overlapX = Math.min(out.x + width, s.x + s.width) - Math.max(out.x, s.x);
      const overlapY = Math.min(out.y + height, s.y + s.height) - Math.max(out.y, s.y);

      if (overlapX <= epsilon || overlapY <= epsilon) {
        continue;
      }

      if (overlapX < overlapY) {
        const pushLeft = out.x + width * 0.5 < s.x + s.width * 0.5;
        if (pushLeft) {
          out.x = s.x - width;
          out.hitWallRight = true;
        } else {
          out.x = s.x + s.width;
          out.hitWallLeft = true;
        }
        out.vx = 0;
      } else {
        const pushUp = out.y + height * 0.5 < s.y + s.height * 0.5;
        if (pushUp) {
          out.y = s.y - height;
          out.hitFloor = true;
        } else {
          out.y = s.y + s.height;
          out.hitCeiling = true;
        }
        out.vy = 0;
      }
    }
  }
}
