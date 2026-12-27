import { DISPLAY } from '../core/Constants';
import { CinematicCameraShot } from './CinematicTypes';

/**
 * Pure helper computing exact screen-space transform for a parallax layer
 * so zoomed/panned/shaking props & actors remain locked 1:1 with zero drift.
 */
export function computeLayerTransform(
  camX: number,
  camY: number,
  camZoom: number,
  shakeX: number,
  shakeY: number,
  panFactor: number,
  zoomFactor: number,
  shakeFactor: number,
): { x: number; y: number; scale: number } {
  const cx = DISPLAY.WIDTH * 0.5;
  const cy = DISPLAY.HEIGHT * 0.5;
  const scale = 1 + (camZoom - 1) * zoomFactor;
  const dx = (camX - cx) * panFactor;
  const dy = (camY - cy) * panFactor;
  return {
    x: cx - (cx + dx) * scale + shakeX * shakeFactor,
    y: cy - (cy + dy) * scale + shakeY * shakeFactor,
    scale,
  };
}

export interface CameraSample {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
  readonly shakeX: number;
  readonly shakeY: number;
}

function easeSmooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Pure, deterministic camera sampler for directed multi-shot cinematics.
 * Evaluates smooth pan, zoom, push-in, and decaying impact shake.
 */
export function sampleCameraShot(
  shot: CinematicCameraShot,
  elapsedSec: number,
  shakeStrength = 0,
): CameraSample {
  const span = Math.max(0.001, shot.endSec - shot.startSec);
  const rawT = Math.max(0, Math.min(1, (elapsedSec - shot.startSec) / span));
  const k =
    shot.ease === 'linear'
      ? rawT
      : shot.ease === 'push'
        ? easeOutCubic(rawT)
        : easeSmooth(rawT);

  const shakeX = shakeStrength > 0 ? Math.sin(elapsedSec * 67) * shakeStrength : 0;
  const shakeY = shakeStrength > 0 ? Math.cos(elapsedSec * 53) * shakeStrength * 0.72 : 0;

  return {
    x: shot.fromX + (shot.toX - shot.fromX) * k,
    y: shot.fromY + (shot.toY - shot.fromY) * k,
    zoom: shot.fromZoom + (shot.toZoom - shot.fromZoom) * k,
    shakeX,
    shakeY,
  };
}

export function findActiveShot(
  shots: ReadonlyArray<CinematicCameraShot>,
  elapsedSec: number,
): CinematicCameraShot {
  for (let i = 0; i < shots.length; i += 1) {
    const s = shots[i];
    if (elapsedSec >= s.startSec && elapsedSec < s.endSec) return s;
  }
  return shots[shots.length - 1];
}
