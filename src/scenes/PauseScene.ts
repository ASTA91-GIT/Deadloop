import Phaser from 'phaser';
import { musicEngine } from '../audio/MusicEngine';
import { BaseScene } from './BaseScene';
import { DISPLAY, FONT_FAMILY, PALETTE } from '../core/GameConfig';
import { gameState } from '../core/GameState';
import { getGraphicsProfile, nextGraphicsPreset } from '../core/GraphicsSettings';
import { playerDataManager } from '../core/PlayerDataManager';
import { saveManager } from '../core/SaveManager';
import { PauseSceneInitData, SceneKey, SceneKeys } from '../core/SceneKeys';
import { IndustrialButton } from '../ui/IndustrialButton';
import { isTouchDevice } from '../ui/TouchControls';

export class PauseScene extends BaseScene {
  private parentSceneKey: SceneKey = SceneKeys.GAME;

  constructor() {
    super(SceneKeys.PAUSE);
  }

  init(data?: PauseSceneInitData): void {
    this.parentSceneKey = data?.parentSceneKey ?? SceneKeys.GAME;
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();

    const cx = DISPLAY.WIDTH / 2;
    const cy = DISPLAY.HEIGHT / 2;
    const touch = isTouchDevice();
    const cardW = touch ? 464 : 400;
    const cardH = touch ? 454 : 382;
    const btnW = touch ? 336 : 256;
    const btnH = touch ? 56 : 42;
    const btnGap = touch ? 68 : 54;
    const btnFont = touch ? '16px' : '13px';

    this.add
      .rectangle(cx, cy, DISPLAY.WIDTH + 2600, DISPLAY.HEIGHT + 1600, PALETTE.concreteShadowHex, 0.68)
      .setInteractive();

    this.add
      .rectangle(cx + 6, cy + 7, cardW + 4, cardH + 4, PALETTE.concreteShadowHex, 0.85);

    this.add
      .rectangle(cx, cy, cardW, cardH, PALETTE.deepSteelHex, 0.98)
      .setStrokeStyle(2, PALETTE.concreteTopHex, 0.85);

    this.add
      .text(cx, cy - (touch ? 182 : 148), 'PAUSED', {
        fontFamily: FONT_FAMILY,
        fontSize: touch ? '34px' : '30px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 10,
      })
      .setOrigin(0.5);

    const rule = this.add.graphics();
    const ruleY = cy - (touch ? 142 : 114);
    rule.fillStyle(PALETTE.cyanHex, 1);
    rule.fillRect(cx - 84, ruleY, 56, 4);
    rule.fillStyle(PALETTE.amberHex, 1);
    rule.fillRect(cx - 28, ruleY, 56, 4);
    rule.fillStyle(PALETTE.magentaHex, 1);
    rule.fillRect(cx + 28, ruleY, 56, 4);

    const firstBtnY = cy - (touch ? 82 : 58);
    this.add.existing(
      new IndustrialButton(this, {
        x: cx,
        y: firstBtnY,
        width: btnW,
        height: btnH,
        label: 'RESUME',
        fontSize: btnFont,
        accentHex: PALETTE.thinDeckHex,
        onClick: () => this.resumeParent(),
      }),
    );

    this.add.existing(
      new IndustrialButton(this, {
        x: cx,
        y: firstBtnY + btnGap,
        width: btnW,
        height: btnH,
        label: 'RESTART',
        fontSize: btnFont,
        accentHex: PALETTE.amberHex,
        onClick: () => this.restartParent(),
      }),
    );

    this.add.existing(
      new IndustrialButton(this, {
        x: cx,
        y: firstBtnY + btnGap * 2,
        width: btnW,
        height: btnH,
        label: 'SELECT WORLD',
        fontSize: btnFont,
        accentHex: PALETTE.wallGripHex,
        onClick: () => this.returnToWorldSelect(),
      }),
    );

    // Live graphics preset & FPS counter controls (zero restart required).
    const activePreset = saveManager.current.settings.graphicsPreset;
    const gfxY = firstBtnY + btnGap * 3 + (touch ? 14 : 10);
    const gfxW = Math.round(btnW * 0.62);
    const fpsW = Math.round(btnW * 0.34);
    const gapX = btnW - gfxW - fpsW;

    this.add.existing(
      new IndustrialButton(this, {
        x: cx - btnW * 0.5 + gfxW * 0.5,
        y: gfxY,
        width: gfxW,
        height: touch ? 48 : 36,
        label: `GFX: ${getGraphicsProfile(activePreset).label}`,
        fontSize: touch ? '12px' : '11px',
        accentHex: 0xf58835,
        onClick: () => {
          saveManager.setGraphicsPreset(nextGraphicsPreset(saveManager.current.settings.graphicsPreset));
          this.scene.restart({ parentSceneKey: this.parentSceneKey });
        },
      }),
    );

    this.add.existing(
      new IndustrialButton(this, {
        x: cx - btnW * 0.5 + gfxW + gapX + fpsW * 0.5,
        y: gfxY,
        width: fpsW,
        height: touch ? 48 : 36,
        label: saveManager.current.settings.showFpsCounter ? 'FPS: ON' : 'FPS: OFF',
        fontSize: touch ? '12px' : '11px',
        accentHex: saveManager.current.settings.showFpsCounter ? PALETTE.thinDeckHex : PALETTE.edgeHex,
        onClick: () => {
          saveManager.setShowFpsCounter(!saveManager.current.settings.showFpsCounter);
          this.scene.restart({ parentSceneKey: this.parentSceneKey });
        },
      }),
    );

    const kb = this.input.keyboard;
    if (kb) {
      const esc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      const pKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.P);
      const onResume = (): void => this.resumeParent();
      esc.once('down', onResume);
      pKey.once('down', onResume);
      this.trackCleanup(() => {
        esc.off('down', onResume);
        pKey.off('down', onResume);
      });
    }
  }

  private resumeParent(): void {
    musicEngine.setPaused(false, 'user');
    this.scene.stop();
    this.scene.resume(this.parentSceneKey);
  }

  private restartParent(): void {
    musicEngine.setPaused(false, 'user');
    this.scene.stop();
    this.scene.stop(SceneKeys.UI);
    if (this.parentSceneKey === SceneKeys.PHYSICS_TEST) {
      this.scene.start(this.parentSceneKey, {
        worldId: gameState.activeWorldId,
        levelIndex: playerDataManager.current.lastLevelIndex,
      });
    } else {
      this.scene.start(this.parentSceneKey);
    }
  }

  private returnToWorldSelect(): void {
    musicEngine.setPaused(false, 'user');
    this.scene.stop();
    this.scene.stop(SceneKeys.UI);
    this.scene.stop(this.parentSceneKey);
    this.scene.start(SceneKeys.OPTIONS_HUB, { tab: 'worlds' });
  }
}
