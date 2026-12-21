import Phaser from 'phaser';
import { FONT_FAMILY, PALETTE } from '../core/GameConfig';

export interface IndustrialButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  accentHex: number;
  fontSize?: string;
  letterSpacing?: number;
  onClick: () => void;
}

/**
 * Bold arcade-print button component matching the Sunburst Industrial visual identity.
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
        fontSize: options.fontSize ?? '15px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: options.letterSpacing ?? 4,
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
    const pressOffset = this.pressed ? 3 : 0;

    this.bg.clear();

    // Chunky hard drop shadow (print / arcade pop feel).
    if (!this.pressed) {
      this.bg.fillStyle(PALETTE.concreteShadowHex, 0.9);
      this.bg.fillRoundedRect(-hw + 4, -hh + 5, w, h, 6);
    }

    // Main button plate.
    const fillHex = this.hovered ? this.accentHex : PALETTE.structureHex;
    const borderHex = this.hovered ? PALETTE.concreteTopHex : this.accentHex;

    this.bg.fillStyle(fillHex, 1);
    this.bg.fillRoundedRect(-hw, -hh + pressOffset, w, h, 6);

    // Subtle top glossy highlight stripe.
    this.bg.fillStyle(0xffffff, this.hovered ? 0.25 : 0.08);
    this.bg.fillRoundedRect(-hw + 4, -hh + 3 + pressOffset, w - 8, 6, 3);

    // Crisp colored accent stripe along left edge.
    if (!this.hovered) {
      this.bg.fillStyle(this.accentHex, 1);
      this.bg.fillRoundedRect(-hw, -hh + pressOffset, 8, h, { tl: 6, bl: 6, tr: 0, br: 0 });
    }

    // Outer ink border.
    this.bg.lineStyle(2, borderHex, 1);
    this.bg.strokeRoundedRect(-hw, -hh + pressOffset, w, h, 6);

    this.textObj.y = pressOffset;
    this.textObj.setColor(this.hovered ? '#181126' : PALETTE.textPrimary);
  }
}
