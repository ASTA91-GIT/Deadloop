import { GUEST_PROFILE, PlayerProfile } from '../core/PlayerProfile';

interface CrazyGamesSDKShape {
  init?: () => Promise<void>;
  environment?: string;
  game?: {
    settings?: {
      muteAudio?: boolean;
    };
    addSettingsChangeListener?: (cb: (settings: { muteAudio?: boolean }) => void) => void;
    removeSettingsChangeListener?: (cb: (settings: { muteAudio?: boolean }) => void) => void;
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
  };
  ad?: {
    requestAd?: (
      type: 'midgame' | 'rewarded',
      callbacks: {
        adStarted?: () => void;
        adFinished?: () => void;
        adError?: (err: unknown) => void;
      },
    ) => void;
  };
  user?: {
    getUser?: () => Promise<{ username?: string; userId?: string } | null>;
  };
  data?: {
    getItem?: (key: string) => string | null;
    setItem?: (key: string, value: string) => void;
    removeItem?: (key: string) => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDKShape;
    };
  }
}

export interface AdCallbacks {
  onStart?: () => void;
  onFinish?: () => void;
  onError?: (err: unknown) => void;
}

/**
 * Isolated wrapper for the official CrazyGames HTML5 SDK (v3).
 * Never fakes SDK success: gracefully reports unavailable status outside the CrazyGames portal
 * and falls back safely to guest mode & localStorage during local/Vercel dev previews.
 */
export class CrazyGamesIntegration {
  private sdk: CrazyGamesSDKShape | null = null;
  private initialized = false;
  private loadingActive = false;
  private pendingLoadingStart = false;
  private gameplayActive = false;
  private audioMuteListeners = new Set<(muted: boolean) => void>();
  private settingsListenerBound = false;
  private platformMuteAudio = false;

  get isAvailable(): boolean {
    return this.initialized && this.sdk !== null;
  }

  /**
   * True ONLY when genuinely running inside the live CrazyGames portal iframe.
   * Outside CrazyGames (e.g. standalone Vercel or localhost), SDK v3 initializes
   * in `local` or `disabled` mode and MUST NOT block standalone Firebase Auth.
   */
  get isPortalEnvironment(): boolean {
    return this.isAvailable && this.sdk?.environment === 'crazygames';
  }

  async init(): Promise<boolean> {
    if (this.initialized) return this.sdk !== null;
    this.initialized = true;

    if (typeof window === 'undefined' || !window.CrazyGames?.SDK) {
      this.sdk = null;
      return false;
    }

    try {
      const candidate = window.CrazyGames.SDK;
      if (typeof candidate.init === 'function') {
        await candidate.init();
      }
      this.sdk = candidate;
      this.syncAudioSettingsFromSdk();
      if (this.pendingLoadingStart && !this.loadingActive) {
        this.pendingLoadingStart = false;
        this.dispatchLoadingStart();
      }
      return true;
    } catch {
      this.sdk = null;
      return false;
    }
  }

  /** Returns true when CrazyGames portal settings request muted game audio. */
  isAudioMuted(): boolean {
    if (typeof this.sdk?.game?.settings?.muteAudio === 'boolean') {
      return this.sdk.game.settings.muteAudio;
    }
    return this.platformMuteAudio;
  }

  /** Subscribes to CrazyGames muteAudio updates; returns an unsubscribe function. */
  onAudioMuteChange(cb: (muted: boolean) => void): () => void {
    this.audioMuteListeners.add(cb);
    cb(this.isAudioMuted());
    return () => {
      this.audioMuteListeners.delete(cb);
    };
  }

  private syncAudioSettingsFromSdk(): void {
    if (!this.sdk?.game) return;
    if (typeof this.sdk.game.settings?.muteAudio === 'boolean') {
      this.applyPlatformMute(this.sdk.game.settings.muteAudio);
    }
    if (!this.settingsListenerBound && typeof this.sdk.game.addSettingsChangeListener === 'function') {
      this.settingsListenerBound = true;
      try {
        this.sdk.game.addSettingsChangeListener((next) => {
          if (typeof next?.muteAudio === 'boolean') {
            this.applyPlatformMute(next.muteAudio);
          }
        });
      } catch {
        this.settingsListenerBound = false;
      }
    }
  }

  private applyPlatformMute(muted: boolean): void {
    this.platformMuteAudio = Boolean(muted);
    for (const cb of this.audioMuteListeners) {
      cb(this.platformMuteAudio);
    }
  }

  async getUserProfile(): Promise<PlayerProfile> {
    if (!this.sdk?.user?.getUser) return GUEST_PROFILE;
    try {
      const user = await this.sdk.user.getUser();
      if (!user || !user.username) return GUEST_PROFILE;
      return {
        id: user.userId ?? 'cg-user',
        username: user.username.slice(0, 18),
        isAuthenticated: true,
        source: 'crazygames',
      };
    } catch {
      return GUEST_PROFILE;
    }
  }

  private dispatchLoadingStart(): void {
    this.loadingActive = true;
    try {
      this.sdk?.game?.loadingStart?.();
    } catch {
      // Ignore portal-side SDK errors without disrupting loading.
    }
  }

  /** Reports initial asset loading start to CrazyGames SDK v3 (deduplicated & init-safe). */
  loadingStart(): void {
    if (this.loadingActive) return;
    if (!this.initialized) {
      this.pendingLoadingStart = true;
      return;
    }
    if (!this.sdk) return;
    this.dispatchLoadingStart();
  }

  /** Reports initial asset loading completion to CrazyGames SDK v3 (deduplicated). */
  loadingStop(): void {
    this.pendingLoadingStart = false;
    if (!this.loadingActive) return;
    this.loadingActive = false;
    try {
      this.sdk?.game?.loadingStop?.();
    } catch {
      // Ignore portal-side SDK errors without disrupting gameplay entry.
    }
  }

  gameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    try {
      this.sdk?.game?.gameplayStart?.();
    } catch {
      // Ignore portal-side SDK errors without disrupting gameplay.
    }
  }

  gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    try {
      this.sdk?.game?.gameplayStop?.();
    } catch {
      // Ignore portal-side SDK errors.
    }
  }

  happytime(): void {
    try {
      this.sdk?.game?.happytime?.();
    } catch {
      // Optional portal celebration event.
    }
  }

  requestAd(type: 'midgame' | 'rewarded', callbacks: AdCallbacks = {}): boolean {
    if (!this.sdk?.ad?.requestAd) {
      callbacks.onFinish?.();
      return false;
    }
    try {
      this.sdk.ad.requestAd(type, {
        adStarted: () => {
          this.gameplayStop();
          callbacks.onStart?.();
        },
        adFinished: () => {
          callbacks.onFinish?.();
        },
        adError: (err) => {
          callbacks.onError?.(err);
          callbacks.onFinish?.();
        },
      });
      return true;
    } catch (err) {
      callbacks.onError?.(err);
      callbacks.onFinish?.();
      return false;
    }
  }

  readData(key: string): string | null {
    try {
      if (this.sdk?.data?.getItem) {
        return this.sdk.data.getItem(key);
      }
    } catch {
      // Fall through to localStorage.
    }
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  writeData(key: string, value: string): boolean {
    try {
      if (this.sdk?.data?.setItem) {
        this.sdk.data.setItem(key, value);
        return true;
      }
    } catch {
      // Fall through to localStorage.
    }
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, value);
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }
}

export const PUBLIC_SITE_ORIGIN = 'https://deadloopv1.vercel.app';

/**
 * Navigates to a standalone site page (`/feedback`, `/credits`) safely:
 * - On the standalone website, keeps standard same-tab navigation.
 * - Inside the embedded CrazyGames portal iframe, opens the public site page in a new tab
 *   so the live game session is never replaced or broken.
 */
export function navigateToSitePage(path: '/feedback' | '/credits'): 'same-tab' | 'new-tab' | 'noop' {
  if (typeof window === 'undefined') return 'noop';
  if (crazyGames.isPortalEnvironment) {
    window.open(`${PUBLIC_SITE_ORIGIN}${path}`, '_blank', 'noopener,noreferrer');
    return 'new-tab';
  }
  window.location.href = path;
  return 'same-tab';
}

export const crazyGames = new CrazyGamesIntegration();
