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
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: '100%',
      height: '100%',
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
