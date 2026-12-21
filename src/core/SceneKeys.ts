export const SceneKeys = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  MENU: 'MenuScene',
  OPTIONS_HUB: 'OptionsHubScene',
  CHARACTER_STORY: 'CharacterStoryScene',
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

export interface CharacterStoryInitData {
  characterId?: string;
}

export interface GameSceneInitData {
  worldId?: string;
  levelId?: string;
  levelIndex?: number;
}

export interface PauseSceneInitData {
  parentSceneKey: SceneKey;
}
