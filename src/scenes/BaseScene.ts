import Phaser from 'phaser';
import { gameEvents } from '../core/EventBus';
import { gameState } from '../core/GameState';
import { logger } from '../utils/Logger';

/**
 * Shared base scene providing safe listener cleanup and lifecycle telemetry.
 */
export abstract class BaseScene extends Phaser.Scene {
  private readonly cleanups: Array<() => void> = [];

  protected trackCleanup(fn: () => void): void {
    this.cleanups.push(fn);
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
