import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import {
  DISPLAY,
  FONT_FAMILY,
  GAME_BUILD_LABEL,
  GAME_TITLE,
  PALETTE,
} from '../core/GameConfig';
import { SceneKeys } from '../core/SceneKeys';

/**
 * Manifest-driven asset loader.
 * Currently establishes the loading pipeline and visual identity;
 * sprite sheets, audio, and Tiled JSON maps register here in later milestones.
 */
export class PreloadScene extends BaseScene {
  private progressBar?: Phaser.GameObjects.Graphics;
  private statusText?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKeys.PRELOAD);
  }

  preload(): void {
    this.bindLifecycleCleanup();
    this.notifySceneActive();

    this.cameras.main.setBackgroundColor(PALETTE.bgVoidHex);
    this.buildLoadingVisuals();

    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => {
      this.drawProgress(value);
    });

    this.load.on(Phaser.Loader.Events.COMPLETE, () => {
      this.drawProgress(1);
    });

    // Register milestone assets here as they are produced.
    this.drawProgress(1);
  }

  create(): void {
    // Brief intentional hold so boot transition reads cleanly without feeling sluggish.
    this.time.delayedCall(220, () => {
      this.scene.start(SceneKeys.MENU);
    });
  }

  private buildLoadingVisuals(): void {
    const cx = DISPLAY.WIDTH / 2;
    const cy = DISPLAY.HEIGHT / 2;

    const frame = this.add.graphics();
    frame.lineStyle(1, PALETTE.edgeHex, 0.55);
    frame.strokeRect(48, 48, DISPLAY.WIDTH - 96, DISPLAY.HEIGHT - 96);

    this.add
      .text(cx, cy - 52, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '42px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 12,
      })
      .setOrigin(0.5);

    this.statusText = this.add
      .text(cx, cy + 44, `INITIALIZING // ${GAME_BUILD_LABEL}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: PALETTE.textMuted,
        letterSpacing: 3,
      })
      .setOrigin(0.5);

    this.progressBar = this.add.graphics();
  }

  private drawProgress(progress: number): void {
    const clamped = Math.max(0, Math.min(1, progress));
    if (this.statusText) {
      this.statusText.setText(
        clamped >= 1
          ? `READY // ${GAME_BUILD_LABEL}`
          : `LOADING // ${Math.round(clamped * 100)}%`,
      );
    }

    if (!this.progressBar) return;
    const width = 360;
    const height = 4;
    const x = DISPLAY.WIDTH / 2 - width / 2;
    const y = DISPLAY.HEIGHT / 2 + 12;

    this.progressBar.clear();
    this.progressBar.fillStyle(PALETTE.structureHex, 1);
    this.progressBar.fillRect(x, y, width, height);

    const fillW = width * clamped;
    const half = fillW / 2;
    if (fillW > 0) {
      this.progressBar.fillStyle(PALETTE.cyanHex, 1);
      this.progressBar.fillRect(x, y, half, height);
      this.progressBar.fillStyle(PALETTE.magentaHex, 1);
      this.progressBar.fillRect(x + half, y, fillW - half, height);
    }
  }

  protected override onBeforeCleanup(): void {
    this.statusText = undefined;
    this.progressBar = undefined;
  }
}
