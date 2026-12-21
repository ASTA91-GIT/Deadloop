import Phaser from 'phaser';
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
import { SceneKeys } from '../core/SceneKeys';
import { IndustrialButton } from '../ui/IndustrialButton';
import { drawSunburstBackdrop, BACKDROP_PAD_X, BACKDROP_PAD_Y } from '../ui/SunburstBackdrop';

const UPCOMING_MENU_ITEMS = [
  'CONTINUE',
  'SELECT WORLD',
  'CHARACTERS',
  'PROFILE',
  'ACHIEVEMENTS',
  'STATISTICS',
  'SETTINGS',
  'CREDITS',
] as const;

export class MenuScene extends BaseScene {
  private heroSilhouette?: Phaser.GameObjects.Graphics;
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
    this.cameras.main.setBackgroundColor(PALETTE.bgVoidHex);

    drawSunburstBackdrop(this, { showSkyline: true, sunX: DISPLAY.WIDTH * 0.5, sunY: 360, sunRadius: 150 });
    this.drawForegroundArt();
    this.buildHeader();
    this.buildActions();
    this.buildFooter();

    const kb = this.input.keyboard;
    if (kb) {
      const startGame = (): void => this.enterGame();
      const enter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
      const space = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      enter.once('down', startGame);
      space.once('down', startGame);
    }

    this.cameras.main.fadeIn(220, 33, 24, 59);
  }

  override update(_time: number, delta: number): void {
    this.elapsedSec += Math.min(delta, 50) / 1000;
    this.drawMenuHeroScarf();
  }

  private drawForegroundArt(): void {
    const g = this.add.graphics();
    // Crisp architectural rooftop foreground ledge extending seamlessly edge-to-edge.
    g.fillStyle(PALETTE.deepSteelHex, 1);
    g.fillRect(-BACKDROP_PAD_X, DISPLAY.HEIGHT - 74, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 74 + BACKDROP_PAD_Y);
    g.fillStyle(PALETTE.concreteTopHex, 1);
    g.fillRect(-BACKDROP_PAD_X, DISPLAY.HEIGHT - 74, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 5);

    // Painted gold hazard blocks on rooftop curb edge-to-edge.
    g.fillStyle(PALETTE.amberHex, 0.95);
    for (let x = -BACKDROP_PAD_X; x < DISPLAY.WIDTH + BACKDROP_PAD_X; x += 48) {
      g.fillRect(x, DISPLAY.HEIGHT - 69, 24, 6);
    }

    // Playful bold diagonal frame corners inside safe playfield.
    g.fillStyle(PALETTE.wallGripHex, 1);
    g.fillRect(28, 28, 56, 6);
    g.fillRect(28, 28, 6, 56);

    g.fillStyle(PALETTE.thinDeckHex, 1);
    g.fillRect(DISPLAY.WIDTH - 84, 28, 56, 6);
    g.fillRect(DISPLAY.WIDTH - 34, 28, 6, 56);

    this.heroSilhouette = this.add.graphics();
  }

  private drawMenuHeroScarf(): void {
    const g = this.heroSilhouette;
    if (!g) return;
    g.clear();

    // Small expressive animated protagonist standing on the lower-left rooftop.
    const x = 148;
    const y = DISPLAY.HEIGHT - 74;
    const wave = Math.sin(this.elapsedSec * 5.2);
    const wave2 = Math.cos(this.elapsedSec * 4.4);
    const bob = Math.sin(this.elapsedSec * 3.1) * 1.5;

    // Flowing golden scarf ribbon waving in the dusk wind.
    const pts = [
      [x - 6, y - 28 + bob],
      [x - 24, y - 29 + wave * 4],
      [x - 44, y - 25 + wave2 * 7],
      [x - 66, y - 28 + wave * 10],
      [x - 86, y - 23 + wave2 * 12],
    ];
    for (let i = 0; i < pts.length - 1; i += 1) {
      g.lineStyle(11 - i * 1.5, 0x160f24, 1);
      g.beginPath();
      g.moveTo(pts[i][0], pts[i][1]);
      g.lineTo(pts[i + 1][0], pts[i + 1][1]);
      g.strokePath();
      g.lineStyle(7.5 - i * 1.2, i % 2 === 0 ? PALETTE.heroScarfHex : PALETTE.heroScarfDarkHex, 1);
      g.beginPath();
      g.moveTo(pts[i][0], pts[i][1]);
      g.lineTo(pts[i + 1][0], pts[i + 1][1]);
      g.strokePath();
    }

    const scale = 1.65;
    const r = (lx: number, ly: number, lw: number, lh: number, col: number): void => {
      g.fillStyle(0x160f24, 1);
      g.fillRect(x + lx * scale - 1.5, y + (ly + bob) * scale - 1.5, lw * scale + 3, lh * scale + 3);
      g.fillStyle(col, 1);
      g.fillRect(x + lx * scale, y + (ly + bob) * scale, lw * scale, lh * scale);
    };

    r(-4, -8, 4.5, 8, PALETTE.heroPantsHex);
    r(1, -8, 4.5, 8, PALETTE.heroPantsHex);
    r(-4, -2, 5.5, 3, PALETTE.heroHairHex);
    r(1, -2, 5.5, 3, PALETTE.heroHairHex);
    r(-5.5, -19, 11, 12, PALETTE.heroCoatHex);
    r(-5.5, -19, 11, 3.2, PALETTE.cyanHex);
    r(-6, -20.5, 12, 3.6, PALETTE.heroScarfHex);
    r(-5.5, -30, 11, 10, PALETTE.heroSkinHex);
    r(-7, -33, 13, 6, PALETTE.heroHairHex);
    r(-10, -31.5, 5, 4, PALETTE.heroHairLightHex);
    r(4, -34, 5, 3.5, PALETTE.heroHairLightHex);
    r(2, -26.5, 6, 3.2, 0x72efdd);
  }

  private buildHeader(): void {
    const cx = DISPLAY.WIDTH / 2;

    this.add
      .text(cx, 116, `SUNBURST SECTOR  //  ${GAME_BUILD_LABEL}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 4,
      })
      .setOrigin(0.5);

    // Bold comic/arcade layered shadow wordmark.
    this.add
      .text(cx + 6, 198, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '86px',
        fontStyle: 'bold',
        color: '#160f24',
        letterSpacing: 14,
      })
      .setOrigin(0.5);

    this.add
      .text(cx + 3, 195, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '86px',
        fontStyle: 'bold',
        color: '#ff6b4a',
        letterSpacing: 14,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 192, GAME_TITLE, {
        fontFamily: FONT_FAMILY,
        fontSize: '86px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 14,
      })
      .setOrigin(0.5);

    // Vibrant tricolor accent stripe.
    const rule = this.add.graphics();
    rule.fillStyle(PALETTE.cyanHex, 1);
    rule.fillRect(cx - 210, 248, 140, 5);
    rule.fillStyle(PALETTE.amberHex, 1);
    rule.fillRect(cx - 70, 248, 140, 5);
    rule.fillStyle(PALETTE.magentaHex, 1);
    rule.fillRect(cx + 70, 248, 140, 5);

    this.add
      .text(cx, 282, GAME_TAGLINE, {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 1.5,
      })
      .setOrigin(0.5);
  }

  private buildActions(): void {
    const cx = DISPLAY.WIDTH / 2;

    const playBtn = new IndustrialButton(this, {
      x: cx,
      y: 368,
      width: 280,
      height: 58,
      label: 'PLAY',
      accentHex: PALETTE.amberHex,
      onClick: () => this.enterGame(),
    });
    this.add.existing(playBtn);

    // Upcoming menu destinations rendered honestly as disabled slots.
    const gridStartY = 470;
    const cols = 4;
    const cellW = 196;
    const cellH = 42;
    const startX = cx - ((cols - 1) * cellW) / 2;

    UPCOMING_MENU_ITEMS.forEach((label, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = startX + col * cellW;
      const y = gridStartY + row * cellH;

      this.add
        .rectangle(x, y, 180, 30, PALETTE.concreteShadowHex, 0.55)
        .setStrokeStyle(1, PALETTE.concreteTopHex, 0.25);

      this.add
        .text(x, y, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          color: PALETTE.textSecondary,
          letterSpacing: 2,
        })
        .setOrigin(0.5)
        .setAlpha(0.65);
    });

    this.add
      .text(cx, 558, 'Secondary menus unlock in Milestones 7–8.', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.textSecondary,
      })
      .setOrigin(0.5)
      .setAlpha(0.8);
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

    // Fullscreen toggle button (native monitor fullscreen).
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

  private enterGame(): void {
    this.scene.start(SceneKeys.PHYSICS_TEST);
  }

  protected override onBeforeCleanup(): void {
    this.heroSilhouette = undefined;
  }
}
