import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import {
  DISPLAY,
  FONT_FAMILY,
  GAME_BUILD_LABEL,
  GAME_TAGLINE,
  GAME_TITLE,
  GAME_VERSION,
  PALETTE,
} from '../core/GameConfig';
import { resetTransientGameState } from '../core/GameState';
import { SceneKeys } from '../core/SceneKeys';
import { IndustrialButton } from '../ui/IndustrialButton';

const UPCOMING_MENU_ITEMS = [
  'CONTINUE',
  'SELECT WORLD',
  'CHARACTERS',
  'PROFILE',
  'ACHIEVEMENTS',
  'STATISTICS',
  'SETTINGS',
  'CREDITS',
] as const;

export class MenuScene extends BaseScene {
  private scanline?: Phaser.GameObjects.Rectangle;
  private pulseRing?: Phaser.GameObjects.Graphics;
  private elapsedSec = 0;

  constructor() {
    super(SceneKeys.MENU);
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.notifySceneActive();
    resetTransientGameState();

    this.elapsedSec = 0;
    this.cameras.main.setBackgroundColor(PALETTE.bgVoidHex);

    this.drawBackdrop();
    this.buildHeader();
    this.buildActions();
    this.buildFooter();

    const kb = this.input.keyboard;
    if (kb) {
      const startGame = (): void => this.enterGame();
      const enter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
      const space = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      enter.once('down', startGame);
      space.once('down', startGame);
    }

    this.cameras.main.fadeIn(220, 8, 11, 16);
  }

  override update(_time: number, delta: number): void {
    this.elapsedSec += Math.min(delta, 50) / 1000;

    if (this.scanline) {
      this.scanline.y = ((this.elapsedSec * 48) % (DISPLAY.HEIGHT + 40)) - 20;
    }

    if (this.pulseRing) {
      const cx = DISPLAY.WIDTH / 2;
      const cy = 228;
      const t = (Math.sin(this.elapsedSec * 1.8) + 1) * 0.5;
      this.pulseRing.clear();
      this.pulseRing.lineStyle(1, PALETTE.cyanHex, 0.14 + t * 0.16);
      this.pulseRing.strokeCircle(cx - 210, cy, 4 + t * 3);
      this.pulseRing.lineStyle(1, PALETTE.magentaHex, 0.14 + (1 - t) * 0.16);
      this.pulseRing.strokeCircle(cx + 210, cy, 4 + (1 - t) * 3);
    }
  }

  private drawBackdrop(): void {
    const g = this.add.graphics();

    // Subtle blueprint grid.
    g.lineStyle(1, PALETTE.gridLineHex, 0.55);
    const step = 64;
    for (let x = step; x < DISPLAY.WIDTH; x += step) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, DISPLAY.HEIGHT);
      g.strokePath();
    }
    for (let y = step; y < DISPLAY.HEIGHT; y += step) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(DISPLAY.WIDTH, y);
      g.strokePath();
    }

    // Industrial structural diagonals & corner brackets.
    g.lineStyle(1, PALETTE.edgeHex, 0.55);
    g.strokeRect(36, 36, DISPLAY.WIDTH - 72, DISPLAY.HEIGHT - 72);

    g.lineStyle(2, PALETTE.cyanHex, 0.75);
    g.beginPath();
    g.moveTo(36, 84);
    g.lineTo(36, 36);
    g.lineTo(84, 36);
    g.strokePath();

    g.lineStyle(2, PALETTE.magentaHex, 0.75);
    g.beginPath();
    g.moveTo(DISPLAY.WIDTH - 84, DISPLAY.HEIGHT - 36);
    g.lineTo(DISPLAY.WIDTH - 36, DISPLAY.HEIGHT - 36);
    g.lineTo(DISPLAY.WIDTH - 36, DISPLAY.HEIGHT - 84);
    g.strokePath();

    this.scanline = this.add
      .rectangle(DISPLAY.WIDTH / 2, 0, DISPLAY.WIDTH - 72, 2, PALETTE.cyanHex, 0.08)
      .setOrigin(0.5);

    this.pulseRing = this.add.graphics();
  }

  private buildHeader(): void {
    const cx = DISPLAY.WIDTH / 2;

    this.add
      .text(cx, 132, `SYSTEM ONLINE // ${GAME_BUILD_LABEL}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.textMuted,
        letterSpacing: 4,
      })
      .setOrigin(0.5);

    // Subtle dual-color chromatic edge behind the wordmark.
    this.add
      .text(cx - 3, 212, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '78px',
        fontStyle: 'bold',
        color: PALETTE.cyan,
        letterSpacing: 14,
      })
      .setOrigin(0.5)
      .setAlpha(0.22);

    this.add
      .text(cx + 3, 212, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '78px',
        fontStyle: 'bold',
        color: PALETTE.magenta,
        letterSpacing: 14,
      })
      .setOrigin(0.5)
      .setAlpha(0.22);

    this.add
      .text(cx, 212, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '78px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 14,
      })
      .setOrigin(0.5);

    // Split divider rule.
    const rule = this.add.graphics();
    rule.fillStyle(PALETTE.cyanHex, 0.9);
    rule.fillRect(cx - 190, 266, 190, 2);
    rule.fillStyle(PALETTE.magentaHex, 0.9);
    rule.fillRect(cx, 266, 190, 2);

    this.add
      .text(cx, 294, GAME_TAGLINE, {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        color: PALETTE.textSecondary,
        letterSpacing: 1,
      })
      .setOrigin(0.5);
  }

  private buildActions(): void {
    const cx = DISPLAY.WIDTH / 2;

    const playBtn = new IndustrialButton(this, {
      x: cx,
      y: 378,
      width: 280,
      height: 54,
      label: 'PLAY',
      accentHex: PALETTE.cyanHex,
      onClick: () => this.enterGame(),
    });
    this.add.existing(playBtn);

    // Upcoming menu destinations rendered honestly as disabled slots.
    const gridStartY = 472;
    const cols = 4;
    const cellW = 196;
    const cellH = 42;
    const startX = cx - ((cols - 1) * cellW) / 2;

    UPCOMING_MENU_ITEMS.forEach((label, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = startX + col * cellW;
      const y = gridStartY + row * cellH;

      this.add
        .rectangle(x, y, 180, 30, PALETTE.deepSteelHex, 0.65)
        .setStrokeStyle(1, PALETTE.edgeHex, 0.45);

      this.add
        .text(x, y, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          color: PALETTE.textMuted,
          letterSpacing: 2,
        })
        .setOrigin(0.5)
        .setAlpha(0.65);
    });

    this.add
      .text(cx, 558, 'Secondary menu screens are scheduled in Milestones 7–8 (not yet implemented).', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.textMuted,
      })
      .setOrigin(0.5);
  }

  private buildFooter(): void {
    this.add
      .text(56, DISPLAY.HEIGHT - 56, `BUILD v${GAME_VERSION}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.textMuted,
        letterSpacing: 2,
      })
      .setOrigin(0, 0.5);

    this.add
      .text(DISPLAY.WIDTH - 56, DISPLAY.HEIGHT - 56, 'PRESS ENTER OR CLICK PLAY', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.textSecondary,
        letterSpacing: 2,
      })
      .setOrigin(1, 0.5);
  }

  private enterGame(): void {
    this.scene.start(SceneKeys.PHYSICS_TEST);
  }

  protected override onBeforeCleanup(): void {
    this.scanline = undefined;
    this.pulseRing = undefined;
  }
}
