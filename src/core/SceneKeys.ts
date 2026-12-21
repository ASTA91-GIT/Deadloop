export const SceneKeys = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  MENU: 'MenuScene',
  OPTIONS_HUB: 'OptionsHubScene',
  CHARACTER_STORY: 'CharacterStoryScene',
  NARRATIVE_ENDING: 'NarrativeEndingScene',
  GAME: 'GameScene',
  PHYSICS_TEST: 'PhysicsTestScene',
  PAUSE: 'PauseScene',
  UI: 'UIScene',
} as const;

export type SceneKey = (typeof SceneKeys)[keyof typeof SceneKeys];

export type HubTabId =
  | 'worlds'
  | 'characters'
  | 'archive'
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

export interface NarrativeEndingInitData {
  endingId?: 'ending-a' | 'ending-b' | 'ending-c';
  showChoices?: boolean;
}

export interface GameSceneInitData {
  worldId?: string;
  levelId?: string;
  levelIndex?: number;
}

export interface PauseSceneInitData {
  parentSceneKey: SceneKey;
}
