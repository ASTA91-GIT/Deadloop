import Phaser from 'phaser';
import { musicEngine } from '../audio/MusicEngine';
import { soundFX } from '../audio/SoundFX';
import { DEFAULT_CHARACTER_ID, getCharacterById } from '../characters/RosterCatalog';
import { cloudSync } from '../core/CloudSyncController';
import { DISPLAY, FONT_FAMILY, PALETTE } from '../core/GameConfig';
import { resetTransientGameState } from '../core/GameState';
import { playerDataManager } from '../core/PlayerDataManager';
import { saveManager } from '../core/SaveManager';
import { HubTabId, SceneKeys } from '../core/SceneKeys';
import { ensureHeroAnimations } from '../entities/Player';
import { ALL_LEVELS } from '../levels/WorldCatalog';
import { isTouchDevice } from '../ui/TouchControls';
import { BaseScene } from './BaseScene';

interface MenuHitbox {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  action: () => void;
  isMainRow?: boolean;
}

interface SpotlightMote {
  x: number;
  y: number;
  r: number;
  vy: number;
  alpha: number;
}

/**
 * Main title screen built directly around the canonical DEADLOOP: THE LAST RESET artwork,
 * replacing the baked character on the sunlit ledge with the player's LIVE animated
 * equipped character (exact 1:1 gameplay scale) and wiring interactive hitboxes, hover
 * brackets, dynamic campaign completion %, and fullscreen toggle.
 */
export class MenuScene extends BaseScene {
  private heroGraphics?: Phaser.GameObjects.Graphics;
  private heroSprite?: Phaser.GameObjects.Sprite;
  private hoverHighlight?: Phaser.GameObjects.Graphics;
  private accountPillText?: Phaser.GameObjects.Text;
  private accountDot?: Phaser.GameObjects.Arc;
  private motes: SpotlightMote[] = [];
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
    this.cameras.main.setBackgroundColor(0x1f1425);

    // 1. Exact title screen plate (cleanly edited with no baked character or watermark).
    if (this.textures.exists('menu-bg')) {
      const bg = this.add.image(DISPLAY.WIDTH / 2, DISPLAY.HEIGHT / 2, 'menu-bg');
      bg.setDisplaySize(DISPLAY.WIDTH, DISPLAY.HEIGHT).setDepth(0);
    }

    // 2. Dynamic ambient layer (spotlight aura, shadow & floating dust motes).
    // Adaptive mobile cap keeps low-end GPU fill-rate light without reducing clarity.
    this.heroGraphics = this.add.graphics().setDepth(3);
    this.motes = [];
    const moteCount = isTouchDevice() ? 10 : 18;
    for (let i = 0; i < moteCount; i += 1) {
      this.motes.push({
        x: 915 + Math.random() * 165,
        y: 120 + Math.random() * 380,
        r: 1.2 + Math.random() * 1.8,
        vy: -8 - Math.random() * 14,
        alpha: 0.25 + Math.random() * 0.45,
      });
    }

    // 3. Equip safe unlocked character & place LIVE animated sprite on the sunlit ledge!
    const rawActive = saveManager.getActiveCharacter();
    const active = playerDataManager.isCharacterUnlocked(rawActive.id)
      ? rawActive
      : getCharacterById(DEFAULT_CHARACTER_ID);
    if (!playerDataManager.isCharacterUnlocked(rawActive.id)) {
      saveManager.selectCharacter(DEFAULT_CHARACTER_ID);
    }

    this.heroSprite = this.add
      .sprite(994, 514, '__DEFAULT')
      .setOrigin(0.5, 0.96)
      .setDepth(5)
      .setVisible(false);

    // Heroic spotlight showcase size (matches the ledge proportions in the title artwork).
    const menuHeroH = 292;
    const menuHeroW = menuHeroH * (80 / 74);

    if (this.textures.exists(active.textureKey)) {
      ensureHeroAnimations(this, active.textureKey);
      this.heroSprite.stop();
      this.heroSprite.setTexture(active.textureKey, 0);
      this.heroSprite.setDisplaySize(menuHeroW, menuHeroH);
      this.heroSprite.setPosition(994, 524);
      this.heroSprite.setVisible(true);
      this.heroSprite.play(`${active.textureKey}-idle`, true);
    }

    // 4. Hover highlight graphics overlaid cleanly on the baked left menu.
    this.hoverHighlight = this.add.graphics().setDepth(6);
    this.bindMenuHitboxes();
    this.drawLiveProgressOverlay();
    this.buildAccountStatusBadge();

    // 5. Audio.
    soundFX.silenceLoops();
    musicEngine.play('menu');

    // 6. Keyboard quick-start.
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

    this.cameras.main.fadeIn(220, 31, 20, 37);
  }

  override update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.elapsedSec += dt;
    this.drawSpotlightEffects(dt);
  }

  private drawSpotlightEffects(dt: number): void {
    const g = this.heroGraphics;
    if (!g) return;
    g.clear();

    const active = saveManager.getActiveCharacter();

    // Grounded contact shadow directly beneath the heroic runner's boots.
    g.fillStyle(0x140d1d, 0.58);
    g.fillEllipse(994, 512, 132, 22);

    // Subtle breathing aura blending the live pixel-art sprite into the spotlight cone.
    g.fillStyle(active.accentHex, 0.08 + Math.sin(this.elapsedSec * 2.4) * 0.025);
    g.fillCircle(994, 404, 108 + Math.sin(this.elapsedSec * 2.4) * 6);

    // Drifting golden dust motes inside the spotlight beam.
    for (let i = 0; i < this.motes.length; i += 1) {
      const m = this.motes[i];
      m.y += m.vy * dt;
      if (m.y < 80) {
        m.y = 496;
        m.x = 915 + Math.random() * 165;
      }
      g.fillStyle(0xffe4b8, m.alpha);
      g.fillCircle(m.x + Math.sin(this.elapsedSec * 1.4 + i) * 3, m.y, m.r);
    }
  }

  private bindMenuHitboxes(): void {
    const touch = isTouchDevice();
    const rowH = touch ? 42 : 36;
    const subH = touch ? 44 : 28;
    const fsW = touch ? 68 : 44;
    const fsH = touch ? 56 : 36;
    const boxes: MenuHitbox[] = [
      {
        x: 191,
        y: 338,
        width: 248,
        height: rowH,
        label: 'CONTINUE',
        isMainRow: true,
        action: () => this.enterGame(saveManager.current.profile.lastWorldId),
      },
      {
        x: 191,
        y: 381,
        width: 248,
        height: rowH,
        label: 'NEW GAME',
        isMainRow: true,
        action: () => this.enterGame('world-01', 1),
      },
      {
        x: 191,
        y: 424,
        width: 248,
        height: rowH,
        label: 'SELECT WORLD',
        isMainRow: true,
        action: () => this.openHub('worlds'),
      },
      {
        x: 191,
        y: 468,
        width: 248,
        height: rowH,
        label: 'CHARACTERS',
        isMainRow: true,
        action: () => this.openHub('characters'),
      },
      {
        x: 191,
        y: 510,
        width: 248,
        height: rowH,
        label: 'PROFILE',
        isMainRow: true,
        action: () => this.openHub('profile'),
      },
      {
        x: 191,
        y: 553,
        width: 248,
        height: rowH,
        label: 'SETTINGS',
        isMainRow: true,
        action: () => this.openHub('settings'),
      },
      {
        x: 171,
        y: 614,
        width: 140,
        height: subH,
        label: 'ACHIEVEMENTS',
        action: () => this.openHub('achievements'),
      },
      {
        x: 320,
        y: 614,
        width: 104,
        height: subH,
        label: 'STATISTICS',
        action: () => this.openHub('statistics'),
      },
      {
        x: 440,
        y: 614,
        width: 80,
        height: subH,
        label: 'CREDITS',
        action: () => this.openHub('credits'),
      },
      {
        x: 1252,
        y: 700,
        width: fsW,
        height: fsH,
        label: 'FULLSCREEN',
        action: () => {
          soundFX.click();
          if (this.scale.isFullscreen) {
            this.scale.stopFullscreen();
          } else {
            this.scale.startFullscreen();
          }
        },
      },
    ];

    for (const box of boxes) {
      const zone = this.add
        .zone(box.x, box.y, box.width, box.height)
        .setInteractive({ useHandCursor: true })
        .setDepth(8);

      zone.on('pointerover', () => {
        const h = this.hoverHighlight;
        if (!h) return;
        h.clear();
        if (box.isMainRow) {
          h.fillStyle(0xffd166, 0.14);
          h.fillRect(box.x - box.width * 0.5, box.y - box.height * 0.5, box.width, box.height);
          h.lineStyle(2, 0xffd166, 0.9);
          h.strokeRect(box.x - box.width * 0.5, box.y - box.height * 0.5, box.width, box.height);
          h.fillStyle(0xffd166, 1);
          h.fillRect(box.x - box.width * 0.5 - 3, box.y - box.height * 0.5, 4, box.height);
        } else {
          h.fillStyle(0xffd166, 0.1);
          h.fillRect(box.x - box.width * 0.5, box.y - box.height * 0.5, box.width, box.height);
          h.fillStyle(0xffd166, 0.95);
          h.fillRect(box.x - box.width * 0.5, box.y + box.height * 0.5 - 2, box.width, 2);
        }
      });

      zone.on('pointerout', () => {
        this.hoverHighlight?.clear();
      });

      zone.on('pointerup', box.action);
    }
  }

  /** Covers the baked 42% progress widget cleanly with real live campaign completion %. */
  private drawLiveProgressOverlay(): void {
    const records = playerDataManager.current.levelRecords;
    let cleared = 0;
    for (const key in records) {
      if (records[key]?.completed) cleared += 1;
    }
    const pct = Math.min(100, Math.round((cleared / ALL_LEVELS.length) * 100));

    const barX = 446;
    const barY = 692;
    const barW = 148;
    const barH = 14;

    const g = this.add.graphics().setDepth(7);
    // Cleanly patch over the baked static bar + "42%" label with exact bottom-bar plum tone.
    g.fillStyle(0x26192d, 1);
    g.fillRect(436, 686, 224, 26);

    // Bar trough.
    g.fillStyle(0x160f20, 1);
    g.fillRect(barX, barY, barW, barH);
    g.lineStyle(1.5, 0x8d7b8c, 0.85);
    g.strokeRect(barX, barY, barW, barH);

    // Live fill gradient.
    const fillW = Math.round((barW - 4) * (pct / 100));
    if (fillW > 0) {
      const amberW = Math.min(fillW, Math.round((barW - 4) * 0.5));
      g.fillStyle(0xffbe0b, 1);
      g.fillRect(barX + 2, barY + 2, amberW, barH - 4);
      if (fillW > amberW) {
        g.fillStyle(0x38d9a9, 1);
        g.fillRect(barX + 2 + amberW, barY + 2, fillW - amberW, barH - 4);
      }
    }

    this.add
      .text(barX + barW + 12, barY + barH * 0.5, `${pct}%`, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: pct > 0 ? '#38d9a9' : PALETTE.textMuted,
      })
      .setOrigin(0, 0.5)
      .setDepth(8);
  }

  /** Compact, non-intrusive account & cloud sync badge tucked cleanly in top-right corner. */
  private buildAccountStatusBadge(): void {
    const px = 1170;
    const py = 28;
    const pill = this.add
      .rectangle(px, py, 196, 28, 0x1a1020, 0.86)
      .setStrokeStyle(1, 0x6f5e78, 0.85)
      .setDepth(9)
      .setInteractive({ useHandCursor: true });

    this.accountDot = this.add.circle(px - 82, py, 4, 0xffbe0b, 1).setDepth(10);
    this.accountPillText = this.add
      .text(px - 70, py, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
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

    pill.on('pointerover', () => pill.setStrokeStyle(1.5, 0xffd166, 1));
    pill.on('pointerout', () => pill.setStrokeStyle(1, 0x6f5e78, 0.85));
    pill.on('pointerup', () => this.openHub('profile'));

    const unsub = cloudSync.subscribe(refresh);
    this.trackCleanup(unsub);
  }

  private openHub(tab: HubTabId): void {
    soundFX.click();
    this.scene.start(SceneKeys.OPTIONS_HUB, { tab });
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
    this.heroGraphics = undefined;
    this.heroSprite = undefined;
    this.hoverHighlight = undefined;
    this.accountPillText = undefined;
    this.accountDot = undefined;
    this.motes = [];
  }
}
