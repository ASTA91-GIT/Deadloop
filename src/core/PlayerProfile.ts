export interface PlayerProfile {
  readonly id: string;
  readonly username: string;
  readonly isAuthenticated: boolean;
  readonly source: 'guest' | 'crazygames';
}

export const GUEST_PROFILE: PlayerProfile = {
  id: 'guest',
  username: 'RUNNER_01',
  isAuthenticated: false,
  source: 'guest',
};
