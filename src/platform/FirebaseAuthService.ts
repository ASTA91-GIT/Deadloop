import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { GUEST_PROFILE, PlayerProfile } from '../core/PlayerProfile';
import { getFirebaseConfigStatus, getFirebaseHandles, isFirebaseConfigured } from './FirebaseConfig';

export interface AuthActionResult {
  readonly ok: boolean;
  readonly profile?: PlayerProfile;
  readonly error?: string;
  readonly code?: string;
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

export function formatAuthError(code: string, fallbackMessage: string): string {
  switch (code) {
    case 'auth/unauthorized-domain':
      return 'Domain not authorized in Firebase Auth (add domain in Firebase Console).';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In provider is disabled in Firebase Console.';
    case 'auth/invalid-api-key':
      return 'Invalid Firebase API key — check Vercel env vars.';
    case 'auth/popup-blocked':
      return 'Popup blocked by browser. Allow popups for this site and click SIGN IN again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/network-request-failed':
      return 'Network offline — playing in Guest Mode.';
    default:
      return fallbackMessage || 'Google Sign-In failed.';
  }
}

/**
 * Isolated Firebase Google Authentication wrapper.
 * Automatically disabled inside the live CrazyGames portal so CrazyGames' native
 * account system handles identity without OAuth conflicts.
 *
 * Uses `signInWithPopup` strictly inside the genuine user gesture.
 * Does NOT auto-fallback to `signInWithRedirect` because full-page redirects
 * reload the Phaser SPA back to MenuScene, wipe console logs, and fail silently
 * on modern browsers due to cross-origin third-party storage partitioning.
 */
export class FirebaseAuthService {
  private readonly provider = new GoogleAuthProvider();
  private currentProfile: PlayerProfile = GUEST_PROFILE;
  private unsubscribe?: () => void;
  private redirectChecked = false;
  private stage = 'idle';

  constructor() {
    this.provider.setCustomParameters({ prompt: 'select_account' });
  }

  get profile(): PlayerProfile {
    return this.currentProfile;
  }

  get lastStage(): string {
    return this.stage;
  }

  get isAvailable(): boolean {
    return isFirebaseConfigured() && typeof window !== 'undefined';
  }

  listen(onChange: (profile: PlayerProfile) => void): void {
    const handles = getFirebaseHandles();
    if (!handles) {
      this.currentProfile = GUEST_PROFILE;
      this.stage = 'config-missing';
      onChange(GUEST_PROFILE);
      return;
    }

    // Safely consume any stale redirect result from a previous session without blocking startup.
    if (!this.redirectChecked) {
      this.redirectChecked = true;
      void getRedirectResult(handles.auth)
        .then((res) => {
          if (res?.user) {
            console.info('[DEADLOOP AUTH] Recovered redirect sign-in result', { uid: res.user.uid });
            this.stage = 'redirect-ok';
          }
        })
        .catch((err: unknown) => {
          const code = (err as { code?: string })?.code ?? '';
          const msg = (err as { message?: string })?.message ?? '';
          console.error('[DEADLOOP AUTH] Redirect result error', { code, message: msg });
        });
    }

    this.unsubscribe?.();
    this.unsubscribe = onAuthStateChanged(handles.auth, (user) => {
      this.currentProfile = user ? mapUserToProfile(user) : GUEST_PROFILE;
      this.stage = user ? 'signed-in' : 'signed-out';
      onChange(this.currentProfile);
    });
  }

  async signInWithGoogle(): Promise<AuthActionResult> {
    this.stage = 'starting';
    console.info('[DEADLOOP AUTH] Starting Google sign-in');
    const handles = getFirebaseHandles();
    if (!handles) {
      const status = getFirebaseConfigStatus();
      const missing = [
        !status.hasApiKey ? 'VITE_FIREBASE_API_KEY' : null,
        !status.hasAuthDomain ? 'VITE_FIREBASE_AUTH_DOMAIN' : null,
        !status.hasAppId ? 'VITE_FIREBASE_APP_ID' : null,
      ]
        .filter(Boolean)
        .join(', ');
      const msg = `Firebase config missing (${missing || 'unknown'}). Redeploy after setting env vars.`;
      this.stage = 'failed:config-missing';
      console.error('[DEADLOOP AUTH] Authentication failed', msg);
      return { ok: false, error: msg, code: 'config-missing' };
    }

    try {
      // Keep signInWithPopup strictly inside the direct user-gesture stack (no prior awaits!).
      const popupPromise = signInWithPopup(handles.auth, this.provider);
      this.stage = 'popup-open';
      console.info('[DEADLOOP AUTH] Popup opened');
      const cred = await popupPromise;
      const profile = mapUserToProfile(cred.user);
      this.currentProfile = profile;
      this.stage = 'success';
      console.info('[DEADLOOP AUTH] Authentication successful', { uid: profile.id });
      return { ok: true, profile };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? 'unknown';
      const rawMsg = (err as { message?: string })?.message ?? '';
      this.stage = `failed:${code}`;
      console.error('[DEADLOOP AUTH] Authentication failed', { code, message: rawMsg });

      return {
        ok: false,
        code,
        error: formatAuthError(code, rawMsg),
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
