import Phaser from 'phaser';
import { musicEngine } from '../audio/MusicEngine';
import { soundFX } from '../audio/SoundFX';
import {
  ALL_CHARACTERS,
  ANIMATED_SUITS,
  CharacterEntry,
  DEFAULT_CHARACTER_ID,
  getCharacterById,
  ROSTER_SKINS,
} from '../characters/RosterCatalog';
import { BaseScene } from './BaseScene';
import { cloudSync } from '../core/CloudSyncController';
import { DISPLAY, FONT_FAMILY, GAME_VERSION, PALETTE } from '../core/GameConfig';
import { playerDataManager } from '../core/PlayerDataManager';
import { saveManager } from '../core/SaveManager';
import { HubTabId, OptionsHubInitData, SceneKeys } from '../core/SceneKeys';
import { ensureHeroAnimations, HeroAnimState } from '../entities/Player';
import { WORLD_CATALOG } from '../levels/WorldCatalog';
import { getCharacterProfile } from '../narrative/CharacterProfiles';
import {
  canUnlockEndingC,
  ENDINGS,
  MEMORY_SHARDS,
  WORLD_NARRATIVES,
} from '../narrative/StoryLore';
import { getUserActivationSnapshot } from '../platform/FirebaseAuthService';
import { IndustrialButton } from '../ui/IndustrialButton';
import { BACKDROP_PAD_X, BACKDROP_PAD_Y } from '../ui/SunburstBackdrop';

const TABS: ReadonlyArray<{ id: HubTabId; label: string; accent: number }> = [
  { id: 'worlds', label: 'WORLDS', accent: PALETTE.amberHex },
  { id: 'characters', label: 'CHARACTERS', accent: PALETTE.cyanHex },
  { id: 'archive', label: 'ARCHIVE', accent: PALETTE.thinDeckHex },
  { id: 'profile', label: 'PROFILE', accent: PALETTE.coralHex },
  { id: 'achievements', label: 'ACHIEVEMENTS', accent: PALETTE.magentaHex },
  { id: 'statistics', label: 'STATISTICS', accent: PALETTE.thinDeckHex },
  { id: 'settings', label: 'SETTINGS', accent: PALETTE.amberHex },
  { id: 'credits', label: 'CREDITS', accent: PALETTE.edgeHex },
];

type RosterFilter = 'all' | 'male' | 'female' | 'animated';
type ArchiveView = 'shards' | 'bosses' | 'bonds' | 'endings';

export class OptionsHubScene extends BaseScene {
  private activeTab: HubTabId = 'worlds';
  private contentContainer?: Phaser.GameObjects.Container;
  private previewGraphics?: Phaser.GameObjects.Graphics;
  private previewSprite?: Phaser.GameObjects.Sprite;
  private previewAnim: HeroAnimState = 'run';
  private rosterFilter: RosterFilter = 'all';
  private previewCharacterId?: string;
  private lockNoticeText?: Phaser.GameObjects.Text;
  private profileUnsub?: () => void;
  private profileLastSig = '';
  private googleAuthBtn?: IndustrialButton;
  private profileDiagText?: Phaser.GameObjects.Text;
  private profileHitProbeCleanup?: () => void;
  private diagDownCount = 0;
  private diagUpCount = 0;
  private diagActCount = 0;
  private diagLastTopHit = 'none';
  private diagHitOk = false;
  private archiveView: ArchiveView = 'shards';
  private levelPage = 0; // 0..9 -> L1..L10 through L91..L100
  private previewTimer = 0;

  constructor() {
    super(SceneKeys.OPTIONS_HUB);
  }

  init(data?: OptionsHubInitData): void {
    this.activeTab = data?.tab ?? 'worlds';
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();

    this.cameras.main.setBackgroundColor(0x1f1425);
    musicEngine.play('menu');
    soundFX.silenceLoops();

    // Match the exact main menu sunset megacity artwork (text-free plate).
    if (this.textures.exists('hub-bg')) {
      const bg = this.add.image(DISPLAY.WIDTH / 2, DISPLAY.HEIGHT / 2, 'hub-bg');
      bg.setDisplaySize(DISPLAY.WIDTH, DISPLAY.HEIGHT).setDepth(0);
      this.add
        .rectangle(
          DISPLAY.WIDTH / 2,
          DISPLAY.HEIGHT / 2,
          DISPLAY.WIDTH + BACKDROP_PAD_X * 2,
          DISPLAY.HEIGHT + BACKDROP_PAD_Y * 2,
          0x180f20,
          0.36,
        )
        .setDepth(0);
    }

    // Bottom ground band matching the title screen dark plum footer strip.
    const floor = this.add.graphics();
    floor.fillStyle(0x1f1425, 0.97);
    floor.fillRect(-BACKDROP_PAD_X, 650, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 120 + BACKDROP_PAD_Y);
    floor.fillStyle(0x5c4c68, 0.85);
    floor.fillRect(-BACKDROP_PAD_X, 650, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 2);

    // Evenly aligned top navigation rail spanning exact panel width (x = 46..1234 -> 1188 px).
    const panelLeft = DISPLAY.WIDTH / 2 - 594;
    const menuW = 104;
    const tabWidths = [96, 128, 102, 100, 148, 122, 106, 98];
    const gap = 8;
    const totalUsed = menuW + tabWidths.reduce((a, b) => a + b, 0) + gap * tabWidths.length;
    const extraScale = 1188 / totalUsed;
    let cursorX = panelLeft;

    const scaledMenuW = Math.round(menuW * extraScale);
    const backBtn = new IndustrialButton(this, {
      x: cursorX + scaledMenuW * 0.5,
      y: 52,
      width: scaledMenuW,
      height: 36,
      label: '← MENU',
      fontSize: '12px',
      letterSpacing: 1.8,
      accentHex: PALETTE.coralHex,
      onClick: () => {
        soundFX.click();
        this.scene.start(SceneKeys.MENU);
      },
    });
    this.add.existing(backBtn);
    cursorX += scaledMenuW + Math.round(gap * extraScale);

    TABS.forEach((tab, idx) => {
      const tw = Math.round((tabWidths[idx] ?? 110) * extraScale);
      const isLast = idx === TABS.length - 1;
      const finalW = isLast ? panelLeft + 1188 - cursorX : tw;
      const cx = cursorX + finalW * 0.5;
      cursorX += finalW + Math.round(gap * extraScale);
      const isSelected = tab.id === this.activeTab;
      const btn = new IndustrialButton(this, {
        x: cx,
        y: 52,
        width: finalW,
        height: 36,
        label: isSelected ? `› ${tab.label}` : tab.label,
        fontSize: '11px',
        letterSpacing: 1.5,
        accentHex: isSelected ? 0xffd166 : tab.accent,
        selected: isSelected,
        onClick: () => {
          soundFX.click();
          this.scene.restart({ tab: tab.id });
        },
      });
      this.add.existing(btn);
    });

    // Main command panel frame matching the title screen dark plum + amber/coral corner brackets.
    this.add
      .rectangle(DISPLAY.WIDTH / 2, 368, 1188, 520, 0x1a1020, 0.8)
      .setStrokeStyle(1.5, 0x6f5e78, 0.85)
      .setDepth(1);
    const chrome = this.add.graphics().setDepth(2);
    const px0 = panelLeft;
    const py0 = 108;
    const px1 = panelLeft + 1188;
    const py1 = 628;
    chrome.fillStyle(0xffd166, 0.95);
    chrome.fillRect(px0 - 1, py0 - 1, 28, 3);
    chrome.fillRect(px0 - 1, py0 - 1, 3, 28);
    chrome.fillRect(px1 - 27, py1 - 2, 28, 3);
    chrome.fillRect(px1 - 2, py1 - 27, 3, 28);
    chrome.fillStyle(PALETTE.coralHex, 0.9);
    chrome.fillRect(px1 - 27, py0 - 1, 28, 3);
    chrome.fillRect(px1 - 2, py0 - 1, 3, 28);
    chrome.fillRect(px0 - 1, py1 - 2, 28, 3);
    chrome.fillRect(px0 - 1, py1 - 27, 3, 28);

    this.contentContainer = this.add.container(0, 0).setDepth(5);
    this.previewGraphics = this.add.graphics().setDepth(8);
    this.previewSprite = this.add
      .sprite(980, 418, '__DEFAULT')
      .setOrigin(0.5, 0.96)
      .setDepth(8)
      .setVisible(false);

    this.renderActiveTab();

    const kb = this.input.keyboard;
    if (kb) {
      const esc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      const goBack = (): void => {
        soundFX.click();
        this.scene.start(SceneKeys.MENU);
      };
      esc.once('down', goBack);
      this.trackCleanup(() => esc.off('down', goBack));
    }

    this.cameras.main.fadeIn(160, 33, 24, 59);
  }

  override update(_time: number, delta: number): void {
    this.previewTimer += Math.min(delta, 50) / 1000;
    this.updateCharacterPreview();
  }

  private renderActiveTab(): void {
    this.profileHitProbeCleanup?.();
    this.profileHitProbeCleanup = undefined;
    if (this.googleAuthBtn) {
      this.googleAuthBtn.destroy();
      this.googleAuthBtn = undefined;
    }
    if (this.profileDiagText) {
      this.profileDiagText.destroy();
      this.profileDiagText = undefined;
    }
    this.contentContainer?.removeAll(true);
    this.previewGraphics?.clear();
    if (this.previewSprite) {
      this.previewSprite.stop();
      this.previewSprite.setVisible(false);
      this.previewSprite.clearTint();
      this.previewSprite.setRotation(0);
    }

    switch (this.activeTab) {
      case 'worlds':
        this.buildWorldsTab();
        break;
      case 'characters':
        this.buildCharactersTab();
        break;
      case 'archive':
        this.buildArchiveTab();
        break;
      case 'profile':
        this.buildProfileTab();
        break;
      case 'achievements':
        this.buildAchievementsTab();
        break;
      case 'statistics':
        this.buildStatsTab();
        break;
      case 'settings':
        this.buildSettingsTab();
        break;
      case 'credits':
        this.buildCreditsTab();
        break;
    }
  }

  private addHeading(title: string, subtitle: string): void {
    const c = this.contentContainer;
    if (!c) return;
    c.add(
      this.add.text(84, 130, title, {
        fontFamily: FONT_FAMILY,
        fontSize: '26px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 4,
      }),
    );
    c.add(
      this.add.text(84, 166, subtitle, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: PALETTE.textSecondary,
        letterSpacing: 1,
      }),
    );
  }

  // ---- WORLDS & 400-LEVEL SELECTOR ----
  private buildWorldsTab(): void {
    const c = this.contentContainer!;
    this.addHeading('SELECT WORLD & LEVEL', '4 handcrafted worlds × 100 levels each (400 levels total).');

    // Pagination strip: sharp tactical flat pills (1-10 .. 91-100).
    const pageStartX = 696;
    for (let p = 0; p < 10; p += 1) {
      const selected = this.levelPage === p;
      const from = p * 10 + 1;
      const to = from + 9;
      const px = pageStartX + p * 53;
      const bg = this.add
        .rectangle(px, 152, 48, 24, selected ? 0x3b2b45 : 0x24172b, 0.96)
        .setStrokeStyle(selected ? 1.5 : 1, selected ? 0xffd166 : 0x5c4c68, selected ? 1 : 0.75)
        .setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => {
        soundFX.click();
        this.levelPage = p;
        this.renderActiveTab();
      });
      c.add(bg);
      if (selected) {
        c.add(this.add.rectangle(px, 163, 48, 2, 0xffd166, 1));
      }
      c.add(
        this.add
          .text(px, 152, `${from}-${to}`, {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            fontStyle: 'bold',
            color: selected ? '#ffd166' : '#d5c6d8',
          })
          .setOrigin(0.5),
      );
    }

    const startIdx = this.levelPage * 10 + 1;
    const endIdx = startIdx + 9;
    const save = saveManager.current;
    WORLD_CATALOG.forEach((world, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = 356 + col * 568;
      const cy = 296 + row * 196;

      const unlocked = playerDataManager.isWorldUnlocked(world.id);
      const pct = playerDataManager.getWorldCompletionPercent(world.id, world.levels.length);
      const accentInt = Number.parseInt(world.accent.slice(1), 16);

      c.add(
        this.add
          .rectangle(cx, cy, 536, 174, unlocked ? 0x24172b : 0x1b1221, unlocked ? 0.96 : 0.78)
          .setStrokeStyle(unlocked ? 1.5 : 1, unlocked ? accentInt : 0x4b3f57, unlocked ? 0.9 : 0.55),
      );
      c.add(this.add.rectangle(cx - 265, cy, 5, 174, unlocked ? accentInt : 0x5c4c68));
      c.add(this.add.rectangle(cx + 266, cy, 2, 136, unlocked ? 0xffd166 : 0x4b3f57, 0.5));

      c.add(
        this.add.text(cx - 224, cy - 72, `WORLD 0${world.index}  ·  ${world.difficulty}  ·  ${pct}% (${world.levels.length} LVL)`, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          fontStyle: 'bold',
          color: world.accent,
          letterSpacing: 1.4,
        }),
      );
      c.add(
        this.add.text(cx - 224, cy - 52, world.name, {
          fontFamily: FONT_FAMILY,
          fontSize: '22px',
          fontStyle: 'bold',
          color: PALETTE.textPrimary,
          letterSpacing: 3,
        }),
      );
      c.add(
        this.add.text(cx - 224, cy - 22, world.subtitle, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: PALETTE.textSecondary,
        }),
      );

      // 10 visible level pills for the selected page (L1..L100). Strict sequential lock!
      const highestUnlocked = playerDataManager.getHighestUnlockedLevel(world.id, world.levels.length);
      for (let lvl = startIdx; lvl <= Math.min(endIdx, world.levels.length); lvl += 1) {
        const slot = lvl - startIdx;
        const lCol = slot % 5;
        const lRow = Math.floor(slot / 5);
        const lx = cx - 196 + lCol * 68;
        const ly = cy + 16 + lRow * 36;
        const levelDef = world.levels[lvl - 1];
        const rec = playerDataManager.getLevelRecord(levelDef.id);
        const lvlUnlocked = playerDataManager.isLevelUnlocked(world.id, lvl);
        const fill = rec.completed ? 0x2b5a4d : lvlUnlocked ? 0x3b2b45 : 0x18101e;
        const stroke = rec.completed ? 0x38d9a9 : lvlUnlocked ? 0xffd166 : 0x40334b;

        const btnBg = this.add
          .rectangle(lx, ly, 58, 28, fill, lvlUnlocked ? 0.96 : 0.78)
          .setStrokeStyle(lvlUnlocked ? 1.5 : 1, stroke, lvlUnlocked ? 0.95 : 0.5);
        if (lvlUnlocked) {
          btnBg.setInteractive({ useHandCursor: true });
          btnBg.on('pointerup', () => {
            soundFX.click();
            save.profile.lastWorldId = world.id;
            saveManager.save();
            playerDataManager.current.lastWorldId = world.id;
            playerDataManager.current.lastLevelIndex = lvl;
            playerDataManager.save();
            this.scene.start(SceneKeys.PHYSICS_TEST, { worldId: world.id, levelIndex: lvl });
          });
        }
        c.add(btnBg);
        if (lvlUnlocked) {
          c.add(this.add.rectangle(lx - 27, ly, 3, 28, rec.completed ? 0x38d9a9 : 0xffd166));
        }
        c.add(
          this.add
            .text(lx + (lvlUnlocked ? 2 : 0), ly, rec.completed ? `L${lvl}✓` : lvlUnlocked ? `L${lvl}` : `🔒${lvl}`, {
              fontFamily: FONT_FAMILY,
              fontSize: lvl >= 100 ? '9px' : '10px',
              fontStyle: 'bold',
              color: rec.completed ? '#e6fff7' : lvlUnlocked ? '#ffd166' : '#85748c',
            })
            .setOrigin(0.5),
        );
      }

      if (unlocked) {
        c.add(
          new IndustrialButton(this, {
            x: cx + 198,
            y: cy + 34,
            width: 112,
            height: 52,
            label: `› PLAY L${highestUnlocked}`,
            fontSize: '12px',
            letterSpacing: 1.4,
            accentHex: 0xffd166,
            selected: true,
            onClick: () => {
              soundFX.click();
              save.profile.lastWorldId = world.id;
              saveManager.save();
              this.scene.start(SceneKeys.PHYSICS_TEST, { worldId: world.id, levelIndex: highestUnlocked });
            },
          }),
        );
      }
    });
  }

  // ---- CHARACTERS (clean 2-column arcade roster screen with 20-shard unlock progression) ----
  private buildCharactersTab(): void {
    const c = this.contentContainer!;
    const totalShards = playerDataManager.getTotalShards();
    const unlockedCount = playerDataManager.getUnlockedCharacterCount();
    this.addHeading(
      'CHARACTER SELECT',
      `SHARDS: ${totalShards} / 420   ·   UNLOCKED: ${unlockedCount} / ${ALL_CHARACTERS.length}   ·   +1 runner every 20 shards`,
    );

    const savedChar = saveManager.getActiveCharacter();
    const equipped = playerDataManager.isCharacterUnlocked(savedChar.id)
      ? savedChar
      : getCharacterById(DEFAULT_CHARACTER_ID);
    if (!playerDataManager.isCharacterUnlocked(savedChar.id)) {
      saveManager.selectCharacter(DEFAULT_CHARACTER_ID);
    }
    const active = this.previewCharacterId ? getCharacterById(this.previewCharacterId) : equipped;
    const activeUnlocked = playerDataManager.isCharacterUnlocked(active.id);
    const activeCost = playerDataManager.getCharacterUnlockCost(active.id);

    // Filter pills (crisp Rectangle + centered Text — zero font/padding clipping!).
    const filters: Array<{ id: RosterFilter; label: string; w: number }> = [
      { id: 'all', label: `ALL (${ALL_CHARACTERS.length})`, w: 96 },
      { id: 'male', label: 'MALE (10)', w: 102 },
      { id: 'female', label: 'FEMALE (10)', w: 118 },
      { id: 'animated', label: 'ANIMATED (2)', w: 126 },
    ];
    let fx = 84;
    filters.forEach((flt) => {
      const selected = this.rosterFilter === flt.id;
      const cx = fx + flt.w * 0.5;
      const bg = this.add
        .rectangle(cx, 206, flt.w, 28, selected ? 0xffd166 : 0x2d233d, 1)
        .setStrokeStyle(1.5, selected ? 0xfff6e9 : PALETTE.edgeHex, selected ? 1 : 0.7)
        .setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => {
        soundFX.click();
        this.rosterFilter = flt.id;
        this.renderActiveTab();
      });
      c.add(bg);
      c.add(
        this.add
          .text(cx, 206, flt.label, {
            fontFamily: FONT_FAMILY,
            fontSize: '11px',
            fontStyle: 'bold',
            color: selected ? '#181126' : PALETTE.textPrimary,
          })
          .setOrigin(0.5),
      );
      fx += flt.w + 10;
    });

    const list: ReadonlyArray<CharacterEntry> =
      this.rosterFilter === 'all'
        ? ALL_CHARACTERS
        : this.rosterFilter === 'animated'
          ? ANIMATED_SUITS
          : ROSTER_SKINS.filter((r) => r.group === this.rosterFilter);

    // Spacious 6-column portrait grid on left.
    const cols = 6;
    const cellW = 114;
    const cellH = 92;
    const startX = 84;
    const startY = 236;

    list.forEach((entry, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const px = startX + col * cellW + 52;
      const py = startY + row * cellH + 41;
      const isSelected = active.id === entry.id;
      const isUnlocked = playerDataManager.isCharacterUnlocked(entry.id);
      const cost = playerDataManager.getCharacterUnlockCost(entry.id);

      const card = this.add
        .rectangle(px, py, 104, 82, isUnlocked ? PALETTE.deepSteelHex : 0x1a1326, isUnlocked ? 0.96 : 0.78)
        .setStrokeStyle(
          isSelected ? 2.5 : 1.5,
          isSelected ? 0xffd166 : isUnlocked ? entry.accentHex : 0x4b4066,
          isSelected ? 1 : isUnlocked ? 0.6 : 0.5,
        )
        .setInteractive({ useHandCursor: true });

      card.on('pointerup', () => {
        soundFX.click();
        this.previewCharacterId = entry.id;
        if (isUnlocked) {
          const ach = saveManager.selectCharacter(entry.id);
          if (ach) soundFX.achievement();
        }
        this.renderActiveTab();
      });
      c.add(card);

      const texKey = entry.previewTextureKey ?? entry.textureKey;
      if (this.textures.exists(texKey)) {
        const thumbH = 56;
        const aspect = entry.width / entry.height;
        const thumb = this.add.image(px, py + 24, texKey).setOrigin(0.5, 1);
        thumb.setDisplaySize(Math.min(64, thumbH * aspect), thumbH);
        if (!isUnlocked) thumb.setAlpha(0.28).setTint(0x6b5f85);
        c.add(thumb);
      }

      if (!isUnlocked) {
        c.add(
          this.add.text(px, py - 8, `🔒 ${cost}`, {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            fontStyle: 'bold',
            color: '#ffd166',
          }).setOrigin(0.5),
        );
      } else if (entry.kind === 'animated') {
        c.add(
          this.add.text(px + 44, py - 32, '★', {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            color: '#ffd166',
          }).setOrigin(0.5),
        );
      }

      c.add(
        this.add.text(px, py + 31, entry.name, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          fontStyle: 'bold',
          color: isSelected ? '#ffd166' : isUnlocked ? PALETTE.textPrimary : PALETTE.textMuted,
        }).setOrigin(0.5),
      );
    });

    // Right column: Heroic Live Preview Showcase (generous padding around ALL buttons!).
    const stageX = 992;
    c.add(
      this.add
        .rectangle(stageX, 408, 344, 412, PALETTE.deepSteelHex, 0.95)
        .setStrokeStyle(2.5, active.accentHex, 0.9),
    );
    c.add(this.add.rectangle(stageX, 408, 256, 6, PALETTE.concreteTopHex, 0.92));

    c.add(
      this.add.text(stageX, 224, 'SELECTED RUNNER', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 3,
      }).setOrigin(0.5),
    );

    c.add(
      this.add.text(stageX, 434, `${active.name} — ${active.tag}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '17px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 2,
      }).setOrigin(0.5),
    );

    c.add(
      this.add.text(
        stageX,
        456,
        `24-FRAME ANIMATED  ·  ${active.group.toUpperCase()}  ·  ${active.tag}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          fontStyle: 'bold',
          color: active.accent,
          letterSpacing: 1.2,
        },
      ).setOrigin(0.5),
    );

    if (this.previewSprite && this.textures.exists(active.textureKey)) {
      ensureHeroAnimations(this, active.textureKey);
      this.previewSprite.stop();
      this.previewSprite.setTexture(active.textureKey, 0);
      this.previewSprite.setPosition(stageX, 404);
      this.previewSprite.setDisplaySize(176 * (80 / 74), 176);
      this.previewSprite.setVisible(true);
      this.previewSprite.play(`${active.textureKey}-${this.previewAnim}`, true);

      // Show ALL 7 preview clip buttons cleanly with Rectangle + centered Text!
      const previewClips: HeroAnimState[] = ['idle', 'walk', 'run', 'jump', 'fall', 'hurt', 'flat'];
      previewClips.forEach((clip, i) => {
        const isLast = i === previewClips.length - 1;
        const bx = isLast ? stageX : stageX - 96 + (i % 3) * 96;
        const by = isLast ? 536 : 482 + Math.floor(i / 3) * 26;
        const bw = isLast ? 176 : 84;
        const bh = 22;
        const selected = this.previewAnim === clip;
        const bg = this.add
          .rectangle(
            bx,
            by,
            bw,
            bh,
            selected ? (clip === 'flat' ? 0xff6b4a : 0xffd166) : 0x3d3152,
            1,
          )
          .setStrokeStyle(1, selected ? 0xfff6e9 : PALETTE.edgeHex, selected ? 0.95 : 0.6)
          .setInteractive({ useHandCursor: true });
        bg.on('pointerup', () => {
          if (clip === 'flat') soundFX.flatSplat();
          else if (clip === 'hurt') soundFX.hurt();
          else if (clip === 'jump') soundFX.jump();
          else soundFX.click();
          this.previewAnim = clip;
          this.renderActiveTab();
        });
        c.add(bg);
        c.add(
          this.add
            .text(bx, by, isLast ? 'FLAT (0.5s SPLAT)' : clip.toUpperCase(), {
              fontFamily: FONT_FAMILY,
              fontSize: '10px',
              fontStyle: 'bold',
              color: selected ? '#181126' : PALETTE.textPrimary,
            })
            .setOrigin(0.5),
        );
      });
    }

    if (activeUnlocked) {
      c.add(
        new IndustrialButton(this, {
          x: stageX - 72,
          y: 579,
          width: 148,
          height: 38,
          label: `PLAY ${active.name}`,
          fontSize: '12px',
          letterSpacing: 1.4,
          accentHex: active.accentHex,
          onClick: () => {
            soundFX.click();
            this.scene.start(SceneKeys.PHYSICS_TEST, {
              worldId: saveManager.current.profile.lastWorldId,
            });
          },
        }),
      );
    } else {
      const need = Math.max(0, activeCost - totalShards);
      this.lockNoticeText = this.add
        .text(stageX - 72, 579, `🔒 NEED ${need} SHARDS`, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#ffd166',
        })
        .setOrigin(0.5);
      c.add(
        this.add.rectangle(stageX - 72, 579, 148, 38, 0x261d38, 0.9)
          .setStrokeStyle(1.5, 0x6b5f85, 0.8),
      );
      c.add(this.lockNoticeText);
    }

    c.add(
      new IndustrialButton(this, {
        x: stageX + 78,
        y: 579,
        width: 126,
        height: 38,
        label: '▶ STORY',
        fontSize: '12px',
        letterSpacing: 1.4,
        accentHex: PALETTE.amberHex,
        onClick: () => {
          soundFX.click();
          this.scene.start(SceneKeys.CHARACTER_STORY, {
            characterId: active.id,
          });
        },
      }),
    );
  }

  private updateCharacterPreview(): void {
    const g = this.previewGraphics;
    if (!g) return;
    g.clear();
    if (this.activeTab !== 'characters') return;

    const active = saveManager.getActiveCharacter();
    const glowHex =
      this.previewAnim === 'hurt'
        ? 0xff4d6d
        : this.previewAnim === 'flat'
          ? PALETTE.amberHex
          : active.accentHex;
    const glowY = this.previewAnim === 'flat' ? 382 : 316;
    g.fillStyle(glowHex, 0.2);
    g.fillCircle(992, glowY, this.previewAnim === 'flat' ? 46 : 60 + Math.sin(this.previewTimer * 2.4) * 5);
  }

  // ---- ARCHIVE (MEMORY SHARDS, BOSSES, CHARACTER BONDS & ENDINGS) ----
  private buildArchiveTab(): void {
    const c = this.contentContainer!;
    const p = playerDataManager.current;
    this.addHeading(
      'NARRATIVE ARCHIVE',
      `THE LAST RESET (2097)  ·  SHARDS ${p.collectedShards.length}/${MEMORY_SHARDS.length}  ·  STORIES ${p.watchedStories.length}/22  ·  ENDINGS ${p.unlockedEndings.length}/3`,
    );

    const subTabs: Array<{ id: ArchiveView; label: string; w: number }> = [
      { id: 'shards', label: `SHARDS (${p.collectedShards.length}/20)`, w: 132 },
      { id: 'bosses', label: `BOSSES (${p.defeatedBosses.length}/4)`, w: 122 },
      { id: 'bonds', label: 'CHARACTER BONDS', w: 148 },
      { id: 'endings', label: 'ENDINGS', w: 112 },
    ];
    let sx = 668;
    subTabs.forEach((st) => {
      const selected = this.archiveView === st.id;
      const cx = sx + st.w * 0.5;
      const bg = this.add
        .rectangle(cx, 152, st.w, 26, selected ? 0x38d9a9 : 0x2d233d, 1)
        .setStrokeStyle(1.5, selected ? 0xfff6e9 : PALETTE.edgeHex, selected ? 1 : 0.7)
        .setInteractive({ useHandCursor: true });
      bg.on('pointerup', () => {
        soundFX.click();
        this.archiveView = st.id;
        this.renderActiveTab();
      });
      c.add(bg);
      c.add(
        this.add
          .text(cx, 152, st.label, {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            fontStyle: 'bold',
            color: selected ? '#160f24' : PALETTE.textPrimary,
          })
          .setOrigin(0.5),
      );
      sx += st.w + 8;
    });

    if (this.archiveView === 'shards') {
      const collected = new Set(p.collectedShards);
      // Display compact 2-column grid of all 20 shards (10 rows x 2 cols, or top 12 + count).
      const shown = MEMORY_SHARDS.slice(0, 12);
      shown.forEach((sh, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 356 + col * 568;
        const y = 232 + row * 64;
        const found = collected.has(sh.id);
        c.add(
          this.add.rectangle(x, y, 540, 56, PALETTE.deepSteelHex, found ? 0.96 : 0.55)
            .setStrokeStyle(1.5, found ? (sh.requiresEcho ? 0x38d9a9 : 0xffd166) : PALETTE.edgeHex, found ? 0.9 : 0.4),
        );
        c.add(
          this.add.text(x - 254, y - 16, found ? `${sh.title}  ·  ${sh.speaker}` : `LOCKED SHARD  ·  ${sh.worldId.toUpperCase()} L${sh.levelIndex}`, {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            fontStyle: 'bold',
            color: found ? (sh.requiresEcho ? '#38d9a9' : '#ffd166') : PALETTE.textMuted,
          }),
        );
        c.add(
          this.add.text(x - 254, y + 4, found ? sh.transcript : 'Collect this glowing Memory Shard inside the level to decrypt.', {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            color: found ? PALETTE.textPrimary : PALETTE.textMuted,
            wordWrap: { width: 508 },
          }),
        );
      });
      c.add(
        this.add.text(DISPLAY.WIDTH / 2, 608, `Showing 12 of ${MEMORY_SHARDS.length} shards — ${p.collectedShards.length} decrypted so far. Echo-tagged shards shine emerald in-world.`, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: PALETTE.textSecondary,
        }).setOrigin(0.5),
      );
      return;
    }

    if (this.archiveView === 'bosses') {
      WORLD_NARRATIVES.forEach((wn, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 356 + col * 568;
        const y = 304 + row * 194;
        const defeated = p.defeatedBosses.includes(wn.boss.id);
        c.add(
          this.add.rectangle(x, y, 540, 174, PALETTE.deepSteelHex, 0.95)
            .setStrokeStyle(2, defeated ? 0x38d9a9 : PALETTE.coralHex, defeated ? 0.95 : 0.7),
        );
        c.add(
          this.add.text(x - 250, y - 70, `${wn.title}  //  ${wn.boss.name}  [${defeated ? 'DEFEATED' : 'L100'}]`, {
            fontFamily: FONT_FAMILY,
            fontSize: '13px',
            fontStyle: 'bold',
            color: defeated ? '#38d9a9' : '#ffd166',
          }),
        );
        c.add(
          this.add.text(x - 250, y - 44, `"${wn.boss.introLine}"`, {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            fontStyle: 'italic',
            color: PALETTE.textPrimary,
            wordWrap: { width: 500 },
          }),
        );
        c.add(
          this.add.text(x - 250, y + 2, `REVELATION: ${wn.endingRevelation}`, {
            fontFamily: FONT_FAMILY,
            fontSize: '11px',
            color: '#9bf6ff',
            wordWrap: { width: 500 },
          }),
        );
        c.add(
          this.add.text(x - 250, y + 48, wn.boss.emotionalNote, {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            color: PALETTE.textSecondary,
            wordWrap: { width: 500 },
          }),
        );
      });
      return;
    }

    if (this.archiveView === 'bonds') {
      const active = saveManager.getActiveCharacter();
      const prof = getCharacterProfile(active.id);
      c.add(
        this.add.rectangle(DISPLAY.WIDTH / 2, 392, 1080, 368, PALETTE.deepSteelHex, 0.95)
          .setStrokeStyle(2, active.accentHex, 0.9),
      );
      c.add(
        this.add.text(142, 232, `${prof.name}  —  ${prof.role.toUpperCase()}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '20px',
          fontStyle: 'bold',
          color: active.accent,
          letterSpacing: 2,
        }),
      );
      const lines = [
        ['HISTORY', prof.personalHistory],
        ['REASON', prof.reasonForLoop],
        ['MYSTERY', prof.mysteryConnection],
        ['CONFLICT', prof.personalConflict],
        ['SECRET', prof.hiddenTruth],
        ['FINALE', prof.finaleRole],
      ];
      lines.forEach(([k, v], i) => {
        const ly = 278 + i * 36;
        c.add(this.add.text(142, ly, k, { fontFamily: FONT_FAMILY, fontSize: '10px', fontStyle: 'bold', color: '#ffd166', letterSpacing: 1.5 }));
        c.add(this.add.text(242, ly, v, { fontFamily: FONT_FAMILY, fontSize: '11px', color: PALETTE.textPrimary, wordWrap: { width: 880 } }));
      });
      const bondText = prof.relationships.map((r) => `• ${r.targetName} [${r.bond}]: ${r.note}`).join('\n');
      c.add(this.add.text(142, 498, bondText, { fontFamily: FONT_FAMILY, fontSize: '11px', color: '#9bf6ff', lineSpacing: 5 }));
      c.add(
        new IndustrialButton(this, {
          x: 1020,
          y: 244,
          width: 170,
          height: 36,
          label: '▶ WATCH STORY',
          fontSize: '11px',
          letterSpacing: 1.2,
          accentHex: PALETTE.amberHex,
          onClick: () => {
            soundFX.click();
            this.scene.start(SceneKeys.CHARACTER_STORY, { characterId: active.id });
          },
        }),
      );
      return;
    }

    // endings view
    const cUnlocked = canUnlockEndingC({
      collectedShardsCount: p.collectedShards.length,
      totalEchoesUsed: p.totalEchoesUsed,
      defeatedBossesCount: p.defeatedBosses.length,
    });
    ENDINGS.forEach((end, i) => {
      const y = 266 + i * 96;
      const locked = end.id === 'ending-c' && !cUnlocked;
      const seen = p.unlockedEndings.includes(end.id);
      c.add(
        this.add.rectangle(DISPLAY.WIDTH / 2, y, 1080, 78, PALETTE.deepSteelHex, locked ? 0.6 : 0.96)
          .setStrokeStyle(2, locked ? PALETTE.edgeHex : end.accentHex, 0.9),
      );
      c.add(
        this.add.text(140, y - 20, `${end.subtitle}  —  ${end.title}${seen ? '  ✓' : ''}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '15px',
          fontStyle: 'bold',
          color: locked ? PALETTE.textMuted : end.accent,
        }),
      );
      c.add(
        this.add.text(140, y + 8, locked ? `LOCKED: ${end.requirementSummary}` : end.choicePrompt, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          color: locked ? PALETTE.textMuted : PALETTE.textPrimary,
        }),
      );
      if (!locked) {
        c.add(
          new IndustrialButton(this, {
            x: 1068,
            y,
            width: 152,
            height: 40,
            label: seen ? 'REPLAY →' : 'VIEW →',
            fontSize: '11px',
            letterSpacing: 1.4,
            accentHex: end.accentHex,
            onClick: () => {
              soundFX.click();
              this.scene.start(SceneKeys.NARRATIVE_ENDING, { endingId: end.id, showChoices: false });
            },
          }),
        );
      }
    });
    c.add(
      new IndustrialButton(this, {
        x: DISPLAY.WIDTH / 2,
        y: 562,
        width: 280,
        height: 44,
        label: 'MAKE THE FINAL CHOICE →',
        fontSize: '12px',
        letterSpacing: 1.5,
        accentHex: PALETTE.magentaHex,
        onClick: () => {
          soundFX.click();
          this.scene.start(SceneKeys.NARRATIVE_ENDING, { showChoices: true });
        },
      }),
    );
  }

  // ---- PROFILE ----
  private buildProfileTab(): void {
    // Ensure Firebase Auth & resolver iframe are pre-initialized BEFORE user clicks Sign In.
    cloudSync.warmupAuth();
    const c = this.contentContainer!;
    const prof = cloudSync.currentProfile;
    const status = cloudSync.syncStatus;
    const statusText = cloudSync.statusLabel();
    const isGoogle = prof.isAuthenticated && prof.source === 'firebase';
    const sub = cloudSync.isCrazyGamesPortal
      ? 'CrazyGames Portal Account active — third-party Google Sign-In disabled.'
      : isGoogle
        ? `Signed in with Google (${prof.email ?? prof.username}) — auto-syncing to players/${prof.id.slice(0, 8)}…`
        : cloudSync.canUseGoogleAuth
          ? 'Playing in Guest Mode — sign in with Google to sync progress across devices.'
          : 'Playing in Guest Mode — add VITE_FIREBASE_* keys to enable Google Cloud Sync.';
    this.addHeading('PLAYER PROFILE', sub);

    const save = saveManager.current;
    const p = playerDataManager.current;
    const clearedLevels = Object.values(p.levelRecords).filter((r) => r.completed).length;
    const unlockedAch = new Set([...save.achievements, ...p.achievements]).size;
    const syncTimeLabel =
      cloudSync.lastSyncedAt > 0
        ? new Date(cloudSync.lastSyncedAt).toLocaleTimeString()
        : '—';

    c.add(
      this.add.rectangle(DISPLAY.WIDTH / 2, 344, 960, 304, 0x24172b, 0.94)
        .setStrokeStyle(1.5, isGoogle ? 0x38d9a9 : PALETTE.coralHex, 0.9),
    );
    c.add(this.add.rectangle(DISPLAY.WIDTH / 2 - 477, 344, 5, 304, isGoogle ? 0x38d9a9 : PALETTE.coralHex));

    const uidDisplay = isGoogle
      ? prof.id.length > 22 ? `${prof.id.slice(0, 22)}…` : prof.id
      : prof.id.toUpperCase();
    const rows = [
      ['ACCOUNT STATUS', statusText],
      ['PLAYER UID', uidDisplay],
      ['RUNNER NAME', save.profile.displayName],
      ['ACCOUNT EMAIL', prof.email ?? (cloudSync.isCrazyGamesPortal ? 'CRAZYGAMES USER' : 'LOCAL GUEST')],
      ['LEVELS / SHARDS', `${clearedLevels} / 400   ·   ${playerDataManager.getTotalShards()} / 420 SHARDS`],
      ['DEATHS / ATTEMPTS', `${p.totalDeaths} / ${p.totalAttempts}   ·   ACHIEVEMENTS ${unlockedAch} / 12`],
      ['LAST CLOUD SYNC', syncTimeLabel],
    ];

    rows.forEach(([k, v], i) => {
      const y = 216 + i * 35;
      c.add(
        this.add.text(200, y, k, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffd166',
          letterSpacing: 1.8,
        }),
      );
      const valColor =
        i === 0
          ? status === 'synced'
            ? '#38d9a9'
            : status === 'offline' || status === 'error'
              ? '#ff4d6d'
              : '#9bf6ff'
          : PALETTE.textPrimary;
      c.add(
        this.add.text(440, y, v, {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: valColor,
        }),
      );
    });

    // Dedicated visible status/error banner so auth/config errors are NEVER silently missed!
    if (cloudSync.errorMessage) {
      c.add(
        this.add
          .rectangle(DISPLAY.WIDTH / 2, 472, 916, 30, 0x3b1222, 0.96)
          .setStrokeStyle(1.5, 0xff4d6d, 0.95),
      );
      c.add(
        this.add
          .text(DISPLAY.WIDTH / 2, 472, cloudSync.errorMessage, {
            fontFamily: FONT_FAMILY,
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#ffb3c1',
            wordWrap: { width: 884 },
          })
          .setOrigin(0.5),
      );
    }

    // Primary account action buttons.
    if (!cloudSync.isCrazyGamesPortal) {
      if (isGoogle) {
        c.add(
          new IndustrialButton(this, {
            x: 290,
            y: 544,
            width: 190,
            height: 44,
            label: 'SYNC NOW',
            fontSize: '12px',
            letterSpacing: 1.6,
            accentHex: 0x38d9a9,
            selected: true,
            onClick: () => {
              soundFX.click();
              void cloudSync.syncWithCloud(true).then(() => {
                this.scheduleProfileRefresh();
              });
            },
          }),
        );
        c.add(
          new IndustrialButton(this, {
            x: 500,
            y: 544,
            width: 190,
            height: 44,
            label: 'SIGN OUT',
            fontSize: '12px',
            letterSpacing: 1.6,
            accentHex: PALETTE.coralHex,
            onClick: () => {
              soundFX.click();
              void cloudSync.signOut().then(() => {
                this.scheduleProfileRefresh();
              });
            },
          }),
        );
      } else {
        // Mount directly on the scene (NOT nested inside contentContainer) at depth 20
        // so zero overlays or container rebuilds can intercept or swallow Google Sign-In clicks.
        const btnX = 395;
        const btnY = 544;
        const btnW = 280;
        const btnH = 44;

        const updateDiag = (extraNote?: string): void => {
          if (!this.profileDiagText) return;
          const note = extraNote ? ` · ${extraNote}` : '';
          this.profileDiagText.setText(
            `DIAG  BTN:${this.googleAuthBtn?.input?.enabled ? 'OK' : 'OFF'}  HIT:${this.diagHitOk ? 'OK' : 'ERR'}  DOWN:${this.diagDownCount}  UP:${this.diagUpCount}  ACT:${this.diagActCount}  TOP:${this.diagLastTopHit}  AUTH:${cloudSync.authStage}${note}`,
          );
        };

        const googleBtn = new IndustrialButton(this, {
          x: btnX,
          y: btnY,
          width: btnW,
          height: btnH,
          label: 'SIGN IN WITH GOOGLE',
          fontSize: '12px',
          letterSpacing: 1.5,
          accentHex: 0x3a86ff,
          selected: cloudSync.canUseGoogleAuth,
          onPointerDown: (pointer) => {
            this.diagDownCount += 1;
            const hits = this.input.hitTestPointer(pointer);
            this.diagLastTopHit =
              hits[0] === googleBtn ? 'google-btn' : hits[0]?.name || hits[0]?.type || 'none';
            console.info('[DEADLOOP AUTH] pointerdown on Google button', {
              count: this.diagDownCount,
              worldX: Math.round(pointer.worldX),
              worldY: Math.round(pointer.worldY),
              topHit: this.diagLastTopHit,
              hitCount: hits.length,
              userActivation: getUserActivationSnapshot(),
            });
            updateDiag('down');
          },
          onPointerUp: (pointer) => {
            this.diagUpCount += 1;
            console.info('[DEADLOOP AUTH] pointerup on Google button', {
              count: this.diagUpCount,
              worldX: Math.round(pointer.worldX),
              worldY: Math.round(pointer.worldY),
              userActivation: getUserActivationSnapshot(),
            });
            updateDiag('up');
          },
          onClick: () => {
            this.diagActCount += 1;
            console.info('[DEADLOOP AUTH] Button clicked', {
              count: this.diagActCount,
              userActivation: getUserActivationSnapshot(),
            });
            // Invoke signInWithGoogle FIRST & synchronously inside the genuine user gesture!
            const authPromise = cloudSync.signInWithGoogle();
            soundFX.click();
            updateDiag('invoked');
            void authPromise.then((res) => {
              updateDiag(res.ok ? 'resolved-ok' : `err:${res.error ?? 'fail'}`);
              this.scheduleProfileRefresh();
            });
          },
        });
        googleBtn.setName('google-sign-in-btn').setDepth(20);
        this.add.existing(googleBtn);
        this.googleAuthBtn = googleBtn;

        // Tests C & D: verify interactivity, hitArea alignment, and listener registration.
        const info = googleBtn.getHitboxInfo();
        const hitRect = googleBtn.input?.hitArea as Phaser.Geom.Rectangle | undefined;
        const matrix = googleBtn.getWorldTransformMatrix();
        const expectedLeft = btnX - btnW / 2;
        const expectedTop = btnY - btnH / 2;
        const actualW = hitRect ? hitRect.width : 0;
        const actualH = hitRect ? hitRect.height : 0;
        const actualLeft = matrix.tx - actualW / 2;
        const actualTop = matrix.ty - actualH / 2;
        this.diagHitOk =
          info.enabled &&
          info.hasHitArea &&
          Math.abs(actualW - btnW) < 4 &&
          Math.abs(actualH - btnH) < 4 &&
          Math.abs(actualLeft - expectedLeft) < 4 &&
          Math.abs(actualTop - expectedTop) < 4;

        console.info('[DEADLOOP AUTH] Google button ready', {
          interactive: info.enabled,
          hasHitArea: info.hasHitArea,
          hitboxOk: this.diagHitOk,
          hitWorldRect: {
            x: Math.round(actualLeft),
            y: Math.round(actualTop),
            w: Math.round(actualW),
            h: Math.round(actualH),
          },
          parentContainer: googleBtn.parentContainer ? googleBtn.parentContainer.name || 'container' : null,
          listeners: {
            pointerdown: googleBtn.listenerCount('pointerdown'),
            pointerup: googleBtn.listenerCount('pointerup'),
          },
        });

        // Test E: scene-level probe detects if ANY invisible overlay intercepts clicks in the button rect.
        const onScenePointerDown = (pointer: Phaser.Input.Pointer): void => {
          const inRect =
            pointer.worldX >= expectedLeft &&
            pointer.worldX <= expectedLeft + btnW &&
            pointer.worldY >= expectedTop &&
            pointer.worldY <= expectedTop + btnH;
          if (!inRect) return;
          const hits = this.input.hitTestPointer(pointer);
          const labels = hits.map((h) => h.name || h.type);
          this.diagLastTopHit = hits[0] === googleBtn ? 'google-btn' : labels[0] ?? 'none';
          if (hits[0] !== googleBtn) {
            console.warn('[DEADLOOP AUTH] Click inside Google button rect intercepted!', {
              worldX: Math.round(pointer.worldX),
              worldY: Math.round(pointer.worldY),
              topHit: this.diagLastTopHit,
              allHits: labels,
            });
            updateDiag('intercepted!');
          }
        };
        this.input.on('pointerdown', onScenePointerDown);
        this.profileHitProbeCleanup = () => {
          this.input.off('pointerdown', onScenePointerDown);
        };

        // Test G: compact visible temporary diagnostic strip (no DevTools required).
        this.profileDiagText = this.add
          .text(DISPLAY.WIDTH / 2, 594, '', {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            color: '#9bf6ff',
            backgroundColor: '#120a18',
            padding: { x: 8, y: 3 },
            wordWrap: { width: 940 },
          })
          .setOrigin(0.5)
          .setDepth(21);
        updateDiag();
      }
    }

    c.add(
      new IndustrialButton(this, {
        x: 720,
        y: 544,
        width: 190,
        height: 44,
        label: 'RENAME RUNNER',
        fontSize: '12px',
        letterSpacing: 1.5,
        accentHex: PALETTE.amberHex,
        onClick: () => {
          soundFX.click();
          const next = window.prompt('Enter runner display name (max 18 chars):', save.profile.displayName);
          if (next && next.trim()) {
            const clean = next.trim().slice(0, 18).toUpperCase();
            save.profile.displayName = clean;
            playerDataManager.current.displayName = clean;
            saveManager.save(true);
            playerDataManager.save(true);
            this.renderActiveTab();
          }
        },
      }),
    );

    c.add(
      new IndustrialButton(this, {
        x: 930,
        y: 544,
        width: 190,
        height: 44,
        label: 'RESET PROGRESS',
        fontSize: '12px',
        letterSpacing: 1.5,
        accentHex: PALETTE.magentaHex,
        onClick: () => {
          soundFX.click();
          const confirmed = window.confirm('Reset all 400-level records, stats, achievements, and unlocks? (Settings are kept. Synced to cloud if signed in.)');
          if (confirmed) {
            saveManager.resetAllProgress();
            playerDataManager.resetAll();
            this.renderActiveTab();
          }
        },
      }),
    );

    // Keep Profile status live while syncing or auth changes (guarded against no-op rebuilds!).
    this.profileLastSig = this.computeProfileSignature();
    this.profileUnsub?.();
    this.profileUnsub = cloudSync.subscribe(() => {
      this.scheduleProfileRefresh();
    });
  }

  private computeProfileSignature(): string {
    const prof = cloudSync.currentProfile;
    return [
      cloudSync.syncStatus,
      prof.id,
      prof.username,
      prof.email ?? '',
      cloudSync.errorMessage ?? '',
      cloudSync.lastSyncedAt,
      cloudSync.authStage,
      saveManager.current.profile.displayName,
    ].join('|');
  }

  private scheduleProfileRefresh(): void {
    setTimeout(() => {
      if (!this.scene.isActive(SceneKeys.OPTIONS_HUB) || this.activeTab !== 'profile') return;
      const nextSig = this.computeProfileSignature();
      if (nextSig === this.profileLastSig) return;
      this.profileLastSig = nextSig;
      this.renderActiveTab();
    }, 0);
  }

  // ---- ACHIEVEMENTS ----
  private buildAchievementsTab(): void {
    const c = this.contentContainer!;
    const mergedUnlocked = new Set<string>([
      ...saveManager.current.achievements,
      ...playerDataManager.current.achievements,
    ]);

    const displayList: ReadonlyArray<{ id: string; title: string; description: string; color: string }> = [
      { id: 'first-death', title: 'FIRST DEATH', description: 'Meet your first hazard.', color: '#ff4d6d' },
      { id: 'first-completion', title: 'FIRST COMPLETION', description: 'Clear any campaign level.', color: '#ffbe0b' },
      { id: 'no-death-run', title: 'NO DEATH RUN', description: 'Clear a level with 0 deaths.', color: '#38d9a9' },
      { id: 'speed-demon', title: 'SPEED DEMON', description: 'Beat a level par time.', color: '#2ec4b6' },
      { id: 'perfect-timing', title: 'PERFECT TIMING', description: 'Beat 85% of a level par time.', color: '#ffd166' },
      { id: 'echo-master', title: 'ECHO MASTER', description: 'Deploy 5 Echo replays.', color: '#9bf6ff' },
      { id: 'world-champion', title: 'WORLD CHAMPION', description: 'Clear all 100 levels in a world.', color: '#ff6b4a' },
      { id: 'impossible-survivor', title: 'IMPOSSIBLE SURVIVOR', description: 'Clear World 4 Level 100.', color: '#ff2e97' },
      { id: 'first-jump', title: 'AIRBORNE', description: 'Perform your first jump.', color: '#3a86ff' },
      { id: 'wall-runner', title: 'WALL RUNNER', description: 'Chain 10 wall jumps.', color: '#ff6b4a' },
      { id: 'roster-scout', title: 'COLLECTOR', description: 'Try 3 different runners.', color: '#9bf6ff' },
      { id: 'veteran', title: 'LOOP VETERAN', description: 'Accumulate 2 min playtime.', color: '#38d9a9' },
    ];

    const unlockedCount = displayList.filter((a) => mergedUnlocked.has(a.id)).length;
    this.addHeading('ACHIEVEMENTS', `Unlocked ${unlockedCount} of ${displayList.length} — earned strictly from real gameplay.`);

    displayList.forEach((ach, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 264 + col * 376;
      const y = 248 + row * 92;
      const unlocked = mergedUnlocked.has(ach.id);
      const hex = Number.parseInt(ach.color.slice(1), 16);

      c.add(
        this.add.rectangle(x, y, 354, 74, PALETTE.deepSteelHex, unlocked ? 0.96 : 0.55)
          .setStrokeStyle(2, unlocked ? hex : PALETTE.edgeHex, unlocked ? 1 : 0.45),
      );
      c.add(
        this.add.rectangle(x - 160, y, 10, 56, unlocked ? hex : 0x3f355c),
      );
      c.add(
        this.add.text(x - 140, y - 16, `${unlocked ? '★ ' : '○ '}${ach.title}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          fontStyle: 'bold',
          color: unlocked ? ach.color : PALETTE.textMuted,
          letterSpacing: 1.2,
        }),
      );
      c.add(
        this.add.text(x - 140, y + 8, ach.description, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: unlocked ? PALETTE.textPrimary : PALETTE.textMuted,
        }),
      );
      c.add(
        this.add.text(x + 164, y - 16, unlocked ? 'ON' : 'LOCK', {
          fontFamily: FONT_FAMILY,
          fontSize: '9px',
          fontStyle: 'bold',
          color: unlocked ? '#38d9a9' : PALETTE.textMuted,
        }).setOrigin(1, 0),
      );
    });
  }

  // ---- STATISTICS ----
  private buildStatsTab(): void {
    const c = this.contentContainer!;
    this.addHeading('STATISTICS', 'Live counters tracked directly from your runs.');

    const s = saveManager.current.stats;
    const p = playerDataManager.current;
    const cards = [
      ['TOTAL DEATHS', String(p.totalDeaths), '#ff4d6d'],
      ['TOTAL ATTEMPTS', String(p.totalAttempts), '#ff6b4a'],
      ['ECHOES DEPLOYED', String(p.totalEchoesUsed), '#9bf6ff'],
      ['JUMPS / WALLS', `${s.totalJumps}/${s.totalWallJumps}`, '#3a86ff'],
      ['PLAYTIME', `${(Math.max(s.totalPlaytimeSec, p.totalPlaytimeSec) / 3600).toFixed(2)}h`, '#ffbe0b'],
      ['COMPLETIONS', String(Object.values(p.levelRecords).filter((r) => r.completed).length) + '/400', '#38d9a9'],
    ];

    cards.forEach(([label, val, col], idx) => {
      const x = 266 + (idx % 3) * 374;
      const y = 268 + Math.floor(idx / 3) * 124;
      c.add(
        this.add.rectangle(x, y, 344, 100, PALETTE.deepSteelHex, 0.94)
          .setStrokeStyle(2, Number.parseInt(col.slice(1), 16), 0.85),
      );
      c.add(
        this.add.text(x, y - 24, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: PALETTE.textSecondary,
          letterSpacing: 2,
        }).setOrigin(0.5),
      );
      c.add(
        this.add.text(x, y + 14, val, {
          fontFamily: FONT_FAMILY,
          fontSize: '30px',
          fontStyle: 'bold',
          color: col,
        }).setOrigin(0.5),
      );
    });

    c.add(
      this.add.text(84, 492, 'WORLD BEST TIMES', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 2,
      }),
    );
    WORLD_CATALOG.forEach((w, idx) => {
      const t = s.bestTimesSec[w.id];
      c.add(
        this.add.text(84 + idx * 282, 526, `${w.name}: ${t !== undefined ? t.toFixed(2) + 's' : '--'}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          fontStyle: 'bold',
          color: t !== undefined ? '#38d9a9' : PALETTE.textMuted,
        }),
      );
    });
  }

  // ---- SETTINGS ----
  private buildSettingsTab(): void {
    const c = this.contentContainer!;
    this.addHeading('SETTINGS', 'Changes save instantly to your browser.');

    const st = saveManager.current.settings;
    const toggles: Array<{ label: string; value: boolean; onToggle: () => void }> = [
      {
        label: 'BACKGROUND MUSIC (OST)',
        value: st.musicEnabled,
        onToggle: () => {
          st.musicEnabled = !st.musicEnabled;
          musicEngine.updateVolume();
        },
      },
      {
        label: 'SOUND EFFECTS (FALL, STEPS, SPLAT)',
        value: st.sfxEnabled,
        onToggle: () => {
          st.sfxEnabled = !st.sfxEnabled;
          if (!st.sfxEnabled) soundFX.silenceLoops();
        },
      },
      {
        label: 'DUST & SPARK PARTICLES',
        value: st.particlesEnabled,
        onToggle: () => { st.particlesEnabled = !st.particlesEnabled; },
      },
      {
        label: 'LANDING & SPLAT SCREEN SHAKE',
        value: st.screenShake,
        onToggle: () => { st.screenShake = !st.screenShake; },
      },
      {
        label: 'SHOW F3 DEBUG BY DEFAULT',
        value: st.debugOverlayDefault,
        onToggle: () => { st.debugOverlayDefault = !st.debugOverlayDefault; },
      },
    ];

    toggles.forEach((item, idx) => {
      const y = 226 + idx * 54;
      c.add(
        this.add.rectangle(460, y, 740, 44, PALETTE.deepSteelHex, 0.94)
          .setStrokeStyle(1.5, PALETTE.edgeHex, 0.8),
      );
      c.add(
        this.add.text(114, y, item.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          fontStyle: 'bold',
          color: PALETTE.textPrimary,
          letterSpacing: 1.5,
        }).setOrigin(0, 0.5),
      );
      c.add(
        new IndustrialButton(this, {
          x: 750,
          y,
          width: 112,
          height: 32,
          label: item.value ? 'ON' : 'OFF',
          accentHex: item.value ? PALETTE.thinDeckHex : PALETTE.edgeHex,
          onClick: () => {
            item.onToggle();
            saveManager.save();
            soundFX.click();
            this.renderActiveTab();
          },
        }),
      );
    });

    const vy = 226 + 5 * 54;
    c.add(
      this.add.rectangle(460, vy, 740, 44, PALETTE.deepSteelHex, 0.94)
        .setStrokeStyle(1.5, PALETTE.edgeHex, 0.8),
    );
    c.add(
      this.add.text(114, vy, `MUSIC VOL: ${Math.round(st.musicVolume * 100)}%   |   SFX VOL: ${Math.round(st.sfxVolume * 100)}%`, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
      }).setOrigin(0, 0.5),
    );
    c.add(
      new IndustrialButton(this, {
        x: 618,
        y: vy,
        width: 48,
        height: 30,
        label: 'M−',
        fontSize: '11px',
        letterSpacing: 0,
        accentHex: PALETTE.cyanHex,
        onClick: () => {
          st.musicVolume = Math.max(0, Number((st.musicVolume - 0.1).toFixed(1)));
          saveManager.save();
          musicEngine.updateVolume();
          soundFX.click();
          this.renderActiveTab();
        },
      }),
    );
    c.add(
      new IndustrialButton(this, {
        x: 672,
        y: vy,
        width: 48,
        height: 30,
        label: 'M+',
        fontSize: '11px',
        letterSpacing: 0,
        accentHex: PALETTE.cyanHex,
        onClick: () => {
          st.musicVolume = Math.min(1, Number((st.musicVolume + 0.1).toFixed(1)));
          saveManager.save();
          musicEngine.updateVolume();
          soundFX.click();
          this.renderActiveTab();
        },
      }),
    );
    c.add(
      new IndustrialButton(this, {
        x: 734,
        y: vy,
        width: 48,
        height: 30,
        label: 'S−',
        fontSize: '11px',
        letterSpacing: 0,
        accentHex: PALETTE.amberHex,
        onClick: () => {
          st.sfxVolume = Math.max(0, Number((st.sfxVolume - 0.1).toFixed(1)));
          saveManager.save();
          soundFX.click();
          this.renderActiveTab();
        },
      }),
    );
    c.add(
      new IndustrialButton(this, {
        x: 788,
        y: vy,
        width: 48,
        height: 30,
        label: 'S+',
        fontSize: '11px',
        letterSpacing: 0,
        accentHex: PALETTE.amberHex,
        onClick: () => {
          st.sfxVolume = Math.min(1, Number((st.sfxVolume + 0.1).toFixed(1)));
          saveManager.save();
          soundFX.click();
          this.renderActiveTab();
        },
      }),
    );

    c.add(
      this.add.rectangle(1024, 360, 310, 290, PALETTE.deepSteelHex, 0.94)
        .setStrokeStyle(1.5, PALETTE.amberHex, 0.7),
    );
    c.add(
      this.add.text(892, 240, [
        'CONTROLS',
        '',
        'A / D or ← / →  Move',
        'Space / W / ↑   Jump',
        'Shift / X / J   Dash / Phase',
        'C / Tab         Switch Runner',
        'E               Record / Echo',
        'H               Hurt Anim',
        'R               Reset',
        'F3              Debug',
        'Esc / P         Pause',
      ].join('\n'), {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: PALETTE.textSecondary,
        lineSpacing: 7,
      }),
    );
  }

  // ---- CREDITS ----
  private buildCreditsTab(): void {
    const c = this.contentContainer!;
    this.addHeading('CREDITS', `DEADLOOP v${GAME_VERSION} — Sunburst Industrial Edition`);

    const lines = [
      ['GAME DESIGN & ENGINEERING', 'ASTA91-GIT & DEADLOOP Team'],
      ['ENGINE & PHYSICS', 'Phaser 3.90 · Custom 60 Hz Swept AABB'],
      ['BUILD & TESTS', 'TypeScript · Vite 8 · Vitest'],
      ['AUDIO', 'Procedural Web Audio API Synthesizer'],
      ['CHARACTER ROSTER', '20 Pixel Runners + 2 Animated Cyber-Armor Suits'],
      ['TARGET PLATFORM', 'CrazyGames HTML5 Portal'],
    ];

    lines.forEach(([role, name], idx) => {
      const y = 248 + idx * 54;
      c.add(
        this.add.text(160, y, role, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffd166',
          letterSpacing: 2,
        }),
      );
      c.add(
        this.add.text(520, y, name, {
          fontFamily: FONT_FAMILY,
          fontSize: '15px',
          fontStyle: 'bold',
          color: PALETTE.textPrimary,
        }),
      );
    });
  }

  protected override onBeforeCleanup(): void {
    this.profileHitProbeCleanup?.();
    this.profileHitProbeCleanup = undefined;
    if (this.googleAuthBtn) {
      this.googleAuthBtn.destroy();
      this.googleAuthBtn = undefined;
    }
    if (this.profileDiagText) {
      this.profileDiagText.destroy();
      this.profileDiagText = undefined;
    }
    this.profileUnsub?.();
    this.profileUnsub = undefined;
    this.contentContainer = undefined;
    this.previewGraphics = undefined;
    this.previewSprite = undefined;
    this.lockNoticeText = undefined;
  }
}
