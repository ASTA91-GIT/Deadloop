import Phaser from 'phaser';
import { musicEngine } from '../audio/MusicEngine';
import { soundFX } from '../audio/SoundFX';
import { CharacterStory, getCharacterStory, StoryBeat } from '../characters/CharacterStories';
import { CharacterEntry, getCharacterById } from '../characters/RosterCatalog';
import { getFullCinematic } from '../cinematics/CharacterCinematicCatalog';
import { CharacterCinematicPlayer } from '../cinematics/CharacterCinematicPlayer';
import {
  ensureCharacterAssets,
  ensureCharacterCinematicAssets,
  ensureWorldAssets,
  isCharacterAssetsLoaded,
  isCharacterCineAssetsLoaded,
  isWorldAssetsLoaded,
} from '../core/AssetLoader';
import { DISPLAY, FONT_FAMILY, PALETTE, UI_FONT_FAMILY } from '../core/GameConfig';
import { playerDataManager } from '../core/PlayerDataManager';
import { saveManager } from '../core/SaveManager';
import { CharacterStoryInitData, SceneKeys } from '../core/SceneKeys';
import { ensureHeroAnimations } from '../entities/Player';
import { getCharacterProfile } from '../narrative/CharacterProfiles';
import { IndustrialButton } from '../ui/IndustrialButton';
import { BACKDROP_PAD_X, BACKDROP_PAD_Y, drawSunburstBackdrop } from '../ui/SunburstBackdrop';
import { BaseScene } from './BaseScene';

interface AmbientEmber {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
}

/**
 * Full-screen cinematic animated story scene for ALL 22 DEADLOOP characters.
 * Each story plays 4 choreographed acts with live 24-frame spritesheet animations,
 * motion trails, ambient embers, typewriter narration, and SFX cues.
 */
export class CharacterStoryScene extends BaseScene {
  private character!: CharacterEntry;
  private story!: CharacterStory;
  private beatIndex = 0;
  private beatElapsedSec = 0;
  private playing = true;
  private typewriterChars = 0;
  private groundScrollX = 0;
  private embers: AmbientEmber[] = [];

  private tintOverlay?: Phaser.GameObjects.Rectangle;
  private fxGraphics?: Phaser.GameObjects.Graphics;
  private wallProp?: Phaser.GameObjects.Rectangle;
  private heroSprite?: Phaser.GameObjects.Sprite;
  private ghostSprites: Phaser.GameObjects.Sprite[] = [];
  private actLabelText?: Phaser.GameObjects.Text;
  private bodyText?: Phaser.GameObjects.Text;
  private dialogueText?: Phaser.GameObjects.Text;
  private quoteText?: Phaser.GameObjects.Text;
  private progressFill?: Phaser.GameObjects.Rectangle;
  private pauseBtnLabel?: IndustrialButton;
  private beatDots: Phaser.GameObjects.Rectangle[] = [];
  private cinematicPlayer?: CharacterCinematicPlayer;
  private playedBeatSfx = false;
  private dropOffsetY = 0;

  constructor() {
    super(SceneKeys.CHARACTER_STORY);
  }

  init(data?: CharacterStoryInitData): void {
    const id = data?.characterId ?? saveManager.getActiveCharacter().id;
    this.character = getCharacterById(id);
    this.story = getCharacterStory(this.character.id);
    this.beatIndex = 0;
    this.beatElapsedSec = 0;
    this.playing = true;
    this.typewriterChars = 0;
    this.groundScrollX = 0;
    this.playedBeatSfx = false;
    this.dropOffsetY = 0;
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();

    this.cameras.main.setBackgroundColor(PALETTE.bgVoidHex);

    // STAGE 4 BENCHMARK: Play full multi-character directed cinematic when registered!
    const fullDef = getFullCinematic(this.character.id);
    if (fullDef) {
      const worldsMissing = fullDef.worldsUsed.some(
        (w) => !isWorldAssetsLoaded(w, (k) => this.textures.exists(k), (k) => this.cache.audio.exists(k)),
      );
      const actorsMissing = fullDef.actors.some(
        (a) =>
          !isCharacterAssetsLoaded(getCharacterById(a.characterId), (k) => this.textures.exists(k)) ||
          !isCharacterCineAssetsLoaded(a.characterId, (k) => this.textures.exists(k)),
      );
      if (worldsMissing || actorsMissing) {
        void Promise.all([
          ...fullDef.worldsUsed.map((w) => ensureWorldAssets(this, w)),
          ...fullDef.actors.map((a) => ensureCharacterAssets(this, a.characterId)),
          ...fullDef.actors.map((a) => ensureCharacterCinematicAssets(this, a.characterId)),
        ]).then(() => {
          if (this.scene.isActive(this.scene.key)) {
            this.scene.restart({ characterId: this.character.id });
          }
        });
        return;
      }
      musicEngine.setPaused(false, 'user');
      musicEngine.playForScene(this.scene.key);
      soundFX.silenceLoops();
      this.cinematicPlayer = new CharacterCinematicPlayer(this, fullDef, {
        onComplete: () => playerDataManager.recordStoryWatched(this.character.id),
        onExit: () => this.scene.start(SceneKeys.OPTIONS_HUB, { tab: 'characters' }),
        onPlayAsCharacter: () => this.launchAsCharacter(),
      });
      const kb = this.input.keyboard;
      if (kb) {
        const kSpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
        const kEsc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
        const onToggle = (): void => this.cinematicPlayer?.togglePause();
        const onExit = (): void => {
          soundFX.click();
          this.scene.start(SceneKeys.OPTIONS_HUB, { tab: 'characters' });
        };
        kSpace.on('down', onToggle);
        kEsc.once('down', onExit);
        this.trackCleanup(() => {
          kSpace.off('down', onToggle);
          kEsc.off('down', onExit);
        });
      }
      this.cameras.main.fadeIn(220, 6, 4, 10);
      return;
    }

    if (!isCharacterAssetsLoaded(this.character, (k) => this.textures.exists(k))) {
      void ensureCharacterAssets(this, this.character.id).then(() => {
        if (this.scene.isActive(this.scene.key)) {
          this.scene.restart({ characterId: this.character.id });
        }
      });
      return;
    }
    musicEngine.setPaused(false, 'user');
    musicEngine.playForScene(this.scene.key);
    soundFX.silenceLoops();

    drawSunburstBackdrop(this, {
      showSkyline: true,
      sunX: DISPLAY.WIDTH * 0.5,
      sunY: 320,
      sunRadius: 155,
    });

    // Dynamic mood overlay tinted per chapter beat (light enough to keep sunset & skyline vivid!).
    this.tintOverlay = this.add
      .rectangle(DISPLAY.WIDTH / 2, DISPLAY.HEIGHT / 2, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, DISPLAY.HEIGHT + BACKDROP_PAD_Y * 2, this.story.beats[0].skyTint, 0.28)
      .setDepth(2);

    // Ambient floating embers.
    this.embers = [];
    for (let i = 0; i < 36; i += 1) {
      this.embers.push({
        x: Math.random() * DISPLAY.WIDTH,
        y: Math.random() * 520,
        r: 1.5 + Math.random() * 2.5,
        vx: -18 - Math.random() * 44,
        vy: -10 - Math.random() * 24,
        alpha: 0.25 + Math.random() * 0.5,
      });
    }

    this.fxGraphics = this.add.graphics().setDepth(4);

    // Letterbox cinema bars bleeding outward only (NEVER covering the stage window y = 68..504!).
    this.add
      .rectangle(DISPLAY.WIDTH / 2, 68, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 68 + BACKDROP_PAD_Y, 0x110b1f, 0.96)
      .setOrigin(0.5, 1)
      .setDepth(12);
    this.add
      .rectangle(DISPLAY.WIDTH / 2, 504, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 224 + BACKDROP_PAD_Y, 0x110b1f, 0.97)
      .setOrigin(0.5, 0)
      .setDepth(12);
    this.add
      .rectangle(DISPLAY.WIDTH / 2, 504, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 4, this.character.accentHex, 0.9)
      .setDepth(13);

    // Coral wall prop visible only during wall-slide choreography.
    this.wallProp = this.add
      .rectangle(DISPLAY.WIDTH * 0.5 + 78, 360, 26, 286, PALETTE.wallGripHex, 1)
      .setStrokeStyle(2, PALETTE.concreteShadowHex, 1)
      .setDepth(6)
      .setVisible(false);

    // Prepare animations & translucent afterimage ghosts.
    ensureHeroAnimations(this, this.character.textureKey);
    this.ghostSprites = [];
    for (let i = 0; i < 3; i += 1) {
      const g = this.add
        .sprite(DISPLAY.WIDTH * 0.5, 492, this.character.textureKey, 0)
        .setOrigin(0.5, 0.96)
        .setDisplaySize(210 * (80 / 74), 210)
        .setTint(this.character.accentHex)
        .setAlpha(0.18 - i * 0.04)
        .setDepth(7 - i)
        .setVisible(false);
      this.ghostSprites.push(g);
    }

    this.heroSprite = this.add
      .sprite(DISPLAY.WIDTH * 0.5, 492, this.character.textureKey, 0)
      .setOrigin(0.5, 0.96)
      .setDisplaySize(210 * (80 / 74), 210)
      .setDepth(9);

    // Header chrome.
    this.add
      .text(64, 24, `${this.character.name}  ·  ${this.story.origin}`, {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: this.character.accent,
        letterSpacing: 1.8,
        resolution: 2,
      })
      .setDepth(15);

    const profile = getCharacterProfile(this.character.id);
    const bondNames = profile.relationships.map((r) => r.targetName).join(' · ');
    this.add
      .text(64, 42, `${this.story.title}   //   BONDS: ${bondNames}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 2.5,
      })
      .setDepth(15);

    this.beatDots = [];
    for (let i = 0; i < 4; i += 1) {
      const dot = this.add
        .rectangle(DISPLAY.WIDTH - 196 + i * 38, 36, 28, 7, PALETTE.edgeHex, 0.7)
        .setDepth(15);
      this.beatDots.push(dot);
    }

    // Narration panel.
    this.actLabelText = this.add
      .text(84, 524, '', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 1.6,
        resolution: 2,
      })
      .setDepth(15);

    this.bodyText = this.add
      .text(84, 546, '', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '16px',
        color: PALETTE.textPrimary,
        wordWrap: { width: DISPLAY.WIDTH - 168 },
        lineSpacing: 6,
        resolution: 2,
      })
      .setDepth(15);

    this.dialogueText = this.add
      .text(84, 594, '', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '14.5px',
        fontStyle: 'italic',
        color: this.character.accent,
        wordWrap: { width: DISPLAY.WIDTH - 168 },
        lineSpacing: 4,
        resolution: 2,
      })
      .setDepth(15);

    this.quoteText = this.add
      .text(DISPLAY.WIDTH / 2, 626, this.story.quote, {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '12.5px',
        fontStyle: 'italic',
        color: '#ffd166',
        resolution: 2,
      })
      .setOrigin(0.5)
      .setDepth(15);

    // Chapter progress bar.
    this.add
      .rectangle(DISPLAY.WIDTH / 2, 646, DISPLAY.WIDTH - 168, 4, 0x30254a, 0.9)
      .setDepth(15);
    this.progressFill = this.add
      .rectangle(84, 646, 0, 4, this.character.accentHex, 1)
      .setOrigin(0, 0.5)
      .setDepth(16);

    // Interactive transport controls.
    this.add.existing(
      new IndustrialButton(this, {
        x: 136,
        y: 678,
        width: 120,
        height: 36,
        label: '← ROSTER',
        fontSize: '11px',
        letterSpacing: 1.5,
        accentHex: PALETTE.edgeHex,
        onClick: () => {
          soundFX.click();
          this.scene.start(SceneKeys.OPTIONS_HUB, { tab: 'characters' });
        },
      }).setDepth(16),
    );

    this.add.existing(
      new IndustrialButton(this, {
        x: DISPLAY.WIDTH / 2 - 144,
        y: 678,
        width: 112,
        height: 36,
        label: '◀ PREV',
        fontSize: '11px',
        letterSpacing: 1.5,
        accentHex: PALETTE.coralHex,
        onClick: () => {
          soundFX.click();
          this.setBeat(Math.max(0, this.beatIndex - 1));
        },
      }).setDepth(16),
    );

    this.pauseBtnLabel = new IndustrialButton(this, {
      x: DISPLAY.WIDTH / 2,
      y: 678,
      width: 140,
      height: 36,
      label: 'PAUSE',
      fontSize: '11px',
      letterSpacing: 1.5,
      accentHex: PALETTE.amberHex,
      onClick: () => {
        soundFX.click();
        this.playing = !this.playing;
        this.updatePauseLabel();
      },
    }).setDepth(16);
    this.add.existing(this.pauseBtnLabel);

    this.add.existing(
      new IndustrialButton(this, {
        x: DISPLAY.WIDTH / 2 + 144,
        y: 678,
        width: 112,
        height: 36,
        label: 'NEXT ▶',
        fontSize: '11px',
        letterSpacing: 1.5,
        accentHex: PALETTE.cyanHex,
        onClick: () => {
          soundFX.click();
          if (this.beatIndex < 3) {
            this.setBeat(this.beatIndex + 1);
          } else {
            this.launchAsCharacter();
          }
        },
      }).setDepth(16),
    );

    this.add.existing(
      new IndustrialButton(this, {
        x: DISPLAY.WIDTH - 154,
        y: 678,
        width: 196,
        height: 36,
        label: `PLAY AS ${this.character.name} →`,
        fontSize: '11px',
        letterSpacing: 1.2,
        accentHex: this.character.accentHex,
        onClick: () => {
          soundFX.click();
          this.launchAsCharacter();
        },
      }).setDepth(16),
    );

    // Keyboard shortcuts.
    const kb = this.input.keyboard;
    if (kb) {
      const onLeft = (): void => this.setBeat(Math.max(0, this.beatIndex - 1));
      const onRight = (): void => {
        if (this.beatIndex < 3) this.setBeat(this.beatIndex + 1);
        else this.launchAsCharacter();
      };
      const onSpace = (): void => {
        if (this.typewriterChars < this.story.beats[this.beatIndex].text.length) {
          this.typewriterChars = this.story.beats[this.beatIndex].text.length;
        } else {
          this.playing = !this.playing;
          this.updatePauseLabel();
        }
      };
      const onEsc = (): void => {
        soundFX.click();
        this.scene.start(SceneKeys.OPTIONS_HUB, { tab: 'characters' });
      };

      const kLeft = kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
      const kRight = kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
      const kSpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      const kEsc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      kLeft.on('down', onLeft);
      kRight.on('down', onRight);
      kSpace.on('down', onSpace);
      kEsc.once('down', onEsc);

      this.trackCleanup(() => {
        kLeft.off('down', onLeft);
        kRight.off('down', onRight);
        kSpace.off('down', onSpace);
        kEsc.off('down', onEsc);
      });
    }

    this.setBeat(0);
    this.cameras.main.fadeIn(220, 17, 11, 31);
  }

  private setBeat(index: number): void {
    this.beatIndex = Math.max(0, Math.min(3, index));
    this.beatElapsedSec = 0;
    this.typewriterChars = 0;
    this.playedBeatSfx = false;
    this.dropOffsetY = this.story.beats[this.beatIndex].action === 'drop' ? -180 : 0;

    const beat = this.story.beats[this.beatIndex];
    this.actLabelText?.setText(`${beat.label}   (${this.beatIndex + 1} / 4)`);
    this.tintOverlay?.setFillStyle(beat.skyTint, 0.28);
    this.wallProp?.setVisible(beat.action === 'slide');

    this.beatDots.forEach((dot, i) => {
      dot.setFillStyle(i <= this.beatIndex ? this.character.accentHex : PALETTE.edgeHex, i <= this.beatIndex ? 1 : 0.4);
    });

    if (this.heroSprite) {
      this.heroSprite.stop();
      const animKey = `${this.character.textureKey}-${beat.anim}`;
      if (this.anims.exists(animKey)) {
        this.heroSprite.play(animKey, true);
      }
      this.heroSprite.setFlipX(false);
    }
    this.ghostSprites.forEach((g) => {
      const animKey = `${this.character.textureKey}-${beat.anim}`;
      if (this.anims.exists(animKey)) g.play(animKey, true);
    });

    this.quoteText?.setVisible(this.beatIndex === 3);
    this.dialogueText?.setText(`${beat.dialogueSpeaker}: ${beat.dialogueLine}`);
    if (this.beatIndex === 3) {
      playerDataManager.recordStoryWatched(this.character.id);
    }
    this.updatePauseLabel();
  }

  private updatePauseLabel(): void {
    if (!this.pauseBtnLabel) return;
    // IndustrialButton stores text as its child; safest clean label update:
    const children = this.pauseBtnLabel.list;
    for (const obj of children) {
      if (obj instanceof Phaser.GameObjects.Text) {
        obj.setText(this.playing ? 'PAUSE' : 'RESUME');
        break;
      }
    }
  }

  private launchAsCharacter(): void {
    saveManager.selectCharacter(this.character.id);
    this.scene.start(SceneKeys.PHYSICS_TEST, {
      worldId: saveManager.current.profile.lastWorldId,
    });
  }

  override update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    if (this.cinematicPlayer) {
      this.cinematicPlayer.update(dt);
      return;
    }
    const beat: StoryBeat = this.story.beats[this.beatIndex];

    if (this.playing) {
      this.beatElapsedSec += dt;
      if (this.beatElapsedSec >= beat.durationSec) {
        if (this.beatIndex < 3) {
          this.setBeat(this.beatIndex + 1);
          return;
        }
        this.playing = false;
        this.updatePauseLabel();
      }
    }

    // Typewriter reveal.
    const speedCharsPerSec = 42;
    this.typewriterChars = Math.min(beat.text.length, this.typewriterChars + dt * speedCharsPerSec);
    this.bodyText?.setText(beat.text.slice(0, Math.floor(this.typewriterChars)));

    // Beat SFX cue fired once cleanly.
    if (!this.playedBeatSfx && this.beatElapsedSec > 0.14) {
      this.playedBeatSfx = true;
      if (beat.action === 'splat') {
        soundFX.flatSplat();
        this.cameras.main.shake(220, 0.015);
      } else if (beat.action === 'recoil') {
        soundFX.hurt();
        this.cameras.main.shake(150, 0.01);
      } else if (beat.action === 'leap') {
        soundFX.jump();
      } else if (beat.action === 'sprint') {
        soundFX.dash();
      }
    }

    // Stage floor scroll & choreographed hero positioning.
    const scrollSpeed =
      beat.action === 'sprint' ? 320 : beat.action === 'pace' ? 96 : beat.action === 'drop' ? 0 : 18;
    this.groundScrollX = (this.groundScrollX + scrollSpeed * dt) % 64;

    const baseX = DISPLAY.WIDTH * 0.5;
    const baseY = 492;
    let hx = baseX;
    let hy = baseY;
    let showGhosts = false;

    switch (beat.action) {
      case 'stand':
        hy = baseY + Math.sin(this.beatElapsedSec * 2.5) * 2;
        break;
      case 'pace':
        hx = baseX + Math.sin(this.beatElapsedSec * 1.1) * 90;
        if (this.heroSprite) this.heroSprite.setFlipX(Math.cos(this.beatElapsedSec * 1.1) < 0);
        break;
      case 'sprint':
        hx = baseX - 50 + Math.sin(this.beatElapsedSec * 2.8) * 32;
        hy = baseY - Math.abs(Math.sin(this.beatElapsedSec * 11)) * 6;
        showGhosts = true;
        break;
      case 'leap': {
        const arc = Math.abs(Math.sin(this.beatElapsedSec * 2.4));
        hy = baseY - arc * 124;
        hx = baseX + Math.sin(this.beatElapsedSec * 1.2) * 38;
        showGhosts = true;
        break;
      }
      case 'drop': {
        this.dropOffsetY = Math.min(0, this.dropOffsetY + 230 * dt);
        hy = baseY - 120 + (this.dropOffsetY + 180) * 0.65;
        if (hy > baseY) hy = baseY - Math.abs(Math.sin(this.beatElapsedSec * 3.5)) * 18;
        showGhosts = true;
        break;
      }
      case 'slide':
        hx = baseX + 34;
        hy = baseY - 120 + ((this.beatElapsedSec * 68) % 120);
        break;
      case 'recoil':
        hx = baseX - Math.sin(Math.min(1, this.beatElapsedSec * 3.2) * Math.PI) * 58;
        hy = baseY;
        break;
      case 'splat':
        hx = baseX;
        hy = baseY + 6;
        break;
    }

    // Camera mood choreography (pan / push / shake / wide).
    let camOffsetX = 0;
    let camOffsetY = 0;
    if (beat.cameraMood === 'pan') {
      camOffsetX = Math.sin(this.beatElapsedSec * 0.9) * 28;
    } else if (beat.cameraMood === 'push') {
      camOffsetY = -Math.min(18, this.beatElapsedSec * 6);
    } else if (beat.cameraMood === 'shake' && this.beatElapsedSec < 0.7) {
      camOffsetX = Math.sin(this.beatElapsedSec * 48) * 6;
      camOffsetY = Math.cos(this.beatElapsedSec * 42) * 4;
    }

    if (this.heroSprite) {
      this.heroSprite.setPosition(hx + camOffsetX, hy + camOffsetY);
    }

    // Update ghost afterimages cleanly.
    this.ghostSprites.forEach((g, i) => {
      g.setVisible(showGhosts);
      if (showGhosts) {
        g.setPosition(hx - (i + 1) * (beat.action === 'sprint' ? 38 : 14), hy + (beat.action === 'drop' ? -(i + 1) * 26 : 0));
        g.setFlipX(this.heroSprite?.flipX ?? false);
      }
    });

    // Progress bar fill.
    const ratio = Math.min(1, this.beatElapsedSec / beat.durationSec);
    this.progressFill?.setDisplaySize((DISPLAY.WIDTH - 168) * ratio, 4);

    // Draw stage runway stripes, spotlight aura, and floating embers.
    const fg = this.fxGraphics;
    if (!fg) return;
    fg.clear();

    // Moving floor hazard stripes.
    fg.fillStyle(PALETTE.deepSteelHex, 0.92);
    fg.fillRect(-BACKDROP_PAD_X, 492, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 16);
    fg.fillStyle(this.character.accentHex, 0.55);
    for (let sx = -64 - this.groundScrollX; sx < DISPLAY.WIDTH + 64; sx += 64) {
      fg.fillRect(sx, 496, 26, 6);
    }

    // Soft character spotlight aura.
    fg.fillStyle(this.character.accentHex, 0.16);
    fg.fillCircle(hx, hy - 86, 118 + Math.sin(this.beatElapsedSec * 3.1) * 8);

    // Speed lines during sprint or drop.
    if (beat.action === 'sprint' || beat.action === 'drop') {
      fg.fillStyle(this.character.accentHex, 0.28);
      for (let i = 0; i < 8; i += 1) {
        if (beat.action === 'sprint') {
          const lx = ((DISPLAY.WIDTH + 200) - ((this.beatElapsedSec * 720 + i * 210) % (DISPLAY.WIDTH + 260)));
          const ly = 120 + i * 44;
          fg.fillRect(lx, ly, 68, 2);
        } else {
          const lx = 260 + i * 112;
          const ly = (this.beatElapsedSec * 620 + i * 95) % 440 + 60;
          fg.fillRect(lx, ly, 2, 54);
        }
      }
    }

    // Floating embers.
    for (let i = 0; i < this.embers.length; i += 1) {
      const e = this.embers[i];
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < -12) e.x = DISPLAY.WIDTH + 12;
      if (e.y < 52) e.y = 492;
      fg.fillStyle(this.character.accentHex, e.alpha);
      fg.fillCircle(e.x, e.y, e.r);
    }
  }

  protected override onBeforeCleanup(): void {
    this.cinematicPlayer?.destroy();
    this.cinematicPlayer = undefined;
    this.tintOverlay = undefined;
    this.fxGraphics = undefined;
    this.wallProp = undefined;
    this.heroSprite = undefined;
    this.ghostSprites = [];
    this.actLabelText = undefined;
    this.bodyText = undefined;
    this.dialogueText = undefined;
    this.quoteText = undefined;
    this.progressFill = undefined;
    this.pauseBtnLabel = undefined;
    this.beatDots = [];
  }
}
