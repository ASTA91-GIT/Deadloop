export const SceneKeys = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  MENU: 'MenuScene',
  GAME: 'GameScene',
  PHYSICS_TEST: 'PhysicsTestScene',
  PAUSE: 'PauseScene',
  UI: 'UIScene',
} as const;

export type SceneKey = (typeof SceneKeys)[keyof typeof SceneKeys];

export interface GameSceneInitData {
  worldId?: string;
  levelId?: string;
}

export interface PauseSceneInitData {
  parentSceneKey: SceneKey;
}
