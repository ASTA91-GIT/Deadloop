import Phaser from 'phaser';
import { DISPLAY, FONT_FAMILY, PALETTE } from '../core/Constants';
import { InputManager } from '../core/InputManager';

/**
 * Lightweight on-screen touch controls for mobile/tablet browsers.
 * Automatically activates only on coarse-pointer (touch) devices so desktop stays uncluttered.
 */
export class TouchControls {
  private readonly container?: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, input: InputManager) {
    const isTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);

    if (!isTouch) return;

    const c = scene.add.container(0, 0).setDepth(50);

    const makePad = (
      x: number,
      y: number,
      w: number,
      h: number,
      label: string,
      color: number,
      onDown: () => void,
      onUp: () => void,
    ): void => {
      const bg = scene.add
        .rectangle(x, y, w, h, PALETTE.concreteShadowHex, 0.55)
        .setStrokeStyle(2, color, 0.85)
        .setInteractive();
      const txt = scene.add
        .text(x, y, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          fontStyle: 'bold',
          color: PALETTE.textPrimary,
        })
        .setOrigin(0.5);
      bg.on('pointerdown', onDown);
      bg.on('pointerup', onUp);
      bg.on('pointerout', onUp);
      c.add([bg, txt]);
    };

    const y = DISPLAY.HEIGHT - 64;
    makePad(92, y, 76, 62, '◀', PALETTE.concreteTopHex, () => input.setVirtualMove(-1), () => input.setVirtualMove(0));
    makePad(184, y, 76, 62, '▶', PALETTE.concreteTopHex, () => input.setVirtualMove(1), () => input.setVirtualMove(0));
    makePad(DISPLAY.WIDTH - 96, y, 88, 66, 'JUMP', PALETTE.amberHex, () => input.setVirtualJump(true), () => input.setVirtualJump(false));
    makePad(DISPLAY.WIDTH - 196, y, 82, 66, 'ACT', PALETTE.cyanHex, () => input.setVirtualAction(true), () => input.setVirtualAction(false));
    makePad(DISPLAY.WIDTH - 284, y, 74, 56, 'ECHO', PALETTE.thinDeckHex, () => input.triggerVirtualEcho(), () => undefined);
    makePad(DISPLAY.WIDTH - 366, y, 68, 56, 'SW', PALETTE.magentaHex, () => input.triggerVirtualSwitch(), () => undefined);

    this.container = c;
  }

  destroy(): void {
    this.container?.destroy();
  }
}
