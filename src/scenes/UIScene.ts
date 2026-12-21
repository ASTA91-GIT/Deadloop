import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { gameEvents } from '../core/EventBus';
import {
  DISPLAY,
  FONT_FAMILY,
  GAME_BUILD_LABEL,
  GAME_TITLE,
  PALETTE,
  SIMULATION,
} from '../core/GameConfig';
import { gameState } from '../core/GameState';
import { SceneKeys } from '../core/SceneKeys';
import { isTouchDevice } from '../ui/TouchControls';

/**
 * Parallel HUD overlay scene.
 * Decoupled from simulation logic via EventBus telemetry updates.
 */
export class UIScene extends BaseScene {
  private telemetryText?: Phaser.GameObjects.Text;
  private statusBadge?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKeys.UI);
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();

    const touch = isTouchDevice();

    if (!touch) {
      this.add
        .text(28, 22, `${GAME_TITLE}  //  ${GAME_BUILD_LABEL}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: PALETTE.textSecondary,
          letterSpacing: 3,
        })
        .setOrigin(0, 0.5);

      this.add
        .text(DISPLAY.WIDTH - 28, 22, 'ESC / P: PAUSE   ·   R: RESET   ·   F3: TELEMETRY', {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          color: PALETTE.textMuted,
          letterSpacing: 1,
        })
        .setOrigin(1, 0.5);

      this.statusBadge = this.add
        .text(DISPLAY.WIDTH - 28, DISPLAY.HEIGHT - 28, 'SIM ACTIVE', {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: PALETTE.success,
          letterSpacing: 2,
        })
        .setOrigin(1, 0.5);
    }

    this.telemetryText = this.add
      .text(28, DISPLAY.HEIGHT - 28, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.textSecondary,
        letterSpacing: 1,
      })
      .setOrigin(0, 0.5)
      .setVisible(gameState.debugOverlay);

    this.trackCleanup(
      gameEvents.on('sim:stats', (stats) => {
        if (this.telemetryText) {
          this.telemetryText.setVisible(stats.debugVisible);
          if (stats.debugVisible) {
            this.telemetryText.setText(
              `FPS ${stats.fps.toFixed(1)}  |  TICK ${stats.tick}  |  DT ${SIMULATION.FIXED_DT_MS.toFixed(2)}ms  |  ALPHA ${stats.alpha.toFixed(2)}`,
            );
          }
        }
        if (this.statusBadge) {
          this.statusBadge.setText(stats.paused ? 'SIM PAUSED' : 'SIM ACTIVE');
          this.statusBadge.setColor(stats.paused ? PALETTE.amber : PALETTE.success);
        }
      }),
    );

    this.trackCleanup(
      gameEvents.on('game:debug-toggled', ({ enabled }) => {
        this.telemetryText?.setVisible(enabled);
      }),
    );
  }

  protected override onBeforeCleanup(): void {
    this.telemetryText = undefined;
    this.statusBadge = undefined;
  }
}
