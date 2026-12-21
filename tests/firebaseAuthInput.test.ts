import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CloudSyncController } from '../src/core/CloudSyncController';
import { firebaseAuth, FirebaseAuthService, formatAuthError } from '../src/platform/FirebaseAuthService';

describe('Google Sign-In Input Flow & Redirect Safety', () => {
  it('formats Firebase auth error codes clearly without triggering redirect fallback', () => {
    const blocked = formatAuthError('auth/popup-blocked', '');
    expect(blocked.toLowerCase()).toContain('popup blocked');
    expect(blocked.toLowerCase()).toContain('allow popups');
    expect(blocked.toLowerCase()).not.toContain('redirect');

    expect(formatAuthError('auth/unauthorized-domain', '')).toContain('Domain not authorized');
    expect(formatAuthError('auth/operation-not-allowed', '')).toContain('disabled');
    expect(formatAuthError('auth/popup-closed-by-user', '')).toContain('closed');
    expect(formatAuthError('auth/network-request-failed', '')).toContain('offline');
    expect(formatAuthError('auth/unknown', 'Custom failure')).toBe('Custom failure');
  });

  it('never uses signInWithRedirect (prevents SPA reload back to MenuScene and wiped logs)', () => {
    const src = readFileSync(
      resolve(process.cwd(), 'src/platform/FirebaseAuthService.ts'),
      'utf-8',
    );
    expect(src).not.toMatch(/\bsignInWithRedirect\s*\(/);
    expect(src).toContain('getRedirectResult');
  });

  it('reports config-missing cleanly and records stage when Firebase handles are absent', async () => {
    const svc = new FirebaseAuthService();
    const res = await svc.signInWithGoogle();
    expect(res.ok).toBe(false);
    expect(res.code).toBe('config-missing');
    expect(res.error).toContain('Firebase config missing');
    expect(svc.lastStage).toBe('failed:config-missing');
  });

  it('invokes firebaseAuth.signInWithGoogle synchronously before emitting syncing updates', async () => {
    const controller = new CloudSyncController();
    const events: string[] = [];

    const spy = vi.spyOn(firebaseAuth, 'signInWithGoogle').mockImplementation(() => {
      events.push('auth-invoked');
      return Promise.resolve({ ok: false, error: 'Popup blocked by browser.' });
    });

    const unsub = controller.subscribe(() => {
      events.push(`emit:${controller.syncStatus}`);
    });

    try {
      const res = await controller.signInWithGoogle();
      expect(spy).toHaveBeenCalledTimes(1);
      // Auth call MUST execute BEFORE any UI emit to preserve the genuine user gesture.
      expect(events[0]).toBe('auth-invoked');
      expect(events).toContain('emit:syncing');
      expect(res.ok).toBe(false);
      expect(controller.errorMessage).toBe('Popup blocked by browser.');
    } finally {
      unsub();
      spy.mockRestore();
    }
  });
});
