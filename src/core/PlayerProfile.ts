export interface PlayerProfile {
  readonly id: string;
  readonly username: string;
  readonly isAuthenticated: boolean;
  readonly source: 'guest' | 'crazygames' | 'firebase';
  readonly googleDisplayName?: string;
  readonly email?: string;
  readonly photoUrl?: string;
}

export const GUEST_PROFILE: PlayerProfile = {
  id: 'guest',
  username: 'RUNNER_01',
  isAuthenticated: false,
  source: 'guest',
};
