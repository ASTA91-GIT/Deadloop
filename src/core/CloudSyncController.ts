import { crazyGames } from '../platform/CrazyGamesIntegration';
import { cloudSaveService } from '../platform/CloudSaveService';
import { consumeAuthReturnTab, firebaseAuth, RedirectOutcome } from '../platform/FirebaseAuthService';
import { isFirebaseConfigured } from '../platform/FirebaseConfig';
import { playerDataManager } from './PlayerDataManager';
import { GUEST_PROFILE, PlayerProfile } from './PlayerProfile';
import { createUnifiedSnapshot, mergeSaveSnapshots, UnifiedSaveSnapshot } from './SaveMerge';
import { saveManager } from './SaveManager';

export type SyncStatus =
  | 'guest'
  | 'config-missing'
  | 'crazygames'
  | 'redirecting'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

const DEBOUNCE_MS = 3500;
const CRAZYGAMES_INIT_TIMEOUT_MS = 1200;

/**
 * Coordinates identity & automatic cloud synchronization across:
 *   - Standalone Web / Vercel: Firebase Google Auth + Firestore `players/{uid}`
 *   - CrazyGames Portal: Native CrazyGames Auth & Data Module (Google OAuth disabled!)
 *   - Offline / Unconfigured: Instant Guest Mode backed by localStorage
 *
 * Keeps BOTH `SaveManager` and `PlayerDataManager` fully intact and synced via one unified snapshot.
 */
export class CloudSyncController {
  private profile: PlayerProfile = GUEST_PROFILE;
  private status: SyncStatus = 'guest';
  private lastSyncedAtMs = 0;
  private lastError: string | null = null;
  private pendingWrite = false;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private activeUid: string | null = null;
  private readonly listeners = new Set<() => void>();
  private initialized = false;

  get currentProfile(): PlayerProfile {
    return this.profile;
  }

  get syncStatus(): SyncStatus {
    return this.status;
  }

  get lastSyncedAt(): number {
    return this.lastSyncedAtMs;
  }

  get errorMessage(): string | null {
    return this.lastError;
  }

  get authStage(): string {
    return firebaseAuth.lastStage;
  }

  /** Eagerly initializes Firebase Auth & resolver iframe so clicks retain transient user activation. */
  warmupAuth(): void {
    if (crazyGames.isPortalEnvironment || !isFirebaseConfigured()) return;
    firebaseAuth.warmup();
  }

  /** Consumes any pending redirect-return target tab set before `signInWithRedirect()`. */
  consumeRedirectReturnTab(): 'profile' | null {
    return consumeAuthReturnTab();
  }

  get canUseGoogleAuth(): boolean {
    return !crazyGames.isPortalEnvironment && isFirebaseConfigured();
  }

  get isCrazyGamesPortal(): boolean {
    return crazyGames.isPortalEnvironment;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    // Hook both existing save managers non-destructively.
    saveManager.setChangeListener((immediate) => this.handleLocalChange(immediate));
    playerDataManager.setChangeListener((immediate) => this.handleLocalChange(immediate));

    // Wait for CrazyGames check with a short timeout so a slow/stalled SDK script on standalone Vercel
    // can NEVER delay Firebase initialization or `getRedirectResult()` recovery!
    await Promise.race([
      crazyGames.init(),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), CRAZYGAMES_INIT_TIMEOUT_MS)),
    ]);
    if (crazyGames.isPortalEnvironment) {
      this.profile = await crazyGames.getUserProfile();
      this.status = 'crazygames';
      this.lastError = null;
      this.emit();
      return;
    }

    if (!isFirebaseConfigured()) {
      this.profile = GUEST_PROFILE;
      this.status = 'config-missing';
      this.lastError = 'Add VITE_FIREBASE_* keys to enable Google Cloud Sync.';
      this.emit();
      return;
    }

    // Listen to browser network recovery.
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        if (this.activeUid && this.pendingWrite) {
          void this.flushNow();
        }
      });
      window.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && this.activeUid && this.pendingWrite) {
          void this.flushNow();
        }
      });
      window.addEventListener('pagehide', () => {
        if (this.activeUid && this.pendingWrite) {
          void this.flushNow();
        }
      });
    }

    // Subscribe to Firebase Auth session changes & redirect recovery outcomes.
    firebaseAuth.listen(
      (nextProfile) => {
        void this.onAuthChanged(nextProfile);
      },
      (outcome) => {
        this.handleRedirectOutcome(outcome);
      },
    );
  }

  private handleRedirectOutcome(outcome: RedirectOutcome): void {
    if (outcome.status === 'success' && outcome.profile) {
      this.lastError = null;
      void this.onAuthChanged(outcome.profile);
      return;
    }
    if (outcome.status === 'cancelled' || outcome.status === 'error') {
      this.status = outcome.status === 'error' ? 'error' : 'guest';
      this.lastError = outcome.error ?? 'Google redirect sign-in did not complete.';
      this.emit();
    }
  }

  private async onAuthChanged(nextProfile: PlayerProfile): Promise<void> {
    const prevUid = this.activeUid;
    this.profile = nextProfile;

    if (!nextProfile.isAuthenticated || nextProfile.source !== 'firebase') {
      this.activeUid = null;
      this.status = 'guest';
      this.lastError = null;
      this.cancelDebounce();
      this.emit();
      return;
    }

    this.activeUid = nextProfile.id;
    // Update local display name if player is still using default guest label.
    if (
      saveManager.current.profile.displayName === 'RUNNER_01' &&
      nextProfile.username
    ) {
      saveManager.current.profile.displayName = nextProfile.username.slice(0, 18).toUpperCase();
      playerDataManager.current.displayName = saveManager.current.profile.displayName;
    }
    playerDataManager.current.playerId = nextProfile.id;

    // On account switch, keep local snapshot only for first-time guest -> Google migration.
    const isGuestToAccount = prevUid === null;
    await this.syncWithCloud(isGuestToAccount);
  }

  private buildLocalSnapshot(uid: string): UnifiedSaveSnapshot {
    const campaign = playerDataManager.exportSnapshot();
    const legacy = saveManager.exportSnapshot();
    const campaignTs = Date.parse(campaign.updatedAt) || Date.now();
    return createUnifiedSnapshot(uid, legacy, campaign, {
      email: this.profile.email ?? null,
      photoUrl: this.profile.photoUrl ?? null,
      updatedAtMs: Math.max(campaignTs, campaign.resetAtMs ?? 0),
    });
  }

  private handleLocalChange(immediate: boolean): void {
    if (!this.activeUid || crazyGames.isPortalEnvironment) return;
    this.pendingWrite = true;
    if (immediate) {
      this.cancelDebounce();
      void this.flushNow();
      return;
    }
    this.cancelDebounce();
    this.debounceTimer = setTimeout(() => {
      void this.flushNow();
    }, DEBOUNCE_MS);
  }

  private cancelDebounce(): void {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }

  async syncWithCloud(allowGuestMigration = true): Promise<boolean> {
    const uid = this.activeUid;
    if (!uid || crazyGames.isPortalEnvironment) return false;

    this.status = 'syncing';
    this.lastError = null;
    this.emit();

    const readRes = await cloudSaveService.loadPlayerSnapshot(uid);
    if (!readRes.ok) {
      this.status = readRes.offline ? 'offline' : 'error';
      this.lastError = readRes.error ?? 'Cloud read failed.';
      this.pendingWrite = true;
      this.emit();
      return false;
    }

    const local = this.buildLocalSnapshot(uid);
    let finalSnapshot: UnifiedSaveSnapshot;

    if (!readRes.snapshot) {
      if (allowGuestMigration) {
        // First-time Guest -> Google migration: upload local guest progress safely.
        finalSnapshot = { ...local, updatedAtMs: Date.now() };
      } else {
        // Direct account switch to a brand-new account: never leak the previous account's progress!
        const keepSettings = saveManager.exportSnapshot().settings;
        saveManager.resetAllProgress();
        saveManager.current.settings = keepSettings;
        playerDataManager.resetAll();
        playerDataManager.current.playerId = uid;
        finalSnapshot = this.buildLocalSnapshot(uid);
        finalSnapshot.updatedAtMs = Date.now();
      }
    } else if (allowGuestMigration) {
      finalSnapshot = mergeSaveSnapshots(local, readRes.snapshot, uid);
    } else {
      // Account switch directly to another user: restore the target account's cloud save cleanly.
      finalSnapshot = {
        ...readRes.snapshot,
        uid,
        campaign: { ...readRes.snapshot.campaign, playerId: uid },
      };
    }

    // Apply merged snapshot to BOTH existing save managers without deleting either.
    playerDataManager.applySnapshot(finalSnapshot.campaign);
    saveManager.applySnapshot(finalSnapshot.legacy);

    const writeRes = await cloudSaveService.writePlayerSnapshot(uid, {
      ...finalSnapshot,
      updatedAtMs: Math.max(finalSnapshot.updatedAtMs, Date.now()),
    });

    if (!writeRes.ok) {
      this.status = writeRes.offline ? 'offline' : 'error';
      this.lastError = writeRes.error ?? 'Cloud write failed.';
      this.pendingWrite = true;
      this.emit();
      return false;
    }

    this.pendingWrite = false;
    this.lastSyncedAtMs = Date.now();
    this.status = 'synced';
    this.lastError = null;
    this.emit();
    return true;
  }

  async flushNow(): Promise<boolean> {
    const uid = this.activeUid;
    if (!uid || crazyGames.isPortalEnvironment) return false;
    this.cancelDebounce();

    this.status = 'syncing';
    this.emit();

    const snap = this.buildLocalSnapshot(uid);
    snap.updatedAtMs = Math.max(snap.updatedAtMs, Date.now());
    const res = await cloudSaveService.writePlayerSnapshot(uid, snap);
    if (!res.ok) {
      this.status = res.offline ? 'offline' : 'error';
      this.lastError = res.error ?? 'Cloud write failed.';
      this.pendingWrite = true;
      this.emit();
      return false;
    }

    this.pendingWrite = false;
    this.lastSyncedAtMs = Date.now();
    this.status = 'synced';
    this.lastError = null;
    this.emit();
    return true;
  }

  async signInWithGoogle(): Promise<{ ok: boolean; error?: string }> {
    if (crazyGames.isPortalEnvironment) {
      const msg = 'Google Sign-In is disabled inside CrazyGames.';
      this.lastError = msg;
      this.emit();
      return { ok: false, error: msg };
    }
    // Start popup strictly synchronously inside the genuine user-gesture stack BEFORE emitting UI updates.
    const authPromise = firebaseAuth.signInWithGoogle();
    this.status = 'syncing';
    this.lastError = null;
    this.emit();
    const res = await authPromise;
    if (res.redirecting) {
      this.status = 'redirecting';
      this.lastError = null;
      this.emit();
      return { ok: true };
    }
    if (!res.ok) {
      this.status = isFirebaseConfigured() ? 'error' : 'config-missing';
      this.lastError = res.error ?? 'Sign-in failed.';
      this.emit();
      return res;
    }
    return { ok: true };
  }

  async signOut(): Promise<{ ok: boolean; error?: string }> {
    if (this.pendingWrite && this.activeUid) {
      await this.flushNow();
    }
    const res = await firebaseAuth.signOutUser();
    this.activeUid = null;
    this.profile = GUEST_PROFILE;
    this.status = crazyGames.isPortalEnvironment
      ? 'crazygames'
      : isFirebaseConfigured()
        ? 'guest'
        : 'config-missing';
    this.lastError = res.ok ? null : (res.error ?? 'Sign-out failed.');
    this.emit();
    return res;
  }

  statusLabel(): string {
    switch (this.status) {
      case 'synced':
        return 'CLOUD SYNCED';
      case 'redirecting':
        return 'REDIRECTING…';
      case 'syncing':
        return 'SYNCING…';
      case 'offline':
        return 'OFFLINE (QUEUED)';
      case 'crazygames':
        return 'CRAZYGAMES SDK';
      case 'config-missing':
        return 'GUEST (NO CONFIG)';
      case 'error':
        return 'SYNC ERROR';
      default:
        return 'GUEST MODE';
    }
  }
}

export const cloudSync = new CloudSyncController();
