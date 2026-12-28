import Phaser from 'phaser';
import { TRACK_CONFIG } from '../audio/AudioManager';
import { DEFAULT_CHARACTER_ID, getCharacterById } from '../characters/RosterCatalog';
import { getObstacleSpritesForWorld } from '../systems/ObstacleSpriteCatalog';
import { cloudSync } from '../core/CloudSyncController';
import { DISPLAY, FONT_FAMILY, GAME_TITLE } from '../core/GameConfig';
import { saveManager } from '../core/SaveManager';
import { SceneKeys } from '../core/SceneKeys';
import { crazyGames } from '../platform/CrazyGamesIntegration';
import { BaseScene } from './BaseScene';

/**
 * Distinct, non-map-themed Boot Loading Screen inspired by the 2097 Loop Engine Kernel.
 * Cold obsidian-emerald palette with animated orbital rings, telemetry brackets,
 * and a segmented progress bar — visually separate from all 4 campaign worlds.
 */
export class PreloadScene extends BaseScene {
  private ringGraphics?: Phaser.GameObjects.Graphics;
  private progressBar?: Phaser.GameObjects.Graphics;
  private statusText?: Phaser.GameObjects.Text;
  private phaseText?: Phaser.GameObjects.Text;
  private loadProgress = 0;
  private elapsedSec = 0;

  constructor() {
    super(SceneKeys.PRELOAD);
  }

  preload(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();

    this.loadProgress = 0;
    this.elapsedSec = 0;
    crazyGames.loadingStart();
    if (typeof document !== 'undefined' && document.fonts?.load) {
      void document.fonts.load('16px "Aero"');
    }
    this.cameras.main.setBackgroundColor(0x05080d);
    this.buildKernelBackdrop();
    this.buildLoadingVisuals();

    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => {
      this.loadProgress = value;
      this.drawProgress(value);
    });

    this.load.on(Phaser.Loader.Events.COMPLETE, () => {
      this.loadProgress = 1;
      this.drawProgress(1);
    });

    // Essential-only boot pack (~2.5 MB vs 8.35 MB — 70% smaller):
    // Menu centerpiece (Prism Fracture menu-bg + logo), World 1 gameplay, default/equipped runner, and Lobby + Ashfall OSTs.
    // Worlds 2–4, hub backdrop, remaining 21 runners, and other OSTs load lazily via AssetLoader.
    this.load.image('deadloop-logo', './assets/ui/deadloop-logo.png');
    this.load.image('menu-bg', './assets/ui/menu-bg.jpg');
    this.load.image('bg-world-01', './assets/worlds/world-01.jpg');
    for (const entry of getObstacleSpritesForWorld('world-01')) {
      this.load.image(entry.key, entry.path);
    }

    const essentialChars = [getCharacterById(DEFAULT_CHARACTER_ID)];
    const equipped = saveManager.getActiveCharacter();
    if (equipped.id !== essentialChars[0].id) {
      essentialChars.push(equipped);
    }
    for (const char of essentialChars) {
      if (!this.textures.exists(char.previewTextureKey)) {
        this.load.image(char.previewTextureKey, char.path);
      }
      if (!this.textures.exists(char.textureKey)) {
        this.load.spritesheet(char.textureKey, char.sheetPath, {
          frameWidth: 80,
          frameHeight: 74,
        });
      }
    }

    for (const trackId of ['menu', 'world-01'] as const) {
      const track = TRACK_CONFIG[trackId];
      if (!this.cache.audio.exists(track.key)) {
        this.load.audio(track.key, track.path);
      }
    }
  }

  create(): void {
    crazyGames.loadingStop();
    this.cameras.main.fadeOut(120, 5, 8, 13);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const returnTab = cloudSync.consumeRedirectReturnTab();
      if (returnTab === 'profile') {
        this.scene.start(SceneKeys.OPTIONS_HUB, { tab: 'profile' });
      } else {
        this.scene.start(SceneKeys.MENU);
      }
    });
  }

  override update(_time: number, delta: number): void {
    this.elapsedSec += Math.min(delta, 50) / 1000;
    this.drawOrbitalCore();
  }

  private buildKernelBackdrop(): void {
    const g = this.add.graphics().setDepth(1);
    const pad = 600;

    // Deep obsidian slate fill bleeding past ultrawide/tall viewports.
    g.fillStyle(0x05080d, 1);
    g.fillRect(-pad, -pad, DISPLAY.WIDTH + pad * 2, DISPLAY.HEIGHT + pad * 2);

    // Subtle precision blueprint grid.
    g.lineStyle(1, 0x10222a, 0.55);
    for (let x = -128; x <= DISPLAY.WIDTH + 128; x += 64) {
      g.beginPath();
      g.moveTo(x, -pad);
      g.lineTo(x, DISPLAY.HEIGHT + pad);
      g.strokePath();
    }
    for (let y = -128; y <= DISPLAY.HEIGHT + 128; y += 64) {
      g.beginPath();
      g.moveTo(-pad, y);
      g.lineTo(DISPLAY.WIDTH + pad, y);
      g.strokePath();
    }

    // Minimal corner telemetry brackets (cold ice-teal).
    g.fillStyle(0x38d9a9, 0.8);
    g.fillRect(40, 36, 36, 2);
    g.fillRect(40, 36, 2, 36);
    g.fillRect(DISPLAY.WIDTH - 76, 36, 36, 2);
    g.fillRect(DISPLAY.WIDTH - 42, 36, 2, 36);
    g.fillRect(40, DISPLAY.HEIGHT - 38, 36, 2);
    g.fillRect(40, DISPLAY.HEIGHT - 72, 2, 36);
    g.fillRect(DISPLAY.WIDTH - 76, DISPLAY.HEIGHT - 38, 36, 2);
    g.fillRect(DISPLAY.WIDTH - 42, DISPLAY.HEIGHT - 72, 2, 36);

    // Corner boot metadata.
    this.add
      .text(56, 48, 'SYS // 2097.11.04', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#4e8a8d',
        letterSpacing: 2,
      })
      .setDepth(4);

    this.add
      .text(DISPLAY.WIDTH - 56, 48, 'LOOP ENGINE KERNEL', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#4e8a8d',
        letterSpacing: 2,
      })
      .setOrigin(1, 0)
      .setDepth(4);

    this.add
      .text(DISPLAY.WIDTH / 2, DISPLAY.HEIGHT - 44, 'TIMELINE INTEGRITY CHECK  ·  STANDBY', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: '#3c6e71',
        letterSpacing: 3,
      })
      .setOrigin(0.5)
      .setDepth(4);

    this.ringGraphics = this.add.graphics().setDepth(2);
  }

  private drawOrbitalCore(): void {
    const g = this.ringGraphics;
    if (!g) return;
    g.clear();

    const cx = DISPLAY.WIDTH / 2;
    const cy = DISPLAY.HEIGHT / 2 - 44;
    const t = this.elapsedSec;

    // Soft core radial glow.
    g.fillStyle(0x38d9a9, 0.08 + Math.sin(t * 2.2) * 0.025);
    g.fillCircle(cx, cy, 118);

    // Outer dashed orbital arc rotating clockwise.
    g.lineStyle(2, 0x2ec4b6, 0.35);
    for (let i = 0; i < 6; i += 1) {
      const start = t * 0.55 + (i * Math.PI) / 3;
      g.beginPath();
      g.arc(cx, cy, 128, start, start + 0.58);
      g.strokePath();
    }

    // Inner precision arc rotating counter-clockwise.
    g.lineStyle(2.5, 0x9bf6ff, 0.5);
    for (let i = 0; i < 3; i += 1) {
      const start = -t * 0.9 + (i * Math.PI * 2) / 3;
      g.beginPath();
      g.arc(cx, cy, 94, start, start + 0.95);
      g.strokePath();
    }

    // Orbiting telemetry node.
    const nx = cx + Math.cos(t * 1.6) * 128;
    const ny = cy + Math.sin(t * 1.6) * 128;
    g.fillStyle(0xe0fbfc, 1);
    g.fillCircle(nx, ny, 3.5);
  }

  private buildLoadingVisuals(): void {
    const cx = DISPLAY.WIDTH / 2;
    const cy = DISPLAY.HEIGHT / 2;

    this.add
      .text(cx, cy - 44, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '58px',
        fontStyle: 'bold',
        color: '#e0fbfc',
        letterSpacing: 14,
      })
      .setOrigin(0.5)
      .setDepth(5);

    this.phaseText = this.add
      .text(cx, cy + 56, 'MOUNTING ECHO ARCHIVE…', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#76c7c0',
        letterSpacing: 2.5,
      })
      .setOrigin(0.5)
      .setDepth(5);

    this.statusText = this.add
      .text(cx, cy + 108, '0%', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e0fbfc',
        letterSpacing: 3,
      })
      .setOrigin(0.5)
      .setDepth(5);

    this.progressBar = this.add.graphics().setDepth(5);
    this.drawProgress(this.loadProgress);
  }

  private drawProgress(progress: number): void {
    const clamped = Math.max(0, Math.min(1, progress));
    const pct = Math.round(clamped * 100);

    if (this.statusText) {
      this.statusText.setText(clamped >= 1 ? 'SYSTEM ONLINE' : `${pct}%`);
    }
    if (this.phaseText) {
      this.phaseText.setText(
        clamped >= 1
          ? 'SYNCHRONIZATION COMPLETE'
          : clamped >= 0.7
            ? 'CALIBRATING TIMELINE DRIFT…'
            : clamped >= 0.35
              ? 'INDEXING 22 MEMORY SIGNATURES…'
              : 'MOUNTING ECHO ARCHIVE…',
      );
    }

    if (!this.progressBar) return;
    const segments = 24;
    const segW = 12;
    const segH = 8;
    const gap = 4;
    const totalW = segments * segW + (segments - 1) * gap;
    const startX = DISPLAY.WIDTH / 2 - totalW / 2;
    const y = DISPLAY.HEIGHT / 2 + 80;
    const filled = Math.round(clamped * segments);

    this.progressBar.clear();
    for (let i = 0; i < segments; i += 1) {
      const sx = startX + i * (segW + gap);
      if (i < filled) {
        const col = i > segments * 0.75 ? 0x9bf6ff : 0x38d9a9;
        this.progressBar.fillStyle(col, 1);
      } else {
        this.progressBar.fillStyle(0x13262e, 0.9);
      }
      this.progressBar.fillRect(sx, y, segW, segH);
    }
  }

  protected override onBeforeCleanup(): void {
    this.ringGraphics = undefined;
    this.statusText = undefined;
    this.phaseText = undefined;
    this.progressBar = undefined;
  }
}
