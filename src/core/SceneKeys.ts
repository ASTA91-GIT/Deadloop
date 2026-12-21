export const SceneKeys = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  MENU: 'MenuScene',
  OPTIONS_HUB: 'OptionsHubScene',
  GAME: 'GameScene',
  PHYSICS_TEST: 'PhysicsTestScene',
  PAUSE: 'PauseScene',
  UI: 'UIScene',
} as const;

export type SceneKey = (typeof SceneKeys)[keyof typeof SceneKeys];

export type HubTabId =
  | 'worlds'
  | 'characters'
  | 'profile'
  | 'achievements'
  | 'statistics'
  | 'settings'
  | 'credits';

export interface OptionsHubInitData {
  tab?: HubTabId;
}

export interface GameSceneInitData {
  worldId?: string;
  levelId?: string;
  levelIndex?: number;
}

export interface PauseSceneInitData {
  parentSceneKey: SceneKey;
}
