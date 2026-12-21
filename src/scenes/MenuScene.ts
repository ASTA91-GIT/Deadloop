import Phaser from 'phaser';
import { soundFX } from '../audio/SoundFX';
import { BUILTIN_SKINS } from '../characters/SkinFormat';
import { BaseScene } from './BaseScene';
import {
  DISPLAY,
  FONT_FAMILY,
  GAME_BUILD_LABEL,
  GAME_TAGLINE,
  GAME_TITLE,
  GAME_VERSION,
  PALETTE,
} from '../core/GameConfig';
import { resetTransientGameState } from '../core/GameState';
import { saveManager } from '../core/SaveManager';
import { HubTabId, SceneKeys } from '../core/SceneKeys';
import {
  ensureHeroAnimations,
  ensureSpriteSheetTexture,
  getBuiltinHeroTextureKey,
} from '../entities/Player';
import { IndustrialButton } from '../ui/IndustrialButton';
import { drawPaletteSkinPreview } from '../ui/SkinPreviewRenderer';
import { BACKDROP_PAD_X, BACKDROP_PAD_Y, drawSunburstBackdrop } from '../ui/SunburstBackdrop';

interface MenuOptionItem {
  label: string;
  accentHex: number;
  action: () => void;
}

export class MenuScene extends BaseScene {
  private heroGraphics?: Phaser.GameObjects.Graphics;
  private heroSprite?: Phaser.GameObjects.Sprite;
  private heroSpriteKey: string | null = null;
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
    this.heroSpriteKey = null;
    this.cameras.main.setBackgroundColor(PALETTE.bgVoidHex);

    drawSunburstBackdrop(this, { showSkyline: true, sunX: DISPLAY.WIDTH * 0.5, sunY: 360, sunRadius: 150 });
    this.drawForegroundArt();
    this.buildHeader();
    this.buildActions();
    this.buildFooter();

    const activeRoster = saveManager.getActiveRosterSkin();
    const activeSkin = saveManager.getActiveSkin();
    const builtinKey = getBuiltinHeroTextureKey(activeSkin.id);
    if (activeRoster && this.textures.exists(activeRoster.textureKey)) {
      this.heroSprite?.stop();
      this.heroSpriteKey = activeRoster.textureKey;
      this.heroSprite?.setTexture(activeRoster.textureKey);
      this.heroSprite?.setDisplaySize(124 * (activeRoster.width / activeRoster.height), 124);
      this.heroSprite?.setPosition(148, DISPLAY.HEIGHT - 74);
      this.heroSprite?.setVisible(true);
    } else if (builtinKey && this.textures.exists(builtinKey)) {
      ensureHeroAnimations(this, builtinKey);
      this.heroSpriteKey = builtinKey;
      this.heroSprite?.setTexture(builtinKey, 0);
      this.heroSprite?.setDisplaySize(128 * (80 / 92), 128);
      this.heroSprite?.setPosition(148, DISPLAY.HEIGHT - 70);
      this.heroSprite?.setVisible(true);
      this.heroSprite?.play(`${builtinKey}-idle`, true);
    } else if (activeSkin.type === 'spritesheet') {
      ensureSpriteSheetTexture(this, activeSkin, (key) => {
        if (!this.heroSprite) return;
        this.heroSpriteKey = key;
        this.heroSprite.setTexture(key, 0);
        this.heroSprite.setPosition(148, DISPLAY.HEIGHT - 74);
        this.heroSprite.setScale(2.1);
        this.heroSprite.setVisible(true);
      });
    }

    const kb = this.input.keyboard;
    if (kb) {
      const startGame = (): void => this.enterGame(saveManager.current.profile.lastWorldId);
      const enter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
      const space = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      enter.once('down', startGame);
      space.once('down', startGame);
    }

    this.cameras.main.fadeIn(220, 33, 24, 59);
  }

  override update(_time: number, delta: number): void {
    this.elapsedSec += Math.min(delta, 50) / 1000;
    this.drawMenuHero();
  }

  private drawForegroundArt(): void {
    const g = this.add.graphics();
    g.fillStyle(PALETTE.deepSteelHex, 1);
    g.fillRect(-BACKDROP_PAD_X, DISPLAY.HEIGHT - 74, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 74 + BACKDROP_PAD_Y);
    g.fillStyle(PALETTE.concreteTopHex, 1);
    g.fillRect(-BACKDROP_PAD_X, DISPLAY.HEIGHT - 74, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 5);

    g.fillStyle(PALETTE.amberHex, 0.95);
    for (let x = -BACKDROP_PAD_X; x < DISPLAY.WIDTH + BACKDROP_PAD_X; x += 48) {
      g.fillRect(x, DISPLAY.HEIGHT - 69, 24, 6);
    }

    g.fillStyle(PALETTE.wallGripHex, 1);
    g.fillRect(28, 28, 56, 6);
    g.fillRect(28, 28, 6, 56);

    g.fillStyle(PALETTE.thinDeckHex, 1);
    g.fillRect(DISPLAY.WIDTH - 84, 28, 56, 6);
    g.fillRect(DISPLAY.WIDTH - 34, 28, 6, 56);

    this.heroGraphics = this.add.graphics();
    this.heroSprite = this.add.sprite(148, DISPLAY.HEIGHT - 70, '__DEFAULT').setOrigin(0.5, 0.96).setVisible(false);
  }

  private drawMenuHero(): void {
    const g = this.heroGraphics;
    if (!g) return;
    g.clear();

    const activeRoster = saveManager.getActiveRosterSkin();
    if (activeRoster && this.heroSpriteKey && this.heroSprite) {
      const breath = 1 + Math.sin(this.elapsedSec * 3.1) * 0.025;
      this.heroSprite.setDisplaySize(124 * (activeRoster.width / activeRoster.height), 124 * breath);
      g.fillStyle(activeRoster.accentHex, 0.2);
      g.fillCircle(148, DISPLAY.HEIGHT - 134, 46 + Math.sin(this.elapsedSec * 2.5) * 4);
      return;
    }

    const activeSkin = saveManager.getActiveSkin();
    const builtinKey = getBuiltinHeroTextureKey(activeSkin.id);
    if (builtinKey && this.heroSpriteKey && this.heroSprite) {
      g.fillStyle(activeSkin.id === BUILTIN_SKINS.female.id ? 0xff4d6d : 0x22e8ff, 0.16);
      g.fillCircle(148, DISPLAY.HEIGHT - 130, 42 + Math.sin(this.elapsedSec * 2.5) * 4);
      return;
    }

    if (activeSkin.type === 'spritesheet') {
      if (this.heroSpriteKey && this.heroSprite) {
        const frame = Math.floor(this.elapsedSec * 2) % Math.max(1, activeSkin.frameCount);
        this.heroSprite.setFrame(frame);
      }
      return;
    }

    const skinToDraw = activeSkin.type === 'palette' ? activeSkin : BUILTIN_SKINS.male;
    drawPaletteSkinPreview(g, skinToDraw, 148, DISPLAY.HEIGHT - 74, 1.65, this.elapsedSec);
  }

  private buildHeader(): void {
    const cx = DISPLAY.WIDTH / 2;

    this.add
      .text(cx, 114, `SUNBURST SECTOR  //  ${GAME_BUILD_LABEL}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 4,
      })
      .setOrigin(0.5);

    this.add
      .text(cx + 6, 196, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '86px',
        fontStyle: 'bold',
        color: '#160f24',
        letterSpacing: 14,
      })
      .setOrigin(0.5);

    this.add
      .text(cx + 3, 193, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '86px',
        fontStyle: 'bold',
        color: '#ff6b4a',
        letterSpacing: 14,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 190, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '86px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 14,
      })
      .setOrigin(0.5);

    const rule = this.add.graphics();
    rule.fillStyle(PALETTE.cyanHex, 1);
    rule.fillRect(cx - 210, 246, 140, 5);
    rule.fillStyle(PALETTE.amberHex, 1);
    rule.fillRect(cx - 70, 246, 140, 5);
    rule.fillStyle(PALETTE.magentaHex, 1);
    rule.fillRect(cx + 70, 246, 140, 5);

    this.add
      .text(cx, 280, GAME_TAGLINE, {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 1.5,
      })
      .setOrigin(0.5);
  }

  private openHub(tab: HubTabId): void {
    soundFX.click();
    this.scene.start(SceneKeys.OPTIONS_HUB, { tab });
  }

  private buildActions(): void {
    const cx = DISPLAY.WIDTH / 2;

    const playBtn = new IndustrialButton(this, {
      x: cx,
      y: 362,
      width: 280,
      height: 58,
      label: 'PLAY',
      accentHex: PALETTE.amberHex,
      onClick: () => this.enterGame('world-01'),
    });
    this.add.existing(playBtn);

    const items: MenuOptionItem[] = [
      { label: 'CONTINUE', accentHex: PALETTE.thinDeckHex, action: () => this.enterGame(saveManager.current.profile.lastWorldId) },
      { label: 'SELECT WORLD', accentHex: PALETTE.amberHex, action: () => this.openHub('worlds') },
      { label: 'CHARACTERS', accentHex: PALETTE.cyanHex, action: () => this.openHub('characters') },
      { label: 'PROFILE', accentHex: PALETTE.coralHex, action: () => this.openHub('profile') },
      { label: 'ACHIEVEMENTS', accentHex: PALETTE.magentaHex, action: () => this.openHub('achievements') },
      { label: 'STATISTICS', accentHex: PALETTE.thinDeckHex, action: () => this.openHub('statistics') },
      { label: 'SETTINGS', accentHex: PALETTE.amberHex, action: () => this.openHub('settings') },
      { label: 'CREDITS', accentHex: PALETTE.edgeHex, action: () => this.openHub('credits') },
    ];

    const gridStartY = 466;
    const cols = 4;
    const cellW = 216;
    const cellH = 56;
    const startX = cx - ((cols - 1) * cellW) / 2;

    items.forEach((item, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const btn = new IndustrialButton(this, {
        x: startX + col * cellW,
        y: gridStartY + row * cellH,
        width: 198,
        height: 42,
        label: item.label,
        accentHex: item.accentHex,
        onClick: item.action,
      });
      this.add.existing(btn);
    });

    this.add
      .text(cx, 578, `RUNNER: ${saveManager.current.profile.displayName}  ·  SKIN: ${saveManager.getActiveSkinDisplayName()}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffe4b8',
        letterSpacing: 2,
      })
      .setOrigin(0.5);
  }

  private buildFooter(): void {
    this.add
      .text(44, DISPLAY.HEIGHT - 34, `BUILD v${GAME_VERSION}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: PALETTE.textSecondary,
        letterSpacing: 2,
      })
      .setOrigin(0, 0.5);

    this.add
      .text(DISPLAY.WIDTH - 44, DISPLAY.HEIGHT - 34, 'ENTER OR CLICK PLAY', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 2,
      })
      .setOrigin(1, 0.5);

    const fsBtn = this.add
      .text(DISPLAY.WIDTH - 52, 54, this.scale.isFullscreen ? '[ EXIT FULLSCREEN ]' : '[ FULLSCREEN ]', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 2,
        backgroundColor: '#2d233d',
        padding: { x: 10, y: 6 },
      })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });

    fsBtn.on('pointerover', () => fsBtn.setColor('#ffd166'));
    fsBtn.on('pointerout', () => fsBtn.setColor(PALETTE.textPrimary));
    fsBtn.on('pointerup', () => {
      soundFX.click();
      if (this.scale.isFullscreen) {
        this.scale.stopFullscreen();
      } else {
        this.scale.startFullscreen();
      }
    });

    const onFsChange = (): void => {
      fsBtn.setText(this.scale.isFullscreen ? '[ EXIT FULLSCREEN ]' : '[ FULLSCREEN ]');
    };
    this.scale.on(Phaser.Scale.Events.ENTER_FULLSCREEN, onFsChange);
    this.scale.on(Phaser.Scale.Events.LEAVE_FULLSCREEN, onFsChange);
    this.trackCleanup(() => {
      this.scale.off(Phaser.Scale.Events.ENTER_FULLSCREEN, onFsChange);
      this.scale.off(Phaser.Scale.Events.LEAVE_FULLSCREEN, onFsChange);
    });
  }

  private enterGame(worldId: string): void {
    soundFX.click();
    saveManager.current.profile.lastWorldId = worldId;
    saveManager.save();
    this.scene.start(SceneKeys.PHYSICS_TEST, { worldId });
  }

  protected override onBeforeCleanup(): void {
    this.heroGraphics = undefined;
    this.heroSprite = undefined;
  }
}
