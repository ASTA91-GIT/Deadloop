import Phaser from 'phaser';
import { audioManager } from './audio/AudioManager';
import { cloudSync } from './core/CloudSyncController';
import { gameEvents } from './core/EventBus';
import { createPhaserConfig, getRenderDpr } from './core/GameConfig';
import { saveManager } from './core/SaveManager';
import { crazyGames } from './platform/CrazyGamesIntegration';
import { fpsOverlay } from './ui/FpsOverlay';
import { BootScene } from './scenes/BootScene';
import { CharacterStoryScene } from './scenes/CharacterStoryScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { NarrativeEndingScene } from './scenes/NarrativeEndingScene';
import { OptionsHubScene } from './scenes/OptionsHubScene';
import { PauseScene } from './scenes/PauseScene';
import { PhysicsTestScene } from './scenes/PhysicsTestScene';
import { PreloadScene } from './scenes/PreloadScene';
import { UIScene } from './scenes/UIScene';

const ROOT_ELEMENT_ID = 'game-root';

function bootstrap(): Phaser.Game {
  const root = document.getElementById(ROOT_ELEMENT_ID);
  if (!root) {
    throw new Error(`Missing #${ROOT_ELEMENT_ID} mount element in index.html`);
  }

  const config = createPhaserConfig(root, [
    BootScene,
    PreloadScene,
    MenuScene,
    OptionsHubScene,
    CharacterStoryScene,
    NarrativeEndingScene,
    GameScene,
    PhysicsTestScene,
    PauseScene,
    UIScene,
  ]);

  return new Phaser.Game(config);
}

function getNormalizedPath(): string {
  if (typeof window === 'undefined') return '/';
  const clean = window.location.pathname.replace(/\/+$/, '');
  return clean || '/';
}

const currentPath = getNormalizedPath();
const isFeedbackRoute = currentPath === '/feedback';
const isAdminFeedbackRoute = currentPath === '/admin/feedback';
const isCreditsRoute = currentPath === '/credits';

function mountStandaloneFeedbackRoute(): (() => void) | null {
  const host = document.createElement('div');
  host.id = isCreditsRoute ? 'credits-root' : 'feedback-root';
  document.body.appendChild(host);
  let cleanup: (() => void) | null = null;
  if (isFeedbackRoute) {
    void import('./feedback/FeedbackPortal').then(({ mountFeedbackPortal }) => {
      cleanup = mountFeedbackPortal(host);
    });
  } else if (isAdminFeedbackRoute) {
    void import('./feedback/AdminFeedbackDashboard').then(({ mountAdminFeedbackDashboard }) => {
      cleanup = mountAdminFeedbackDashboard(host);
    });
  } else if (isCreditsRoute) {
    void import('./credits/CreditsPage').then(({ mountCreditsPage }) => {
      cleanup = mountCreditsPage(host);
    });
  }
  return () => {
    cleanup?.();
    host.remove();
  };
}

if (isFeedbackRoute || isAdminFeedbackRoute || isCreditsRoute) {
  const dispose = mountStandaloneFeedbackRoute();
  if (import.meta.hot) {
    import.meta.hot.dispose(() => dispose?.());
  }
} else {
  const game = bootstrap();
  audioManager.bindPhaserGame(game);
  const unbindPortalMute = crazyGames.onAudioMuteChange((muted) => {
    audioManager.setPlatformMuted(muted);
  });

  // Keep the WebGL/Canvas buffer locked to Retina HiDPI pixels across resizes, rotations & fullscreen.
  const syncCanvasDpr = (): void => {
    const rootEl = document.getElementById(ROOT_ELEMENT_ID);
    const rect = rootEl?.getBoundingClientRect();
    const cssW = Math.max(1, rect?.width || window.innerWidth);
    const cssH = Math.max(1, rect?.height || window.innerHeight);
    const dpr = getRenderDpr();
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (game.scale.width !== targetW || game.scale.height !== targetH) {
      game.scale.resize(targetW, targetH);
    }
    game.scale.refresh();
  };
  let resizeTimer: number | undefined;
  const onViewportChange = (): void => {
    syncCanvasDpr();
    if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(syncCanvasDpr, 150);
  };
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', onViewportChange);
  document.addEventListener('fullscreenchange', onViewportChange);
  syncCanvasDpr();
  fpsOverlay.setConfig(
    saveManager.current.settings.showFpsCounter,
    saveManager.current.settings.graphicsPreset,
  );
  const unbindGraphics = gameEvents.on('graphics:changed', ({ preset, showFpsCounter }) => {
    syncCanvasDpr();
    fpsOverlay.setConfig(showFpsCounter, preset);
  });

  // Initialize CrazyGames check + Firebase Auth/Cloud Sync non-blockingly (guest play stays instant).
  void cloudSync.init();

  // Ensure clean Vite HMR reloads without duplicate canvases.
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('orientationchange', onViewportChange);
      document.removeEventListener('fullscreenchange', onViewportChange);
      if (resizeTimer !== undefined) window.clearTimeout(resizeTimer);
      unbindGraphics();
      fpsOverlay.destroy();
      unbindPortalMute();
      audioManager.dispose();
      game.destroy(true);
    });
  }
}
