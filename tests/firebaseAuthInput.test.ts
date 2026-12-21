import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserCredential } from 'firebase/auth';
import { CloudSyncController } from '../src/core/CloudSyncController';
import {
  clearRedirectPendingFlag,
  consumeAuthReturnTab,
  firebaseAuth,
  FirebaseAuthService,
  formatAuthError,
  isCrossOriginAuthDomain,
  readRedirectPendingFlag,
  REDIRECT_PENDING_KEY,
  REDIRECT_RETURN_TAB_KEY,
} from '../src/platform/FirebaseAuthService';
import type { FirebaseHandles } from '../src/platform/FirebaseConfig';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function fakeHandles(authDomain = 'deadloop-c4f5c.firebaseapp.com'): FirebaseHandles {
  return {
    app: { options: { authDomain } },
    auth: {},
    db: {},
  } as unknown as FirebaseHandles;
}

function fakeUserCredential(uid: string, displayName: string, email: string): UserCredential {
  return {
    user: {
      uid,
      displayName,
      email,
      photoURL: null,
    },
  } as unknown as UserCredential;
}

describe('Google Sign-In Popup, Redirect Fallback & Recovery', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  let sessionStorageMock: Storage;

  beforeEach(() => {
    sessionStorageMock = createMemoryStorage();
    (globalThis as { window?: unknown }).window = {
      location: { hostname: 'deadloopv1.vercel.app' },
      sessionStorage: sessionStorageMock,
      open: vi.fn(),
    };
  });

  afterEach(() => {
    clearRedirectPendingFlag();
    (globalThis as { window?: unknown }).window = originalWindow;
  });

  it('formats Firebase auth error codes clearly', () => {
    expect(formatAuthError('auth/popup-blocked', '').toLowerCase()).toContain('redirect');
    expect(formatAuthError('auth/unauthorized-domain', '')).toContain('Domain not authorized');
    expect(formatAuthError('auth/operation-not-allowed', '')).toContain('disabled');
    expect(formatAuthError('auth/popup-closed-by-user', '')).toContain('closed');
    expect(formatAuthError('auth/network-request-failed', '')).toContain('offline');
    expect(formatAuthError('auth/unknown', 'Custom failure')).toBe('Custom failure');
  });

  it('detects cross-origin authDomain accurately', () => {
    expect(isCrossOriginAuthDomain('deadloop-c4f5c.firebaseapp.com', 'deadloopv1.vercel.app')).toBe(true);
    expect(isCrossOriginAuthDomain('deadloopv1.vercel.app', 'deadloopv1.vercel.app')).toBe(false);
    expect(isCrossOriginAuthDomain('DEADLOOPV1.VERCEL.APP', 'deadloopv1.vercel.app')).toBe(false);
  });

  it('succeeds via popup when signInWithPopup resolves with a user', async () => {
    const svc = new FirebaseAuthService({
      getHandles: () => fakeHandles(),
      signInWithPopupFn: async () => fakeUserCredential('uid-popup-1', 'Nyx Runner', 'nyx@example.com'),
    });

    const res = await svc.signInWithGoogle();
    expect(res.ok).toBe(true);
    expect(res.redirecting).toBeUndefined();
    expect(res.profile?.id).toBe('uid-popup-1');
    expect(res.profile?.source).toBe('firebase');
    expect(svc.lastStage).toBe('success');
    expect(readRedirectPendingFlag()).toBe(false);
  });

  it('falls back to signInWithRedirect on auth/popup-blocked and sets pending/return flags', async () => {
    const redirectSpy = vi.fn(async () => undefined);
    const svc = new FirebaseAuthService({
      getHandles: () => fakeHandles(),
      signInWithPopupFn: async () => {
        throw Object.assign(new Error('Popup blocked'), { code: 'auth/popup-blocked' });
      },
      signInWithRedirectFn: redirectSpy as unknown as typeof import('firebase/auth').signInWithRedirect,
    });

    const res = await svc.signInWithGoogle();
    expect(res.ok).toBe(true);
    expect(res.redirecting).toBe(true);
    expect(redirectSpy).toHaveBeenCalledTimes(1);
    expect(svc.lastStage).toBe('redirecting');
    expect(sessionStorageMock.getItem(REDIRECT_PENDING_KEY)).toBe('1');
    expect(sessionStorageMock.getItem(REDIRECT_RETURN_TAB_KEY)).toBe('profile');

    // Startup consumes the return tab exactly once.
    expect(consumeAuthReturnTab()).toBe('profile');
    expect(consumeAuthReturnTab()).toBeNull();
  });

  it('surfaces redirect fallback errors cleanly and clears pending flag', async () => {
    const svc = new FirebaseAuthService({
      getHandles: () => fakeHandles(),
      signInWithPopupFn: async () => {
        throw Object.assign(new Error('Popup blocked'), { code: 'auth/popup-blocked' });
      },
      signInWithRedirectFn: async () => {
        throw Object.assign(new Error('Unauthorized domain'), { code: 'auth/unauthorized-domain' });
      },
    });

    const res = await svc.signInWithGoogle();
    expect(res.ok).toBe(false);
    expect(res.code).toBe('auth/unauthorized-domain');
    expect(res.error).toContain('Domain not authorized');
    expect(readRedirectPendingFlag()).toBe(false);
  });

  it('recovers successful getRedirectResult and restores Profile tab', async () => {
    sessionStorageMock.setItem(REDIRECT_PENDING_KEY, '1');
    sessionStorageMock.setItem(REDIRECT_RETURN_TAB_KEY, 'profile');

    const svc = new FirebaseAuthService({
      getHandles: () => fakeHandles(),
      getRedirectResultFn: async () => fakeUserCredential('uid-redir-2', 'Vex', 'vex@example.com'),
    });

    const outcome = await svc.checkRedirectResult();
    expect(outcome.status).toBe('success');
    expect(outcome.profile?.id).toBe('uid-redir-2');
    expect(outcome.restoreProfileTab).toBe(true);
    expect(readRedirectPendingFlag()).toBe(false);
    expect(svc.lastStage).toBe('redirect-ok');
  });

  it('reports cancelled/empty redirect result honestly with cross-origin hint', async () => {
    sessionStorageMock.setItem(REDIRECT_PENDING_KEY, '1');
    const svc = new FirebaseAuthService({
      getHandles: () => fakeHandles('deadloop-c4f5c.firebaseapp.com'),
      getRedirectResultFn: async () => null,
    });

    const outcome = await svc.checkRedirectResult();
    expect(outcome.status).toBe('cancelled');
    expect(outcome.restoreProfileTab).toBe(true);
    expect(outcome.error).toContain('Cross-origin authDomain');
    expect(readRedirectPendingFlag()).toBe(false);
  });

  it('surfaces getRedirectResult errors without swallowing them', async () => {
    sessionStorageMock.setItem(REDIRECT_PENDING_KEY, '1');
    const svc = new FirebaseAuthService({
      getHandles: () => fakeHandles(),
      getRedirectResultFn: async () => {
        throw Object.assign(new Error('Network down'), { code: 'auth/network-request-failed' });
      },
    });

    const outcome = await svc.checkRedirectResult();
    expect(outcome.status).toBe('error');
    expect(outcome.code).toBe('auth/network-request-failed');
    expect(outcome.error).toContain('offline');
    expect(outcome.restoreProfileTab).toBe(true);
    expect(readRedirectPendingFlag()).toBe(false);
  });

  it('reports config-missing cleanly when Firebase handles are absent', async () => {
    const svc = new FirebaseAuthService({ getHandles: () => null });
    const res = await svc.signInWithGoogle();
    expect(res.ok).toBe(false);
    expect(res.code).toBe('config-missing');
    expect(svc.lastStage).toBe('failed:config-missing');
  });

  it('invokes firebaseAuth.signInWithGoogle synchronously before emitting syncing and handles redirecting state', async () => {
    const controller = new CloudSyncController();
    const events: string[] = [];

    const spy = vi.spyOn(firebaseAuth, 'signInWithGoogle').mockImplementation(() => {
      events.push('auth-invoked');
      return Promise.resolve({ ok: true, redirecting: true });
    });

    const unsub = controller.subscribe(() => {
      events.push(`emit:${controller.syncStatus}`);
    });

    try {
      const res = await controller.signInWithGoogle();
      expect(spy).toHaveBeenCalledTimes(1);
      expect(events[0]).toBe('auth-invoked');
      expect(events).toContain('emit:syncing');
      expect(res.ok).toBe(true);
      expect(controller.syncStatus).toBe('redirecting');
      expect(controller.statusLabel()).toBe('REDIRECTING…');
    } finally {
      unsub();
      spy.mockRestore();
    }
  });
});
