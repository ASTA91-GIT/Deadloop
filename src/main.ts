import Phaser from 'phaser';
import { createPhaserConfig } from './core/GameConfig';
import { crazyGames } from './platform/CrazyGamesIntegration';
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

const game = bootstrap();

// Initialize official CrazyGames SDK asynchronously (gracefully falls back outside portal).
void crazyGames.init();

// Ensure clean Vite HMR reloads without duplicate canvases.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    game.destroy(true);
  });
}
