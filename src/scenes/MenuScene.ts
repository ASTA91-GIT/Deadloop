import Phaser from 'phaser';
import { musicEngine } from '../audio/MusicEngine';
import { soundFX } from '../audio/SoundFX';
import { DEFAULT_CHARACTER_ID, getCharacterById } from '../characters/RosterCatalog';
import {
  ensureCharacterAssets,
  ensureWorldAssets,
  isCharacterAssetsLoaded,
  isWorldAssetsLoaded,
} from '../core/AssetLoader';
import { cloudSync } from '../core/CloudSyncController';
import { DISPLAY, FONT_FAMILY, GAME_VERSION, UI_FONT_FAMILY } from '../core/GameConfig';
import { gameEvents } from '../core/EventBus';
import { resetTransientGameState } from '../core/GameState';
import { getGraphicsProfile } from '../core/GraphicsSettings';
import { getPrimaryCtaState, hasExistingPlayerProgress } from '../core/MenuState';
import { playerDataManager } from '../core/PlayerDataManager';
import { saveManager } from '../core/SaveManager';
import { HubTabId, SceneKeys } from '../core/SceneKeys';
import { ALL_LEVELS, WORLD_CATALOG } from '../levels/WorldCatalog';
import { navigateToSitePage } from '../platform/CrazyGamesIntegration';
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
 * cracked-infinity DEADLOOP logo, bold molten-orange PLAY/CONTINUE hero CTA, sleek glass
 * navigation buttons, 4-world quick-jump pills, live account badge, and slim progress bar.
 */
export class MenuScene extends BaseScene {
  private ambientGfx?: Phaser.GameObjects.Graphics;
  private logoImg?: Phaser.GameObjects.Image;
  private logoTween?: Phaser.Tweens.Tween;
  private logoBaseScaleX = 1;
  private logoBaseScaleY = 1;
  private accountPillText?: Phaser.GameObjects.Text;
  private accountDot?: Phaser.GameObjects.Arc;
  private motes: EmberMote[] = [];
  private elapsedSec = 0;
  private enteringGame = false;
  private loadingText?: Phaser.GameObjects.Text;
  private confirmModal?: Phaser.GameObjects.Container;
  private lockToast?: Phaser.GameObjects.Text;
  private hasProgress = false;

  constructor() {
    super(SceneKeys.MENU);
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();
    resetTransientGameState();

    this.elapsedSec = 0;
    this.enteringGame = false;
    this.loadingText = undefined;
    this.confirmModal = undefined;
    this.lockToast = undefined;
    this.hasProgress = hasExistingPlayerProgress(playerDataManager.current);
    this.cameras.main.setBackgroundColor(0x06050e);
    // Allow sub-pixel GPU interpolation on MenuScene so the logo float & motes glide smoothly without integer stepping.
    this.cameras.main.setRoundPixels(false);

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

    // Live graphics preset listener (updates ambient motes, halo & logo float without restarting).
    this.trackCleanup(
      gameEvents.on('graphics:changed', () => {
        this.rebuildAmbientMotes();
        this.syncLogoMotion();
      }),
    );

    // Keyboard quick-start (respects open confirmation modal and double-trigger lock).
    const kb = this.input.keyboard;
    if (kb) {
      const startGame = (): void => {
        if (this.confirmModal || this.enteringGame) return;
        this.triggerPrimaryCta();
      };
      const closeModal = (): void => {
        if (this.confirmModal) this.dismissNewGameConfirm();
      };
      const enter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
      const space = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      const esc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      enter.on('down', startGame);
      space.on('down', startGame);
      esc.on('down', closeModal);
      this.trackCleanup(() => {
        enter.off('down', startGame);
        space.off('down', startGame);
        esc.off('down', closeModal);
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

    if (this.textures.exists('menu-bg')) {
      // Prism Fracture full-bleed backdrop scaled cover-style past side letterbox bounds.
      this.textures.get('menu-bg').setFilter(Phaser.Textures.FilterMode.LINEAR);
      const bg = this.add.image(cx, cy, 'menu-bg');
      const coverScale = Math.max(fullW / bg.width, fullH / bg.height, 1.0);
      bg.setScale(coverScale).setDepth(0);
    }

    // Light royal-indigo atmospheric scrim so bright cyan/magenta/gold sky stays vivid while text pops.
    const shade = this.add.graphics().setDepth(1);
    shade.fillGradientStyle(0x110828, 0x110828, 0x0b071e, 0x0b071e, 0.24, 0.14, 0.56, 0.52);
    shade.fillRect(-BACKDROP_PAD_X, -BACKDROP_PAD_Y, fullW, fullH);

    // Subtle soft cyan/magenta radial halo behind the official emblem.
    const gfx = getGraphicsProfile(saveManager.current.settings.graphicsPreset);
    if (gfx.decorativeGlow) {
      shade.fillStyle(0x00e5ff, 0.08);
      shade.fillCircle(cx - 80, 178, 220);
      shade.fillStyle(0xff2e97, 0.07);
      shade.fillCircle(cx + 90, 178, 185);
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
    if (!g) return;
    if (this.motes.length === 0) {
      g.clear();
    } else {
      g.clear();
      // Gentle floating cyan, magenta & radiant gold prism motes.
      for (let i = 0; i < this.motes.length; i += 1) {
        const m = this.motes[i];
        m.y += m.vy * dt;
        if (m.y < 16) {
          m.y = DISPLAY.HEIGHT - 54;
          m.x = 32 + Math.random() * (DISPLAY.WIDTH - 64);
        }
        const moteColor = i % 3 === 0 ? 0xffe377 : i % 3 === 1 ? 0x00e5ff : 0xff49b0;
        g.fillStyle(moteColor, m.alpha * (0.72 + Math.sin(this.elapsedSec * 2 + i) * 0.28));
        g.fillCircle(m.x + Math.sin(this.elapsedSec * m.drift + i) * 6, m.y, m.r);
      }
    }
  }

  private buildTopBar(): void {
    // Top-left compact badge.
    const leftPill = this.add.graphics().setDepth(9);
    leftPill.fillStyle(0x100b29, 0.8);
    leftPill.fillRoundedRect(24, 18, 212, 32, 8);
    leftPill.lineStyle(1.4, 0x00e5ff, 0.72);
    leftPill.strokeRoundedRect(24, 18, 212, 32, 8);

    this.add
      .text(130, 34, '4 WORLDS  ·  400 LEVELS', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#7bf0ff',
        letterSpacing: 1.2,
        resolution: 2,
      })
      .setOrigin(0.5)
      .setDepth(10);

    // Top-right clickable account & cloud sync pill.
    const px = 1170;
    const py = 34;
    const pill = this.add
      .rectangle(px, py, 172, 32, 0x100b29, 0.82)
      .setStrokeStyle(1.4, 0x00e5ff, 0.68)
      .setDepth(9)
      .setInteractive({ useHandCursor: true });

    this.accountDot = this.add.circle(px - 68, py, 4.5, 0xffbe0b, 1).setDepth(10);
    this.accountPillText = this.add
      .text(px - 56, py, '', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f2f7ff',
        letterSpacing: 1.1,
        resolution: 2,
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

    pill.on('pointerover', () => pill.setStrokeStyle(1.8, 0xff49b0, 1));
    pill.on('pointerout', () => pill.setStrokeStyle(1.4, 0x00e5ff, 0.68));
    pill.on('pointerup', () => this.openHub('profile'));

    const unsub = cloudSync.subscribe(refresh);
    this.trackCleanup(unsub);
  }

  private buildCenterpieceLogo(): void {
    const cx = DISPLAY.WIDTH * 0.5;
    if (this.textures.exists('deadloop-logo')) {
      this.textures.get('deadloop-logo').setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.logoImg = this.add
        .image(cx, 172, 'deadloop-logo')
        .setDisplaySize(760, 285)
        .setDepth(5);
      this.logoBaseScaleX = this.logoImg.scaleX;
      this.logoBaseScaleY = this.logoImg.scaleY;
      this.syncLogoMotion();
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
        color: '#7bf0ff',
        letterSpacing: 4,
        stroke: '#120826',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(6);

    this.add
      .text(cx, 352, 'Every failure brings you closer to the truth.', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '13px',
        color: '#f2f6ff',
        stroke: '#120826',
        strokeThickness: 3,
        resolution: 2,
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
        // Prism Fracture hero CTA: vivid hot-magenta faceted plate with cyan sheen & luminous rim.
        bg.fillStyle(0x090418, 0.58);
        bg.fillRoundedRect(cx - w * 0.5, cy - h * 0.5 + 4, w, h, 10);
        bg.fillGradientStyle(
          hovered ? 0xff46a8 : 0xec1d88,
          hovered ? 0xff7a5c : 0xff3b7d,
          hovered ? 0xc0187c : 0xa3146a,
          hovered ? 0x7a2cff : 0x611fd1,
          hovered ? 0.99 : 0.96,
        );
        bg.fillRoundedRect(cx - w * 0.5, cy - h * 0.5, w, h, 10);
        bg.fillStyle(0xffffff, hovered ? 0.22 : 0.14);
        bg.fillRoundedRect(cx - w * 0.5 + 3, cy - h * 0.5 + 2, w - 6, h * 0.36, 8);
        bg.fillStyle(0x00e5ff, hovered ? 1 : 0.82);
        bg.fillRect(cx - w * 0.5 + 16, cy + h * 0.5 - 3, w - 32, 2);
        bg.lineStyle(2, hovered ? 0xffe377 : 0x8ef5ff, 1);
        bg.strokeRoundedRect(cx - w * 0.5, cy - h * 0.5, w, h, 10);
      } else {
        // Prism Fracture raised indigo-glass buttons with electric cyan edge glow.
        bg.fillStyle(0x070416, 0.62);
        bg.fillRoundedRect(cx - w * 0.5, cy - h * 0.5 + 3, w, h, 8);
        bg.fillStyle(hovered ? 0x241752 : 0x130d2f, hovered ? 0.97 : 0.92);
        bg.fillRoundedRect(cx - w * 0.5, cy - h * 0.5, w, h, 8);
        bg.fillStyle(hovered ? 0xff2e97 : 0x00e5ff, hovered ? 0.14 : 0.08);
        bg.fillRoundedRect(cx - w * 0.5 + 2, cy - h * 0.5 + 2, w - 4, h * 0.4, 6);
        bg.fillStyle(hovered ? 0xff49b0 : 0x00e5ff, hovered ? 0.98 : 0.78);
        bg.fillRect(cx - w * 0.5 + 10, cy + h * 0.5 - 3, w - 20, 2);
        bg.lineStyle(hovered ? 2 : 1.5, hovered ? 0xffe377 : 0x45d6ff, hovered ? 1 : 0.84);
        bg.strokeRoundedRect(cx - w * 0.5, cy - h * 0.5, w, h, 8);
      }
    };
    draw(false);

    const txt = this.add
      .text(cx, cy - (primary ? 0 : 1), label, {
        fontFamily: primary ? FONT_FAMILY : UI_FONT_FAMILY,
        fontSize: primary ? '18px' : '13px',
        fontStyle: 'bold',
        color: primary ? '#ffffff' : '#fff6e9',
        letterSpacing: primary ? 2 : 1.4,
        resolution: 2,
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
    const cta = getPrimaryCtaState(playerDataManager.current);

    // Primary hero CTA: `PLAY` for fresh players (0%), `CONTINUE` for returning players.
    this.makeGlassButton(
      cx,
      418,
      touch ? 320 : 300,
      touch ? 58 : 54,
      cta.label,
      true,
      () => this.triggerPrimaryCta(),
    );

    // Focused secondary navigation row matching player priority.
    const row: Array<{ label: string; action: () => void }> = cta.isReturning
      ? [
          { label: 'NEW GAME', action: () => this.openNewGameConfirm() },
          { label: 'WORLDS', action: () => this.openHub('worlds') },
          { label: 'CHARACTERS', action: () => this.openHub('characters') },
          { label: 'SETTINGS', action: () => this.openHub('settings') },
        ]
      : [
          { label: 'WORLDS', action: () => this.openHub('worlds') },
          { label: 'CHARACTERS', action: () => this.openHub('characters') },
          { label: 'SETTINGS', action: () => this.openHub('settings') },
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

    // Single subtle tertiary link row (no duplicate footer Feedback link).
    const links: Array<{ label: string; w: number; action: () => void }> = cta.isReturning
      ? [
          { label: 'PROFILE', w: 86, action: () => this.openHub('profile') },
          { label: 'ACHIEVEMENTS', w: 126, action: () => this.openHub('achievements') },
          { label: 'STATISTICS', w: 102, action: () => this.openHub('statistics') },
          { label: 'CREDITS', w: 84, action: () => this.openCreditsPage() },
          { label: 'FEEDBACK', w: 96, action: () => this.openFeedbackPortal() },
        ]
      : [
          { label: 'ACHIEVEMENTS', w: 126, action: () => this.openHub('achievements') },
          { label: 'STATISTICS', w: 102, action: () => this.openHub('statistics') },
          { label: 'CREDITS', w: 84, action: () => this.openCreditsPage() },
          { label: 'FEEDBACK', w: 96, action: () => this.openFeedbackPortal() },
        ];
    const linkGap = 12;
    const chipH = touch ? 36 : 28;
    const linksWithPad = links.map((l) => ({ ...l, cw: l.w + 14 }));
    const lTotalW = linksWithPad.reduce((sum, l) => sum + l.cw, 0) + (linksWithPad.length - 1) * linkGap;
    let lx = cx - lTotalW * 0.5;
    const ly = 552;

    linksWithPad.forEach((item) => {
      const midX = lx + item.cw * 0.5;
      const isFeedback = item.label === 'FEEDBACK';
      const chipBg = this.add.graphics().setDepth(7);
      const drawChip = (hovered: boolean): void => {
        chipBg.clear();
        chipBg.fillStyle(
          hovered ? (isFeedback ? 0x421444 : 0x1e154c) : isFeedback ? 0x2b0e32 : 0x0e0a25,
          hovered ? 0.97 : 0.88,
        );
        chipBg.fillRoundedRect(midX - item.cw * 0.5, ly - chipH * 0.5, item.cw, chipH, 14);
        chipBg.lineStyle(
          hovered ? 1.8 : 1.3,
          hovered ? 0xffe377 : isFeedback ? 0xff49b0 : 0x00e5ff,
          hovered ? 1 : isFeedback ? 0.9 : 0.62,
        );
        chipBg.strokeRoundedRect(midX - item.cw * 0.5, ly - chipH * 0.5, item.cw, chipH, 14);
      };
      drawChip(false);

      const t = this.add
        .text(midX, ly, item.label, {
          fontFamily: UI_FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: isFeedback ? '#ff8fd0' : '#e6f5ff',
          letterSpacing: 1,
          resolution: 2,
        })
        .setOrigin(0.5)
        .setDepth(8);

      const zone = this.add
        .zone(midX, ly, item.cw, touch ? 42 : 30)
        .setInteractive({ useHandCursor: true })
        .setDepth(9);
      zone.on('pointerover', () => {
        drawChip(true);
        t.setColor('#ffe377');
      });
      zone.on('pointerout', () => {
        drawChip(false);
        t.setColor(isFeedback ? '#ff8fd0' : '#e6f5ff');
      });
      zone.on('pointerup', item.action);

      lx += item.cw + linkGap;
    });
  }

  private triggerPrimaryCta(): void {
    if (this.hasProgress) {
      this.enterGame(saveManager.current.profile.lastWorldId);
    } else {
      this.enterGame('world-01', 1);
    }
  }

  private openNewGameConfirm(): void {
    if (this.confirmModal || this.enteringGame) return;
    soundFX.click();
    const cx = DISPLAY.WIDTH * 0.5;
    const cy = DISPLAY.HEIGHT * 0.5;
    const c = this.add.container(0, 0).setDepth(30);

    const scrim = this.add
      .rectangle(cx, cy, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, DISPLAY.HEIGHT + BACKDROP_PAD_Y * 2, 0x05040b, 0.72)
      .setInteractive();
    scrim.on('pointerup', () => this.dismissNewGameConfirm());
    c.add(scrim);

    c.add(
      this.add.rectangle(cx, cy, 460, 210, 0x110b2b, 0.98)
        .setStrokeStyle(1.8, 0x00e5ff, 0.92),
    );
    c.add(
      this.add.text(cx, cy - 58, 'START FROM ASHFALL L1?', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#7bf0ff',
        letterSpacing: 1.8,
      }).setOrigin(0.5),
    );
    c.add(
      this.add.text(cx, cy - 16, 'Your unlocked worlds, shards & saved stats are preserved.', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '12px',
        color: '#e8f1ff',
        align: 'center',
        wordWrap: { width: 400 },
        resolution: 2,
      }).setOrigin(0.5),
    );

    const addModalBtn = (bx: number, label: string, primary: boolean, onClick: () => void): void => {
      const bg = this.add.rectangle(bx, cy + 52, 168, 42, primary ? 0xe61c82 : 0x18123b, 0.96)
        .setStrokeStyle(1.6, primary ? 0x8ef5ff : 0x5654a8, 0.95)
        .setInteractive({ useHandCursor: true });
      const txt = this.add.text(bx, cy + 52, label, {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
        letterSpacing: 1.2,
        resolution: 2,
      }).setOrigin(0.5);
      bg.on('pointerover', () => bg.setFillStyle(primary ? 0xff46a8 : 0x281e62, 1));
      bg.on('pointerout', () => bg.setFillStyle(primary ? 0xe61c82 : 0x18123b, 0.96));
      bg.on('pointerup', onClick);
      c.add(bg);
      c.add(txt);
    };

    addModalBtn(cx - 96, 'START L1', true, () => {
      this.dismissNewGameConfirm();
      this.enterGame('world-01', 1);
    });
    addModalBtn(cx + 96, 'CANCEL', false, () => this.dismissNewGameConfirm());

    this.confirmModal = c;
  }

  private dismissNewGameConfirm(): void {
    soundFX.click();
    this.confirmModal?.destroy();
    this.confirmModal = undefined;
  }

  private showLockToast(message: string): void {
    if (!this.lockToast) {
      this.lockToast = this.add
        .text(DISPLAY.WIDTH * 0.5, 646, '', {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffd166',
          backgroundColor: '#12101e',
          padding: { x: 12, y: 5 },
          letterSpacing: 1,
        })
        .setOrigin(0.5)
        .setDepth(22);
    }
    this.lockToast.setText(message).setAlpha(1);
    this.tweens.killTweensOf(this.lockToast);
    this.tweens.add({
      targets: this.lockToast,
      alpha: 0,
      delay: 1600,
      duration: 380,
    });
  }

  private buildWorldPills(): void {
    const cx = DISPLAY.WIDTH * 0.5;
    const pw = 140;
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
        if (unlocked) {
          g.fillStyle(hovered ? 0x22164c : 0x100b29, hovered ? 0.95 : 0.82);
          g.fillRoundedRect(px - pw * 0.5, py - ph * 0.5, pw, ph, 15);
          g.lineStyle(hovered ? 1.8 : 1.4, wp.color, hovered ? 1 : 0.82);
          g.strokeRoundedRect(px - pw * 0.5, py - ph * 0.5, pw, ph, 15);
        } else {
          g.fillStyle(0x0c0820, 0.64);
          g.fillRoundedRect(px - pw * 0.5, py - ph * 0.5, pw, ph, 15);
          g.lineStyle(1.2, 0x5d5794, 0.5);
          g.strokeRoundedRect(px - pw * 0.5, py - ph * 0.5, pw, ph, 15);
        }
      };
      draw(false);

      if (unlocked) {
        this.add.circle(px - pw * 0.5 + 16, py, 4, wp.color, 1).setDepth(8);
      }
      this.add
        .text(px + (unlocked ? 6 : 0), py, unlocked ? wp.label : `🔒 ${wp.label}`, {
          fontFamily: UI_FONT_FAMILY,
          fontSize: '10px',
          fontStyle: 'bold',
          color: unlocked ? '#f4f8ff' : '#9693c2',
          letterSpacing: 0.9,
          resolution: 2,
        })
        .setOrigin(0.5)
        .setDepth(8);

      const zone = this.add
        .zone(px, py, pw, ph + 8)
        .setInteractive({ useHandCursor: unlocked })
        .setDepth(9);
      if (unlocked) {
        zone.on('pointerover', () => draw(true));
        zone.on('pointerout', () => draw(false));
        zone.on('pointerup', () => this.enterGame(wp.id));
      } else {
        const prev = i > 0 ? WORLD_PILLS[i - 1].label : 'PREVIOUS WORLD';
        zone.on('pointerup', () => {
          this.showLockToast(`LOCKED — CLEAR ${prev} TO UNLOCK`);
        });
      }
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

    // Version + clickable fullscreen toggle (duplicate footer FEEDBACK removed).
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
    navigateToSitePage('/feedback');
  }

  private openCreditsPage(): void {
    soundFX.click();
    navigateToSitePage('/credits');
  }

  private enterGame(worldId: string, forcedLevelIndex?: number): void {
    if (this.enteringGame) return;
    soundFX.click();
    const safeWorld = playerDataManager.isWorldUnlocked(worldId) ? worldId : 'world-01';
    const nextLevel = forcedLevelIndex ?? playerDataManager.getHighestUnlockedLevel(safeWorld);
    saveManager.current.profile.lastWorldId = safeWorld;
    saveManager.save();

    const activeChar = saveManager.getActiveCharacter();
    const hasWorld = isWorldAssetsLoaded(
      safeWorld,
      (k) => this.textures.exists(k),
      (k) => this.cache.audio.exists(k),
    );
    const hasChar = isCharacterAssetsLoaded(activeChar, (k) => this.textures.exists(k));

    if (hasWorld && hasChar) {
      this.enteringGame = true;
      this.scene.start(SceneKeys.PHYSICS_TEST, { worldId: safeWorld, levelIndex: nextLevel });
      return;
    }

    this.enteringGame = true;
    const worldMeta = WORLD_CATALOG.find((w) => w.id === safeWorld);
    if (!this.loadingText) {
      this.loadingText = this.add
        .text(DISPLAY.WIDTH * 0.5, 418, `LOADING ${worldMeta?.name ?? 'WORLD'}…`, {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffe377',
          backgroundColor: '#0c0c16',
          padding: { x: 16, y: 8 },
          letterSpacing: 1.5,
        })
        .setOrigin(0.5)
        .setDepth(20);
    }
    void Promise.all([
      ensureWorldAssets(this, safeWorld),
      ensureCharacterAssets(this, activeChar.id),
    ]).then(() => {
      this.enteringGame = false;
      this.loadingText?.destroy();
      this.loadingText = undefined;
      if (this.scene.isActive(this.scene.key)) {
        this.scene.start(SceneKeys.PHYSICS_TEST, { worldId: safeWorld, levelIndex: nextLevel });
      }
    });
  }

  private syncLogoMotion(): void {
    this.logoTween?.remove();
    this.logoTween = undefined;
    if (!this.logoImg) return;
    this.logoImg.setPosition(DISPLAY.WIDTH * 0.5, 172);
    this.logoImg.setScale(this.logoBaseScaleX, this.logoBaseScaleY);
    const gfx = getGraphicsProfile(saveManager.current.settings.graphicsPreset);
    if (!gfx.ambientMotion) return;
    this.logoTween = this.tweens.add({
      targets: this.logoImg,
      y: { from: 168, to: 176 },
      scaleX: { from: this.logoBaseScaleX, to: this.logoBaseScaleX * 1.014 },
      scaleY: { from: this.logoBaseScaleY, to: this.logoBaseScaleY * 1.014 },
      duration: 2800,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  protected override onBeforeCleanup(): void {
    this.logoTween?.remove();
    this.logoTween = undefined;
    this.ambientGfx = undefined;
    this.logoImg = undefined;
    this.accountPillText = undefined;
    this.accountDot = undefined;
    this.loadingText = undefined;
    this.confirmModal = undefined;
    this.lockToast = undefined;
    this.enteringGame = false;
    this.motes = [];
  }
}
