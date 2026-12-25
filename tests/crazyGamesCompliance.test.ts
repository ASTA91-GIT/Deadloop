import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CrazyGamesIntegration,
  crazyGames,
  navigateToSitePage,
  PUBLIC_SITE_ORIGIN,
} from '../src/platform/CrazyGamesIntegration';

describe('CrazyGames P0 Compliance', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', { value: originalWindow, configurable: true, writable: true });
  });

  it('calls loadingStart and loadingStop once each and avoids duplicates', async () => {
    const loadingStart = vi.fn();
    const loadingStop = vi.fn();
    const gameplayStart = vi.fn();
    const gameplayStop = vi.fn();
    Object.defineProperty(globalThis, 'window', {
      value: {
        CrazyGames: {
          SDK: {
            environment: 'crazygames',
            init: vi.fn().mockResolvedValue(undefined),
            game: { loadingStart, loadingStop, gameplayStart, gameplayStop },
          },
        },
      },
      configurable: true,
      writable: true,
    });

    const cg = new CrazyGamesIntegration();
    await cg.init();

    cg.loadingStart();
    cg.loadingStart();
    expect(loadingStart).toHaveBeenCalledTimes(1);

    cg.loadingStop();
    cg.loadingStop();
    expect(loadingStop).toHaveBeenCalledTimes(1);

    cg.gameplayStart();
    cg.gameplayStart();
    cg.gameplayStop();
    cg.gameplayStop();
    expect(gameplayStart).toHaveBeenCalledTimes(1);
    expect(gameplayStop).toHaveBeenCalledTimes(1);
  });

  it('flushes pending loadingStart once SDK init completes, and cancels if stopped early', async () => {
    const loadingStart = vi.fn();
    const loadingStop = vi.fn();
    Object.defineProperty(globalThis, 'window', {
      value: {
        CrazyGames: {
          SDK: {
            environment: 'crazygames',
            init: vi.fn().mockResolvedValue(undefined),
            game: { loadingStart, loadingStop },
          },
        },
      },
      configurable: true,
      writable: true,
    });

    const cg1 = new CrazyGamesIntegration();
    cg1.loadingStart(); // called before init()
    await cg1.init();
    expect(loadingStart).toHaveBeenCalledTimes(1);
    cg1.loadingStop();
    expect(loadingStop).toHaveBeenCalledTimes(1);

    loadingStart.mockClear();
    loadingStop.mockClear();
    const cg2 = new CrazyGamesIntegration();
    cg2.loadingStart();
    cg2.loadingStop(); // loaded before init() finished
    await cg2.init();
    expect(loadingStart).not.toHaveBeenCalled();
    expect(loadingStop).not.toHaveBeenCalled();
  });

  it('safely no-ops loading lifecycle when CrazyGames SDK is unavailable', async () => {
    Object.defineProperty(globalThis, 'window', {
      value: {},
      configurable: true,
      writable: true,
    });

    const cg = new CrazyGamesIntegration();
    expect(await cg.init()).toBe(false);
    expect(() => cg.loadingStart()).not.toThrow();
    expect(() => cg.loadingStop()).not.toThrow();
    expect(cg.isAvailable).toBe(false);
    expect(cg.isPortalEnvironment).toBe(false);
  });

  it('uses same-tab navigation outside CrazyGames and new-tab inside CrazyGames portal', () => {
    const openSpy = vi.fn();
    const locationMock = { href: 'https://deadloopv1.vercel.app/' };
    Object.defineProperty(globalThis, 'window', {
      value: { location: locationMock, open: openSpy },
      configurable: true,
      writable: true,
    });

    // Standalone (not portal)
    vi.spyOn(crazyGames, 'isPortalEnvironment', 'get').mockReturnValue(false);
    expect(navigateToSitePage('/feedback')).toBe('same-tab');
    expect(locationMock.href).toBe('/feedback');
    expect(openSpy).not.toHaveBeenCalled();

    // Embedded CrazyGames portal
    locationMock.href = 'https://games.crazygames.com/en_US/deadloop/index.html';
    vi.spyOn(crazyGames, 'isPortalEnvironment', 'get').mockReturnValue(true);
    expect(navigateToSitePage('/credits')).toBe('new-tab');
    expect(locationMock.href).toBe('https://games.crazygames.com/en_US/deadloop/index.html');
    expect(openSpy).toHaveBeenCalledWith(`${PUBLIC_SITE_ORIGIN}/credits`, '_blank', 'noopener,noreferrer');
  });
});
