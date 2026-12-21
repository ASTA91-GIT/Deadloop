import { crazyGames } from '../platform/CrazyGamesIntegration';
import { cloudSaveService } from '../platform/CloudSaveService';
import { consumeAuthReturnTab, firebaseAuth, RedirectOutcome } from '../platform/FirebaseAuthService';
import { isFirebaseConfigured } from '../platform/FirebaseConfig';
import { playerDataManager } from './PlayerDataManager';
import { GUEST_PROFILE, PlayerProfile } from './PlayerProfile';
import { createEmptySaveData } from './SaveData';
import {
  createUnifiedSnapshot,
  mergeSaveSnapshots,
  snapshotHasProgress,
  UnifiedSaveSnapshot,
} from './SaveMerge';
import { createDefaultSave, saveManager } from './SaveManager';

export type SyncStatus =
  | 'guest'
  | 'config-missing'
  | 'crazygames'
  | 'redirecting'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export const GUEST_BACKUP_V1_KEY = 'deadloop_guest_backup_v1';
export const GUEST_BACKUP_V3_KEY = 'deadloop_guest_backup_v3';

const DEBOUNCE_MS = 3500;
const CRAZYGAMES_INIT_TIMEOUT_MS = 1200;

export interface CloudSyncDeps {
  loadPlayerSnapshot: typeof cloudSaveService.loadPlayerSnapshot;
  writePlayerSnapshot: typeof cloudSaveService.writePlayerSnapshot;
  isConfigured: () => boolean;
  isPortal: () => boolean;
}

const DEFAULT_SYNC_DEPS: CloudSyncDeps = {
  loadPlayerSnapshot: (uid) => cloudSaveService.loadPlayerSnapshot(uid),
  writePlayerSnapshot: (uid, snap) => cloudSaveService.writePlayerSnapshot(uid, snap),
  isConfigured: () => isFirebaseConfigured(),
  isPortal: () => crazyGames.isPortalEnvironment,
};

function writeGuestRecoveryBackup(snapshot: UnifiedSaveSnapshot): void {
  if (!snapshotHasProgress(snapshot)) return;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    // Keep one-time recovery snapshot before any guest -> cloud overwrite.
    window.localStorage.setItem(GUEST_BACKUP_V3_KEY, JSON.stringify(snapshot.campaign));
    window.localStorage.setItem(GUEST_BACKUP_V1_KEY, JSON.stringify(snapshot.legacy));
  } catch {
    // Non-fatal backup write.
  }
}

/**
 * Coordinates identity & automatic cloud synchronization across:
 *   - Standalone Web / Vercel: Firebase Google Auth + Firestore `players/{uid}`
 *   - CrazyGames Portal: Native CrazyGames Auth & Data Module (Google OAuth disabled!)
 *   - Offline / Unconfigured: Guest Mode backed by localStorage only (no cloud sync)
 *
 * Guarantees:
 *   - Deduplicates same-UID auth events (e.g., `onAuthStateChanged` + `getRedirectResult`).
 *   - Serializes concurrent cloud sync calls so reads/writes never race.
 *   - Only a genuine Account A -> Account B transition is treated as an account switch.
 *   - Never stamps `resetAtMs` or wipes progress automatically when a cloud doc is missing.
 *   - Assigns Google `displayName` once as the initial Runner Name default (if uncustomized),
 *     and preserves customized Runner Names permanently across logins and devices.
 */
export class CloudSyncController {
  private readonly deps: CloudSyncDeps;
  private profile: PlayerProfile = GUEST_PROFILE;
  private status: SyncStatus = 'guest';
  private lastSyncedAtMs = 0;
  private lastError: string | null = null;
  private pendingWrite = false;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private activeUid: string | null = null;
  private lastSignedInUid: string | null = null;
  private inFlightSync: Promise<boolean> | null = null;
  private syncEpoch = 0;
  private syncedOnceForUid = new Set<string>();
  private readonly listeners = new Set<() => void>();
  private initialized = false;

  constructor(deps: Partial<CloudSyncDeps> = {}) {
    this.deps = { ...DEFAULT_SYNC_DEPS, ...deps };
  }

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

  get canUseGoogleAuth(): boolean {
    return !this.deps.isPortal() && this.deps.isConfigured();
  }

  get isCrazyGamesPortal(): boolean {
    return this.deps.isPortal();
  }

  get hasCloudSyncAccess(): boolean {
    return this.profile.isAuthenticated && this.profile.source === 'firebase' && Boolean(this.activeUid);
  }

  /** Eagerly initializes Firebase Auth & resolver iframe so clicks retain transient user activation. */
  warmupAuth(): void {
    if (this.deps.isPortal() || !this.deps.isConfigured()) return;
    firebaseAuth.warmup();
  }

  /** Consumes any pending redirect-return target tab set before `signInWithRedirect()`. */
  consumeRedirectReturnTab(): 'profile' | null {
    return consumeAuthReturnTab();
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
    if (this.deps.isPortal()) {
      this.profile = await crazyGames.getUserProfile();
      this.status = 'crazygames';
      this.lastError = null;
      this.emit();
      return;
    }

    if (!this.deps.isConfigured()) {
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

  /** Applies Google displayName strictly once if Runner Name is still default and never customized. */
  private applyInitialGoogleDisplayName(profile: PlayerProfile): void {
    const rawGoogleName = profile.googleDisplayName?.trim();
    if (!rawGoogleName) return;

    const cleanName = rawGoogleName.slice(0, 18).toUpperCase();
    const isCustomized = Boolean(
      saveManager.current.profile.displayNameCustomized ||
      playerDataManager.current.displayNameCustomized,
    );
    const currentName = saveManager.current.profile.displayName;
    if (!isCustomized && (!currentName || currentName === 'RUNNER_01')) {
      saveManager.current.profile.displayName = cleanName;
      playerDataManager.current.displayName = cleanName;
    }
  }

  /** Public entry point for auth state transitions (deduplicates same-UID duplicate events). */
  async onAuthChanged(nextProfile: PlayerProfile): Promise<void> {
    const prevUid = this.activeUid;

    if (!nextProfile.isAuthenticated || nextProfile.source !== 'firebase') {
      this.syncEpoch += 1;
      this.profile = nextProfile;
      this.activeUid = null;
      this.status = this.deps.isConfigured() ? 'guest' : 'config-missing';
      this.lastError = null;
      this.cancelDebounce();
      this.emit();
      return;
    }

    const nextUid = nextProfile.id;
    this.profile = nextProfile;

    // DEDUPLICATE: If we already handled this exact active UID (e.g., onAuthStateChanged + getRedirectResult),
    // wait on any in-flight sync instead of starting a second call or treating it as an account switch!
    if (prevUid === nextUid) {
      this.applyInitialGoogleDisplayName(nextProfile);
      if (this.inFlightSync) {
        await this.inFlightSync;
        return;
      }
      if (this.syncedOnceForUid.has(nextUid)) {
        return;
      }
    }

    // Genuine account switch occurs ONLY when switching from a DIFFERENT authenticated UID (Account A -> Account B),
    // including across reloads where `playerDataManager.current.playerId` belongs to Account A.
    const localOwnerId = playerDataManager.current.playerId;
    const isAccountSwitch =
      (this.lastSignedInUid !== null && this.lastSignedInUid !== nextUid) ||
      (localOwnerId !== 'guest' && localOwnerId !== '' && localOwnerId !== nextUid);

    if (isAccountSwitch) {
      this.syncEpoch += 1;
    }
    this.activeUid = nextUid;
    this.lastSignedInUid = nextUid;

    if (!isAccountSwitch) {
      // Guest -> Account (or same account reload): preserve local progress & assign initial Google name if default.
      this.applyInitialGoogleDisplayName(nextProfile);
      playerDataManager.current.playerId = nextUid;
    }

    await this.syncWithCloud(!isAccountSwitch);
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
    // Mandatory auth policy: guests save locally only and never write to Firestore.
    if (!this.activeUid || !this.profile.isAuthenticated || this.deps.isPortal()) return;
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

  private runSerializedSync(task: () => Promise<boolean>): Promise<boolean> {
    const next = (this.inFlightSync ? this.inFlightSync.catch(() => false) : Promise.resolve(false))
      .then(() => task());
    this.inFlightSync = next;
    void next.finally(() => {
      if (this.inFlightSync === next) {
        this.inFlightSync = null;
      }
    });
    return next;
  }

  async syncWithCloud(allowGuestMigration = true): Promise<boolean> {
    // Mandatory authentication policy: prompt guest cleanly without discarding local progress.
    if (this.deps.isPortal()) return false;
    if (!this.activeUid || !this.profile.isAuthenticated || this.profile.source !== 'firebase') {
      this.lastError = 'Sign in with Google to enable cloud saves and cross-device sync. Progress is currently saved locally only.';
      this.emit();
      return false;
    }

    return this.runSerializedSync(async () => {
      const uid = this.activeUid;
      const epoch = this.syncEpoch;
      if (!uid) return false;

      this.status = 'syncing';
      this.lastError = null;
      this.emit();

      const readRes = await this.deps.loadPlayerSnapshot(uid);
      if (epoch !== this.syncEpoch || this.activeUid !== uid) return false;
      if (!readRes.ok) {
        this.status = readRes.offline ? 'offline' : 'error';
        this.lastError = readRes.error ?? 'Cloud read failed. Local progress was preserved.';
        this.pendingWrite = true;
        this.emit();
        return false;
      }

      const local = this.buildLocalSnapshot(uid);
      let finalSnapshot: UnifiedSaveSnapshot;
      let shouldWriteCloud = true;

      if (!readRes.snapshot) {
        if (allowGuestMigration) {
          // Guest -> Google migration: keep ALL local progress (levels, shards, deaths, name) intact.
          writeGuestRecoveryBackup(local);
          finalSnapshot = { ...local, uid, updatedAtMs: Math.max(local.updatedAtMs, Date.now()) };
        } else {
          // Genuine Account A -> Account B where B has NO cloud document yet:
          // Do NOT leak Account A's progress, do NOT stamp resetAtMs, and do NOT write an empty snapshot to Firestore!
          const keepSettings = saveManager.exportSnapshot().settings;
          const emptyCampaign = createEmptySaveData();
          emptyCampaign.playerId = uid;
          emptyCampaign.resetAtMs = 0;
          const emptyLegacy = createDefaultSave();
          emptyLegacy.settings = keepSettings;
          finalSnapshot = createUnifiedSnapshot(uid, emptyLegacy, emptyCampaign, {
            email: this.profile.email ?? null,
            photoUrl: this.profile.photoUrl ?? null,
            updatedAtMs: 0,
          });
          // Still assign Account B's initial Google displayName if available!
          const gName = this.profile.googleDisplayName?.trim();
          if (gName) {
            const clean = gName.slice(0, 18).toUpperCase();
            finalSnapshot.displayName = clean;
            finalSnapshot.campaign.displayName = clean;
            finalSnapshot.legacy.profile.displayName = clean;
          }
          shouldWriteCloud = false;
        }
      } else if (allowGuestMigration) {
        writeGuestRecoveryBackup(local);
        finalSnapshot = mergeSaveSnapshots(local, readRes.snapshot, uid);
      } else {
        // Genuine Account A -> Account B where B already HAS a cloud save: restore Account B cleanly.
        finalSnapshot = {
          ...readRes.snapshot,
          uid,
          campaign: { ...readRes.snapshot.campaign, playerId: uid },
        };
        // If Account B's saved name is still default uncustomized RUNNER_01, apply initial Google displayName.
        const gName = this.profile.googleDisplayName?.trim();
        const isCustom = Boolean(
          finalSnapshot.campaign.displayNameCustomized || finalSnapshot.legacy.profile.displayNameCustomized,
        );
        if (gName && !isCustom && finalSnapshot.displayName === 'RUNNER_01') {
          const clean = gName.slice(0, 18).toUpperCase();
          finalSnapshot.displayName = clean;
          finalSnapshot.campaign.displayName = clean;
          finalSnapshot.legacy.profile.displayName = clean;
        }
      }

      // Apply merged/restored snapshot to BOTH existing save managers without deleting either.
      playerDataManager.applySnapshot(finalSnapshot.campaign);
      saveManager.applySnapshot(finalSnapshot.legacy);

      if (shouldWriteCloud) {
        const writePayload: UnifiedSaveSnapshot = {
          ...finalSnapshot,
          updatedAtMs: Math.max(finalSnapshot.updatedAtMs, Date.now()),
        };
        const writeRes = await this.deps.writePlayerSnapshot(uid, writePayload);
        if (epoch !== this.syncEpoch || this.activeUid !== uid) return false;
        if (!writeRes.ok) {
          this.status = writeRes.offline ? 'offline' : 'error';
          this.lastError = writeRes.error ?? 'Cloud write failed. Local progress was preserved.';
          this.pendingWrite = true;
          this.emit();
          return false;
        }
      }

      this.pendingWrite = false;
      this.syncedOnceForUid.add(uid);
      this.lastSyncedAtMs = Date.now();
      this.status = 'synced';
      this.lastError = null;
      this.emit();
      return true;
    });
  }

  async flushNow(): Promise<boolean> {
    if (this.deps.isPortal()) return false;
    if (!this.activeUid || !this.profile.isAuthenticated || this.profile.source !== 'firebase') {
      this.lastError = 'Sign in with Google to enable cloud saves. Progress is saved locally only.';
      this.emit();
      return false;
    }

    return this.runSerializedSync(async () => {
      const uid = this.activeUid;
      const epoch = this.syncEpoch;
      if (!uid) return false;
      this.cancelDebounce();

      this.status = 'syncing';
      this.emit();

      const snap = this.buildLocalSnapshot(uid);
      snap.updatedAtMs = Math.max(snap.updatedAtMs, Date.now());
      const res = await this.deps.writePlayerSnapshot(uid, snap);
      if (epoch !== this.syncEpoch || this.activeUid !== uid) return false;
      if (!res.ok) {
        this.status = res.offline ? 'offline' : 'error';
        this.lastError = res.error ?? 'Cloud write failed. Local progress was preserved.';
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
    });
  }

  async signInWithGoogle(): Promise<{ ok: boolean; error?: string }> {
    if (this.deps.isPortal()) {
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
      this.status = this.deps.isConfigured() ? 'error' : 'config-missing';
      this.lastError = res.error ?? 'Sign-in failed. Local progress was preserved.';
      this.emit();
      return res;
    }
    return { ok: true };
  }

  async signOut(): Promise<{ ok: boolean; error?: string }> {
    if (this.pendingWrite && this.activeUid) {
      await this.flushNow();
    }
    this.syncEpoch += 1;
    const res = await firebaseAuth.signOutUser();
    this.activeUid = null;
    this.profile = GUEST_PROFILE;
    this.status = this.deps.isPortal()
      ? 'crazygames'
      : this.deps.isConfigured()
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
        return 'LOCAL ONLY';
      case 'error':
        return 'SYNC ERROR';
      default:
        return 'LOCAL GUEST';
    }
  }
}

export const cloudSync = new CloudSyncController();
