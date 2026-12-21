import Phaser from 'phaser';
import { DISPLAY, PALETTE } from './Constants';

export {
  DISPLAY,
  FONT_FAMILY,
  GAME_BUILD_LABEL,
  GAME_TAGLINE,
  GAME_TITLE,
  GAME_VERSION,
  PALETTE,
  SIMULATION,
} from './Constants';

export function createPhaserConfig(
  parent: string | HTMLElement,
  scenes: Phaser.Types.Scenes.SceneType[],
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    width: DISPLAY.WIDTH,
    height: DISPLAY.HEIGHT,
    backgroundColor: PALETTE.bgVoid,
    scene: scenes,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: DISPLAY.WIDTH,
      height: DISPLAY.HEIGHT,
    },
    render: {
      pixelArt: true,
      antialias: false,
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
      keyboard: true,
      mouse: true,
      touch: true,
      gamepad: false,
    },
    disableContextMenu: true,
    banner: false,
  };
}
