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
  fontFamily?: string;
  letterSpacing?: number;
  resolution?: number;
  selected?: boolean;
  onClick: () => void;
  onPointerDown?: (pointer: Phaser.Input.Pointer) => void;
  onPointerUp?: (pointer: Phaser.Input.Pointer) => void;
}

/**
 * Sleek tactical flat selector button matching the DEADLOOP: THE LAST RESET
 * title screen menu bar — sharp dark-plum plate, hairline steel frame,
 * crisp left accent rail, and right bracket cap (zero bulky rounded shadows).
 */
export class IndustrialButton extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly textObj: Phaser.GameObjects.Text;
  private readonly btnWidth: number;
  private readonly btnHeight: number;
  private readonly accentHex: number;
  private readonly selected: boolean;
  private hovered = false;
  private pressed = false;

  constructor(scene: Phaser.Scene, options: IndustrialButtonOptions) {
    super(scene, options.x, options.y);

    this.btnWidth = options.width;
    this.btnHeight = options.height;
    this.accentHex = options.accentHex;
    this.selected = Boolean(options.selected);

    this.bg = scene.add.graphics();
    this.textObj = scene.add
      .text(0, 0, options.label, {
        fontFamily: options.fontFamily ?? FONT_FAMILY,
        fontSize: options.fontSize ?? '14px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: options.letterSpacing ?? 2.5,
        ...(options.resolution !== undefined ? { resolution: options.resolution } : {}),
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
      // Only clear visual hover here; keep `pressed` intact so tiny mouse/touch jitter
      // never silently swallows clicks before `pointerup` or `pointerupoutside`.
      this.hovered = false;
      this.drawState();
    });
    this.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.pressed = true;
      this.drawState();
      options.onPointerDown?.(pointer);
    });
    this.on('pointerupoutside', () => {
      this.pressed = false;
      this.drawState();
    });
    this.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const wasPressed = this.pressed;
      this.pressed = false;
      this.drawState();
      options.onPointerUp?.(pointer);
      if (wasPressed) {
        options.onClick();
      }
    });
  }

  getHitboxInfo(): { width: number; height: number; enabled: boolean; hasHitArea: boolean } {
    return {
      width: this.btnWidth,
      height: this.btnHeight,
      enabled: Boolean(this.input?.enabled),
      hasHitArea: Boolean(this.input?.hitArea),
    };
  }

  private drawState(): void {
    const w = this.btnWidth;
    const h = this.btnHeight;
    const hw = w / 2;
    const hh = h / 2;
    const pressOffset = this.pressed ? 1 : 0;
    const lit = this.hovered || this.selected;

    this.bg.clear();

    // Subtle crisp dark drop line.
    this.bg.fillStyle(0x120a18, 0.85);
    this.bg.fillRect(-hw + 2, -hh + 2, w, h);

    // Flat obsidian-plum plate (matches title screen CONTINUE bar).
    const fillHex = this.hovered ? 0x453252 : this.selected ? 0x3b2b45 : 0x24172b;
    this.bg.fillStyle(fillHex, this.selected ? 0.98 : 0.92);
    this.bg.fillRect(-hw, -hh + pressOffset, w, h);

    // Faint warm top sheen on active/hovered states.
    if (lit) {
      this.bg.fillStyle(this.accentHex, this.hovered ? 0.14 : 0.08);
      this.bg.fillRect(-hw, -hh + pressOffset, w, h);
    }

    // Left vertical tactical accent rail (matches title screen gold bar).
    this.bg.fillStyle(this.accentHex, lit ? 1 : 0.72);
    this.bg.fillRect(-hw, -hh + pressOffset, lit ? 5 : 3, h);

    // Right mini bracket cap.
    this.bg.fillStyle(lit ? this.accentHex : 0x6f5e78, lit ? 0.9 : 0.55);
    this.bg.fillRect(hw - 2, -hh + 6 + pressOffset, 2, Math.max(4, h - 12));

    // Hairline steel border.
    this.bg.lineStyle(lit ? 1.5 : 1, lit ? this.accentHex : 0x5c4c68, lit ? 0.95 : 0.7);
    this.bg.strokeRect(-hw, -hh + pressOffset, w, h);

    // Subtle crisp corner ticks when hovered/selected.
    if (lit) {
      this.bg.fillStyle(0xffd166, 0.95);
      this.bg.fillRect(-hw, -hh + pressOffset, 9, 2);
      this.bg.fillRect(-hw, hh - 2 + pressOffset, 9, 2);
    }

    this.textObj.y = pressOffset;
    this.textObj.setColor(this.hovered ? '#ffd166' : this.selected ? '#fff6e9' : '#e6d8e8');
  }
}
