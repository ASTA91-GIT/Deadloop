import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { DISPLAY, FONT_FAMILY, PALETTE } from '../core/GameConfig';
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

    const cx = DISPLAY.WIDTH / 2;
    const cy = DISPLAY.HEIGHT / 2;

    this.add
      .rectangle(cx, cy, DISPLAY.WIDTH, DISPLAY.HEIGHT, PALETTE.bgVoidHex, 0.72)
      .setInteractive();

    this.add
      .rectangle(cx, cy, 380, 320, PALETTE.deepSteelHex, 0.96)
      .setStrokeStyle(1, PALETTE.edgeHex, 0.95);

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
    rule.fillStyle(PALETTE.cyanHex, 0.85);
    rule.fillRect(cx - 80, cy - 82, 80, 2);
    rule.fillStyle(PALETTE.magentaHex, 0.85);
    rule.fillRect(cx, cy - 82, 80, 2);

    this.add.existing(
      new IndustrialButton(this, {
        x: cx,
        y: cy - 22,
        width: 240,
        height: 44,
        label: 'RESUME',
        accentHex: PALETTE.cyanHex,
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
        accentHex: PALETTE.magentaHex,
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
    this.scene.start(this.parentSceneKey);
  }

  private returnToMenu(): void {
    this.scene.stop();
    this.scene.stop(SceneKeys.UI);
    this.scene.stop(this.parentSceneKey);
    this.scene.start(SceneKeys.MENU);
  }
}
