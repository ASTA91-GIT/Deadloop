import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { musicEngine } from '../audio/MusicEngine';
import { soundFX } from '../audio/SoundFX';
import { getCharacterStory } from '../characters/CharacterStories';
import {
  ALL_CHARACTERS,
  ANIMATED_SUITS,
  CharacterEntry,
  DEFAULT_CHARACTER_ID,
  getCharacterById,
  ROSTER_SKINS,
} from '../characters/RosterCatalog';
import { BaseScene } from './BaseScene';
import {
  areAllCharacterAssetsLoaded,
  ensureAllCharacterAssets,
  ensureCharacterAssets,
  ensureHubBackdrop,
  ensureTrackLoaded,
  ensureWorldAssets,
  HUB_BG_KEY,
} from '../core/AssetLoader';
import { cloudSync } from '../core/CloudSyncController';
import { DISPLAY, FONT_FAMILY, PALETTE, UI_FONT_FAMILY } from '../core/GameConfig';
import {
  detectRecommendedPreset,
  getGraphicsProfile,
  GRAPHICS_PRESET_ORDER,
  readBrowserCapabilities,
} from '../core/GraphicsSettings';
import { playerDataManager } from '../core/PlayerDataManager';
import { saveManager } from '../core/SaveManager';
import { HubTabId, OptionsHubInitData, SceneKeys } from '../core/SceneKeys';
import { WORLD_CATALOG } from '../levels/WorldCatalog';
import { getCharacterProfile } from '../narrative/CharacterProfiles';
import {
  canUnlockEndingC,
  ENDINGS,
  MEMORY_SHARDS,
  WORLD_NARRATIVES,
} from '../narrative/StoryLore';
import { navigateToSitePage } from '../platform/CrazyGamesIntegration';
import { IndustrialButton } from '../ui/IndustrialButton';
import { BACKDROP_PAD_X, BACKDROP_PAD_Y } from '../ui/SunburstBackdrop';
import { isTouchDevice } from '../ui/TouchControls';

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
  private rosterFilter: RosterFilter = 'all';
  private previewCharacterId?: string;
  private lockNoticeText?: Phaser.GameObjects.Text;
  private profileUnsub?: () => void;
  private profileLastSig = '';
  private profileRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private googleAuthBtn?: IndustrialButton;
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
    musicEngine.setPaused(false, 'user');
    musicEngine.playForScene(this.scene.key);
    soundFX.silenceLoops();

    // Match the exact main menu sunset megacity artwork (lazy-loaded on first Hub visit).
    const mountHubBackdrop = (): void => {
      if (!this.textures.exists(HUB_BG_KEY)) return;
      const bg = this.add.image(DISPLAY.WIDTH / 2, DISPLAY.HEIGHT / 2, HUB_BG_KEY);
      bg.setDisplaySize(DISPLAY.WIDTH, DISPLAY.HEIGHT).setDepth(-1);
      this.add
        .rectangle(
          DISPLAY.WIDTH / 2,
          DISPLAY.HEIGHT / 2,
          DISPLAY.WIDTH + BACKDROP_PAD_X * 2,
          DISPLAY.HEIGHT + BACKDROP_PAD_Y * 2,
          0x180f20,
          0.36,
        )
        .setDepth(-1);
    };
    if (this.textures.exists(HUB_BG_KEY)) {
      mountHubBackdrop();
    } else {
      void ensureHubBackdrop(this).then(() => {
        if (this.scene.isActive(this.scene.key)) mountHubBackdrop();
      });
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
    const navH = isTouchDevice() ? 50 : 40;
    const navFont = isTouchDevice() ? '14px' : '13px';
    const backBtn = new IndustrialButton(this, {
      x: cursorX + scaledMenuW * 0.5,
      y: 52,
      width: scaledMenuW,
      height: navH,
      label: '← MENU',
      fontFamily: UI_FONT_FAMILY,
      fontSize: navFont,
      letterSpacing: 1.2,
      resolution: 2,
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
        height: navH,
        label: isSelected ? `› ${tab.label}` : tab.label,
        fontFamily: UI_FONT_FAMILY,
        fontSize: navFont,
        letterSpacing: 1.2,
        resolution: 2,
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
    if (this.googleAuthBtn) {
      this.googleAuthBtn.destroy();
      this.googleAuthBtn = undefined;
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
        fontFamily: UI_FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: PALETTE.textSecondary,
        letterSpacing: 0.6,
        resolution: 2,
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
            fontFamily: UI_FONT_FAMILY,
            resolution: 2,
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
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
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
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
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
            void Promise.all([
              ensureWorldAssets(this, world.id),
              ensureCharacterAssets(this, saveManager.getActiveCharacter().id),
            ]).then(() => {
              if (this.scene.isActive(this.scene.key)) {
                this.scene.start(SceneKeys.PHYSICS_TEST, { worldId: world.id, levelIndex: lvl });
              }
            });
          });
        }
        c.add(btnBg);
        if (lvlUnlocked) {
          c.add(this.add.rectangle(lx - 27, ly, 3, 28, rec.completed ? 0x38d9a9 : 0xffd166));
        }
        c.add(
          this.add
            .text(lx + (lvlUnlocked ? 2 : 0), ly, rec.completed ? `L${lvl}✓` : lvlUnlocked ? `L${lvl}` : `🔒${lvl}`, {
              fontFamily: UI_FONT_FAMILY,
              resolution: 2,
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
              void Promise.all([
                ensureWorldAssets(this, world.id),
                ensureCharacterAssets(this, saveManager.getActiveCharacter().id),
              ]).then(() => {
                if (this.scene.isActive(this.scene.key)) {
                  this.scene.start(SceneKeys.PHYSICS_TEST, { worldId: world.id, levelIndex: highestUnlocked });
                }
              });
            },
          }),
        );
      }
    });
  }

  // ---- CHARACTERS (clean 2-column arcade roster screen with 20-shard unlock progression) ----
  private buildCharactersTab(): void {
    const c = this.contentContainer!;
    if (!areAllCharacterAssetsLoaded((k) => this.textures.exists(k))) {
      void ensureAllCharacterAssets(this).then(() => {
        if (this.scene.isActive(this.scene.key) && this.activeTab === 'characters') {
          this.renderActiveTab();
        }
      });
    }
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
            fontFamily: UI_FONT_FAMILY,
            fontSize: '12px',
            fontStyle: 'bold',
            color: selected ? '#181126' : PALETTE.textPrimary,
            letterSpacing: 0.5,
            resolution: 2,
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

    const texRes = 2;

    // Spacious 6-column high-detail dossier portrait grid on left.
    const cols = 6;
    const cellW = 114;
    const cellH = 92;
    const startX = 84;
    const startY = 236;

    // Subtle dark recessed backing panel behind the entire 22-runner grid for clean visual hierarchy.
    const gridBg = this.add.graphics();
    gridBg.fillStyle(0x0f0b17, 0.56);
    gridBg.fillRoundedRect(startX - 10, startY - 10, cols * cellW + 10, 4 * cellH + 10, 8);
    gridBg.lineStyle(1, 0x4b3d63, 0.48);
    gridBg.strokeRoundedRect(startX - 10, startY - 10, cols * cellW + 10, 4 * cellH + 10, 8);
    // Faint blueprint grid lines inside roster bay.
    gridBg.lineStyle(1, 0x5c4d78, 0.12);
    for (let gx = startX; gx < startX + cols * cellW; gx += 32) {
      gridBg.beginPath();
      gridBg.moveTo(gx, startY - 8);
      gridBg.lineTo(gx, startY + 4 * cellH - 2);
      gridBg.strokePath();
    }
    for (let gy = startY; gy < startY + 4 * cellH; gy += 32) {
      gridBg.beginPath();
      gridBg.moveTo(startX - 8, gy);
      gridBg.lineTo(startX + cols * cellW - 2, gy);
      gridBg.strokePath();
    }
    c.add(gridBg);

    list.forEach((entry, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const px = startX + col * cellW + 52;
      const py = startY + row * cellH + 41;
      const isSelected = active.id === entry.id;
      const isEquipped = equipped.id === entry.id;
      const isUnlocked = playerDataManager.isCharacterUnlocked(entry.id);
      const cost = playerDataManager.getCharacterUnlockCost(entry.id);

      const cw = 104;
      const ch = 82;
      const x0 = px - cw * 0.5;
      const y0 = py - ch * 0.5;

      // Multi-layered bevelled portrait card.
      const cardG = this.add.graphics();
      cardG.fillStyle(0x07050c, 0.55);
      cardG.fillRect(x0 + 2, y0 + 3, cw, ch);
      cardG.fillStyle(isSelected ? 0x241a36 : isUnlocked ? 0x181226 : 0x120d1d, isUnlocked ? 0.98 : 0.84);
      cardG.fillRect(x0, y0, cw, ch);

      // Subtle inner spotlight behind portrait so dark suits pop cleanly.
      if (isUnlocked) {
        cardG.fillStyle(entry.accentHex, isSelected ? 0.14 : 0.06);
        cardG.fillCircle(px, py - 8, 28);
        // Subtle top metallic sheen + bottom accent trim under sprite.
        cardG.fillStyle(0xffffff, isSelected ? 0.07 : 0.035);
        cardG.fillRect(x0 + 1, y0 + 1, cw - 2, 16);
      }

      // Dedicated recessed dark nameplate strip separating sprite from name.
      cardG.fillStyle(isSelected ? 0x2e2144 : 0x110c1b, 0.96);
      cardG.fillRect(x0 + 1, py + 21, cw - 2, 19);
      cardG.fillStyle(entry.accentHex, isSelected ? 0.95 : isUnlocked ? 0.45 : 0.18);
      cardG.fillRect(x0 + 1, py + 20, cw - 2, 1.5);

      // Crisp corner L-brackets on selected runner.
      if (isSelected) {
        const bl = 9;
        cardG.fillStyle(0xffd166, 1);
        cardG.fillRect(x0 - 1, y0 - 1, bl, 2.5);
        cardG.fillRect(x0 - 1, y0 - 1, 2.5, bl);
        cardG.fillRect(x0 + cw - bl + 1, y0 - 1, bl, 2.5);
        cardG.fillRect(x0 + cw - 1.5, y0 - 1, 2.5, bl);
        cardG.fillRect(x0 - 1, y0 + ch - 1.5, bl, 2.5);
        cardG.fillRect(x0 - 1, y0 + ch - bl + 1, 2.5, bl);
        cardG.fillRect(x0 + cw - bl + 1, y0 + ch - 1.5, bl, 2.5);
        cardG.fillRect(x0 + cw - 1.5, y0 + ch - bl + 1, 2.5, bl);
      }
      c.add(cardG);

      const card = this.add
        .rectangle(px, py, cw, ch, 0x000000, 0)
        .setStrokeStyle(
          isSelected ? 2 : 1.25,
          isSelected ? 0xffd166 : isUnlocked ? entry.accentHex : 0x453a5e,
          isSelected ? 1 : isUnlocked ? 0.62 : 0.5,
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
        this.textures.get(texKey).setFilter(Phaser.Textures.FilterMode.NEAREST);
        const thumbH = 54;
        const aspect = entry.width / entry.height;
        const thumb = this.add.image(px, py + 19, texKey).setOrigin(0.5, 1);
        thumb.setDisplaySize(Math.min(60, thumbH * aspect), thumbH);
        if (!isUnlocked) thumb.setAlpha(0.28).setTint(0x6b5f85);
        c.add(thumb);
      }

      if (!isUnlocked) {
        c.add(
          this.add.text(px, py - 8, `🔒 ${cost}`, {
            fontFamily: UI_FONT_FAMILY,
            fontSize: '10.5px',
            fontStyle: 'bold',
            color: '#ffd166',
            resolution: texRes,
          }).setOrigin(0.5),
        );
      } else if (entry.kind === 'animated') {
        c.add(
          this.add.text(px + 42, py - 31, '★', {
            fontFamily: UI_FONT_FAMILY,
            fontSize: '10px',
            color: '#ffd166',
            resolution: texRes,
          }).setOrigin(0.5),
        );
      } else if (isEquipped) {
        const dot = this.add.graphics();
        dot.fillStyle(0x38d9a9, 1);
        dot.fillCircle(x0 + 8, y0 + 8, 3);
        c.add(dot);
      }

      c.add(
        this.add.text(px, py + 30.5, entry.name, {
          fontFamily: UI_FONT_FAMILY,
          fontSize: '10.5px',
          fontStyle: 'bold',
          color: isSelected ? '#ffd166' : isUnlocked ? PALETTE.textPrimary : PALETTE.textMuted,
          letterSpacing: 0.8,
          resolution: texRes,
        }).setOrigin(0.5),
      );
    });

    // Right column: High-Detail Industrial Dossier Showcase (crisp upright portrait!).
    const story = getCharacterStory(active.id);
    const stageX = 998;
    const panelW = 368;
    const panelH = 446;
    const panelTop = 145;
    const panelBot = panelTop + panelH;
    const panelLeft = stageX - panelW * 0.5;
    const panelRight = stageX + panelW * 0.5;

    const sg = this.add.graphics();
    // Drop shadow + outer metallic shell.
    sg.fillStyle(0x05030a, 0.7);
    sg.fillRect(panelLeft + 5, panelTop + 6, panelW, panelH);
    sg.fillStyle(0x161022, 0.98);
    sg.fillRect(panelLeft, panelTop, panelW, panelH);

    // Top header band.
    sg.fillStyle(0x1f1730, 1);
    sg.fillRect(panelLeft + 2, panelTop + 2, panelW - 4, 34);
    sg.fillStyle(active.accentHex, 0.75);
    sg.fillRect(panelLeft + 2, panelTop + 36, panelW - 4, 1.5);

    // Recessed portrait bay with subtle blueprint grid + faint scanlines.
    const bayX = panelLeft + 16;
    const bayY = panelTop + 48;
    const bayW = panelW - 32;
    const bayH = 206;
    sg.fillStyle(0x0f0b18, 1);
    sg.fillRect(bayX, bayY, bayW, bayH);
    sg.lineStyle(1, 0x3b2f52, 0.9);
    sg.strokeRect(bayX, bayY, bayW, bayH);
    sg.lineStyle(1, active.accentHex, 0.08);
    for (let gx = bayX + 24; gx < bayX + bayW; gx += 24) {
      sg.beginPath();
      sg.moveTo(gx, bayY + 1);
      sg.lineTo(gx, bayY + bayH - 1);
      sg.strokePath();
    }
    for (let gy = bayY + 24; gy < bayY + bayH; gy += 24) {
      sg.beginPath();
      sg.moveTo(bayX + 1, gy);
      sg.lineTo(bayX + bayW - 1, gy);
      sg.strokePath();
    }
    // Micro side ruler ticks inside portrait bay.
    sg.fillStyle(active.accentHex, 0.35);
    for (let ty = bayY + 14; ty < bayY + bayH - 10; ty += 12) {
      sg.fillRect(bayX + 4, ty, ty % 24 === 0 ? 7 : 4, 1);
      sg.fillRect(bayX + bayW - (ty % 24 === 0 ? 11 : 8), ty, ty % 24 === 0 ? 7 : 4, 1);
    }

    // Concentric spotlight aura + targeting ring + grounded pedestal under the character.
    const centerY = bayY + 96;
    sg.fillStyle(active.accentHex, 0.06);
    sg.fillCircle(stageX, centerY, 86);
    sg.fillStyle(active.accentHex, 0.11);
    sg.fillCircle(stageX, centerY, 64);
    sg.fillStyle(active.accentHex, 0.16);
    sg.fillCircle(stageX, centerY, 44);
    sg.lineStyle(1, active.accentHex, 0.32);
    sg.strokeCircle(stageX, centerY, 72);
    sg.lineStyle(1, 0xffffff, 0.12);
    sg.strokeCircle(stageX, centerY, 84);
    // Cardinal reticle ticks on outer ring.
    sg.fillStyle(active.accentHex, 0.72);
    sg.fillRect(stageX - 1, centerY - 88, 2, 7);
    sg.fillRect(stageX - 1, centerY + 81, 2, 7);
    sg.fillRect(stageX - 88, centerY - 1, 7, 2);
    sg.fillRect(stageX + 81, centerY - 1, 7, 2);

    // Metallic elliptical pedestal base + contact shadow.
    const pedY = bayY + 180;
    sg.fillStyle(0x211932, 1);
    sg.fillEllipse(stageX, pedY + 6, 176, 22);
    sg.lineStyle(1.5, active.accentHex, 0.65);
    sg.strokeEllipse(stageX, pedY + 6, 176, 22);
    sg.fillStyle(0x2e2444, 1);
    sg.fillEllipse(stageX, pedY + 1, 148, 16);
    sg.lineStyle(1, 0xfff6e9, 0.22);
    sg.strokeEllipse(stageX, pedY + 1, 148, 16);
    sg.fillStyle(0x06040b, 0.75);
    sg.fillEllipse(stageX, pedY + 1, 76, 9);

    // Precision horizontal accent divider with centered diamond pip.
    const divY = panelTop + 312;
    sg.fillStyle(0x4b3d63, 0.9);
    sg.fillRect(panelLeft + 24, divY, panelW - 48, 1.5);
    sg.fillStyle(active.accentHex, 0.95);
    sg.fillRect(stageX - 54, divY - 0.5, 108, 2.5);
    sg.fillStyle(0xffd166, 1);
    sg.beginPath();
    sg.moveTo(stageX, divY - 5);
    sg.lineTo(stageX + 6, divY + 1);
    sg.lineTo(stageX, divY + 7);
    sg.lineTo(stageX - 6, divY + 1);
    sg.closePath();
    sg.fillPath();

    // 3-column real specs strip.
    const specY = panelTop + 325;
    const specH = 42;
    const specGap = 6;
    const specW = (bayW - specGap * 2) / 3;
    const specItems = [
      { label: 'ABILITY', value: active.group === 'male' ? 'DASH' : 'PHASE', color: active.accent },
      { label: 'CLASS', value: active.kind === 'animated' ? 'CYBER SUIT' : 'RUNNER', color: PALETTE.textPrimary },
      {
        label: 'STATUS',
        value: equipped.id === active.id ? 'EQUIPPED' : activeUnlocked ? 'OWNED' : `${activeCost} SHARDS`,
        color: equipped.id === active.id ? '#38d9a9' : activeUnlocked ? '#ffd166' : '#ff8fa3',
      },
    ];
    specItems.forEach((_sp, i) => {
      const sx = bayX + i * (specW + specGap);
      sg.fillStyle(0x1f1730, 0.96);
      sg.fillRect(sx, specY, specW, specH);
      sg.lineStyle(1, 0x45375f, 0.85);
      sg.strokeRect(sx, specY, specW, specH);
      sg.fillStyle(active.accentHex, 0.55);
      sg.fillRect(sx + 1, specY + 1, specW - 2, 2);
    });

    // Outer frame border + glowing corner L-brackets.
    sg.lineStyle(2, active.accentHex, 0.92);
    sg.strokeRect(panelLeft, panelTop, panelW, panelH);
    const bl = 16;
    sg.fillStyle(active.accentHex, 1);
    sg.fillRect(panelLeft - 1, panelTop - 1, bl, 3);
    sg.fillRect(panelLeft - 1, panelTop - 1, 3, bl);
    sg.fillRect(panelRight - bl + 1, panelTop - 1, bl, 3);
    sg.fillRect(panelRight - 2, panelTop - 1, 3, bl);
    sg.fillRect(panelLeft - 1, panelBot - 2, bl, 3);
    sg.fillRect(panelLeft - 1, panelBot - bl + 1, 3, bl);
    sg.fillRect(panelRight - bl + 1, panelBot - 2, bl, 3);
    sg.fillRect(panelRight - 2, panelBot - bl + 1, 3, bl);
    c.add(sg);

    // Add spec labels & values AFTER `sg` so they render on top of the dark boxes.
    specItems.forEach((sp, i) => {
      const sx = bayX + i * (specW + specGap);
      c.add(
        this.add.text(sx + specW * 0.5, specY + 13, sp.label, {
          fontFamily: UI_FONT_FAMILY,
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#b0a2c7',
          letterSpacing: 1.2,
          resolution: texRes,
        }).setOrigin(0.5),
      );
      c.add(
        this.add.text(sx + specW * 0.5, specY + 29, sp.value, {
          fontFamily: UI_FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: sp.color,
          letterSpacing: 0.4,
          resolution: texRes,
        }).setOrigin(0.5),
      );
    });

    // Header label + real status pill.
    c.add(
      this.add.text(panelLeft + 18, panelTop + 19, 'SELECTED RUNNER', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 2,
        resolution: texRes,
      }).setOrigin(0, 0.5),
    );
    const badgeLabel = equipped.id === active.id ? 'EQUIPPED' : activeUnlocked ? 'UNLOCKED' : 'LOCKED';
    const badgeColor = equipped.id === active.id ? '#38d9a9' : activeUnlocked ? '#ffd166' : '#ff8fa3';
    c.add(
      this.add.text(panelRight - 18, panelTop + 19, `● ${badgeLabel}`, {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '10px',
        fontStyle: 'bold',
        color: badgeColor,
        letterSpacing: 1.2,
        resolution: texRes,
      }).setOrigin(1, 0.5),
    );

    // Name, Story Title & Origin (real canonical data from CharacterStories.ts).
    c.add(
      this.add.text(stageX, panelTop + 271, `${active.name}  —  ${active.tag}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 2,
        resolution: texRes,
      }).setOrigin(0.5),
    );
    c.add(
      this.add.text(stageX, panelTop + 294, `${story.title}   ·   ${story.origin}`, {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '10.5px',
        fontStyle: 'bold',
        color: active.accent,
        letterSpacing: 0.7,
        resolution: texRes,
      }).setOrigin(0.5),
    );

    // Crisp authentic 1-line lore quote.
    c.add(
      this.add.text(stageX, panelTop + 382, story.quote, {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '10.5px',
        fontStyle: 'italic',
        color: '#d8cde8',
        wordWrap: { width: bayW - 10 },
        align: 'center',
        resolution: texRes,
      }).setOrigin(0.5),
    );

    // Crisp straight upright portrait from higher-resolution previewTextureKey (128px / 234px tall!).
    const heroTexKey = this.textures.exists(active.previewTextureKey)
      ? active.previewTextureKey
      : active.textureKey;
    if (this.previewSprite && this.textures.exists(heroTexKey)) {
      this.textures.get(heroTexKey).setFilter(Phaser.Textures.FilterMode.NEAREST);
      this.previewSprite.stop();
      this.previewSprite.setTexture(heroTexKey);
      this.previewSprite.setFlipX(false);
      this.previewSprite.setAngle(0);
      this.previewSprite.setOrigin(0.5, 1);
      const targetH = active.kind === 'animated' ? 182 : 168;
      const aspect = active.width / active.height;
      this.previewSprite.setDisplaySize(Math.min(180, targetH * aspect), targetH);
      this.previewSprite.setPosition(stageX, pedY + 2);
      this.previewSprite.setVisible(true);
    }

    const btnY = panelTop + 416;
    if (activeUnlocked) {
      c.add(
        new IndustrialButton(this, {
          x: stageX - 80,
          y: btnY,
          width: 158,
          height: 36,
          label: `PLAY ${active.name}`,
          fontSize: '12px',
          letterSpacing: 1.4,
          accentHex: active.accentHex,
          onClick: () => {
            soundFX.click();
            const targetWorld = saveManager.current.profile.lastWorldId;
            void Promise.all([
              ensureWorldAssets(this, targetWorld),
              ensureCharacterAssets(this, active.id),
            ]).then(() => {
              if (this.scene.isActive(this.scene.key)) {
                this.scene.start(SceneKeys.PHYSICS_TEST, { worldId: targetWorld });
              }
            });
          },
        }),
      );
    } else {
      const need = Math.max(0, activeCost - totalShards);
      this.lockNoticeText = this.add
        .text(stageX - 80, btnY, `🔒 NEED ${need} SHARDS`, {
          fontFamily: UI_FONT_FAMILY,
          fontSize: '10.5px',
          fontStyle: 'bold',
          color: '#ffd166',
          resolution: texRes,
        })
        .setOrigin(0.5);
      c.add(
        this.add.rectangle(stageX - 80, btnY, 158, 36, 0x261d38, 0.9)
          .setStrokeStyle(1.5, 0x6b5f85, 0.8),
      );
      c.add(this.lockNoticeText);
    }

    c.add(
      new IndustrialButton(this, {
        x: stageX + 86,
        y: btnY,
        width: 138,
        height: 36,
        label: '▶ STORY',
        fontSize: '12px',
        letterSpacing: 1.4,
        accentHex: PALETTE.amberHex,
        onClick: () => {
          soundFX.click();
          void ensureCharacterAssets(this, active.id).then(() => {
            if (this.scene.isActive(this.scene.key)) {
              this.scene.start(SceneKeys.CHARACTER_STORY, { characterId: active.id });
            }
          });
        },
      }),
    );
  }

  private updateCharacterPreview(): void {
    const g = this.previewGraphics;
    if (!g) return;
    g.clear();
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
            fontFamily: UI_FONT_FAMILY,
            resolution: 2,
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
            fontFamily: UI_FONT_FAMILY,
            resolution: 2,
            fontSize: '10px',
            fontStyle: 'bold',
            color: found ? (sh.requiresEcho ? '#38d9a9' : '#ffd166') : PALETTE.textMuted,
          }),
        );
        c.add(
          this.add.text(x - 254, y + 4, found ? sh.transcript : 'Collect this glowing Memory Shard inside the level to decrypt.', {
            fontFamily: UI_FONT_FAMILY,
            resolution: 2,
            fontSize: '10px',
            color: found ? PALETTE.textPrimary : PALETTE.textMuted,
            wordWrap: { width: 508 },
          }),
        );
      });
      c.add(
        this.add.text(DISPLAY.WIDTH / 2, 608, `Showing 12 of ${MEMORY_SHARDS.length} shards — ${p.collectedShards.length} decrypted so far. Echo-tagged shards shine emerald in-world.`, {
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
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
            fontFamily: UI_FONT_FAMILY,
            resolution: 2,
            fontSize: '13px',
            fontStyle: 'bold',
            color: defeated ? '#38d9a9' : '#ffd166',
          }),
        );
        c.add(
          this.add.text(x - 250, y - 44, `"${wn.boss.introLine}"`, {
            fontFamily: UI_FONT_FAMILY,
            resolution: 2,
            fontSize: '10px',
            fontStyle: 'italic',
            color: PALETTE.textPrimary,
            wordWrap: { width: 500 },
          }),
        );
        c.add(
          this.add.text(x - 250, y + 2, `REVELATION: ${wn.endingRevelation}`, {
            fontFamily: UI_FONT_FAMILY,
            resolution: 2,
            fontSize: '11px',
            color: '#9bf6ff',
            wordWrap: { width: 500 },
          }),
        );
        c.add(
          this.add.text(x - 250, y + 48, wn.boss.emotionalNote, {
            fontFamily: UI_FONT_FAMILY,
            resolution: 2,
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
        c.add(this.add.text(142, ly, k, { fontFamily: UI_FONT_FAMILY, fontSize: '10px', fontStyle: 'bold', color: '#ffd166', letterSpacing: 1.5, resolution: 2 }));
        c.add(this.add.text(242, ly, v, { fontFamily: UI_FONT_FAMILY, fontSize: '11px', color: PALETTE.textPrimary, wordWrap: { width: 880 }, resolution: 2 }));
      });
      const bondText = prof.relationships.map((r) => `• ${r.targetName} [${r.bond}]: ${r.note}`).join('\n');
      c.add(this.add.text(142, 498, bondText, { fontFamily: UI_FONT_FAMILY, fontSize: '11px', color: '#9bf6ff', lineSpacing: 5, resolution: 2 }));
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
            void ensureCharacterAssets(this, active.id).then(() => {
              if (this.scene.isActive(this.scene.key)) {
                this.scene.start(SceneKeys.CHARACTER_STORY, { characterId: active.id });
              }
            });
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
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
          fontSize: '15px',
          fontStyle: 'bold',
          color: locked ? PALETTE.textMuted : end.accent,
        }),
      );
      c.add(
        this.add.text(140, y + 8, locked ? `LOCKED: ${end.requirementSummary}` : end.choicePrompt, {
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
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
              void ensureTrackLoaded(this, 'world-04').then(() => {
                if (this.scene.isActive(this.scene.key)) {
                  this.scene.start(SceneKeys.NARRATIVE_ENDING, { endingId: end.id, showChoices: false });
                }
              });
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
          void ensureTrackLoaded(this, 'world-04').then(() => {
            if (this.scene.isActive(this.scene.key)) {
              this.scene.start(SceneKeys.NARRATIVE_ENDING, { showChoices: true });
            }
          });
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
        ? `Signed in with Google (${prof.email ?? prof.username}) — cloud saves & cross-device sync active.`
        : cloudSync.canUseGoogleAuth
          ? 'Guest Mode (LOCAL ONLY) — Sign in with Google for cloud saves, cross-device sync & account recovery.'
          : 'Guest Mode (LOCAL ONLY) — Add VITE_FIREBASE_* keys to enable Google Cloud Sync.';
    this.addHeading('PLAYER PROFILE', sub);

    const save = saveManager.current;
    const p = playerDataManager.current;
    const clearedLevels = Object.values(p.levelRecords).filter((r) => r.completed).length;
    const unlockedAch = new Set([...save.achievements, ...p.achievements]).size;
    const syncTimeLabel =
      cloudSync.lastSyncedAt > 0
        ? new Date(cloudSync.lastSyncedAt).toLocaleTimeString()
        : isGoogle
          ? 'PENDING'
          : 'SIGN IN FOR CLOUD SAVE';

    const cardX = DISPLAY.WIDTH / 2;
    const cardW = 1000;
    const cardH = 290;
    const cardTop = 200;
    const cardLeft = cardX - cardW / 2;
    const accentHex = isGoogle ? 0x38d9a9 : PALETTE.coralHex;
    const totalShards = playerDataManager.getTotalShards();
    const texRes = 2;

    const uidDisplay = isGoogle
      ? prof.id.length > 22 ? `${prof.id.slice(0, 22)}…` : prof.id
      : prof.id.toUpperCase();
    const emailDisplay = prof.email ?? (cloudSync.isCrazyGamesPortal ? 'CRAZYGAMES USER' : 'LOCAL GUEST');
    const accountRows = [
      { k: 'ACCOUNT STATUS', v: statusText, isStatus: true },
      { k: 'PLAYER UID', v: uidDisplay, isStatus: false },
      { k: 'RUNNER NAME', v: save.profile.displayName, isStatus: false },
      { k: 'ACCOUNT EMAIL', v: emailDisplay, isStatus: false },
      { k: 'LAST CLOUD SYNC', v: syncTimeLabel, isStatus: false },
    ];

    const statTiles = [
      { label: 'LEVELS CLEARED', value: `${clearedLevels} / 400`, pct: clearedLevels / 400, color: '#38d9a9', hex: 0x38d9a9 },
      { label: 'MEMORY SHARDS', value: `${totalShards} / 420`, pct: totalShards / 420, color: '#ffd166', hex: 0xffd166 },
      { label: 'DEATHS / ATTEMPTS', value: `${p.totalDeaths} / ${p.totalAttempts}`, pct: null, color: '#ff8fa3', hex: 0xff4d6d },
      { label: 'ACHIEVEMENTS', value: `${unlockedAch} / 12`, pct: unlockedAch / 12, color: '#9bf6ff', hex: 0x3a86ff },
    ];

    // Draw full card background, zebra rows, divider & stat tile shells FIRST (`c.add(pg)` before text!).
    const pg = this.add.graphics();
    pg.fillStyle(0x06040c, 0.6);
    pg.fillRect(cardLeft + 5, cardTop + 6, cardW, cardH);
    pg.fillStyle(0x181224, 0.96);
    pg.fillRect(cardLeft, cardTop, cardW, cardH);
    // Header band.
    pg.fillStyle(0x211832, 1);
    pg.fillRect(cardLeft + 1, cardTop + 1, cardW - 2, 34);
    pg.fillStyle(accentHex, 0.72);
    pg.fillRect(cardLeft + 1, cardTop + 35, cardW - 2, 1.5);
    // Left accent rail + border.
    pg.fillStyle(accentHex, 1);
    pg.fillRect(cardLeft, cardTop, 5, cardH);
    pg.lineStyle(1.5, accentHex, 0.85);
    pg.strokeRect(cardLeft, cardTop, cardW, cardH);

    // Center vertical separator between Account Info & Run Overview.
    const splitX = cardLeft + 580;
    pg.fillStyle(0x4b3d63, 0.65);
    pg.fillRect(splitX, cardTop + 48, 1.5, cardH - 64);

    // Zebra-striped readable account rows.
    const rowStartY = cardTop + 48;
    const rowH = 44;
    accountRows.forEach((_row, i) => {
      const ry = rowStartY + i * rowH;
      if (i % 2 === 0) {
        pg.fillStyle(0x221933, 0.65);
        pg.fillRect(cardLeft + 20, ry, splitX - cardLeft - 38, rowH - 2);
      }
      if (i < accountRows.length - 1) {
        pg.fillStyle(0x4b3d63, 0.32);
        pg.fillRect(cardLeft + 20, ry + rowH - 2, splitX - cardLeft - 38, 1);
      }
    });

    // Right 2×2 KPI stat tile backgrounds & progress tracks.
    const tileStartX = splitX + 20;
    const tileStartY = cardTop + 52;
    const tileW = 180;
    const tileH = 102;
    const tileGap = 16;
    statTiles.forEach((tile, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const tx = tileStartX + col * (tileW + tileGap);
      const ty = tileStartY + row * (tileH + tileGap);
      pg.fillStyle(0x211832, 0.96);
      pg.fillRect(tx, ty, tileW, tileH);
      pg.lineStyle(1, 0x4b3d63, 0.8);
      pg.strokeRect(tx, ty, tileW, tileH);
      pg.fillStyle(tile.hex, 0.85);
      pg.fillRect(tx + 1, ty + 1, tileW - 2, 3);
      if (tile.pct !== null) {
        const barX = tx + 16;
        const barY = ty + 78;
        const barW = tileW - 32;
        pg.fillStyle(0x110c1b, 1);
        pg.fillRect(barX, barY, barW, 6);
        pg.fillStyle(tile.hex, 0.92);
        pg.fillRect(barX, barY, Math.max(0, Math.min(1, tile.pct)) * barW, 6);
      }
    });
    c.add(pg);

    // Section headers (Oxanium, crisp resolution: 2).
    c.add(
      this.add.text(cardLeft + 24, cardTop + 18, 'ACCOUNT & CLOUD SYNC', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 1.8,
        resolution: texRes,
      }).setOrigin(0, 0.5),
    );
    c.add(
      this.add.text(splitX + 20, cardTop + 18, 'RUN OVERVIEW', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 1.8,
        resolution: texRes,
      }).setOrigin(0, 0.5),
    );

    // Account info rows (added AFTER `pg` so text always sits on top!).
    const statusColor =
      status === 'synced'
        ? '#38d9a9'
        : status === 'offline' || status === 'error'
          ? '#ff4d6d'
          : '#9bf6ff';

    accountRows.forEach((row, i) => {
      const cyRow = rowStartY + i * rowH + (rowH - 2) * 0.5;
      c.add(
        this.add.text(cardLeft + 34, cyRow, row.k, {
          fontFamily: UI_FONT_FAMILY,
          fontSize: '11.5px',
          fontStyle: 'bold',
          color: '#c9b8e0',
          letterSpacing: 1,
          resolution: texRes,
        }).setOrigin(0, 0.5),
      );
      c.add(
        this.add.text(cardLeft + 224, cyRow, row.isStatus ? `● ${row.v}` : row.v, {
          fontFamily: UI_FONT_FAMILY,
          fontSize: '13.5px',
          fontStyle: 'bold',
          color: row.isStatus ? statusColor : PALETTE.textPrimary,
          resolution: texRes,
        }).setOrigin(0, 0.5),
      );
    });

    // Right 2×2 KPI stat tile texts (added AFTER `pg`).
    statTiles.forEach((tile, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const tx = tileStartX + col * (tileW + tileGap);
      const ty = tileStartY + row * (tileH + tileGap);
      c.add(
        this.add.text(tx + tileW * 0.5, ty + 24, tile.label, {
          fontFamily: UI_FONT_FAMILY,
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#b8a8cf',
          letterSpacing: 1,
          resolution: texRes,
        }).setOrigin(0.5),
      );
      c.add(
        this.add.text(tx + tileW * 0.5, ty + 54, tile.value, {
          fontFamily: UI_FONT_FAMILY,
          fontSize: '19px',
          fontStyle: 'bold',
          color: tile.color,
          resolution: texRes,
        }).setOrigin(0.5),
      );
    });

    // Dedicated visible status/error banner so auth/config errors are NEVER silently missed!
    if (cloudSync.errorMessage) {
      c.add(
        this.add
          .rectangle(DISPLAY.WIDTH / 2, 508, 960, 30, 0x3b1222, 0.96)
          .setStrokeStyle(1.5, 0xff4d6d, 0.95),
      );
      c.add(
        this.add
          .text(DISPLAY.WIDTH / 2, 508, cloudSync.errorMessage, {
            fontFamily: UI_FONT_FAMILY,
            fontSize: '11.5px',
            fontStyle: 'bold',
            color: '#ffb3c1',
            wordWrap: { width: 928 },
            resolution: texRes,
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
        const googleBtn = new IndustrialButton(this, {
          x: 395,
          y: 544,
          width: 280,
          height: 44,
          label: 'SIGN IN WITH GOOGLE',
          fontSize: '12px',
          letterSpacing: 1.5,
          accentHex: 0x3a86ff,
          selected: cloudSync.canUseGoogleAuth,
          onClick: () => {
            // Invoke signInWithGoogle FIRST & synchronously inside the genuine user gesture!
            const authPromise = cloudSync.signInWithGoogle();
            soundFX.click();
            void authPromise.then(() => {
              this.scheduleProfileRefresh();
            });
          },
        });
        googleBtn.setName('google-sign-in-btn').setDepth(20);
        this.add.existing(googleBtn);
        this.googleAuthBtn = googleBtn;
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
            saveManager.setCustomDisplayName(next);
            playerDataManager.setCustomDisplayName(next);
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
    if (this.profileRefreshTimer !== null) {
      clearTimeout(this.profileRefreshTimer);
    }
    this.profileRefreshTimer = setTimeout(() => {
      this.profileRefreshTimer = null;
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
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
          fontSize: '12px',
          fontStyle: 'bold',
          color: unlocked ? ach.color : PALETTE.textMuted,
          letterSpacing: 1.2,
        }),
      );
      c.add(
        this.add.text(x - 140, y + 8, ach.description, {
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
          fontSize: '10px',
          color: unlocked ? PALETTE.textPrimary : PALETTE.textMuted,
        }),
      );
      c.add(
        this.add.text(x + 164, y - 16, unlocked ? 'ON' : 'LOCK', {
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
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
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
          fontSize: '11px',
          fontStyle: 'bold',
          color: PALETTE.textSecondary,
          letterSpacing: 2,
        }).setOrigin(0.5),
      );
      c.add(
        this.add.text(x, y + 14, val, {
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
          fontSize: '30px',
          fontStyle: 'bold',
          color: col,
        }).setOrigin(0.5),
      );
    });

    c.add(
      this.add.text(84, 492, 'WORLD BEST TIMES', {
        fontFamily: UI_FONT_FAMILY,
        resolution: 2,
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
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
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
          audioManager.setMusicEnabled(!st.musicEnabled);
        },
      },
      {
        label: 'SOUND EFFECTS (FALL, STEPS, SPLAT)',
        value: st.sfxEnabled,
        onToggle: () => {
          audioManager.setSfxEnabled(!st.sfxEnabled);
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
      {
        label: 'FPS & FRAME-TIME COUNTER',
        value: st.showFpsCounter,
        onToggle: () => { saveManager.setShowFpsCounter(!st.showFpsCounter); },
      },
    ];

    toggles.forEach((item, idx) => {
      const y = 216 + idx * 48;
      c.add(
        this.add.rectangle(460, y, 740, 40, PALETTE.deepSteelHex, 0.94)
          .setStrokeStyle(1.5, PALETTE.edgeHex, 0.8),
      );
      c.add(
        this.add.text(114, y, item.label, {
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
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
          height: 30,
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

    const vy = 216 + 6 * 48;
    c.add(
      this.add.rectangle(460, vy, 740, 44, PALETTE.deepSteelHex, 0.94)
        .setStrokeStyle(1.5, PALETTE.edgeHex, 0.8),
    );
    c.add(
      this.add.text(114, vy, `MUSIC VOL: ${Math.round(st.musicVolume * 100)}%   |   SFX VOL: ${Math.round(st.sfxVolume * 100)}%`, {
        fontFamily: UI_FONT_FAMILY,
        resolution: 2,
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
          audioManager.setMusicVolume(st.musicVolume - 0.1);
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
          audioManager.setMusicVolume(st.musicVolume + 0.1);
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
          audioManager.setSfxVolume(st.sfxVolume - 0.1);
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
          audioManager.setSfxVolume(st.sfxVolume + 0.1);
          soundFX.click();
          this.renderActiveTab();
        },
      }),
    );

    // Graphics Quality Preset selector (live switching, zero restart required).
    const gy = vy + 58;
    const rec = detectRecommendedPreset(readBrowserCapabilities());
    const activeProf = getGraphicsProfile(st.graphicsPreset);
    c.add(
      this.add.rectangle(460, gy + 16, 740, 74, PALETTE.deepSteelHex, 0.94)
        .setStrokeStyle(1.5, 0xf58835, 0.72),
    );
    c.add(
      this.add.text(114, gy - 2, `GRAPHICS MODE   (REC: ${rec.toUpperCase()})`, {
        fontFamily: UI_FONT_FAMILY,
        resolution: 2,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f58835',
        letterSpacing: 1.2,
      }).setOrigin(0, 0.5),
    );
    c.add(
      this.add.text(114, gy + 34, activeProf.summary, {
        fontFamily: UI_FONT_FAMILY,
        resolution: 2,
        fontSize: '10.5px',
        color: PALETTE.textMuted,
      }).setOrigin(0, 0.5),
    );
    GRAPHICS_PRESET_ORDER.forEach((presetId, idx) => {
      const selected = st.graphicsPreset === presetId;
      const prof = getGraphicsProfile(presetId);
      c.add(
        new IndustrialButton(this, {
          x: 526 + idx * 116,
          y: gy + 2,
          width: 108,
          height: 30,
          label: prof.label,
          fontSize: '10px',
          letterSpacing: 0.6,
          accentHex: selected ? 0xf58835 : PALETTE.edgeHex,
          onClick: () => {
            saveManager.setGraphicsPreset(presetId);
            soundFX.click();
            this.renderActiveTab();
          },
        }),
      );
    });

    if (audioManager.isPlatformMuted) {
      c.add(
        this.add.text(114, gy + 66, 'PORTAL AUDIO MUTED — CrazyGames setting overrides local volume.', {
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffbe0b',
        }).setOrigin(0, 0.5),
      );
    }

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
        fontFamily: UI_FONT_FAMILY,
        resolution: 2,
        fontSize: '12px',
        color: PALETTE.textSecondary,
        lineSpacing: 7,
      }),
    );
  }

  // ---- CREDITS ----
  private buildCreditsTab(): void {
    const c = this.contentContainer!;
    this.addHeading('BEHIND THE LOOP', 'The people, creativity and technology behind DEADLOOP.');

    const lines = [
      ['CREATED & DEVELOPED BY', 'Ram Khandekar'],
      ['ROLES', 'Game Creator · Developer · Creative Direction'],
      ['ENGINE & PHYSICS', 'Phaser 3.90 · Custom 60 Hz Swept AABB'],
      ['BUILD & TESTS', 'TypeScript · Vite 8 · Vitest'],
      ['AUDIO', '5-Track OST (AudioManager) + Web Audio SFX'],
      ['CLOUD & PLATFORM', 'Firebase (Auth & Firestore) · CrazyGames SDK'],
    ];

    lines.forEach(([role, name], idx) => {
      const y = 244 + idx * 46;
      c.add(
        this.add.text(160, y, role, {
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#f58835',
          letterSpacing: 2,
        }),
      );
      c.add(
        this.add.text(500, y, name, {
          fontFamily: UI_FONT_FAMILY,
          resolution: 2,
          fontSize: '14px',
          fontStyle: 'bold',
          color: PALETTE.textPrimary,
        }),
      );
    });

    c.add(
      new IndustrialButton(this, {
        x: 640,
        y: 562,
        width: 280,
        height: 40,
        label: 'OPEN FULL CREDITS PAGE',
        fontSize: '12px',
        accentHex: 0xf58835,
        onClick: () => {
          soundFX.click();
          navigateToSitePage('/credits');
        },
      }),
    );
  }

  protected override onBeforeCleanup(): void {
    if (this.profileRefreshTimer !== null) {
      clearTimeout(this.profileRefreshTimer);
      this.profileRefreshTimer = null;
    }
    if (this.googleAuthBtn) {
      this.googleAuthBtn.destroy();
      this.googleAuthBtn = undefined;
    }
    this.profileUnsub?.();
    this.profileUnsub = undefined;
    this.contentContainer = undefined;
    this.previewGraphics = undefined;
    this.previewSprite = undefined;
    this.lockNoticeText = undefined;
  }
}