import Phaser from 'phaser';
import { DISPLAY, PALETTE } from './Constants';
import { getEffectiveDpr, GraphicsPreset } from './GraphicsSettings';
import { saveManager } from './SaveManager';

export {
  DISPLAY,
  FONT_FAMILY,
  GAME_BUILD_LABEL,
  GAME_TAGLINE,
  GAME_TITLE,
  GAME_VERSION,
  PALETTE,
  SIMULATION,
  UI_FONT_FAMILY,
} from './Constants';

/** Capped Retina/HiDPI scale factor honoring the active graphics preset without altering world coords. */
export function getRenderDpr(preset: GraphicsPreset = saveManager.current.settings.graphicsPreset): number {
  if (typeof window === 'undefined') return 1;
  return getEffectiveDpr(preset, window.devicePixelRatio || 1);
}

export function createPhaserConfig(
  parent: string | HTMLElement,
  scenes: Phaser.Types.Scenes.SceneType[],
): Phaser.Types.Core.GameConfig {
  const dpr = getRenderDpr();
  const cssW = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : DISPLAY.WIDTH;
  const cssH = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : DISPLAY.HEIGHT;

  return {
    type: Phaser.AUTO,
    parent,
    width: Math.round(cssW * dpr),
    height: Math.round(cssH * dpr),
    backgroundColor: PALETTE.bgVoid,
    scene: scenes,
    scale: {
      mode: Phaser.Scale.NONE,
      autoCenter: Phaser.Scale.NO_CENTER,
      width: Math.round(cssW * dpr),
      height: Math.round(cssH * dpr),
    },
    render: {
      pixelArt: false,
      antialias: true,
      roundPixels: true,
      powerPreference: 'high-performance',
    },
    fps: {
      target: 60,
      forceSetTimeOut: false,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    input: {
      activePointers: 5,
      keyboard: true,
      mouse: true,
      touch: {
        capture: true,
      },
      gamepad: false,
    },
    disableContextMenu: true,
    banner: false,
  };
}
