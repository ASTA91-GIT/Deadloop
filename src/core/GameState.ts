export type CharacterId = 'male' | 'female';

export interface RuntimeGameState {
  activeScene: string;
  paused: boolean;
  debugOverlay: boolean;
  selectedCharacter: CharacterId;
  activeWorldId: string;
  activeLevelId: string;
  simulationTick: number;
}

const initialState: RuntimeGameState = {
  activeScene: 'BootScene',
  paused: false,
  debugOverlay: false,
  selectedCharacter: 'male',
  activeWorldId: 'world-01',
  activeLevelId: 'level-01',
  simulationTick: 0,
};

export const gameState: RuntimeGameState = { ...initialState };

export function resetTransientGameState(): void {
  gameState.paused = false;
  gameState.simulationTick = 0;
}
