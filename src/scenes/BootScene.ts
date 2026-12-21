import { BaseScene } from './BaseScene';
import { gameEvents } from '../core/EventBus';
import { DISPLAY, GAME_TITLE, GAME_VERSION, PALETTE } from '../core/GameConfig';
import { SceneKeys } from '../core/SceneKeys';
import { logger } from '../utils/Logger';

let windowListenersBound = false;

function bindGlobalWindowEvents(): void {
  if (windowListenersBound) return;
  windowListenersBound = true;

  window.addEventListener('blur', () => {
    gameEvents.emit('window:blur');
  });

  window.addEventListener('focus', () => {
    gameEvents.emit('window:focus');
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      gameEvents.emit('window:blur');
    } else {
      gameEvents.emit('window:focus');
    }
  });
}

export class BootScene extends BaseScene {
  constructor() {
    super(SceneKeys.BOOT);
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.notifySceneActive();

    this.cameras.main.setBackgroundColor(PALETTE.bgVoidHex);
    bindGlobalWindowEvents();

    logger.info('Boot', `${GAME_TITLE} v${GAME_VERSION} initialized (${DISPLAY.WIDTH}x${DISPLAY.HEIGHT})`);
    gameEvents.emit('app:ready');

    this.scene.start(SceneKeys.PRELOAD);
  }
}
