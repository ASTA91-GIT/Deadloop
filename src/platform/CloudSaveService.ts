import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { UnifiedSaveSnapshot, validateUnifiedSnapshot } from '../core/SaveMerge';
import { getFirebaseHandles } from './FirebaseConfig';

export interface CloudReadResult {
  readonly ok: boolean;
  readonly snapshot: UnifiedSaveSnapshot | null;
  readonly error?: string;
  readonly offline?: boolean;
}

export interface CloudWriteResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly offline?: boolean;
}

const PLAYERS_COLLECTION = 'players';

function isOfflineError(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? '';
  return (
    code === 'unavailable' ||
    code === 'failed-precondition' ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  );
}

/**
 * Isolated Cloud Firestore persistence service storing unified player snapshots
 * strictly under `players/{uid}` matching Firebase Authentication UID security rules.
 */
export class CloudSaveService {
  async loadPlayerSnapshot(uid: string): Promise<CloudReadResult> {
    if (!uid || uid === 'guest') {
      return { ok: false, snapshot: null, error: 'Not authenticated.' };
    }
    const handles = getFirebaseHandles();
    if (!handles) {
      return { ok: false, snapshot: null, error: 'Firebase not configured.' };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { ok: false, snapshot: null, offline: true, error: 'Offline.' };
    }

    try {
      const ref = doc(handles.db, PLAYERS_COLLECTION, uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        return { ok: true, snapshot: null };
      }
      const validated = validateUnifiedSnapshot(snap.data(), uid);
      if (!validated) {
        return { ok: false, snapshot: null, error: 'Invalid cloud payload format.' };
      }
      return { ok: true, snapshot: validated };
    } catch (err: unknown) {
      return {
        ok: false,
        snapshot: null,
        offline: isOfflineError(err),
        error: (err as { message?: string })?.message ?? 'Failed to read cloud save.',
      };
    }
  }

  async writePlayerSnapshot(uid: string, snapshot: UnifiedSaveSnapshot): Promise<CloudWriteResult> {
    if (!uid || uid === 'guest') {
      return { ok: false, error: 'Not authenticated.' };
    }
    const validated = validateUnifiedSnapshot({ ...snapshot, uid }, uid);
    if (!validated) {
      return { ok: false, error: 'Invalid local snapshot payload.' };
    }
    const handles = getFirebaseHandles();
    if (!handles) {
      return { ok: false, error: 'Firebase not configured.' };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { ok: false, offline: true, error: 'Offline — queued for sync.' };
    }

    try {
      const ref = doc(handles.db, PLAYERS_COLLECTION, uid);
      await setDoc(
        ref,
        {
          ...validated,
          serverUpdatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      return { ok: true };
    } catch (err: unknown) {
      return {
        ok: false,
        offline: isOfflineError(err),
        error: (err as { message?: string })?.message ?? 'Failed to write cloud save.',
      };
    }
  }
}

export const cloudSaveService = new CloudSaveService();
