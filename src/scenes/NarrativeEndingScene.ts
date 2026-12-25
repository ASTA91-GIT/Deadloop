import Phaser from 'phaser';
import { musicEngine } from '../audio/MusicEngine';
import { soundFX } from '../audio/SoundFX';
import { ensureTrackLoaded } from '../core/AssetLoader';
import { DISPLAY, FONT_FAMILY, PALETTE } from '../core/GameConfig';
import { playerDataManager } from '../core/PlayerDataManager';
import { NarrativeEndingInitData, SceneKeys } from '../core/SceneKeys';
import {
  canUnlockEndingC,
  CENTRAL_STORY,
  EndingBeat,
  EndingId,
  ENDINGS,
  getEndingById,
  POST_CREDITS_SCENE,
} from '../narrative/StoryLore';
import { IndustrialButton } from '../ui/IndustrialButton';
import { BACKDROP_PAD_X, BACKDROP_PAD_Y, drawSunburstBackdrop } from '../ui/SunburstBackdrop';
import { BaseScene } from './BaseScene';

/**
 * Interactive Final Choice & multi-beat ending cutscene scene:
 *   Ending A — The Perfect Loop
 *   Ending B — The Final Reset
 *   Ending C — Beyond The Loop (unlockable through shards, Echoes & bosses)
 * Includes the secret post-credits transmission after the ending completes.
 */
export class NarrativeEndingScene extends BaseScene {
  private showChoices = true;
  private activeEndingId: EndingId = 'ending-a';
  private beats: ReadonlyArray<EndingBeat> = [];
  private beatIdx = 0;
  private beatTimer = 0;
  private chars = 0;
  private inPostCredits = false;

  private choiceGroup?: Phaser.GameObjects.Container;
  private cinemaGroup?: Phaser.GameObjects.Container;
  private tintRect?: Phaser.GameObjects.Rectangle;
  private labelText?: Phaser.GameObjects.Text;
  private speakerText?: Phaser.GameObjects.Text;
  private bodyText?: Phaser.GameObjects.Text;
  private progressBar?: Phaser.GameObjects.Rectangle;
  private nextBtn?: IndustrialButton;

  constructor() {
    super(SceneKeys.NARRATIVE_ENDING);
  }

  init(data?: NarrativeEndingInitData): void {
    if (data?.endingId) {
      this.activeEndingId = data.endingId;
      this.showChoices = Boolean(data.showChoices);
    } else {
      this.showChoices = true;
    }
    this.beatIdx = 0;
    this.beatTimer = 0;
    this.chars = 0;
    this.inPostCredits = false;
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();

    this.cameras.main.setBackgroundColor(PALETTE.bgVoidHex);
    musicEngine.setPaused(false, 'user');
    void ensureTrackLoaded(this, 'world-04');
    musicEngine.playForScene(this.scene.key);
    soundFX.silenceLoops();

    drawSunburstBackdrop(this, {
      showSkyline: true,
      sunX: DISPLAY.WIDTH * 0.5,
      sunY: 320,
      sunRadius: 170,
    });

    this.tintRect = this.add
      .rectangle(DISPLAY.WIDTH / 2, DISPLAY.HEIGHT / 2, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, DISPLAY.HEIGHT + BACKDROP_PAD_Y * 2, 0x1a1026, 0.5)
      .setDepth(2);

    this.choiceGroup = this.add.container(0, 0).setDepth(10);
    this.cinemaGroup = this.add.container(0, 0).setDepth(12);

    this.buildChoiceScreen();
    this.buildCinemaScreen();

    if (this.showChoices) {
      this.choiceGroup.setVisible(true);
      this.cinemaGroup.setVisible(false);
    } else {
      this.startEnding(this.activeEndingId);
    }

    const kb = this.input.keyboard;
    if (kb) {
      const esc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      const goMenu = (): void => {
        soundFX.click();
        this.scene.start(SceneKeys.OPTIONS_HUB, { tab: 'archive' });
      };
      esc.once('down', goMenu);
      this.trackCleanup(() => esc.off('down', goMenu));
    }

    this.cameras.main.fadeIn(260, 17, 11, 31);
  }

  private buildChoiceScreen(): void {
    const g = this.choiceGroup!;
    const cx = DISPLAY.WIDTH / 2;
    const data = playerDataManager.current;
    const cUnlocked = canUnlockEndingC({
      collectedShardsCount: data.collectedShards.length,
      totalEchoesUsed: data.totalEchoesUsed,
      defeatedBossesCount: data.defeatedBosses.length,
    });

    g.add(
      this.add.text(cx, 128, 'ZERO-PULSE  //  THE FINAL CHOICE', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 3,
      }).setOrigin(0.5),
    );
    g.add(
      this.add.text(cx, 186, 'WHAT SHOULD TOMORROW COST?', {
        fontFamily: FONT_FAMILY,
        fontSize: '36px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 3,
      }).setOrigin(0.5),
    );
    g.add(
      this.add.text(cx, 236, CENTRAL_STORY.coreQuestion, {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        fontStyle: 'italic',
        color: '#ffe4b8',
        wordWrap: { width: 820 },
        align: 'center',
      }).setOrigin(0.5),
    );

    ENDINGS.forEach((end, i) => {
      const y = 330 + i * 96;
      const locked = end.id === 'ending-c' && !cUnlocked;
      const border = locked ? PALETTE.edgeHex : end.accentHex;
      g.add(
        this.add.rectangle(cx, y, 760, 78, PALETTE.deepSteelHex, locked ? 0.65 : 0.94)
          .setStrokeStyle(2, border, locked ? 0.5 : 0.95),
      );
      g.add(
        this.add.text(cx - 350, y - 18, `${end.subtitle}  —  ${end.title}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '16px',
          fontStyle: 'bold',
          color: locked ? PALETTE.textMuted : end.accent,
          letterSpacing: 1.5,
        }),
      );
      g.add(
        this.add.text(
          cx - 350,
          y + 12,
          locked
            ? `LOCKED · ${end.requirementSummary} (You have ${data.collectedShards.length} shards, ${data.totalEchoesUsed} Echoes, ${data.defeatedBosses.length} bosses)`
            : end.choicePrompt,
          {
            fontFamily: FONT_FAMILY,
            fontSize: '11px',
            color: locked ? PALETTE.textMuted : PALETTE.textPrimary,
          },
        ),
      );
      if (!locked) {
        g.add(
          new IndustrialButton(this, {
            x: cx + 286,
            y,
            width: 146,
            height: 44,
            label: 'CHOOSE →',
            fontSize: '12px',
            letterSpacing: 1.5,
            accentHex: end.accentHex,
            onClick: () => {
              soundFX.click();
              this.startEnding(end.id);
            },
          }),
        );
      }
    });

    g.add(
      new IndustrialButton(this, {
        x: cx,
        y: 632,
        width: 220,
        height: 40,
        label: '← BACK TO ARCHIVE',
        fontSize: '11px',
        letterSpacing: 1.5,
        accentHex: PALETTE.edgeHex,
        onClick: () => {
          soundFX.click();
          this.scene.start(SceneKeys.OPTIONS_HUB, { tab: 'archive' });
        },
      }),
    );
  }

  private buildCinemaScreen(): void {
    const g = this.cinemaGroup!;
    const cx = DISPLAY.WIDTH / 2;

    g.add(
      this.add.rectangle(cx, 68, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 68 + BACKDROP_PAD_Y, 0x0d0917, 0.96)
        .setOrigin(0.5, 1),
    );
    g.add(
      this.add.rectangle(cx, 504, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 224 + BACKDROP_PAD_Y, 0x0d0917, 0.97)
        .setOrigin(0.5, 0),
    );

    this.labelText = this.add.text(84, 526, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#ffd166',
      letterSpacing: 2.5,
    });
    this.speakerText = this.add.text(84, 300, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#ffffff',
      letterSpacing: 3,
    }).setOrigin(0, 0.5);
    this.bodyText = this.add.text(84, 558, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '20px',
      color: PALETTE.textPrimary,
      wordWrap: { width: DISPLAY.WIDTH - 168 },
      lineSpacing: 7,
    });

    const barBg = this.add.rectangle(cx, 646, DISPLAY.WIDTH - 168, 4, 0x30254a, 0.9);
    this.progressBar = this.add.rectangle(84, 646, 0, 4, 0x38d9a9, 1).setOrigin(0, 0.5);

    this.nextBtn = new IndustrialButton(this, {
      x: DISPLAY.WIDTH - 148,
      y: 678,
      width: 176,
      height: 36,
      label: 'NEXT ▶',
      fontSize: '11px',
      letterSpacing: 1.5,
      accentHex: PALETTE.amberHex,
      onClick: () => {
        soundFX.click();
        this.advanceBeat();
      },
    });

    g.add([
      this.labelText,
      this.speakerText,
      this.bodyText,
      barBg,
      this.progressBar,
      this.nextBtn,
      new IndustrialButton(this, {
        x: 152,
        y: 678,
        width: 164,
        height: 36,
        label: '← ARCHIVE',
        fontSize: '11px',
        letterSpacing: 1.5,
        accentHex: PALETTE.edgeHex,
        onClick: () => {
          soundFX.click();
          this.scene.start(SceneKeys.OPTIONS_HUB, { tab: 'archive' });
        },
      }),
    ]);
  }

  private startEnding(id: EndingId): void {
    this.activeEndingId = id;
    this.inPostCredits = false;
    const def = getEndingById(id);
    this.beats = def.beats;
    playerDataManager.recordEndingUnlocked(id);
    this.choiceGroup?.setVisible(false);
    this.cinemaGroup?.setVisible(true);
    this.showBeat(0);
    soundFX.achievement();
  }

  private showBeat(idx: number): void {
    this.beatIdx = idx;
    this.beatTimer = 0;
    this.chars = 0;
    const beat = this.beats[idx];
    if (!beat) return;
    this.tintRect?.setFillStyle(beat.tintHex, 0.62);
    this.labelText?.setText(beat.label);
    this.speakerText?.setText(beat.speaker);
    this.bodyText?.setText('');
  }

  private advanceBeat(): void {
    if (this.beatIdx + 1 < this.beats.length) {
      this.showBeat(this.beatIdx + 1);
      return;
    }
    if (!this.inPostCredits) {
      this.inPostCredits = true;
      this.beats = POST_CREDITS_SCENE;
      this.showBeat(0);
      soundFX.echoToggle(true);
      return;
    }
    this.scene.start(SceneKeys.OPTIONS_HUB, { tab: 'archive' });
  }

  override update(_time: number, delta: number): void {
    if (!this.cinemaGroup?.visible || this.beats.length === 0) return;
    const dt = Math.min(delta, 50) / 1000;
    const beat = this.beats[this.beatIdx];
    this.beatTimer += dt;
    this.chars = Math.min(beat.text.length, this.chars + dt * 44);
    this.bodyText?.setText(beat.text.slice(0, Math.floor(this.chars)));
    this.progressBar?.setDisplaySize((DISPLAY.WIDTH - 168) * Math.min(1, this.beatTimer / beat.durationSec), 4);
    if (this.beatTimer >= beat.durationSec) {
      this.advanceBeat();
    }
  }

  protected override onBeforeCleanup(): void {
    this.choiceGroup = undefined;
    this.cinemaGroup = undefined;
    this.tintRect = undefined;
    this.labelText = undefined;
    this.speakerText = undefined;
    this.bodyText = undefined;
    this.progressBar = undefined;
    this.nextBtn = undefined;
  }
}
