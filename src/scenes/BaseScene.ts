import Phaser from 'phaser';
import { DISPLAY } from '../core/Constants';
import { gameEvents } from '../core/EventBus';
import { gameState } from '../core/GameState';
import { logger } from '../utils/Logger';

/**
 * Shared base scene providing responsive fullscreen camera framing,
 * safe listener cleanup, and lifecycle telemetry.
 */
export abstract class BaseScene extends Phaser.Scene {
  private readonly cleanups: Array<() => void> = [];

  protected trackCleanup(fn: () => void): void {
    this.cleanups.push(fn);
  }

  /**
   * Scales and centers the main camera so the logical 1280x720 playfield always
   * fits inside any browser viewport while backgrounds bleed seamlessly edge-to-edge.
   */
  protected bindResponsiveCamera(): void {
    const apply = (width: number, height: number): void => {
      if (width <= 0 || height <= 0) return;
      const zoom = Math.min(width / DISPLAY.WIDTH, height / DISPLAY.HEIGHT);
      this.cameras.main.setZoom(zoom);
      this.cameras.main.centerOn(DISPLAY.WIDTH * 0.5, DISPLAY.HEIGHT * 0.5);
    };

    apply(this.scale.width, this.scale.height);

    const onResize = (gameSize: Phaser.Structs.Size): void => {
      apply(gameSize.width, gameSize.height);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.trackCleanup(() => this.scale.off(Phaser.Scale.Events.RESIZE, onResize));
  }

  protected notifySceneActive(): void {
    const previous = gameState.activeScene;
    gameState.activeScene = this.scene.key;
    gameEvents.emit('scene:changed', { from: previous, to: this.scene.key });
    logger.debug('Scene', `Active: ${this.scene.key}`);
  }

  protected bindLifecycleCleanup(): void {
    const onShutdown = (): void => this.runCleanups();
    const onDestroy = (): void => this.runCleanups();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, onShutdown);
    this.events.once(Phaser.Scenes.Events.DESTROY, onDestroy);
  }

  private runCleanups(): void {
    while (this.cleanups.length > 0) {
      const cleanup = this.cleanups.pop();
      if (cleanup) cleanup();
    }
    this.onBeforeCleanup();
  }

  protected onBeforeCleanup(): void {
    // Subclasses can override for deterministic resource disposal.
  }
}
