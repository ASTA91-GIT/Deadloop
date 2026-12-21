import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { DISPLAY, FONT_FAMILY, PALETTE } from '../core/GameConfig';
import { gameState } from '../core/GameState';
import { playerDataManager } from '../core/PlayerDataManager';
import { PauseSceneInitData, SceneKey, SceneKeys } from '../core/SceneKeys';
import { IndustrialButton } from '../ui/IndustrialButton';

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

    this.add
      .rectangle(cx, cy, DISPLAY.WIDTH + 2600, DISPLAY.HEIGHT + 1600, PALETTE.concreteShadowHex, 0.68)
      .setInteractive();

    this.add
      .rectangle(cx + 6, cy + 7, 384, 326, PALETTE.concreteShadowHex, 0.85);

    this.add
      .rectangle(cx, cy, 380, 322, PALETTE.deepSteelHex, 0.98)
      .setStrokeStyle(2, PALETTE.concreteTopHex, 0.85);

    this.add
      .text(cx, cy - 116, 'PAUSED', {
        fontFamily: FONT_FAMILY,
        fontSize: '30px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 10,
      })
      .setOrigin(0.5);

    const rule = this.add.graphics();
    rule.fillStyle(PALETTE.cyanHex, 1);
    rule.fillRect(cx - 84, cy - 82, 56, 4);
    rule.fillStyle(PALETTE.amberHex, 1);
    rule.fillRect(cx - 28, cy - 82, 56, 4);
    rule.fillStyle(PALETTE.magentaHex, 1);
    rule.fillRect(cx + 28, cy - 82, 56, 4);

    this.add.existing(
      new IndustrialButton(this, {
        x: cx,
        y: cy - 22,
        width: 240,
        height: 44,
        label: 'RESUME',
        accentHex: PALETTE.thinDeckHex,
        onClick: () => this.resumeParent(),
      }),
    );

    this.add.existing(
      new IndustrialButton(this, {
        x: cx,
        y: cy + 38,
        width: 240,
        height: 44,
        label: 'RESTART',
        accentHex: PALETTE.amberHex,
        onClick: () => this.restartParent(),
      }),
    );

    this.add.existing(
      new IndustrialButton(this, {
        x: cx,
        y: cy + 98,
        width: 240,
        height: 44,
        label: 'RETURN TO MENU',
        accentHex: PALETTE.wallGripHex,
        onClick: () => this.returnToMenu(),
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
    this.scene.stop();
    this.scene.resume(this.parentSceneKey);
  }

  private restartParent(): void {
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

  private returnToMenu(): void {
    this.scene.stop();
    this.scene.stop(SceneKeys.UI);
    this.scene.stop(this.parentSceneKey);
    this.scene.start(SceneKeys.MENU);
  }
}
