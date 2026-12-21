import Phaser from 'phaser';
import { ROSTER_SKINS } from '../characters/RosterCatalog';
import { BaseScene } from './BaseScene';
import {
  DISPLAY,
  FONT_FAMILY,
  GAME_BUILD_LABEL,
  GAME_TITLE,
  PALETTE,
} from '../core/GameConfig';
import { SceneKeys } from '../core/SceneKeys';
import { drawSunburstBackdrop } from '../ui/SunburstBackdrop';

export class PreloadScene extends BaseScene {
  private progressBar?: Phaser.GameObjects.Graphics;
  private statusText?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKeys.PRELOAD);
  }

  preload(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();

    this.cameras.main.setBackgroundColor(PALETTE.bgVoidHex);
    drawSunburstBackdrop(this, { showSkyline: false, sunX: DISPLAY.WIDTH / 2, sunY: DISPLAY.HEIGHT / 2 + 40, sunRadius: 130 });
    this.buildLoadingVisuals();

    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => {
      this.drawProgress(value);
    });

    this.load.on(Phaser.Loader.Events.COMPLETE, () => {
      this.drawProgress(1);
    });

    this.load.image('hero-cyber', './assets/characters/hero-cyber.png');
    this.load.image('hero-cyber-nova', './assets/characters/hero-cyber-nova.png');
    this.load.spritesheet('hero-cyber-sheet', './assets/characters/hero-cyber-sheet.png', {
      frameWidth: 80,
      frameHeight: 92,
    });
    this.load.spritesheet('hero-cyber-nova-sheet', './assets/characters/hero-cyber-nova-sheet.png', {
      frameWidth: 80,
      frameHeight: 92,
    });

    for (const skin of ROSTER_SKINS) {
      this.load.image(skin.textureKey, skin.path);
    }
  }

  create(): void {
    this.time.delayedCall(220, () => {
      this.scene.start(SceneKeys.MENU);
    });
  }

  private buildLoadingVisuals(): void {
    const cx = DISPLAY.WIDTH / 2;
    const cy = DISPLAY.HEIGHT / 2;

    this.add
      .text(cx + 4, cy - 48, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '48px',
        fontStyle: 'bold',
        color: '#160f24',
        letterSpacing: 12,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, cy - 52, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '48px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 12,
      })
      .setOrigin(0.5);

    this.statusText = this.add
      .text(cx, cy + 44, `INITIALIZING // ${GAME_BUILD_LABEL}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: PALETTE.textSecondary,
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
    const height = 10;
    const x = DISPLAY.WIDTH / 2 - width / 2;
    const y = DISPLAY.HEIGHT / 2 + 12;

    this.progressBar.clear();
    this.progressBar.fillStyle(PALETTE.concreteShadowHex, 0.9);
    this.progressBar.fillRoundedRect(x - 2, y - 2, width + 4, height + 4, 5);

    const fillW = width * clamped;
    if (fillW > 0) {
      const seg = fillW / 3;
      this.progressBar.fillStyle(PALETTE.cyanHex, 1);
      this.progressBar.fillRect(x, y, seg, height);
      this.progressBar.fillStyle(PALETTE.amberHex, 1);
      this.progressBar.fillRect(x + seg, y, seg, height);
      this.progressBar.fillStyle(PALETTE.magentaHex, 1);
      this.progressBar.fillRect(x + seg * 2, y, fillW - seg * 2, height);
    }
  }

  protected override onBeforeCleanup(): void {
    this.statusText = undefined;
    this.progressBar = undefined;
  }
}
