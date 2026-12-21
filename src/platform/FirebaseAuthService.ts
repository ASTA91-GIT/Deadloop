import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import { GUEST_PROFILE, PlayerProfile } from '../core/PlayerProfile';
import { getFirebaseHandles, isFirebaseConfigured } from './FirebaseConfig';

export interface AuthActionResult {
  readonly ok: boolean;
  readonly profile?: PlayerProfile;
  readonly error?: string;
}

function mapUserToProfile(user: User): PlayerProfile {
  return {
    id: user.uid,
    username: (user.displayName || user.email?.split('@')[0] || 'RUNNER').slice(0, 24),
    isAuthenticated: true,
    source: 'firebase',
    email: user.email ?? undefined,
    photoUrl: user.photoURL ?? undefined,
  };
}

/**
 * Isolated Firebase Google Authentication wrapper.
 * Automatically disabled inside the CrazyGames portal so CrazyGames' native
 * account system handles identity without OAuth conflicts.
 */
export class FirebaseAuthService {
  private readonly provider = new GoogleAuthProvider();
  private currentProfile: PlayerProfile = GUEST_PROFILE;
  private unsubscribe?: () => void;

  constructor() {
    this.provider.setCustomParameters({ prompt: 'select_account' });
  }

  get profile(): PlayerProfile {
    return this.currentProfile;
  }

  get isAvailable(): boolean {
    return isFirebaseConfigured() && typeof window !== 'undefined';
  }

  listen(onChange: (profile: PlayerProfile) => void): void {
    const handles = getFirebaseHandles();
    if (!handles) {
      this.currentProfile = GUEST_PROFILE;
      onChange(GUEST_PROFILE);
      return;
    }

    this.unsubscribe?.();
    this.unsubscribe = onAuthStateChanged(handles.auth, (user) => {
      this.currentProfile = user ? mapUserToProfile(user) : GUEST_PROFILE;
      onChange(this.currentProfile);
    });
  }

  async signInWithGoogle(): Promise<AuthActionResult> {
    const handles = getFirebaseHandles();
    if (!handles) {
      return {
        ok: false,
        error: 'Firebase config missing. Add VITE_FIREBASE_* keys to .env / Vercel.',
      };
    }

    try {
      const cred = await signInWithPopup(handles.auth, this.provider);
      const profile = mapUserToProfile(cred.user);
      this.currentProfile = profile;
      return { ok: true, profile };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(handles.auth, this.provider);
          return { ok: true };
        } catch (redirErr: unknown) {
          return {
            ok: false,
            error: (redirErr as { message?: string })?.message ?? 'Popup blocked by browser.',
          };
        }
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, error: 'Sign-in cancelled.' };
      }
      if (code === 'auth/network-request-failed') {
        return { ok: false, error: 'Network offline — playing in Guest Mode.' };
      }
      return {
        ok: false,
        error: (err as { message?: string })?.message ?? 'Google Sign-In failed.',
      };
    }
  }

  async signOutUser(): Promise<AuthActionResult> {
    const handles = getFirebaseHandles();
    if (!handles) {
      this.currentProfile = GUEST_PROFILE;
      return { ok: true, profile: GUEST_PROFILE };
    }
    try {
      await signOut(handles.auth);
      this.currentProfile = GUEST_PROFILE;
      return { ok: true, profile: GUEST_PROFILE };
    } catch (err: unknown) {
      return {
        ok: false,
        error: (err as { message?: string })?.message ?? 'Sign-out failed.',
      };
    }
  }

  dispose(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
  }
}

export const firebaseAuth = new FirebaseAuthService();
