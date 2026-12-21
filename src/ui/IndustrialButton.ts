import Phaser from 'phaser';
import { FONT_FAMILY, PALETTE } from '../core/GameConfig';

export interface IndustrialButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  accentHex: number;
  onClick: () => void;
}

/**
 * Reusable geometric button component matching DEADLOOP's industrial UI direction.
 */
export class IndustrialButton extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly textObj: Phaser.GameObjects.Text;
  private readonly btnWidth: number;
  private readonly btnHeight: number;
  private readonly accentHex: number;
  private hovered = false;
  private pressed = false;

  constructor(scene: Phaser.Scene, options: IndustrialButtonOptions) {
    super(scene, options.x, options.y);

    this.btnWidth = options.width;
    this.btnHeight = options.height;
    this.accentHex = options.accentHex;

    this.bg = scene.add.graphics();
    this.textObj = scene.add
      .text(0, 0, options.label, {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 4,
      })
      .setOrigin(0.5);

    this.add([this.bg, this.textObj]);
    this.setSize(this.btnWidth, this.btnHeight);
    this.setInteractive({ useHandCursor: true });

    this.drawState();

    this.on('pointerover', () => {
      this.hovered = true;
      this.drawState();
    });
    this.on('pointerout', () => {
      this.hovered = false;
      this.pressed = false;
      this.drawState();
    });
    this.on('pointerdown', () => {
      this.pressed = true;
      this.drawState();
    });
    this.on('pointerup', () => {
      const wasPressed = this.pressed;
      this.pressed = false;
      this.drawState();
      if (wasPressed) {
        options.onClick();
      }
    });
  }

  private drawState(): void {
    const w = this.btnWidth;
    const h = this.btnHeight;
    const hw = w / 2;
    const hh = h / 2;

    this.bg.clear();
    const fillHex = this.pressed
      ? PALETTE.structureHex
      : this.hovered
        ? 0x162130
        : PALETTE.deepSteelHex;
    const strokeHex = this.hovered || this.pressed ? this.accentHex : PALETTE.edgeHex;

    this.bg.fillStyle(fillHex, 0.96);
    this.bg.fillRect(-hw, -hh, w, h);

    this.bg.lineStyle(1, strokeHex, this.hovered ? 1 : 0.85);
    this.bg.strokeRect(-hw, -hh, w, h);

    // Accent bar on left edge for visual crispness.
    this.bg.fillStyle(this.accentHex, this.hovered || this.pressed ? 1 : 0.7);
    this.bg.fillRect(-hw, -hh, 4, h);

    this.textObj.setColor(this.hovered ? '#ffffff' : PALETTE.textPrimary);
    this.setScale(this.pressed ? 0.985 : 1);
  }
}
