import type Phaser from 'phaser';
import { audioManager, normalizeTrackId, TRACK_CONFIG, TrackId } from '../audio/AudioManager';
import { ALL_CHARACTERS, CharacterEntry, getCharacterById } from '../characters/RosterCatalog';
import { CINE_SHEET_LAYOUT, getCineSheetSpec } from '../characters/CinematicAnimCatalog';
import { getObstacleSpritesForWorld } from '../systems/ObstacleSpriteCatalog';

export const HUB_BG_KEY = 'hub-bg';
export const HUB_BG_PATH = './assets/ui/hub-bg.jpg';

const inFlight = new Map<string, Promise<void>>();
let loaderQueue: Promise<void> = Promise.resolve();

export function isWorldAssetsLoaded(
  worldId: string,
  hasTexture: (key: string) => boolean,
  hasAudio: (key: string) => boolean,
): boolean {
  if (!hasTexture(`bg-${worldId}`)) return false;
  for (const entry of getObstacleSpritesForWorld(worldId)) {
    if (!hasTexture(entry.key)) return false;
  }
  const trackId = normalizeTrackId(worldId);
  if (trackId && !hasAudio(TRACK_CONFIG[trackId].key)) return false;
  return true;
}

export function isCharacterAssetsLoaded(
  character: CharacterEntry,
  hasTexture: (key: string) => boolean,
): boolean {
  return hasTexture(character.previewTextureKey) && hasTexture(character.textureKey);
}

export function areAllCharacterAssetsLoaded(hasTexture: (key: string) => boolean): boolean {
  for (const c of ALL_CHARACTERS) {
    if (!isCharacterAssetsLoaded(c, hasTexture)) return false;
  }
  return true;
}

/**
 * Serializes Phaser loader batches so concurrent lazy requests never collide,
 * duplicate network fetches, or hang on a single failed file.
 */
function runLoaderBatch(
  batchKey: string,
  scene: Phaser.Scene,
  enqueue: () => number,
  onComplete?: () => void,
): Promise<void> {
  const existing = inFlight.get(batchKey);
  if (existing) return existing;

  const task = loaderQueue.then(
    () =>
      new Promise<void>((resolve) => {
        if (!scene?.load || !scene?.textures || !scene?.cache) {
          resolve();
          return;
        }

        const execute = (): void => {
          const queuedCount = enqueue();
          if (queuedCount === 0) {
            onComplete?.();
            resolve();
            return;
          }

          let settled = false;
          const finish = (): void => {
            if (settled) return;
            settled = true;
            scene.load.off('complete', onDone);
            scene.load.off('loaderror', onError);
            onComplete?.();
            resolve();
          };
          const onDone = (): void => finish();
          const onError = (file?: { key?: string; url?: string }): void => {
            console.warn(`[AssetLoader] Failed to load "${file?.key ?? 'unknown'}" (${file?.url ?? ''}).`);
          };

          scene.load.once('complete', onDone);
          scene.load.on('loaderror', onError);
          try {
            scene.load.start();
          } catch (err) {
            console.warn(`[AssetLoader] Loader batch "${batchKey}" failed to start:`, err);
            finish();
          }
        };

        if (scene.load.isLoading()) {
          scene.load.once('complete', execute);
        } else {
          execute();
        }
      }),
  );

  const tracked = task.finally(() => {
    inFlight.delete(batchKey);
  });
  inFlight.set(batchKey, tracked);
  loaderQueue = tracked.catch(() => {});
  return tracked;
}

export function ensureWorldAssets(scene: Phaser.Scene, worldId: string): Promise<void> {
  const hasTex = (k: string): boolean => scene.textures.exists(k);
  const hasAudio = (k: string): boolean => scene.cache.audio.exists(k);
  if (isWorldAssetsLoaded(worldId, hasTex, hasAudio)) return Promise.resolve();

  const trackId = normalizeTrackId(worldId);
  return runLoaderBatch(
    `world:${worldId}`,
    scene,
    () => {
      let queued = 0;
      const bgKey = `bg-${worldId}`;
      if (!scene.textures.exists(bgKey)) {
        scene.load.image(bgKey, `./assets/worlds/${worldId}.jpg`);
        queued += 1;
      }
      for (const entry of getObstacleSpritesForWorld(worldId)) {
        if (!scene.textures.exists(entry.key)) {
          scene.load.image(entry.key, entry.path);
          queued += 1;
        }
      }
      if (trackId) {
        const track = TRACK_CONFIG[trackId];
        if (!scene.cache.audio.exists(track.key)) {
          scene.load.audio(track.key, track.path);
          queued += 1;
        }
      }
      return queued;
    },
    () => {
      if (trackId && scene.cache.audio.exists(TRACK_CONFIG[trackId].key)) {
        audioManager.notifyTrackLoaded(trackId);
      }
    },
  );
}

export function isCharacterCineAssetsLoaded(
  characterId: string,
  hasTexture: (key: string) => boolean,
): boolean {
  const spec = getCineSheetSpec(characterId);
  if (!spec) return true;
  if (!hasTexture(spec.textureKey)) return false;
  if (spec.extraClips) {
    for (const extra of spec.extraClips) {
      if (!hasTexture(extra.textureKey)) return false;
    }
  }
  return true;
}

export function ensureCharacterCinematicAssets(scene: Phaser.Scene, characterId: string): Promise<void> {
  const spec = getCineSheetSpec(characterId);
  if (!spec) return Promise.resolve();
  const hasAll =
    scene.textures.exists(spec.textureKey) &&
    (spec.extraClips?.every((e) => scene.textures.exists(e.textureKey)) ?? true);
  if (hasAll) return Promise.resolve();

  return runLoaderBatch(`char-cine:${characterId}`, scene, () => {
    let queued = 0;
    if (!scene.textures.exists(spec.textureKey)) {
      scene.load.spritesheet(spec.textureKey, spec.sheetPath, {
        frameWidth: CINE_SHEET_LAYOUT.frameWidth,
        frameHeight: CINE_SHEET_LAYOUT.frameHeight,
      });
      queued += 1;
    }
    if (spec.extraClips) {
      for (const extra of spec.extraClips) {
        if (!scene.textures.exists(extra.textureKey)) {
          scene.load.spritesheet(extra.textureKey, extra.sheetPath, {
            frameWidth: CINE_SHEET_LAYOUT.frameWidth,
            frameHeight: CINE_SHEET_LAYOUT.frameHeight,
          });
          queued += 1;
        }
      }
    }
    return queued;
  });
}

export function ensureCharacterAssets(scene: Phaser.Scene, characterId: string): Promise<void> {
  const char = getCharacterById(characterId);
  const hasTex = (k: string): boolean => scene.textures.exists(k);
  if (isCharacterAssetsLoaded(char, hasTex)) return Promise.resolve();

  return runLoaderBatch(`char:${char.id}`, scene, () => {
    let queued = 0;
    if (!scene.textures.exists(char.previewTextureKey)) {
      scene.load.image(char.previewTextureKey, char.path);
      queued += 1;
    }
    if (!scene.textures.exists(char.textureKey)) {
      scene.load.spritesheet(char.textureKey, char.sheetPath, {
        frameWidth: 80,
        frameHeight: 74,
      });
      queued += 1;
    }
    return queued;
  });
}

export function ensureAllCharacterAssets(scene: Phaser.Scene): Promise<void> {
  const hasTex = (k: string): boolean => scene.textures.exists(k);
  if (areAllCharacterAssetsLoaded(hasTex)) return Promise.resolve();

  return runLoaderBatch('chars:all', scene, () => {
    let queued = 0;
    for (const char of ALL_CHARACTERS) {
      if (!scene.textures.exists(char.previewTextureKey)) {
        scene.load.image(char.previewTextureKey, char.path);
        queued += 1;
      }
      if (!scene.textures.exists(char.textureKey)) {
        scene.load.spritesheet(char.textureKey, char.sheetPath, {
          frameWidth: 80,
          frameHeight: 74,
        });
        queued += 1;
      }
    }
    return queued;
  });
}

export function ensureHubBackdrop(scene: Phaser.Scene): Promise<void> {
  if (scene.textures.exists(HUB_BG_KEY)) return Promise.resolve();
  return runLoaderBatch('ui:hub-bg', scene, () => {
    if (scene.textures.exists(HUB_BG_KEY)) return 0;
    scene.load.image(HUB_BG_KEY, HUB_BG_PATH);
    return 1;
  });
}

export function ensureTrackLoaded(scene: Phaser.Scene, trackId: TrackId): Promise<void> {
  const track = TRACK_CONFIG[trackId];
  if (scene.cache.audio.exists(track.key)) {
    audioManager.notifyTrackLoaded(trackId);
    return Promise.resolve();
  }
  return runLoaderBatch(
    `audio:${trackId}`,
    scene,
    () => {
      if (scene.cache.audio.exists(track.key)) return 0;
      scene.load.audio(track.key, track.path);
      return 1;
    },
    () => {
      if (scene.cache.audio.exists(track.key)) {
        audioManager.notifyTrackLoaded(trackId);
      }
    },
  );
}

/** Test-only helper to clear any stale in-flight tracking state. */
export function _resetAssetLoaderForTests(): void {
  inFlight.clear();
  loaderQueue = Promise.resolve();
}
