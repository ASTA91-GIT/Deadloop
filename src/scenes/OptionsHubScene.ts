import Phaser from 'phaser';
import { soundFX } from '../audio/SoundFX';
import { ROSTER_SKINS, RosterSkinEntry } from '../characters/RosterCatalog';
import {
  BUILTIN_SKINS,
  createPaletteSkinTemplateJson,
  createSpriteSheetTemplateDataUrl,
  openSkinFilePicker,
  SKIN_FILE_EXTENSION,
  SKIN_FRAME_SIZE,
  SKIN_MAX_CUSTOM_COUNT,
  SKIN_MAX_JSON_BYTES,
  SKIN_MAX_PNG_BYTES,
  SKIN_MIN_PNG_HEIGHT,
  SKIN_MIN_PNG_WIDTH,
  SKIN_PNG_FRAME_GUIDE,
  triggerDownload,
} from '../characters/SkinFormat';
import { BaseScene } from './BaseScene';
import { DISPLAY, FONT_FAMILY, GAME_VERSION, PALETTE } from '../core/GameConfig';
import { ACHIEVEMENTS, saveManager } from '../core/SaveManager';
import { HubTabId, OptionsHubInitData, SceneKeys } from '../core/SceneKeys';
import {
  ensureHeroAnimations,
  ensureSpriteSheetTexture,
  getBuiltinHeroTextureKey,
  HeroAnimState,
} from '../entities/Player';
import { WORLD_CATALOG } from '../levels/WorldCatalog';
import { IndustrialButton } from '../ui/IndustrialButton';
import { drawPaletteSkinPreview } from '../ui/SkinPreviewRenderer';
import { BACKDROP_PAD_X, BACKDROP_PAD_Y, drawSunburstBackdrop } from '../ui/SunburstBackdrop';

const TABS: ReadonlyArray<{ id: HubTabId; label: string; accent: number }> = [
  { id: 'worlds', label: 'WORLDS', accent: PALETTE.amberHex },
  { id: 'characters', label: 'CHARACTERS', accent: PALETTE.cyanHex },
  { id: 'profile', label: 'PROFILE', accent: PALETTE.coralHex },
  { id: 'achievements', label: 'ACHIEVEMENTS', accent: PALETTE.magentaHex },
  { id: 'statistics', label: 'STATISTICS', accent: PALETTE.thinDeckHex },
  { id: 'settings', label: 'SETTINGS', accent: PALETTE.amberHex },
  { id: 'credits', label: 'CREDITS', accent: PALETTE.edgeHex },
];

export class OptionsHubScene extends BaseScene {
  private activeTab: HubTabId = 'worlds';
  private contentContainer?: Phaser.GameObjects.Container;
  private previewGraphics?: Phaser.GameObjects.Graphics;
  private previewSprite?: Phaser.GameObjects.Sprite;
  private previewSpriteKey: string | null = null;
  private previewAnim: HeroAnimState = 'run';
  private rosterFilter: 'all' | 'male' | 'female' | 'cyber' = 'all';
  private previewTimer = 0;
  private statusBannerText?: Phaser.GameObjects.Text;
  private statusMessage = '';
  private statusIsError = false;

  constructor() {
    super(SceneKeys.OPTIONS_HUB);
  }

  init(data?: OptionsHubInitData): void {
    this.activeTab = data?.tab ?? 'worlds';
    this.statusMessage = '';
    this.statusIsError = false;
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();

    this.cameras.main.setBackgroundColor(PALETTE.bgVoidHex);
    drawSunburstBackdrop(this, { showSkyline: true, sunX: DISPLAY.WIDTH * 0.5, sunY: 380, sunRadius: 140 });

    // Ground band extending edge-to-edge.
    const floor = this.add.graphics();
    floor.fillStyle(PALETTE.deepSteelHex, 0.94);
    floor.fillRect(-BACKDROP_PAD_X, 646, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 120 + BACKDROP_PAD_Y);
    floor.fillStyle(PALETTE.concreteTopHex, 1);
    floor.fillRect(-BACKDROP_PAD_X, 646, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 4);

    // Header + back button.
    const backBtn = new IndustrialButton(this, {
      x: 102,
      y: 52,
      width: 118,
      height: 38,
      label: '← MENU',
      fontSize: '12px',
      letterSpacing: 2,
      accentHex: PALETTE.coralHex,
      onClick: () => {
        soundFX.click();
        this.scene.start(SceneKeys.MENU);
      },
    });
    this.add.existing(backBtn);

    // Tab bar — every label displayed cleanly without truncation.
    const tabWidths = [110, 144, 114, 166, 142, 122, 114];
    const gap = 8;
    let cursorX = 178;
    TABS.forEach((tab, idx) => {
      const tw = tabWidths[idx] ?? 120;
      const cx = cursorX + tw * 0.5;
      cursorX += tw + gap;
      const isSelected = tab.id === this.activeTab;
      const btn = new IndustrialButton(this, {
        x: cx,
        y: 52,
        width: tw,
        height: 38,
        label: tab.label,
        fontSize: '12px',
        letterSpacing: 1.5,
        accentHex: isSelected ? tab.accent : PALETTE.edgeHex,
        onClick: () => {
          soundFX.click();
          this.scene.restart({ tab: tab.id });
        },
      });
      if (isSelected) btn.setScale(1.03);
      this.add.existing(btn);
    });

    // Main translucent card panel.
    const panelBg = this.add
      .rectangle(DISPLAY.WIDTH / 2, 368, 1188, 520, PALETTE.concreteShadowHex, 0.84)
      .setStrokeStyle(2, PALETTE.concreteTopHex, 0.55);
    panelBg.setDepth(1);

    this.contentContainer = this.add.container(0, 0);
    this.contentContainer.setDepth(5);

    this.previewGraphics = this.add.graphics().setDepth(8);
    this.previewSprite = this.add.sprite(594, 416, '__DEFAULT').setOrigin(0.5, 0.96).setDepth(8).setVisible(false);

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
    this.updateSkinPreview();
  }

  private renderActiveTab(): void {
    this.contentContainer?.removeAll(true);
    this.previewGraphics?.clear();
    if (this.previewSprite) {
      this.previewSprite.stop();
      this.previewSprite.setVisible(false);
      this.previewSprite.clearTint();
      this.previewSprite.setRotation(0);
    }
    this.previewSpriteKey = null;
    this.statusBannerText = undefined;

    switch (this.activeTab) {
      case 'worlds':
        this.buildWorldsTab();
        break;
      case 'characters':
        this.buildCharactersTab();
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

  // ---- WORLDS ----
  private buildWorldsTab(): void {
    const c = this.contentContainer!;
    this.addHeading('SELECT WORLD', '4 distinct atmospheric sectors. Reach the beacon flag to unlock the next.');

    const save = saveManager.current;
    WORLD_CATALOG.forEach((world, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = 356 + col * 568;
      const cy = 296 + row * 196;

      const unlocked = save.unlockedWorlds.includes(world.id);
      const cleared = save.stats.worldsCompleted.includes(world.id);
      const best = save.stats.bestTimesSec[world.id];

      const card = this.add
        .rectangle(cx, cy, 536, 168, PALETTE.deepSteelHex, unlocked ? 0.96 : 0.65)
        .setStrokeStyle(2, Number.parseInt(world.accent.slice(1), 16), unlocked ? 0.95 : 0.35);
      c.add(card);

      // Color swatch preview bar.
      c.add(this.add.rectangle(cx - 260, cy, 10, 152, world.theme.sunHex));
      c.add(this.add.rectangle(cx - 250, cy, 10, 152, world.theme.skyWarm));

      c.add(
        this.add.text(cx - 224, cy - 64, `WORLD 0${world.index}  ·  ${world.difficulty}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: world.accent,
          letterSpacing: 2,
        }),
      );
      c.add(
        this.add.text(cx - 224, cy - 40, world.name, {
          fontFamily: FONT_FAMILY,
          fontSize: '24px',
          fontStyle: 'bold',
          color: PALETTE.textPrimary,
          letterSpacing: 3,
        }),
      );
      c.add(
        this.add.text(cx - 224, cy - 6, world.subtitle, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          color: PALETTE.textSecondary,
          wordWrap: { width: 320 },
        }),
      );

      const statusLine = cleared
        ? `CLEARED  ·  BEST ${best !== undefined ? best.toFixed(2) + 's' : '--'}`
        : unlocked
          ? 'UNLOCKED  ·  NOT CLEARED'
          : 'LOCKED — CLEAR PREVIOUS WORLD';
      c.add(
        this.add.text(cx - 224, cy + 44, statusLine, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: cleared ? '#38d9a9' : unlocked ? '#ffe4b8' : '#a88fa8',
        }),
      );

      if (unlocked) {
        const playBtn = new IndustrialButton(this, {
          x: cx + 178,
          y: cy + 36,
          width: 140,
          height: 44,
          label: 'PLAY',
          accentHex: Number.parseInt(world.accent.slice(1), 16),
          onClick: () => {
            soundFX.click();
            save.profile.lastWorldId = world.id;
            saveManager.save();
            this.scene.start(SceneKeys.PHYSICS_TEST, { worldId: world.id });
          },
        });
        c.add(playBtn);
      }
    });
  }

  // ---- CHARACTERS & CUSTOM SKIN UPLOAD ----
  private buildCharactersTab(): void {
    const c = this.contentContainer!;
    this.addHeading('CHARACTERS & SKINS (22 BUILT-IN + CUSTOM)', 'Pick any of the 20 roster runners, 2 animated cyber suits, or upload your own .json / .png.');

    const save = saveManager.current;
    const activeRoster = saveManager.getActiveRosterSkin();
    const activeSkin = saveManager.getActiveSkin();
    const activeId = activeRoster ? activeRoster.id : activeSkin.id;

    // Filter pills above grid.
    const filters: Array<{ id: 'all' | 'male' | 'female' | 'cyber'; label: string }> = [
      { id: 'all', label: 'ALL 20' },
      { id: 'male', label: 'MALE (10)' },
      { id: 'female', label: 'FEMALE (10)' },
      { id: 'cyber', label: 'ANIMATED (2)' },
    ];
    filters.forEach((flt, idx) => {
      const selected = this.rosterFilter === flt.id;
      const pill = this.add
        .text(84 + idx * 96, 206, flt.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          fontStyle: 'bold',
          color: selected ? '#181126' : PALETTE.textPrimary,
          backgroundColor: selected ? '#ffd166' : '#2d233d',
          padding: { x: 8, y: 5 },
        })
        .setOrigin(0, 0.5)
        .setInteractive({ useHandCursor: true });
      pill.on('pointerup', () => {
        soundFX.click();
        this.rosterFilter = flt.id;
        this.renderActiveTab();
      });
      c.add(pill);
    });

    // LEFT GRID (x=84..490, y=226..590) showing filtered portraits!
    const gridList: Array<{ kind: 'roster'; entry: RosterSkinEntry } | { kind: 'cyber'; id: 'male' | 'female'; name: string; tag: string; accent: number; tex: string }> = [];
    if (this.rosterFilter === 'cyber') {
      gridList.push({ kind: 'cyber', id: 'male', name: 'KAI', tag: 'ANIM CYAN', accent: 0x00e5ff, tex: 'hero-cyber' });
      gridList.push({ kind: 'cyber', id: 'female', name: 'NOVA-X', tag: 'ANIM CORAL', accent: 0xff4d6d, tex: 'hero-cyber-nova' });
    } else {
      const items = this.rosterFilter === 'all'
        ? ROSTER_SKINS
        : ROSTER_SKINS.filter((r) => r.group === this.rosterFilter);
      items.forEach((entry) => gridList.push({ kind: 'roster', entry }));
    }

    const cols = this.rosterFilter === 'all' ? 5 : 5;
    const cellW = 78;
    const cellH = this.rosterFilter === 'all' ? 88 : 112;
    const startX = 84;
    const startY = 230;

    gridList.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const px = startX + col * cellW + 36;
      const py = startY + row * cellH + (cellH - 12) * 0.5;
      const isSelected =
        item.kind === 'roster'
          ? activeId === item.entry.id
          : activeId === BUILTIN_SKINS[item.id].id;
      const accentHex = item.kind === 'roster' ? item.entry.accentHex : item.accent;

      const card = this.add
        .rectangle(px, py, 70, cellH - 12, PALETTE.deepSteelHex, 0.96)
        .setStrokeStyle(isSelected ? 2.5 : 1, isSelected ? 0xffd166 : accentHex, isSelected ? 1 : 0.55)
        .setInteractive({ useHandCursor: true });

      card.on('pointerup', () => {
        soundFX.click();
        if (item.kind === 'roster') {
          saveManager.selectRosterSkin(item.entry.id);
          this.statusMessage = `EQUIPPED ${item.entry.name} — ${item.entry.tag}`;
        } else {
          saveManager.selectBuiltinCharacter(item.id);
          this.statusMessage = `EQUIPPED ${BUILTIN_SKINS[item.id].name}`;
        }
        this.statusIsError = false;
        this.renderActiveTab();
      });
      c.add(card);

      // Portrait thumbnail inside card.
      const texKey = item.kind === 'roster' ? item.entry.textureKey : item.tex;
      if (this.textures.exists(texKey)) {
        const thumbH = this.rosterFilter === 'all' ? 54 : 74;
        const aspect = item.kind === 'roster' ? item.entry.width / item.entry.height : 93 / 234;
        const thumb = this.add.image(px, py + (cellH - 12) * 0.5 - 16, texKey).setOrigin(0.5, 1);
        thumb.setDisplaySize(Math.min(58, thumbH * aspect), thumbH);
        c.add(thumb);
      }

      const label = item.kind === 'roster' ? item.entry.name : item.name;
      c.add(
        this.add.text(px, py + (cellH - 12) * 0.5 - 8, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '9px',
          fontStyle: 'bold',
          color: isSelected ? '#ffd166' : PALETTE.textPrimary,
        }).setOrigin(0.5),
      );
    });

    // Also list uploaded custom skins below grid if any.
    if (save.customSkins.length > 0 && this.rosterFilter !== 'all') {
      const custY = 472;
      c.add(
        this.add.text(startX, custY, `CUSTOM SKINS (${save.customSkins.length}/${SKIN_MAX_CUSTOM_COUNT})`, {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#9bf6ff',
          letterSpacing: 2,
        }),
      );
      save.customSkins.slice(-3).forEach((skin, idx) => {
        const y = custY + 28 + idx * 32;
        const isSel = activeId === skin.id;
        const rowBg = this.add
          .rectangle(startX + 166, y, 332, 26, PALETTE.deepSteelHex, 0.96)
          .setStrokeStyle(1.5, isSel ? PALETTE.thinDeckHex : PALETTE.edgeHex, 1)
          .setInteractive({ useHandCursor: true });
        rowBg.on('pointerup', () => {
          soundFX.click();
          saveManager.selectSkin(skin.id);
          this.statusMessage = `EQUIPPED ${skin.name}`;
          this.statusIsError = false;
          this.renderActiveTab();
        });
        c.add(rowBg);
        c.add(
          this.add.text(startX + 12, y, `${skin.name} [${skin.type === 'spritesheet' ? 'PNG' : 'JSON'}]`, {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            color: isSel ? '#9bf6ff' : PALETTE.textPrimary,
          }).setOrigin(0, 0.5),
        );
        const del = this.add
          .text(startX + 360, y, '✕', {
            fontFamily: FONT_FAMILY,
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#ff4d6d',
            backgroundColor: '#2d233d',
            padding: { x: 6, y: 4 },
          })
          .setOrigin(0.5)
          .setInteractive({ useHandCursor: true });
        del.on('pointerup', () => {
          soundFX.click();
          saveManager.removeCustomSkin(skin.id);
          this.renderActiveTab();
        });
        c.add(del);
      });
    }

    // CENTER COLUMN: Live Animated Skin Preview Stage.
    const stageX = 612;
    const stageBg = this.add
      .rectangle(stageX, 360, 240, 296, PALETTE.deepSteelHex, 0.92)
      .setStrokeStyle(2, activeRoster ? activeRoster.accentHex : PALETTE.concreteTopHex, 0.85);
    c.add(stageBg);
    c.add(this.add.rectangle(stageX, 424, 190, 8, PALETTE.concreteTopHex, 0.9));
    c.add(
      this.add.text(stageX, 232, 'LIVE PREVIEW', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 3,
      }).setOrigin(0.5),
    );
    c.add(
      this.add.text(stageX, 454, saveManager.getActiveSkinDisplayName(), {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
      }).setOrigin(0.5),
    );
    c.add(
      this.add.text(
        stageX,
        482,
        activeRoster
          ? `ROSTER ${activeRoster.group.toUpperCase()} · ${activeRoster.tag}`
          : getBuiltinHeroTextureKey(activeSkin.id)
            ? '24-FRAME ANIMATED ARMOR'
            : activeSkin.type === 'spritesheet'
              ? 'PNG SPRITESHEET (32×32)'
              : `PALETTE JSON · SCARF ${activeSkin.scarfLength}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: PALETTE.textSecondary,
        },
      ).setOrigin(0.5),
    );

    const builtinPreviewKey = !activeRoster ? getBuiltinHeroTextureKey(activeSkin.id) : null;
    if (activeRoster && this.textures.exists(activeRoster.textureKey) && this.previewSprite) {
      this.previewSprite.stop();
      this.previewSpriteKey = activeRoster.textureKey;
      this.previewSprite.setTexture(activeRoster.textureKey);
      this.previewSprite.setPosition(stageX, 420);
      this.previewSprite.setDisplaySize(168 * (activeRoster.width / activeRoster.height), 168);
      this.previewSprite.setVisible(true);
    } else if (builtinPreviewKey && this.textures.exists(builtinPreviewKey) && this.previewSprite) {
      ensureHeroAnimations(this, builtinPreviewKey);
      this.previewSpriteKey = builtinPreviewKey;
      this.previewSprite.setTexture(builtinPreviewKey, 0);
      this.previewSprite.setPosition(stageX, 418);
      this.previewSprite.setDisplaySize(176 * (80 / 92), 176);
      this.previewSprite.setVisible(true);
      this.previewSprite.play(`${builtinPreviewKey}-${this.previewAnim}`, true);

      const previewClips: HeroAnimState[] = ['idle', 'walk', 'run', 'jump', 'fall', 'hurt'];
      previewClips.forEach((clip, i) => {
        const bx = stageX - 84 + (i % 3) * 84;
        const by = 528 + Math.floor(i / 3) * 30;
        const selected = this.previewAnim === clip;
        const pill = this.add
          .text(bx, by, clip.toUpperCase(), {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            fontStyle: 'bold',
            color: selected ? '#181126' : PALETTE.textPrimary,
            backgroundColor: selected ? '#ffd166' : '#2d233d',
            padding: { x: 9, y: 4 },
          })
          .setOrigin(0.5)
          .setInteractive({ useHandCursor: true });
        pill.on('pointerup', () => {
          soundFX.click();
          this.previewAnim = clip;
          this.renderActiveTab();
        });
        c.add(pill);
      });
    } else if (activeSkin.type === 'spritesheet') {
      ensureSpriteSheetTexture(this, activeSkin, (key) => {
        if (this.activeTab !== 'characters' || !this.previewSprite) return;
        this.previewSprite.stop();
        this.previewSpriteKey = key;
        this.previewSprite.setTexture(key, 0);
        this.previewSprite.setPosition(stageX, 420);
        this.previewSprite.setScale(3.2);
        this.previewSprite.setVisible(true);
      });
    }

    // RIGHT COLUMN: Uploader + Templates + Format v1 Spec.
    const rx = 758;
    const uploadBtn = new IndustrialButton(this, {
      x: rx + 210,
      y: 238,
      width: 420,
      height: 48,
      label: 'UPLOAD SKIN (.JSON / .PNG)',
      accentHex: PALETTE.thinDeckHex,
      onClick: () => {
        soundFX.click();
        openSkinFilePicker((res) => {
          if (!res.ok || !res.value) {
            this.statusMessage = res.error ?? 'Skin validation failed.';
            this.statusIsError = true;
            this.statusBannerText?.setText(this.statusMessage).setColor('#ff4d6d');
            return;
          }
          const added = saveManager.addCustomSkin(res.value);
          if (!added.ok) {
            this.statusMessage = added.error ?? 'Could not save skin.';
            this.statusIsError = true;
            this.statusBannerText?.setText(this.statusMessage).setColor('#ff4d6d');
            return;
          }
          soundFX.achievement();
          this.statusMessage = `IMPORTED & EQUIPPED: ${res.value.name}`;
          this.statusIsError = false;
          this.renderActiveTab();
        });
      },
    });
    c.add(uploadBtn);

    c.add(
      new IndustrialButton(this, {
        x: rx + 102,
        y: 294,
        width: 204,
        height: 38,
        label: 'JSON TEMPLATE',
        accentHex: PALETTE.amberHex,
        onClick: () => {
          soundFX.click();
          triggerDownload(`starter${SKIN_FILE_EXTENSION}`, createPaletteSkinTemplateJson(), false);
          this.statusMessage = `DOWNLOADED starter${SKIN_FILE_EXTENSION}`;
          this.statusIsError = false;
          this.statusBannerText?.setText(this.statusMessage).setColor('#38d9a9');
        },
      }),
    );

    c.add(
      new IndustrialButton(this, {
        x: rx + 318,
        y: 294,
        width: 204,
        height: 38,
        label: 'PNG TEMPLATE',
        accentHex: PALETTE.wallGripHex,
        onClick: () => {
          soundFX.click();
          const url = createSpriteSheetTemplateDataUrl();
          if (url) triggerDownload('deadloop-skin-192x32.png', url, true);
          this.statusMessage = 'DOWNLOADED deadloop-skin-192x32.png';
          this.statusIsError = false;
          this.statusBannerText?.setText(this.statusMessage).setColor('#38d9a9');
        },
      }),
    );

    const specBg = this.add
      .rectangle(rx + 210, 444, 420, 232, PALETTE.deepSteelHex, 0.94)
      .setStrokeStyle(1.5, PALETTE.edgeHex, 0.9);
    c.add(specBg);

    const frameLines = SKIN_PNG_FRAME_GUIDE.map((f) => `  [${f.index}] ${f.state.padEnd(10)} ${f.description}`).join('\n');
    const specText = [
      'CUSTOM SKIN FORMAT SPEC  (v1)',
      `• JSON (${SKIN_FILE_EXTENSION}, max ${SKIN_MAX_JSON_BYTES / 1024} KB)`,
      '  format:"deadloop-skin", version:1, type:"palette"',
      '  colors:{outline,hair,hairHighlight,skin,coat,',
      '    coatTrim,coatShade,scarf,scarfAlt,pants,shoes,visor}',
      `• PNG Spritesheet (min ${SKIN_MIN_PNG_WIDTH}×${SKIN_MIN_PNG_HEIGHT}, max ${SKIN_MAX_PNG_BYTES / 1024} KB)`,
      `  ${SKIN_FRAME_SIZE}×${SKIN_FRAME_SIZE} px cells, facing RIGHT, transparent bg:`,
      frameLines,
    ].join('\n');

    c.add(
      this.add.text(rx + 14, 340, specText, {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.textSecondary,
        lineSpacing: 4,
      }),
    );

    this.statusBannerText = this.add.text(
      DISPLAY.WIDTH / 2,
      604,
      this.statusMessage || 'All 20 roster skins + 2 animated cyber suits are unlocked & ready.',
      {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: this.statusIsError ? '#ff4d6d' : this.statusMessage ? '#38d9a9' : PALETTE.textSecondary,
      },
    ).setOrigin(0.5);
    c.add(this.statusBannerText);
  }

  private updateSkinPreview(): void {
    const g = this.previewGraphics;
    if (!g) return;
    g.clear();
    if (this.activeTab !== 'characters') return;

    const activeRoster = saveManager.getActiveRosterSkin();
    if (activeRoster && this.previewSpriteKey && this.previewSprite) {
      const breath = 1 + Math.sin(this.previewTimer * 3.1) * 0.028;
      this.previewSprite.setDisplaySize(168 * (activeRoster.width / activeRoster.height), 168 * breath);
      g.fillStyle(activeRoster.accentHex, 0.2);
      g.fillCircle(612, 336, 58 + Math.sin(this.previewTimer * 2.4) * 5);
      return;
    }

    const skin = saveManager.getActiveSkin();
    const builtinKey = getBuiltinHeroTextureKey(skin.id);
    if (builtinKey && this.previewSpriteKey && this.previewSprite) {
      g.fillStyle(
        this.previewAnim === 'hurt'
          ? 0xff4d6d
          : skin.id === BUILTIN_SKINS.female.id
            ? 0xff4d6d
            : 0x22e8ff,
        0.16,
      );
      g.fillCircle(612, 336, 56 + Math.sin(this.previewTimer * 2.4) * 5);
    } else if (skin.type === 'palette') {
      drawPaletteSkinPreview(g, skin, 612, 418, 2.75, this.previewTimer);
    } else if (this.previewSpriteKey && this.previewSprite) {
      const frame = Math.floor(this.previewTimer * 3) % Math.max(1, skin.frameCount);
      this.previewSprite.setFrame(frame);
    }
  }

  // ---- PROFILE ----
  private buildProfileTab(): void {
    const c = this.contentContainer!;
    this.addHeading('PLAYER PROFILE', 'Stored locally in your browser (ready for CrazyGames Cloud Sync in M10).');

    const save = saveManager.current;
    const activeSkin = saveManager.getActiveSkin();

    c.add(
      this.add.rectangle(DISPLAY.WIDTH / 2, 340, 860, 260, PALETTE.deepSteelHex, 0.94)
        .setStrokeStyle(2, PALETTE.coralHex, 0.8),
    );

    const rows = [
      ['RUNNER NAME', save.profile.displayName],
      ['ACTIVE SKIN', activeSkin.name],
      ['WORLDS CLEARED', `${save.stats.worldsCompleted.length} / 4`],
      ['ACHIEVEMENTS', `${save.achievements.length} / ${ACHIEVEMENTS.length}`],
      ['TOTAL PLAYTIME', `${save.stats.totalPlaytimeSec.toFixed(1)} s`],
      ['CUSTOM SKINS', `${save.customSkins.length} uploaded`],
    ];

    rows.forEach(([k, v], i) => {
      const y = 236 + i * 36;
      c.add(
        this.add.text(260, y, k, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          fontStyle: 'bold',
          color: PALETTE.textMuted,
          letterSpacing: 2,
        }),
      );
      c.add(
        this.add.text(560, y, v, {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          fontStyle: 'bold',
          color: PALETTE.textPrimary,
        }),
      );
    });

    c.add(
      new IndustrialButton(this, {
        x: 490,
        y: 530,
        width: 240,
        height: 46,
        label: 'RENAME RUNNER',
        accentHex: PALETTE.amberHex,
        onClick: () => {
          soundFX.click();
          const next = window.prompt('Enter runner display name (max 18 chars):', save.profile.displayName);
          if (next && next.trim()) {
            save.profile.displayName = next.trim().slice(0, 18).toUpperCase();
            saveManager.save();
            this.renderActiveTab();
          }
        },
      }),
    );

    c.add(
      new IndustrialButton(this, {
        x: 780,
        y: 530,
        width: 240,
        height: 46,
        label: 'RESET PROGRESS',
        accentHex: PALETTE.magentaHex,
        onClick: () => {
          soundFX.click();
          const confirmed = window.confirm('Reset stats, achievements, and world unlocks? (Custom skins & settings are kept.)');
          if (confirmed) {
            saveManager.resetAllProgress();
            this.renderActiveTab();
          }
        },
      }),
    );
  }

  // ---- ACHIEVEMENTS ----
  private buildAchievementsTab(): void {
    const c = this.contentContainer!;
    const unlockedSet = new Set(saveManager.current.achievements);
    this.addHeading('ACHIEVEMENTS', `Unlocked ${unlockedSet.size} of ${ACHIEVEMENTS.length} — earned strictly from real gameplay.`);

    ACHIEVEMENTS.forEach((ach, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 356 + col * 568;
      const y = 248 + row * 94;
      const unlocked = unlockedSet.has(ach.id);

      c.add(
        this.add.rectangle(x, y, 536, 76, PALETTE.deepSteelHex, unlocked ? 0.96 : 0.55)
          .setStrokeStyle(2, unlocked ? Number.parseInt(ach.color.slice(1), 16) : PALETTE.edgeHex, unlocked ? 1 : 0.45),
      );
      c.add(
        this.add.rectangle(x - 244, y, 14, 58, unlocked ? Number.parseInt(ach.color.slice(1), 16) : 0x3f355c),
      );
      c.add(
        this.add.text(x - 216, y - 20, `${unlocked ? '★ ' : '○ '}${ach.title}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '15px',
          fontStyle: 'bold',
          color: unlocked ? ach.color : PALETTE.textMuted,
          letterSpacing: 2,
        }),
      );
      c.add(
        this.add.text(x - 216, y + 8, ach.description, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          color: unlocked ? PALETTE.textPrimary : PALETTE.textMuted,
        }),
      );
      c.add(
        this.add.text(x + 244, y, unlocked ? 'UNLOCKED' : 'LOCKED', {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          fontStyle: 'bold',
          color: unlocked ? '#38d9a9' : PALETTE.textMuted,
        }).setOrigin(1, 0.5),
      );
    });
  }

  // ---- STATISTICS ----
  private buildStatsTab(): void {
    const c = this.contentContainer!;
    this.addHeading('STATISTICS', 'Live counters tracked directly from your runs.');

    const s = saveManager.current.stats;
    const cards = [
      ['TOTAL JUMPS', String(s.totalJumps), '#3a86ff'],
      ['WALL JUMPS', String(s.totalWallJumps), '#ff6b4a'],
      ['CHAMBER RESETS', String(s.totalResets), '#ffbe0b'],
      ['COMPLETIONS', String(s.totalCompletions), '#38d9a9'],
      ['SKINS UPLOADED', String(s.skinsUploaded), '#9bf6ff'],
      ['PLAYTIME', `${s.totalPlaytimeSec.toFixed(1)}s`, '#ff4d6d'],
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

    // Best times strip.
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
        label: 'SOUND EFFECTS (WEB AUDIO)',
        value: st.sfxEnabled,
        onToggle: () => { st.sfxEnabled = !st.sfxEnabled; },
      },
      {
        label: 'DUST & SPARK PARTICLES',
        value: st.particlesEnabled,
        onToggle: () => { st.particlesEnabled = !st.particlesEnabled; },
      },
      {
        label: 'LANDING & CLEAR SCREEN SHAKE',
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
      const y = 238 + idx * 62;
      c.add(
        this.add.rectangle(460, y, 740, 48, PALETTE.deepSteelHex, 0.94)
          .setStrokeStyle(1.5, PALETTE.edgeHex, 0.8),
      );
      c.add(
        this.add.text(114, y, item.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: PALETTE.textPrimary,
          letterSpacing: 1.5,
        }).setOrigin(0, 0.5),
      );
      c.add(
        new IndustrialButton(this, {
          x: 750,
          y,
          width: 120,
          height: 34,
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

    // SFX Volume row.
    const vy = 238 + 4 * 62;
    c.add(
      this.add.rectangle(460, vy, 740, 48, PALETTE.deepSteelHex, 0.94)
        .setStrokeStyle(1.5, PALETTE.edgeHex, 0.8),
    );
    c.add(
      this.add.text(114, vy, `SFX VOLUME: ${Math.round(st.sfxVolume * 100)}%`, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
      }).setOrigin(0, 0.5),
    );
    c.add(
      new IndustrialButton(this, {
        x: 686,
        y: vy,
        width: 56,
        height: 34,
        label: '−',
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
        x: 762,
        y: vy,
        width: 56,
        height: 34,
        label: '+',
        accentHex: PALETTE.amberHex,
        onClick: () => {
          st.sfxVolume = Math.min(1, Number((st.sfxVolume + 0.1).toFixed(1)));
          saveManager.save();
          soundFX.click();
          this.renderActiveTab();
        },
      }),
    );

    // Controls summary card on right.
    c.add(
      this.add.rectangle(1024, 360, 310, 290, PALETTE.deepSteelHex, 0.94)
        .setStrokeStyle(1.5, PALETTE.amberHex, 0.7),
    );
    c.add(
      this.add.text(892, 236, [
        'CONTROLS',
        '',
        'A / D or ← / →  Move',
        'Space / W / ↑   Jump',
        'Hold Wall       Slide',
        'Jump on Wall    Kick',
        'R               Reset',
        'F3              Debug',
        'Esc / P         Pause',
        '',
        'CUSTOM SKINS',
        'Supports .json palettes',
        'and 192×32 .png sheets',
      ].join('\n'), {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: PALETTE.textSecondary,
        lineSpacing: 6,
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
      ['CUSTOM SKIN SYSTEM', 'DEADLOOP Skin Format v1 (JSON Palette & 32×32 PNG Sheet)'],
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
    this.contentContainer = undefined;
    this.previewGraphics = undefined;
    this.previewSprite = undefined;
    this.statusBannerText = undefined;
  }
}
