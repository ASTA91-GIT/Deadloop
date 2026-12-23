import Phaser from 'phaser';
import { musicEngine } from '../audio/MusicEngine';
import { soundFX } from '../audio/SoundFX';
import { DEFAULT_CHARACTER_ID, getCharacterById } from '../characters/RosterCatalog';
import { cloudSync } from '../core/CloudSyncController';
import { DISPLAY, FONT_FAMILY, GAME_VERSION } from '../core/GameConfig';
import { gameEvents } from '../core/EventBus';
import { resetTransientGameState } from '../core/GameState';
import { getGraphicsProfile } from '../core/GraphicsSettings';
import { playerDataManager } from '../core/PlayerDataManager';
import { saveManager } from '../core/SaveManager';
import { HubTabId, SceneKeys } from '../core/SceneKeys';
import { ALL_LEVELS, WORLD_CATALOG } from '../levels/WorldCatalog';
import { BACKDROP_PAD_X, BACKDROP_PAD_Y } from '../ui/SunburstBackdrop';
import { isTouchDevice } from '../ui/TouchControls';
import { BaseScene } from './BaseScene';

interface EmberMote {
  x: number;
  y: number;
  r: number;
  vy: number;
  drift: number;
  alpha: number;
  gold: boolean;
}

const WORLD_PILLS: ReadonlyArray<{ id: string; label: string; color: number }> = [
  { id: 'world-01', label: 'ASHFALL', color: 0xf58835 },
  { id: 'world-02', label: 'IRONWOMB', color: 0x6fb3b8 },
  { id: 'world-03', label: 'GLITCHBONE', color: 0x00ff99 },
  { id: 'world-04', label: 'ZERO-PULSE', color: 0xffe377 },
];

/**
 * Concept A — ZERO-PULSE CENTERPIECE Landing Screen.
 * Full-bleed edge-to-edge Loop Engine vista aligned dead-center behind the official
 * cracked-infinity DEADLOOP logo, bold molten-orange CONTINUE hero CTA, sleek glass
 * navigation buttons, 4-world quick-jump pills, live account badge, and slim progress bar.
 */
export class MenuScene extends BaseScene {
  private ambientGfx?: Phaser.GameObjects.Graphics;
  private logoImg?: Phaser.GameObjects.Image;
  private accountPillText?: Phaser.GameObjects.Text;
  private accountDot?: Phaser.GameObjects.Arc;
  private motes: EmberMote[] = [];
  private elapsedSec = 0;

  constructor() {
    super(SceneKeys.MENU);
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();
    resetTransientGameState();

    this.elapsedSec = 0;
    this.cameras.main.setBackgroundColor(0x06050e);

    // Ensure equipped character stays valid (protects old saves after unlock rules).
    const rawActive = saveManager.getActiveCharacter();
    if (!playerDataManager.isCharacterUnlocked(rawActive.id)) {
      saveManager.selectCharacter(DEFAULT_CHARACTER_ID);
    }
    void getCharacterById(saveManager.getActiveCharacter().id);

    this.buildBackdrop();
    this.buildAmbientMotes();
    this.buildTopBar();
    this.buildCenterpieceLogo();
    this.buildMenuControls();
    this.buildWorldPills();
    this.buildBottomStatusBar();

    // Audio.
    soundFX.silenceLoops();
    musicEngine.setPaused(false, 'user');
    musicEngine.playForScene(this.scene.key);

    // Live graphics preset listener (updates ambient motes & halo without restarting).
    this.trackCleanup(
      gameEvents.on('graphics:changed', () => {
        this.rebuildAmbientMotes();
      }),
    );

    // Keyboard quick-start.
    const kb = this.input.keyboard;
    if (kb) {
      const startGame = (): void => this.enterGame(saveManager.current.profile.lastWorldId);
      const enter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
      const space = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      enter.once('down', startGame);
      space.once('down', startGame);
      this.trackCleanup(() => {
        enter.off('down', startGame);
        space.off('down', startGame);
      });
    }

    this.cameras.main.fadeIn(240, 6, 5, 14);
  }

  override update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.elapsedSec += dt;
    this.updateAmbient(dt);
  }

  private buildBackdrop(): void {
    const cx = DISPLAY.WIDTH * 0.5;
    const cy = DISPLAY.HEIGHT * 0.5;
    const fullW = DISPLAY.WIDTH + BACKDROP_PAD_X * 2;
    const fullH = DISPLAY.HEIGHT + BACKDROP_PAD_Y * 2;

    if (this.textures.exists('bg-world-04')) {
      // Scale cover-style past side letterbox bounds so ultrawide & mobile stay edge-to-edge!
      const bg = this.add.image(cx, cy, 'bg-world-04');
      const coverScale = Math.max(fullW / bg.width, fullH / bg.height, 1.0);
      bg.setScale(coverScale).setDepth(0);
    }

    // Atmospheric dark vertical vignette keeping the glowing golden Loop Engine core alive.
    const shade = this.add.graphics().setDepth(1);
    shade.fillGradientStyle(0x06050e, 0x06050e, 0x06050e, 0x06050e, 0.58, 0.58, 0.84, 0.84);
    shade.fillRect(-BACKDROP_PAD_X, -BACKDROP_PAD_Y, fullW, fullH);

    // Subtle soft radial halo behind the official emblem.
    const gfx = getGraphicsProfile(saveManager.current.settings.graphicsPreset);
    if (gfx.decorativeGlow) {
      shade.fillStyle(0xf58835, 0.08);
      shade.fillCircle(cx, 178, 220);
      shade.fillStyle(0xffe377, 0.06);
      shade.fillCircle(cx, 178, 128);
    }
  }

  private buildAmbientMotes(): void {
    this.ambientGfx = this.add.graphics().setDepth(2);
    this.rebuildAmbientMotes();
  }

  private rebuildAmbientMotes(): void {
    this.motes = [];
    const gfx = getGraphicsProfile(saveManager.current.settings.graphicsPreset);
    const count = isTouchDevice() ? gfx.menuMotesTouch : gfx.menuMotesDesktop;
    if (count === 0) {
      this.ambientGfx?.clear();
      return;
    }
    for (let i = 0; i < count; i += 1) {
      this.motes.push({
        x: 32 + Math.random() * (DISPLAY.WIDTH - 64),
        y: 36 + Math.random() * (DISPLAY.HEIGHT - 90),
        r: 1.2 + Math.random() * 2.0,
        vy: -8 - Math.random() * 18,
        drift: 0.6 + Math.random() * 1.1,
        alpha: 0.25 + Math.random() * 0.45,
        gold: i % 3 === 0,
      });
    }
  }

  private updateAmbient(dt: number): void {
    const g = this.ambientGfx;
    const gfx = getGraphicsProfile(saveManager.current.settings.graphicsPreset);
    if (!g) return;
    if (this.motes.length === 0) {
      g.clear();
    } else {
      g.clear();
      // Gentle floating golden & molten-orange ember motes.
      for (let i = 0; i < this.motes.length; i += 1) {
        const m = this.motes[i];
        m.y += m.vy * dt;
        if (m.y < 16) {
          m.y = DISPLAY.HEIGHT - 54;
          m.x = 32 + Math.random() * (DISPLAY.WIDTH - 64);
        }
        g.fillStyle(m.gold ? 0xffe377 : 0xf58835, m.alpha * (0.7 + Math.sin(this.elapsedSec * 2 + i) * 0.3));
        g.fillCircle(m.x + Math.sin(this.elapsedSec * m.drift + i) * 6, m.y, m.r);
      }
    }

    // Subtle floating idle motion on the official logo.
    if (this.logoImg) {
      this.logoImg.y = gfx.ambientMotion ? 172 + Math.sin(this.elapsedSec * 1.55) * 3.5 : 172;
    }
  }

  private buildTopBar(): void {
    // Top-left compact badge.
    const leftPill = this.add.graphics().setDepth(9);
    leftPill.fillStyle(0x0c0c16, 0.74);
    leftPill.fillRoundedRect(24, 18, 208, 32, 8);
    leftPill.lineStyle(1.2, 0xa0aed2, 0.52);
    leftPill.strokeRoundedRect(24, 18, 208, 32, 8);

    this.add
      .text(128, 34, '4 WORLDS  ·  400 LEVELS', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f58835',
        letterSpacing: 1,
      })
      .setOrigin(0.5)
      .setDepth(10);

    // Top-right clickable account & cloud sync pill.
    const px = 1170;
    const py = 34;
    const pill = this.add
      .rectangle(px, py, 172, 32, 0x0c0c16, 0.78)
      .setStrokeStyle(1.2, 0xa0aed2, 0.55)
      .setDepth(9)
      .setInteractive({ useHandCursor: true });

    this.accountDot = this.add.circle(px - 68, py, 4.5, 0xffbe0b, 1).setDepth(10);
    this.accountPillText = this.add
      .text(px - 56, py, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fff6e9',
        letterSpacing: 1,
      })
      .setOrigin(0, 0.5)
      .setDepth(10);

    const refresh = (): void => {
      if (!this.accountPillText || !this.accountDot) return;
      const prof = cloudSync.currentProfile;
      const st = cloudSync.syncStatus;
      const dotCol =
        st === 'synced'
          ? 0x38d9a9
          : st === 'syncing'
            ? 0x3a86ff
            : st === 'offline' || st === 'error'
              ? 0xff4d6d
              : st === 'crazygames'
                ? 0x9bf6ff
                : 0xffbe0b;
      this.accountDot.setFillStyle(dotCol, 1);
      this.accountPillText.setText(
        prof.isAuthenticated
          ? (saveManager.current.profile.displayName || prof.username).slice(0, 14).toUpperCase()
          : cloudSync.statusLabel(),
      );
    };
    refresh();

    pill.on('pointerover', () => pill.setStrokeStyle(1.5, 0xf58835, 1));
    pill.on('pointerout', () => pill.setStrokeStyle(1.2, 0xa0aed2, 0.55));
    pill.on('pointerup', () => this.openHub('profile'));

    const unsub = cloudSync.subscribe(refresh);
    this.trackCleanup(unsub);
  }

  private buildCenterpieceLogo(): void {
    const cx = DISPLAY.WIDTH * 0.5;
    if (this.textures.exists('deadloop-logo')) {
      this.logoImg = this.add
        .image(cx, 172, 'deadloop-logo')
        .setDisplaySize(760, 285)
        .setDepth(5);
    } else {
      this.add
        .text(cx, 172, 'DEADLOOP', {
          fontFamily: FONT_FAMILY,
          fontSize: '76px',
          fontStyle: 'bold',
          color: '#fff6e9',
          letterSpacing: 6,
        })
        .setOrigin(0.5)
        .setDepth(5);
    }

    this.add
      .text(cx, 326, 'THE  LAST  RESET', {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f58835',
        letterSpacing: 4,
      })
      .setOrigin(0.5)
      .setDepth(6);

    this.add
      .text(cx, 352, 'Every failure brings you closer to the truth.', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: '#d2d8e8',
      })
      .setOrigin(0.5)
      .setDepth(6);
  }

  private makeGlassButton(
    cx: number,
    cy: number,
    w: number,
    h: number,
    label: string,
    primary: boolean,
    action: () => void,
  ): void {
    const bg = this.add.graphics().setDepth(7);
    const draw = (hovered: boolean): void => {
      bg.clear();
      if (primary) {
        bg.fillStyle(hovered ? 0xff7e40 : 0xf56b2b, hovered ? 0.98 : 0.92);
        bg.fillRoundedRect(cx - w * 0.5, cy - h * 0.5, w, h, 10);
        bg.lineStyle(2, hovered ? 0xffe377 : 0xffb366, 1);
        bg.strokeRoundedRect(cx - w * 0.5, cy - h * 0.5, w, h, 10);
      } else {
        bg.fillStyle(hovered ? 0x1c1b2e : 0x0c0c16, hovered ? 0.92 : 0.76);
        bg.fillRoundedRect(cx - w * 0.5, cy - h * 0.5, w, h, 8);
        bg.lineStyle(1.4, hovered ? 0xf58835 : 0xa0aed2, hovered ? 0.98 : 0.55);
        bg.strokeRoundedRect(cx - w * 0.5, cy - h * 0.5, w, h, 8);
      }
    };
    draw(false);

    const txt = this.add
      .text(cx, cy, label, {
        fontFamily: FONT_FAMILY,
        fontSize: primary ? '18px' : '14px',
        fontStyle: 'bold',
        color: '#ffffff',
        letterSpacing: primary ? 2 : 1,
      })
      .setOrigin(0.5)
      .setDepth(8);

    const zone = this.add
      .zone(cx, cy, w, h)
      .setInteractive({ useHandCursor: true })
      .setDepth(9);

    zone.on('pointerover', () => {
      draw(true);
      txt.setScale(1.04);
    });
    zone.on('pointerout', () => {
      draw(false);
      txt.setScale(1);
    });
    zone.on('pointerup', action);
  }

  private buildMenuControls(): void {
    const cx = DISPLAY.WIDTH * 0.5;
    const touch = isTouchDevice();

    // Primary hero CTA button.
    this.makeGlassButton(
      cx,
      418,
      touch ? 320 : 300,
      touch ? 58 : 54,
      '▶   CONTINUE',
      true,
      () => this.enterGame(saveManager.current.profile.lastWorldId),
    );

    // Sleek secondary navigation row.
    const row: Array<{ label: string; action: () => void }> = [
      { label: 'NEW GAME', action: () => this.enterGame('world-01', 1) },
      { label: 'SELECT WORLD', action: () => this.openHub('worlds') },
      { label: 'CHARACTERS', action: () => this.openHub('characters') },
      { label: 'PROFILE', action: () => this.openHub('profile') },
    ];
    const bw = 172;
    const bh = touch ? 48 : 44;
    const gap = 14;
    const totalW = row.length * bw + (row.length - 1) * gap;
    const startX = cx - totalW * 0.5 + bw * 0.5;
    row.forEach((item, i) => {
      this.makeGlassButton(startX + i * (bw + gap), 490, bw, bh, item.label, false, item.action);
    });

    // Subtle tertiary text links (includes public FEEDBACK portal).
    const links: Array<{ label: string; w: number; action: () => void }> = [
      { label: 'ACHIEVEMENTS', w: 126, action: () => this.openHub('achievements') },
      { label: 'STATISTICS', w: 102, action: () => this.openHub('statistics') },
      { label: 'SETTINGS', w: 92, action: () => this.openHub('settings') },
      { label: 'CREDITS', w: 84, action: () => this.openCreditsPage() },
      { label: 'FEEDBACK', w: 96, action: () => this.openFeedbackPortal() },
    ];
    const linkGap = 20;
    const lTotalW = links.reduce((sum, l) => sum + l.w, 0) + (links.length - 1) * linkGap;
    let lx = cx - lTotalW * 0.5;
    const ly = 550;

    links.forEach((item, idx) => {
      const midX = lx + item.w * 0.5;
      const t = this.add
        .text(midX, ly, item.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          fontStyle: 'bold',
          color: item.label === 'FEEDBACK' ? '#f58835' : '#d2d8e8',
          letterSpacing: 1,
        })
        .setOrigin(0.5)
        .setDepth(8);

      const zone = this.add
        .zone(midX, ly, item.w, touch ? 40 : 28)
        .setInteractive({ useHandCursor: true })
        .setDepth(9);
      zone.on('pointerover', () => t.setColor('#ffe377'));
      zone.on('pointerout', () => t.setColor(item.label === 'FEEDBACK' ? '#f58835' : '#d2d8e8'));
      zone.on('pointerup', item.action);

      if (idx < links.length - 1) {
        this.add
          .text(lx + item.w + linkGap * 0.5, ly, '•', {
            fontFamily: FONT_FAMILY,
            fontSize: '12px',
            color: '#6b7288',
          })
          .setOrigin(0.5)
          .setDepth(7);
      }
      lx += item.w + linkGap;
    });
  }

  private buildWorldPills(): void {
    const cx = DISPLAY.WIDTH * 0.5;
    const pw = 132;
    const ph = 30;
    const gap = 14;
    const totalW = WORLD_PILLS.length * pw + (WORLD_PILLS.length - 1) * gap;
    const startX = cx - totalW * 0.5 + pw * 0.5;
    const py = 604;

    WORLD_PILLS.forEach((wp, i) => {
      const px = startX + i * (pw + gap);
      const unlocked = playerDataManager.isWorldUnlocked(wp.id);
      const g = this.add.graphics().setDepth(7);
      const draw = (hovered: boolean): void => {
        g.clear();
        g.fillStyle(hovered ? 0x1a192c : 0x0c0c16, hovered ? 0.92 : 0.72);
        g.fillRoundedRect(px - pw * 0.5, py - ph * 0.5, pw, ph, 15);
        g.lineStyle(1.3, wp.color, hovered ? 1 : unlocked ? 0.65 : 0.3);
        g.strokeRoundedRect(px - pw * 0.5, py - ph * 0.5, pw, ph, 15);
      };
      draw(false);

      this.add.circle(px - pw * 0.5 + 16, py, 4, wp.color, unlocked ? 1 : 0.4).setDepth(8);
      this.add
        .text(px + 6, py, wp.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          fontStyle: 'bold',
          color: unlocked ? '#f4f6ff' : '#8e95ab',
          letterSpacing: 0.8,
        })
        .setOrigin(0.5)
        .setDepth(8);

      const zone = this.add
        .zone(px, py, pw, ph + 8)
        .setInteractive({ useHandCursor: true })
        .setDepth(9);
      zone.on('pointerover', () => draw(true));
      zone.on('pointerout', () => draw(false));
      zone.on('pointerup', () => {
        if (playerDataManager.isWorldUnlocked(wp.id)) {
          this.enterGame(wp.id);
        } else {
          this.openHub('worlds');
        }
      });
    });
  }

  private buildBottomStatusBar(): void {
    const barY = DISPLAY.HEIGHT - 42;
    const bar = this.add.graphics().setDepth(8);
    bar.fillStyle(0x080810, 0.9);
    bar.fillRect(-BACKDROP_PAD_X, barY, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 42 + BACKDROP_PAD_Y);
    bar.lineStyle(1.5, 0xf58835, 0.72);
    bar.beginPath();
    bar.moveTo(-BACKDROP_PAD_X, barY);
    bar.lineTo(DISPLAY.WIDTH + BACKDROP_PAD_X, barY);
    bar.strokePath();

    const activeWorldId = playerDataManager.isWorldUnlocked(saveManager.current.profile.lastWorldId)
      ? saveManager.current.profile.lastWorldId
      : 'world-01';
    const worldMeta = WORLD_CATALOG.find((w) => w.id === activeWorldId) ?? WORLD_CATALOG[0];

    this.add
      .text(24, barY + 21, `${worldMeta.id.replace('-', ' ').toUpperCase()} — ${worldMeta.name}   |   DIFFICULTY: ${worldMeta.difficulty}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f2f4fa',
        letterSpacing: 1,
      })
      .setOrigin(0, 0.5)
      .setDepth(9);

    // Real live campaign completion %.
    const records = playerDataManager.current.levelRecords;
    let cleared = 0;
    for (const key in records) {
      if (records[key]?.completed) cleared += 1;
    }
    const pct = Math.min(100, Math.round((cleared / ALL_LEVELS.length) * 100));

    const bx = 432;
    const by = barY + 15;
    const bw = 164;
    const bh = 12;
    bar.fillStyle(0x1f1d2e, 1);
    bar.fillRoundedRect(bx, by, bw, bh, 4);
    bar.lineStyle(1, 0x6f7591, 0.6);
    bar.strokeRoundedRect(bx, by, bw, bh, 4);
    const fillW = Math.round((bw - 4) * (pct / 100));
    if (fillW > 0) {
      bar.fillStyle(pct >= 100 ? 0x38d9a9 : 0xf58835, 1);
      bar.fillRoundedRect(bx + 2, by + 2, fillW, bh - 4, 3);
    }

    this.add
      .text(bx + bw + 12, barY + 21, `${pct}%`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: pct > 0 ? '#f58835' : '#a9b0c6',
      })
      .setOrigin(0, 0.5)
      .setDepth(9);

    // Footer Feedback link + version + clickable fullscreen toggle.
    const fbFooter = this.add
      .text(DISPLAY.WIDTH - 242, barY + 21, 'FEEDBACK', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f58835',
        letterSpacing: 1,
      })
      .setOrigin(1, 0.5)
      .setDepth(9);
    const fbFooterZone = this.add
      .zone(DISPLAY.WIDTH - 278, barY + 21, 86, 38)
      .setInteractive({ useHandCursor: true })
      .setDepth(10);
    fbFooterZone.on('pointerover', () => fbFooter.setColor('#ffe377'));
    fbFooterZone.on('pointerout', () => fbFooter.setColor('#f58835'));
    fbFooterZone.on('pointerup', () => this.openFeedbackPortal());

    const fsLabel = this.add
      .text(DISPLAY.WIDTH - 24, barY + 21, `v${GAME_VERSION}  ·  FULLSCREEN [ ]`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#c7cee2',
        letterSpacing: 1,
      })
      .setOrigin(1, 0.5)
      .setDepth(9);

    const fsZone = this.add
      .zone(DISPLAY.WIDTH - 86, barY + 21, 148, 38)
      .setInteractive({ useHandCursor: true })
      .setDepth(10);
    fsZone.on('pointerover', () => fsLabel.setColor('#ffe377'));
    fsZone.on('pointerout', () => fsLabel.setColor('#c7cee2'));
    fsZone.on('pointerup', () => {
      soundFX.click();
      if (this.scale.isFullscreen) this.scale.stopFullscreen();
      else this.scale.startFullscreen();
    });
  }

  private openHub(tab: HubTabId): void {
    soundFX.click();
    this.scene.start(SceneKeys.OPTIONS_HUB, { tab });
  }

  private openFeedbackPortal(): void {
    soundFX.click();
    if (typeof window !== 'undefined') {
      window.location.href = '/feedback';
    }
  }

  private openCreditsPage(): void {
    soundFX.click();
    if (typeof window !== 'undefined') {
      window.location.href = '/credits';
    }
  }

  private enterGame(worldId: string, forcedLevelIndex?: number): void {
    soundFX.click();
    const safeWorld = playerDataManager.isWorldUnlocked(worldId) ? worldId : 'world-01';
    const nextLevel = forcedLevelIndex ?? playerDataManager.getHighestUnlockedLevel(safeWorld);
    saveManager.current.profile.lastWorldId = safeWorld;
    saveManager.save();
    this.scene.start(SceneKeys.PHYSICS_TEST, { worldId: safeWorld, levelIndex: nextLevel });
  }

  protected override onBeforeCleanup(): void {
    this.ambientGfx = undefined;
    this.logoImg = undefined;
    this.accountPillText = undefined;
    this.accountDot = undefined;
    this.motes = [];
  }
}
