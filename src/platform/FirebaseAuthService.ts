import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
  UserCredential,
} from 'firebase/auth';
import { GUEST_PROFILE, PlayerProfile } from '../core/PlayerProfile';
import { getFirebaseConfigStatus, getFirebaseHandles, isFirebaseConfigured } from './FirebaseConfig';

export const REDIRECT_PENDING_KEY = 'deadloop_auth_redirect_pending';
export const REDIRECT_RETURN_TAB_KEY = 'deadloop_auth_return_tab';

export interface AuthActionResult {
  readonly ok: boolean;
  readonly redirecting?: boolean;
  readonly profile?: PlayerProfile;
  readonly error?: string;
  readonly code?: string;
}

export interface RedirectOutcome {
  readonly status: 'none' | 'success' | 'cancelled' | 'error';
  readonly profile?: PlayerProfile;
  readonly code?: string;
  readonly error?: string;
  readonly restoreProfileTab: boolean;
}

export interface AuthServiceDeps {
  getHandles: typeof getFirebaseHandles;
  signInWithPopupFn: typeof signInWithPopup;
  signInWithRedirectFn: typeof signInWithRedirect;
  getRedirectResultFn: typeof getRedirectResult;
  onAuthStateChangedFn: typeof onAuthStateChanged;
  signOutFn: typeof signOut;
}

const DEFAULT_DEPS: AuthServiceDeps = {
  getHandles: getFirebaseHandles,
  signInWithPopupFn: signInWithPopup,
  signInWithRedirectFn: signInWithRedirect,
  getRedirectResultFn: getRedirectResult,
  onAuthStateChangedFn: onAuthStateChanged,
  signOutFn: signOut,
};

function mapUserToProfile(user: User): PlayerProfile {
  const rawDisplayName = typeof user.displayName === 'string' ? user.displayName.trim() : '';
  return {
    id: user.uid,
    username: (rawDisplayName || user.email?.split('@')[0] || 'RUNNER_01').slice(0, 24),
    isAuthenticated: true,
    source: 'firebase',
    googleDisplayName: rawDisplayName ? rawDisplayName.slice(0, 18) : undefined,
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
      return 'Popup blocked by browser — switching to redirect sign-in.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/network-request-failed':
      return 'Network offline — playing in Guest Mode.';
    default:
      return fallbackMessage || 'Google Sign-In failed.';
  }
}

export function isCrossOriginAuthDomain(authDomain: string | undefined, hostname: string | undefined): boolean {
  if (!authDomain || !hostname) return false;
  return authDomain.trim().toLowerCase() !== hostname.trim().toLowerCase();
}

export function getUserActivationSnapshot(): { supported: boolean; isActive: boolean; hasBeenActive: boolean } {
  if (typeof navigator === 'undefined') {
    return { supported: false, isActive: false, hasBeenActive: false };
  }
  const ua = (navigator as unknown as {
    userActivation?: { isActive?: boolean; hasBeenActive?: boolean };
  }).userActivation;
  if (!ua) return { supported: false, isActive: false, hasBeenActive: false };
  return {
    supported: true,
    isActive: Boolean(ua.isActive),
    hasBeenActive: Boolean(ua.hasBeenActive),
  };
}

function getSessionStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function readRedirectPendingFlag(): boolean {
  return getSessionStorage()?.getItem(REDIRECT_PENDING_KEY) === '1';
}

export function setRedirectPendingFlag(): void {
  const ss = getSessionStorage();
  if (!ss) return;
  ss.setItem(REDIRECT_PENDING_KEY, '1');
  ss.setItem(REDIRECT_RETURN_TAB_KEY, 'profile');
}

export function clearRedirectPendingFlag(): void {
  getSessionStorage()?.removeItem(REDIRECT_PENDING_KEY);
}

export function consumeAuthReturnTab(): 'profile' | null {
  const ss = getSessionStorage();
  if (!ss) return null;
  const val = ss.getItem(REDIRECT_RETURN_TAB_KEY);
  if (val === 'profile') {
    ss.removeItem(REDIRECT_RETURN_TAB_KEY);
    return 'profile';
  }
  return null;
}

/**
 * Temporarily observes `window.open` return status during a popup attempt
 * WITHOUT logging URLs, query parameters, credentials, or tokens.
 * Always restores the original `window.open` immediately when released.
 */
function installWindowOpenProbe(label: string): { restore: () => void; wasCalled: () => boolean; wasBlocked: () => boolean } {
  if (typeof window === 'undefined' || typeof window.open !== 'function') {
    return { restore: () => {}, wasCalled: () => false, wasBlocked: () => false };
  }
  const originalOpen = window.open;
  let called = false;
  let blocked = false;
  let restored = false;

  const restore = (): void => {
    if (restored) return;
    restored = true;
    window.open = originalOpen;
  };

  window.open = function probedWindowOpen(
    url?: string | URL,
    target?: string,
    features?: string,
  ): Window | null {
    called = true;
    const ua = getUserActivationSnapshot();
    const result = originalOpen.call(window, url, target, features);
    blocked = result === null;
    console.info(`[DEADLOOP AUTH] window.open (${label})`, {
      called: true,
      returnedWindow: !blocked,
      hasUrl: Boolean(url),
      target: target ?? '',
      userActivation: ua,
    });
    // Restore immediately after Firebase's single popup call.
    restore();
    return result;
  };

  // Hard safety timeout so window.open is never left wrapped if an error aborts before opening.
  const timer = setTimeout(restore, 4000);

  return {
    restore: () => {
      clearTimeout(timer);
      restore();
    },
    wasCalled: () => called,
    wasBlocked: () => blocked,
  };
}

/**
 * Isolated Firebase Google Authentication wrapper.
 * Automatically disabled inside the live CrazyGames portal so CrazyGames' native
 * account system handles identity without OAuth conflicts.
 *
 * Strategy:
 * 1. Pre-warm Firebase Auth eagerly on startup so `browserPopupRedirectResolver`
 *    finishes iframe/config init BEFORE the user clicks Sign In.
 * 2. On click, invoke `signInWithPopup` synchronously inside the user gesture.
 * 3. If the browser genuinely blocks the popup (`auth/popup-blocked`), fall back
 *    to `signInWithRedirect` and mark `sessionStorage` so startup restores Profile.
 * 4. Consume `getRedirectResult` on startup and surface success, cancellation, or errors.
 */
export class FirebaseAuthService {
  private readonly provider = new GoogleAuthProvider();
  private readonly deps: AuthServiceDeps;
  private currentProfile: PlayerProfile = GUEST_PROFILE;
  private unsubscribe?: () => void;
  private redirectChecked = false;
  private handlesWarmed = false;
  private stage = 'idle';

  constructor(deps: Partial<AuthServiceDeps> = {}) {
    this.deps = { ...DEFAULT_DEPS, ...deps };
    this.provider.setCustomParameters({ prompt: 'select_account' });
  }

  get profile(): PlayerProfile {
    return this.currentProfile;
  }

  get lastStage(): string {
    return this.stage;
  }

  get isPreInitialized(): boolean {
    return this.handlesWarmed;
  }

  get isAvailable(): boolean {
    return isFirebaseConfigured() && typeof window !== 'undefined';
  }

  /** Eagerly initializes Firebase handles + resolver iframe so clicks keep transient user activation. */
  warmup(): boolean {
    const handles = this.deps.getHandles();
    if (!handles) return false;
    this.handlesWarmed = true;
    return true;
  }

  async checkRedirectResult(): Promise<RedirectOutcome> {
    const hadPending = readRedirectPendingFlag();
    const handles = this.deps.getHandles();
    if (!handles) {
      if (hadPending) {
        clearRedirectPendingFlag();
        return {
          status: 'error',
          code: 'config-missing',
          error: 'Firebase config missing after redirect return.',
          restoreProfileTab: true,
        };
      }
      return { status: 'none', restoreProfileTab: false };
    }

    this.handlesWarmed = true;

    try {
      const res: UserCredential | null = await this.deps.getRedirectResultFn(handles.auth);
      clearRedirectPendingFlag();

      if (res?.user) {
        const profile = mapUserToProfile(res.user);
        this.currentProfile = profile;
        this.stage = 'redirect-ok';
        console.info('[DEADLOOP AUTH] Redirect sign-in successful', { uid: profile.id });
        return { status: 'success', profile, restoreProfileTab: hadPending };
      }

      if (hadPending) {
        const authDomain = handles.app.options.authDomain;
        const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
        const crossOrigin = isCrossOriginAuthDomain(authDomain, hostname);
        const msg = crossOrigin
          ? `Google redirect returned no session. Cross-origin authDomain (${authDomain}) can be blocked by browser storage partitioning — allow popups or configure same-origin /__/auth proxy.`
          : 'Google redirect sign-in was cancelled or returned no session.';
        this.stage = crossOrigin ? 'redirect-empty-cross-origin' : 'redirect-cancelled';
        console.warn('[DEADLOOP AUTH] Redirect returned null after pending sign-in', {
          crossOrigin,
          authDomain,
          hostname,
        });
        return { status: 'cancelled', error: msg, restoreProfileTab: true };
      }

      return { status: 'none', restoreProfileTab: false };
    } catch (err: unknown) {
      clearRedirectPendingFlag();
      const code = (err as { code?: string })?.code ?? 'unknown';
      const rawMsg = (err as { message?: string })?.message ?? '';
      this.stage = `redirect-error:${code}`;
      console.error('[DEADLOOP AUTH] Redirect result error', { code, message: rawMsg });
      return {
        status: 'error',
        code,
        error: formatAuthError(code, rawMsg),
        restoreProfileTab: true,
      };
    }
  }

  listen(
    onChange: (profile: PlayerProfile) => void,
    onRedirectOutcome?: (outcome: RedirectOutcome) => void,
  ): void {
    const handles = this.deps.getHandles();
    if (!handles) {
      this.currentProfile = GUEST_PROFILE;
      this.stage = 'config-missing';
      onChange(GUEST_PROFILE);
      return;
    }

    this.handlesWarmed = true;

    const authDomain = handles.app.options.authDomain;
    const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
    if (isCrossOriginAuthDomain(authDomain, hostname)) {
      console.info('[DEADLOOP AUTH] Cross-origin authDomain detected', {
        authDomain,
        hostname,
        note: 'Popup auth preferred; redirect requires same-origin /__/auth proxy on modern browsers.',
      });
    }

    if (!this.redirectChecked) {
      this.redirectChecked = true;
      void this.checkRedirectResult().then((outcome) => {
        if (outcome.status !== 'none') {
          onRedirectOutcome?.(outcome);
        }
      });
    }

    this.unsubscribe?.();
    this.unsubscribe = this.deps.onAuthStateChangedFn(handles.auth, (user) => {
      this.currentProfile = user ? mapUserToProfile(user) : GUEST_PROFILE;
      this.stage = user ? 'signed-in' : 'signed-out';
      onChange(this.currentProfile);
    });
  }

  async signInWithGoogle(): Promise<AuthActionResult> {
    const preInitialized = this.handlesWarmed;
    const ua = getUserActivationSnapshot();
    this.stage = 'starting';
    console.info('[DEADLOOP AUTH] Starting Google sign-in', {
      preInitialized,
      userActivation: ua,
    });

    const handles = this.deps.getHandles();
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
    this.handlesWarmed = true;

    const probe = installWindowOpenProbe('signInWithPopup');

    try {
      // Invoke signInWithPopup synchronously with zero prior awaits.
      const popupPromise = this.deps.signInWithPopupFn(handles.auth, this.provider);
      this.stage = 'popup-pending';
      console.info('[DEADLOOP AUTH] signInWithPopup dispatched');
      const cred = await popupPromise;
      probe.restore();
      const profile = mapUserToProfile(cred.user);
      this.currentProfile = profile;
      this.stage = 'success';
      console.info('[DEADLOOP AUTH] Authentication successful', { uid: profile.id });
      return { ok: true, profile };
    } catch (err: unknown) {
      probe.restore();
      const code = (err as { code?: string })?.code ?? 'unknown';
      const rawMsg = (err as { message?: string })?.message ?? '';
      console.error('[DEADLOOP AUTH] Authentication failed', {
        code,
        message: rawMsg,
        windowOpenCalled: probe.wasCalled(),
        windowOpenBlocked: probe.wasBlocked(),
        preInitialized,
        userActivationAtStart: ua,
      });

      if (code === 'auth/popup-blocked') {
        const authDomain = handles.app.options.authDomain;
        const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
        const crossOrigin = isCrossOriginAuthDomain(authDomain, hostname);
        if (crossOrigin) {
          console.warn('[DEADLOOP AUTH] Falling back to signInWithRedirect with cross-origin authDomain', {
            authDomain,
            hostname,
          });
        } else {
          console.info('[DEADLOOP AUTH] Falling back to signInWithRedirect');
        }
        try {
          this.stage = 'redirecting';
          setRedirectPendingFlag();
          await this.deps.signInWithRedirectFn(handles.auth, this.provider);
          return { ok: true, redirecting: true };
        } catch (redirErr: unknown) {
          clearRedirectPendingFlag();
          const redirCode = (redirErr as { code?: string })?.code ?? 'unknown';
          const redirMsg = (redirErr as { message?: string })?.message ?? 'Redirect sign-in failed.';
          this.stage = `failed:${redirCode}`;
          console.error('[DEADLOOP AUTH] Redirect fallback failed', { code: redirCode, message: redirMsg });
          return {
            ok: false,
            code: redirCode,
            error: formatAuthError(redirCode, redirMsg),
          };
        }
      }

      this.stage = `failed:${code}`;
      return {
        ok: false,
        code,
        error: formatAuthError(code, rawMsg),
      };
    }
  }

  async signOutUser(): Promise<AuthActionResult> {
    const handles = this.deps.getHandles();
    if (!handles) {
      this.currentProfile = GUEST_PROFILE;
      return { ok: true, profile: GUEST_PROFILE };
    }
    try {
      await this.deps.signOutFn(handles.auth);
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
