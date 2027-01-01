import Phaser from 'phaser';
import { DISPLAY } from '../core/GameConfig';
import { getWorldGrading } from '../core/WorldPalette';
import { computeLayerTransform } from './CinematicCamera';

interface ParticleMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  gold: boolean;
}

interface BurstSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: number;
  size: number;
}

export interface EnvironmentFxState {
  alarmAlpha: number;
  bulkheadProgress: number;
  girderProgress: number;
  /** 0 before impact, smoothly reaches 1 after girder hits deck; persists into Aftermath! */
  damageProgress: number;
  /** 1 right at impact, decays smoothly to 0 as dust settles in Aftermath. */
  dustSettleAlpha: number;
  /** Subtle tremor intensity while girder loosens during alarm quake before falling. */
  preFallTremor: number;
  echoRiseProgress: number;
  echoWorldX: number;
  convergenceProgress: number;
  eruptionProgress: number;
  orbTransferProgress: number;
  impactFired: boolean;
  /** Optional VEX / RIVEN / KAIRO route extensions (0/undefined for NYX). */
  leverPullProgress?: number;
  cableSnapProgress?: number;
  forgeBeamProgress?: number;
  forgeBarrierProgress?: number;
  cassetteTransferProgress?: number;
  tapeWaveProgress?: number;
  shardFeedProgress?: number;
  memorySplitAlpha?: number;
  capacitorSurgeAlpha?: number;
  logTransferProgress?: number;
  chalkProgress?: number;
  splitBlastAlpha?: number;
  /** Optional ATLAS (WHITE NOISE) bespoke FX extensions (0/undefined for all other cinematics). */
  cryoAlarmAlpha?: number;
  lowGravTrailProgress?: number;
  lowGravWorldX?: number;
  lowGravWorldY?: number;
  triageHoldAlpha?: number;
  triageTearProgress?: number;
  triageWorldX?: number;
  triageWorldY?: number;
  /** Optional KIRA (ROSE PROTOCOL) bespoke FX extensions (0/undefined for all other cinematics). */
  roseSunlightAlpha?: number;
  lullabyRingsProgress?: number;
  lullabyOriginX?: number;
  lullabyOriginY?: number;
  gravitySlamProgress?: number;
  gravitySlamX?: number;
  starfieldPhotoProgress?: number;
  starfieldFromX?: number;
  starfieldToX?: number;
  starfieldY?: number;
  /** Optional NOVA (PHASE DRIFTER) bespoke FX extensions (0/undefined for all other cinematics). */
  phaseBarrierProgress?: number;
  phaseBarrierX?: number;
  phaseBarrierDesync?: number;
  memoryOrbSlipProgress?: number;
  memoryOrbFromX?: number;
  memoryOrbToX?: number;
  memoryOrbY?: number;
}

/**
 * Builds rich, multi-layered parallax biome environments using real DEADLOOP
 * world artwork, grounded architecture, real obstacle prop sprites, volumetric
 * lighting, smoke plumes, spark showers, debris clouds, and ambient particles.
 */
export class CinematicEnvironment {
  private readonly scene: Phaser.Scene;
  private readonly bgLayer: Phaser.GameObjects.Container;
  private readonly midLayer: Phaser.GameObjects.Container;
  private readonly propLayer: Phaser.GameObjects.Container;
  private readonly fgLayer: Phaser.GameObjects.Container;
  private readonly worldFxGfx: Phaser.GameObjects.Graphics;
  private readonly screenFxGfx: Phaser.GameObjects.Graphics;
  private readonly motes: ParticleMote[] = [];
  private readonly sparks: BurstSpark[] = [];

  private activeWorldKey = '';
  private orbitalA?: Phaser.GameObjects.Image;
  private orbitalB?: Phaser.GameObjects.Image;
  private floatRockA?: Phaser.GameObjects.Image;
  private floatRockB?: Phaser.GameObjects.Image;
  private bulkheadDoor?: Phaser.GameObjects.Image;
  private capsulePulse?: Phaser.GameObjects.Graphics;
  private towerBeacon?: Phaser.GameObjects.Arc;
  private girderProp?: Phaser.GameObjects.Graphics;
  private damageLayer?: Phaser.GameObjects.Container;
  private impactDustGfx?: Phaser.GameObjects.Graphics;
  private foundryLever?: Phaser.GameObjects.Container;
  private relayCableGfx?: Phaser.GameObjects.Graphics;
  private splitBlastGfx?: Phaser.GameObjects.Graphics;
  private forgeBeamGfx?: Phaser.GameObjects.Graphics;
  private forgeBarrierGfx?: Phaser.GameObjects.Graphics;
  private forgeSawProp?: Phaser.GameObjects.Image;
  private tapeReelL?: Phaser.GameObjects.Graphics;
  private tapeReelR?: Phaser.GameObjects.Graphics;
  private memorySplitGfx?: Phaser.GameObjects.Graphics;
  private capacitorSurgeGfx?: Phaser.GameObjects.Graphics;
  private activeMode: 'tower' | 'foundry' | 'furnace' | 'archive' | 'silo' | 'capacitor' | 'ironwomb' | 'core' = 'tower';
  private impactDustFired = false;
  private cableSparkFired = false;
  private barrierSparkFired = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.bgLayer = scene.add.container(0, 0).setDepth(0);
    this.midLayer = scene.add.container(0, 0).setDepth(2);
    this.propLayer = scene.add.container(0, 0).setDepth(4);
    this.worldFxGfx = scene.add.graphics().setDepth(10);
    this.fgLayer = scene.add.container(0, 0).setDepth(14);
    this.screenFxGfx = scene.add.graphics().setDepth(15);

    for (let i = 0; i < 56; i += 1) {
      this.motes.push({
        x: Math.random() * (DISPLAY.WIDTH + 220) - 110,
        y: Math.random() * DISPLAY.HEIGHT,
        r: 1.4 + Math.random() * 2.8,
        vx: -14 - Math.random() * 44,
        vy: -12 - Math.random() * 28,
        alpha: 0.22 + Math.random() * 0.55,
        gold: Math.random() > 0.42,
      });
    }
  }

  /**
   * Rebuilds layered parallax geometry ONLY when switching worlds (e.g. Ashfall -> Zero-Pulse).
   * Keeping Shots 1–5 on the same `'world-01:tower'` key ensures zero background swaps or resets.
   */
  setWorld(
    worldId: string,
    _shotId: string,
    environmentSetId?: 'tower' | 'foundry' | 'furnace' | 'archive' | 'silo' | 'capacitor' | 'ironwomb' | 'core',
  ): void {
    const mode = environmentSetId ?? (worldId === 'world-04' ? 'core' : 'tower');
    const key = `${worldId}:${mode}`;
    if (this.activeWorldKey === key) return;
    this.activeWorldKey = key;
    this.activeMode = mode;
    this.impactDustFired = false;
    this.cableSparkFired = false;
    this.barrierSparkFired = false;
    this.sparks.length = 0;

    this.bgLayer.removeAll(true);
    this.midLayer.removeAll(true);
    this.propLayer.removeAll(true);
    this.fgLayer.removeAll(true);
    this.orbitalA = undefined;
    this.orbitalB = undefined;
    this.floatRockA = undefined;
    this.floatRockB = undefined;
    this.bulkheadDoor = undefined;
    this.capsulePulse = undefined;
    this.towerBeacon = undefined;
    this.girderProp = undefined;
    this.damageLayer = undefined;
    this.impactDustGfx = undefined;
    this.foundryLever = undefined;
    this.relayCableGfx = undefined;
    this.splitBlastGfx = undefined;
    this.forgeBeamGfx = undefined;
    this.forgeBarrierGfx = undefined;
    this.forgeSawProp = undefined;
    this.tapeReelL = undefined;
    this.tapeReelR = undefined;
    this.memorySplitGfx = undefined;
    this.capacitorSurgeGfx = undefined;

    const grading = getWorldGrading(worldId);
    const bgKey = `bg-${worldId}`;

    // Layer 0: Oversized real world artwork (smooth LINEAR filter).
    if (this.scene.textures.exists(bgKey)) {
      this.scene.textures.get(bgKey).setFilter(Phaser.Textures.FilterMode.LINEAR);
      const bg = this.scene.add.image(DISPLAY.WIDTH * 0.5, DISPLAY.HEIGHT * 0.5, bgKey);
      const cover = Math.max((DISPLAY.WIDTH + 380) / bg.width, (DISPLAY.HEIGHT + 240) / bg.height);
      bg.setScale(cover);
      this.bgLayer.add(bg);
    }

    this.bgLayer.add(
      this.scene.add.rectangle(
        DISPLAY.WIDTH * 0.5,
        DISPLAY.HEIGHT * 0.5,
        DISPLAY.WIDTH + 800,
        DISPLAY.HEIGHT + 500,
        grading.scrimHex,
        Math.min(0.42, grading.scrimAlpha + 0.14),
      ),
    );

    if (mode === 'core') {
      this.buildZeroPulseCore();
    } else if (mode === 'foundry') {
      this.buildAshfallFoundry(grading);
    } else if (mode === 'furnace') {
      this.buildAshfallFurnace(grading);
    } else if (mode === 'archive') {
      this.buildIronwombArchiveVault(grading);
    } else if (mode === 'silo') {
      this.buildIronwombSiloSeven(grading);
    } else if (mode === 'capacitor') {
      this.buildGlitchboneCapacitorGrid(grading);
    } else if (mode === 'ironwomb') {
      this.buildIronwombOverrideLab(grading);
    } else {
      this.buildAshfallRelayTower(grading);
    }
  }

  private buildAshfallRelayTower(grading: ReturnType<typeof getWorldGrading>): void {
    // Layer 1: Detailed industrial ruined skyline + volumetric haze.
    const mg = this.scene.add.graphics();
    mg.fillStyle(0x160f1d, 0.78);
    const towers = [
      [-60, 290, 120, 320],
      [90, 240, 88, 360],
      [210, 320, 134, 280],
      [390, 275, 92, 325],
      [530, 340, 118, 260],
      [785, 295, 112, 305],
      [955, 210, 96, 390],
      [1095, 255, 148, 345],
      [1240, 300, 120, 300],
    ];
    for (const [x, y, w, h] of towers) {
      mg.fillRect(x, y, w, h);
      mg.fillStyle(0xf58835, 0.16);
      for (let wy = y + 26; wy < y + h - 70; wy += 34) {
        mg.fillRect(x + 12, wy, 10, 6);
        mg.fillRect(x + w - 24, wy + 12, 10, 6);
      }
      mg.fillStyle(0x160f1d, 0.78);
    }

    // Tall Relay Antenna Mast (center-right landmark).
    mg.fillStyle(0x211a2b, 0.98);
    mg.fillRect(928, 72, 18, 480);
    mg.fillRect(900, 118, 74, 10);
    mg.fillRect(910, 174, 54, 8);
    mg.fillRect(918, 224, 38, 7);
    mg.lineStyle(2, 0x00e5ff, 0.4);
    mg.strokeRect(928, 72, 18, 480);

    // Volumetric amber & cyan light cones sweeping the deck.
    mg.fillStyle(0xffbe55, 0.065);
    mg.beginPath();
    mg.moveTo(918, 76);
    mg.lineTo(962, 76);
    mg.lineTo(660, 560);
    mg.lineTo(310, 560);
    mg.closePath();
    mg.fillPath();
    mg.fillStyle(0x00e5ff, 0.045);
    mg.beginPath();
    mg.moveTo(816, 294);
    mg.lineTo(932, 294);
    mg.lineTo(980, 548);
    mg.lineTo(740, 548);
    mg.closePath();
    mg.fillPath();
    this.midLayer.add(mg);

    this.towerBeacon = this.scene.add.circle(937, 72, 10, 0x00e5ff, 0.95);
    this.midLayer.add(this.towerBeacon);

    // Layer 2: Grounded concrete/steel deck, ceiling bulkhead housing, catwalks & real props.
    const deck = this.scene.add.graphics();
    deck.fillStyle(grading.solidFillHex, 1);
    deck.fillRect(-260, 540, DISPLAY.WIDTH + 520, 260);
    deck.fillStyle(grading.solidInnerHex, 0.96);
    deck.fillRect(-260, 548, DISPLAY.WIDTH + 520, 190);
    deck.fillStyle(grading.solidTopRimHex, 1);
    deck.fillRect(-260, 540, DISPLAY.WIDTH + 520, 5);
    deck.fillStyle(0xf58835, 0.48);
    for (let sx = -180; sx < DISPLAY.WIDTH + 220; sx += 72) {
      deck.fillRect(sx, 556, 30, 8);
    }

    // Solid overhead industrial bulkhead housing (grounds door & falling girder to ceiling!).
    deck.fillStyle(0x1b1424, 1);
    deck.fillRect(740, -120, 270, 414);
    deck.lineStyle(2, 0x4b3b5a, 0.95);
    deck.strokeRect(740, -120, 270, 414);
    // Hazard chevron stripe right above the bulkhead track.
    deck.fillStyle(0xf58835, 0.85);
    for (let cx = 746; cx < 996; cx += 24) {
      deck.fillRect(cx, 278, 12, 10);
    }
    // Vertical steel door guide rails.
    deck.fillStyle(0x2f253d, 1);
    deck.fillRect(756, 294, 8, 246);
    deck.fillRect(792, 294, 8, 246);
    this.propLayer.add(deck);

    // Upper left catwalk for Nyx's parabolic entrance jump!
    if (this.scene.textures.exists('obs-world-01-thin-beam')) {
      this.propLayer.add(this.scene.add.image(200, 412, 'obs-world-01-thin-beam').setDisplaySize(320, 26));
      this.propLayer.add(this.scene.add.image(468, 468, 'obs-world-01-thin-beam').setDisplaySize(136, 22));
    }

    // Support pillars anchoring the catwalks solidly down to the deck (zero floating!).
    const pillars = this.scene.add.graphics();
    pillars.fillStyle(0x251c2d, 1);
    pillars.fillRect(72, 418, 14, 122);
    pillars.fillRect(320, 418, 14, 122);
    pillars.fillRect(462, 474, 12, 66);
    pillars.lineStyle(1, 0x5c4a6b, 0.7);
    pillars.strokeRect(72, 418, 14, 122);
    pillars.strokeRect(320, 418, 14, 122);
    pillars.strokeRect(462, 474, 12, 66);
    this.propLayer.add(pillars);

    // Glowing cyan Reset Capsule Chamber (focal story object!).
    const capFrame = this.scene.add.graphics();
    capFrame.fillStyle(0x0c1b29, 0.86);
    capFrame.fillRoundedRect(810, 308, 132, 232, 16);
    capFrame.lineStyle(3, 0x00e5ff, 0.9);
    capFrame.strokeRoundedRect(810, 308, 132, 232, 16);
    capFrame.fillStyle(0x161224, 1);
    capFrame.fillRect(796, 294, 160, 18);
    capFrame.fillRect(796, 528, 160, 14);
    this.propLayer.add(capFrame);

    this.capsulePulse = this.scene.add.graphics();
    this.propLayer.add(this.capsulePulse);

    // Console + real lever sprite near center (Nova stands clearly beside it at x=678).
    if (this.scene.textures.exists('obs-world-01-lever')) {
      this.propLayer.add(this.scene.add.image(642, 514, 'obs-world-01-lever').setDisplaySize(48, 52));
    }
    const consoleG = this.scene.add.graphics();
    consoleG.fillStyle(0x221b30, 1);
    consoleG.fillRect(686, 480, 52, 60);
    consoleG.lineStyle(1.5, 0x00e5ff, 0.85);
    consoleG.strokeRect(686, 480, 52, 60);
    consoleG.fillStyle(0x00e5ff, 0.82);
    consoleG.fillRect(694, 490, 36, 18);
    consoleG.fillStyle(0xffd166, 0.8);
    consoleG.fillRect(696, 516, 10, 4);
    consoleG.fillRect(712, 516, 16, 4);
    this.propLayer.add(consoleG);

    // Real movable Bulkhead Door sprite (slides solidly inside the steel guide rails!).
    if (this.scene.textures.exists('obs-world-01-door')) {
      this.bulkheadDoor = this.scene.add
        .image(778, 188, 'obs-world-01-door')
        .setDisplaySize(36, 234)
        .setOrigin(0.5, 0.5);
      this.propLayer.add(this.bulkheadDoor);
    }

    // Overhead steel girder prop (160px wide, cleanly inside the Reset Capsule bay x=796..956 so it never clips bulkhead door x=778!).
    this.girderProp = this.scene.add.graphics();
    this.girderProp.fillStyle(0x3a2d36, 1);
    this.girderProp.fillRect(-78, -16, 156, 32);
    this.girderProp.fillStyle(0x241a24, 1);
    this.girderProp.fillRect(-72, -7, 144, 14);
    this.girderProp.lineStyle(2, 0xf58835, 0.9);
    this.girderProp.strokeRect(-78, -16, 156, 32);
    // Corner rivets connecting beam visually to overhead housing.
    this.girderProp.fillStyle(0xc0cad8, 0.8);
    this.girderProp.fillRect(-68, -12, 4, 4);
    this.girderProp.fillRect(64, -12, 4, 4);
    this.girderProp.setPosition(876, 288).setVisible(true);
    this.propLayer.add(this.girderProp);

    // Progressive environmental damage overlay (starts alpha=0; fades in ONLY upon girder impact inside this SAME set!).
    this.damageLayer = this.scene.add.container(0, 0).setAlpha(0);
    const cracks = this.scene.add.graphics();
    cracks.lineStyle(2, 0x9bf6ff, 0.85);
    // Shatter cracks across Reset Capsule glass right where girder strikes
    cracks.beginPath();
    cracks.moveTo(876, 468);
    cracks.lineTo(834, 412);
    cracks.lineTo(816, 376);
    cracks.moveTo(876, 468);
    cracks.lineTo(908, 424);
    cracks.lineTo(936, 392);
    cracks.moveTo(876, 468);
    cracks.lineTo(844, 520);
    cracks.moveTo(876, 468);
    cracks.lineTo(914, 514);
    cracks.strokePath();
    // Scorch marks on concrete deck around impact zone
    cracks.fillStyle(0x110b16, 0.72);
    cracks.fillEllipse(876, 540, 146, 18);
    this.damageLayer.add(cracks);

    // Real scattered concrete rubble chunks right around the fallen girder & capsule base.
    if (this.scene.textures.exists('obs-world-01-boulder')) {
      this.damageLayer.add(this.scene.add.image(818, 532, 'obs-world-01-boulder').setDisplaySize(54, 38));
      this.damageLayer.add(this.scene.add.image(968, 530, 'obs-world-01-boulder').setDisplaySize(66, 46));
      this.damageLayer.add(this.scene.add.image(1024, 534, 'obs-world-01-boulder').setDisplaySize(44, 30));
    }

    // Glowing cracked cyan Relay Shard resting on the deck between NYX (874) and KIRA (952)!
    const shard = this.scene.add.graphics();
    shard.fillStyle(0x00e5ff, 0.18);
    shard.fillCircle(916, 534, 22);
    shard.fillStyle(0x9bf6ff, 0.95);
    shard.beginPath();
    shard.moveTo(916, 520);
    shard.lineTo(924, 534);
    shard.lineTo(916, 541);
    shard.lineTo(908, 534);
    shard.closePath();
    shard.fillPath();
    this.damageLayer.add(shard);
    this.propLayer.add(this.damageLayer);

    // Settling impact dust cloud graphics (fades gradually across Aftermath).
    this.impactDustGfx = this.scene.add.graphics();
    this.propLayer.add(this.impactDustGfx);

    // Furnace vent prop on far left for environmental escalation.
    if (this.scene.textures.exists('obs-world-01-furnace-vent')) {
      this.propLayer.add(this.scene.add.image(118, 514, 'obs-world-01-furnace-vent').setDisplaySize(64, 56));
    }

    // Layer 3: Foreground parallax framing steel & hanging cables.
    const fg = this.scene.add.graphics();
    fg.fillStyle(0x0a070f, 0.88);
    fg.fillRect(-160, -60, 128, DISPLAY.HEIGHT + 160);
    fg.fillRect(DISPLAY.WIDTH + 32, -60, 128, DISPLAY.HEIGHT + 160);
    fg.lineStyle(3.5, 0x0a070f, 0.85);
    fg.beginPath();
    fg.moveTo(110, -20);
    fg.lineTo(180, 160);
    fg.lineTo(295, -20);
    fg.strokePath();
    this.fgLayer.add(fg);
  }

  private buildAshfallFoundry(grading: ReturnType<typeof getWorldGrading>): void {
    // Layer 1: Vertical industrial foundry shafts & warm/cool lighting depth.
    const mg = this.scene.add.graphics();
    mg.fillStyle(0x160f1d, 0.78);
    const shafts = [
      [-60, 120, 110, 480],
      [90, 80, 56, 520],
      [340, 110, 62, 490],
      [930, 90, 68, 510],
      [1120, 140, 130, 460],
    ];
    for (const [x, y, w, h] of shafts) {
      mg.fillRect(x, y, w, h);
      mg.fillStyle(0x3a86ff, 0.08);
      mg.fillRect(x + w - 8, y, 4, h);
      mg.fillStyle(0x160f1d, 0.78);
    }
    // Cool blueprint light cone left, warm furnace haze right.
    mg.fillStyle(0x3a86ff, 0.06);
    mg.beginPath();
    mg.moveTo(145, 360);
    mg.lineTo(275, 360);
    mg.lineTo(360, 540);
    mg.lineTo(120, 540);
    mg.closePath();
    mg.fillPath();
    mg.fillStyle(0xf58835, 0.055);
    mg.beginPath();
    mg.moveTo(960, 140);
    mg.lineTo(1160, 140);
    mg.lineTo(1180, 540);
    mg.lineTo(860, 540);
    mg.closePath();
    mg.fillPath();
    this.midLayer.add(mg);

    // Layer 2: Solid Foundry deck (y=540), blueprint drafting wall, bulkhead zero, lever & relay cable.
    const deck = this.scene.add.graphics();
    deck.fillStyle(grading.solidFillHex, 1);
    deck.fillRect(-260, 540, DISPLAY.WIDTH + 520, 260);
    deck.fillStyle(grading.solidInnerHex, 0.96);
    deck.fillRect(-260, 548, DISPLAY.WIDTH + 520, 190);
    deck.fillStyle(grading.solidTopRimHex, 1);
    deck.fillRect(-260, 540, DISPLAY.WIDTH + 520, 5);
    deck.fillStyle(0x3a86ff, 0.36);
    for (let sx = -180; sx < DISPLAY.WIDTH + 220; sx += 72) {
      deck.fillRect(sx, 556, 30, 8);
    }

    // Left Blueprint Drafting Wall (VEX inspects & chalks here in Shot 1).
    deck.fillStyle(0x0d1b33, 0.96);
    deck.fillRect(136, 354, 146, 166);
    deck.lineStyle(2.5, 0x3a86ff, 0.9);
    deck.strokeRect(136, 354, 146, 166);
    deck.lineStyle(1, 0x9bf6ff, 0.32);
    for (let gx = 156; gx < 276; gx += 22) {
      deck.lineBetween(gx, 364, gx, 510);
    }
    for (let gy = 376; gy < 510; gy += 22) {
      deck.lineBetween(146, gy, 272, gy);
    }
    // Blueprint shaft diagram lines.
    deck.lineStyle(2, 0x9bf6ff, 0.85);
    deck.strokeRect(178, 384, 62, 108);
    deck.lineBetween(156, 438, 262, 438);
    deck.lineBetween(178, 492, 240, 384);
    // Support feet anchoring board solidly to deck.
    deck.fillStyle(0x2a2136, 1);
    deck.fillRect(148, 520, 12, 20);
    deck.fillRect(258, 520, 12, 20);

    // Overhead steel Bulkhead Zero housing (centered at x=655).
    deck.fillStyle(0x1b1424, 1);
    deck.fillRect(584, -120, 142, 414);
    deck.lineStyle(2, 0x4b3b5a, 0.95);
    deck.strokeRect(584, -120, 142, 414);
    deck.fillStyle(0xf58835, 0.9);
    for (let cx = 592; cx < 718; cx += 24) {
      deck.fillRect(cx, 278, 12, 10);
    }
    // Vertical steel guide rails (x=633 & x=677 -> door sits squarely at x=655).
    deck.fillStyle(0x2f253d, 1);
    deck.fillRect(631, 294, 8, 246);
    deck.fillRect(671, 294, 8, 246);
    // Overhead beam connecting right shaft & relay cable anchor.
    deck.fillStyle(0x241c30, 1);
    deck.fillRect(726, 268, 340, 26);
    deck.lineStyle(1.5, 0x5c4a6b, 0.8);
    deck.strokeRect(726, 268, 340, 26);
    this.propLayer.add(deck);

    // Grounded Lever Pedestal Console at x=518 (handle meets VEX's outstretched hand!).
    const ped = this.scene.add.graphics();
    ped.fillStyle(0x221b30, 1);
    ped.fillRect(498, 506, 40, 34);
    ped.lineStyle(1.5, 0x3a86ff, 0.9);
    ped.strokeRect(498, 506, 40, 34);
    ped.fillStyle(0x3a86ff, 0.78);
    ped.fillRect(506, 514, 24, 8);
    this.propLayer.add(ped);

    // Pivoting Override Lever arm anchored cleanly at (518, 508)!
    this.foundryLever = this.scene.add.container(518, 508);
    const arm = this.scene.add.graphics();
    arm.fillStyle(0xc0cad8, 1);
    arm.fillRect(-3.5, -50, 7, 50);
    arm.fillStyle(0xff4d6d, 1);
    arm.fillCircle(0, -52, 8);
    arm.lineStyle(2, 0x120d17, 1);
    arm.strokeCircle(0, -52, 8);
    this.foundryLever.add(arm);
    this.foundryLever.setRotation(-0.62); // Starts tilted UP/LEFT (-35 deg)
    this.propLayer.add(this.foundryLever);

    // Movable Bulkhead Zero blast door (slides cleanly inside rails x=639..671).
    if (this.scene.textures.exists('obs-world-01-door')) {
      this.bulkheadDoor = this.scene.add
        .image(655, 188, 'obs-world-01-door')
        .setDisplaySize(38, 244)
        .setOrigin(0.5, 0.5);
      this.propLayer.add(this.bulkheadDoor);
    }

    // Furnace vent far right (x=1040).
    if (this.scene.textures.exists('obs-world-01-furnace-vent')) {
      this.propLayer.add(
        this.scene.add.image(1040, 514, 'obs-world-01-furnace-vent').setDisplaySize(68, 60),
      );
    }

    // Overhead Relay Cable (drawn dynamically in update: intact -> snapped dangling!).
    this.relayCableGfx = this.scene.add.graphics();
    this.propLayer.add(this.relayCableGfx);

    // Split cool-blue / molten-orange blast wash across sealed Bulkhead Zero.
    this.splitBlastGfx = this.scene.add.graphics();
    this.propLayer.add(this.splitBlastGfx);

    // Settling impact dust cloud right at Bulkhead Zero threshold.
    this.impactDustGfx = this.scene.add.graphics();
    this.propLayer.add(this.impactDustGfx);

    // Foreground parallax framing girders.
    const fg = this.scene.add.graphics();
    fg.fillStyle(0x0a070f, 0.88);
    fg.fillRect(-160, -60, 118, DISPLAY.HEIGHT + 160);
    fg.fillRect(DISPLAY.WIDTH + 42, -60, 118, DISPLAY.HEIGHT + 160);
    this.fgLayer.add(fg);
  }

  private buildAshfallFurnace(grading: ReturnType<typeof getWorldGrading>): void {
    // Layer 1: Deep crimson furnace stacks, industrial catwalk trusses & warm molten glow.
    const mg = this.scene.add.graphics();
    mg.fillStyle(0x1b0b14, 0.84);
    const stacks = [
      [-60, 120, 124, 480],
      [110, 90, 74, 510],
      [250, 150, 92, 450],
      [560, 110, 68, 490],
      [810, 100, 78, 500],
      [965, 80, 110, 520],
      [1135, 130, 140, 470],
    ];
    for (const [x, y, w, h] of stacks) {
      mg.fillRect(x, y, w, h);
      mg.fillStyle(0xff4d6d, 0.12);
      mg.fillRect(x + w - 10, y, 5, h);
      mg.fillStyle(0xf58835, 0.14);
      for (let gy = y + 36; gy < y + h - 90; gy += 48) {
        mg.fillRect(x + 14, gy, w - 30, 5);
      }
      mg.fillStyle(0x1b0b14, 0.84);
    }

    // Subtle slow-turning industrial exhaust saw wheel deep in background for life.
    if (this.scene.textures.exists('obs-world-01-ashfall-saw')) {
      this.forgeSawProp = this.scene.add
        .image(726, 206, 'obs-world-01-ashfall-saw')
        .setDisplaySize(132, 132)
        .setAlpha(0.28);
      this.midLayer.add(this.forgeSawProp);
    }

    // Volumetric molten furnace haze sweeping upward between stacks.
    mg.fillStyle(0xff4d6d, 0.065);
    mg.beginPath();
    mg.moveTo(580, 540);
    mg.lineTo(880, 540);
    mg.lineTo(960, 140);
    mg.lineTo(500, 140);
    mg.closePath();
    mg.fillPath();
    mg.fillStyle(0xf58835, 0.06);
    mg.beginPath();
    mg.moveTo(100, 540);
    mg.lineTo(360, 540);
    mg.lineTo(420, 180);
    mg.lineTo(60, 180);
    mg.closePath();
    mg.fillPath();
    this.midLayer.add(mg);

    // Layer 2: Solid Furnace Core deck (y=540), upper left gantry, overhead relay girder & Forge turret.
    const deck = this.scene.add.graphics();
    deck.fillStyle(grading.solidFillHex, 1);
    deck.fillRect(-260, 540, DISPLAY.WIDTH + 520, 260);
    deck.fillStyle(grading.solidInnerHex, 0.96);
    deck.fillRect(-260, 548, DISPLAY.WIDTH + 520, 190);
    deck.fillStyle(0xff4d6d, 0.9);
    deck.fillRect(-260, 540, DISPLAY.WIDTH + 520, 5);
    deck.fillStyle(0xf58835, 0.45);
    for (let sx = -180; sx < DISPLAY.WIDTH + 220; sx += 72) {
      deck.fillRect(sx, 556, 30, 8);
    }

    // Upper left steel gantry catwalk (RIVEN sprints & drops onto deck!).
    if (this.scene.textures.exists('obs-world-01-thin-beam')) {
      this.propLayer.add(this.scene.add.image(204, 412, 'obs-world-01-thin-beam').setDisplaySize(320, 26));
    }
    // Solid support pillars anchoring upper gantry to deck.
    deck.fillStyle(0x25141e, 1);
    deck.fillRect(74, 418, 14, 122);
    deck.fillRect(326, 418, 14, 122);
    deck.lineStyle(1, 0x70374c, 0.72);
    deck.strokeRect(74, 418, 14, 122);
    deck.strokeRect(326, 418, 14, 122);

    // Grounded industrial lava pipes flanking the relay zone.
    if (this.scene.textures.exists('obs-world-01-lava-pipe')) {
      this.propLayer.add(this.scene.add.image(210, 504, 'obs-world-01-lava-pipe').setDisplaySize(54, 76).setAlpha(0.76));
      this.propLayer.add(this.scene.add.image(930, 496, 'obs-world-01-lava-pipe').setDisplaySize(58, 92).setAlpha(0.8));
    }
    if (this.scene.textures.exists('obs-world-01-furnace-vent')) {
      this.propLayer.add(this.scene.add.image(112, 514, 'obs-world-01-furnace-vent').setDisplaySize(66, 58));
      this.propLayer.add(this.scene.add.image(856, 514, 'obs-world-01-furnace-vent').setDisplaySize(62, 54));
    }

    // Overhead steel relay truss beam spanning x=505..875, y=268..294 (grounds the red telemetry cable!).
    deck.fillStyle(0x22121b, 1);
    deck.fillRect(505, 268, 370, 26);
    deck.fillRect(540, -80, 26, 348);
    deck.fillRect(816, -80, 26, 348);
    deck.lineStyle(2, 0x80354b, 0.9);
    deck.strokeRect(505, 268, 370, 26);
    deck.fillStyle(0xf58835, 0.85);
    for (let cx = 514; cx < 866; cx += 24) {
      deck.fillRect(cx, 276, 12, 8);
    }

    // Right Forge beam emitter turret housing (grounded solidly onto right tower bulkhead).
    deck.fillStyle(0x1f1119, 1);
    deck.fillRect(1018, 220, 146, 320);
    deck.lineStyle(2, 0xff4d6d, 0.88);
    deck.strokeRect(1018, 220, 146, 320);
    // Emitter barrel aiming left straight toward RIVEN's leap/landing lane (y=446).
    deck.fillStyle(0x3a1c28, 1);
    deck.fillRect(968, 428, 56, 36);
    deck.lineStyle(2, 0xff4d6d, 0.95);
    deck.strokeRect(968, 428, 56, 36);
    deck.fillStyle(0xffe377, 0.85);
    deck.fillRect(968, 438, 12, 16);

    // Lock terminal pedestal near left-center (x=508 — RIVEN inspects it in Shot 1!).
    deck.fillStyle(0x22131f, 1);
    deck.fillRect(488, 488, 40, 52);
    deck.lineStyle(1.5, 0xff4d6d, 0.9);
    deck.strokeRect(488, 488, 40, 52);
    deck.fillStyle(0xffe377, 0.8);
    deck.fillRect(496, 498, 24, 10);
    this.propLayer.add(deck);

    // Overhead Red Telemetry Relay Cable (intact -> snapped dangling halves persist Shots 3–5!).
    this.relayCableGfx = this.scene.add.graphics();
    this.propLayer.add(this.relayCableGfx);

    // Progressive persistent scorch & sparks overlay after Forge beam clips RIVEN at x=672!
    this.damageLayer = this.scene.add.container(0, 0).setAlpha(0);
    const scorch = this.scene.add.graphics();
    scorch.fillStyle(0x0c050a, 0.78);
    scorch.fillEllipse(672, 540, 168, 20);
    scorch.fillStyle(0xff4d6d, 0.24);
    scorch.fillEllipse(672, 540, 96, 10);
    this.damageLayer.add(scorch);
    this.propLayer.add(this.damageLayer);

    // Dynamic Forge laser beam FX layer.
    this.forgeBeamGfx = this.scene.add.graphics();
    this.propLayer.add(this.forgeBeamGfx);

    // Settling impact dust cloud centered near RIVEN's landing/impact spot (x=672).
    this.impactDustGfx = this.scene.add.graphics();
    this.propLayer.add(this.impactDustGfx);

    // Foreground parallax framing steel girders.
    const fg = this.scene.add.graphics();
    fg.fillStyle(0x0a0509, 0.88);
    fg.fillRect(-160, -60, 118, DISPLAY.HEIGHT + 160);
    fg.fillRect(DISPLAY.WIDTH + 42, -60, 118, DISPLAY.HEIGHT + 160);
    this.fgLayer.add(fg);
  }

  private buildIronwombArchiveVault(grading: ReturnType<typeof getWorldGrading>): void {
    // Layer 1: Towering violet-lit magnetic tape archive racks & cold volumetric shafts.
    const mg = this.scene.add.graphics();
    const racks = [
      [80, 120, 118, 420],
      [246, 95, 110, 445],
      [440, 130, 102, 410],
      [786, 130, 102, 410],
      [936, 95, 114, 445],
      [1096, 120, 126, 420],
    ];
    for (const [rx, ry, rw, rh] of racks) {
      mg.fillStyle(0x131026, 0.9);
      mg.fillRect(rx, ry, rw, rh);
      mg.lineStyle(1.5, 0x7b2cbf, 0.45);
      mg.strokeRect(rx, ry, rw, rh);
      for (let sy = ry + 26; sy < ry + rh - 24; sy += 32) {
        mg.fillStyle(0x231942, 0.92);
        mg.fillRect(rx + 12, sy, rw - 24, 16);
        mg.fillStyle(sy % 64 === 0 ? 0x9b5de5 : 0x00e5ff, 0.55);
        mg.fillRect(rx + 18, sy + 5, 18, 5);
        mg.fillStyle(0xa8e600, 0.28);
        mg.fillRect(rx + rw - 28, sy + 5, 8, 5);
      }
    }
    // Cool violet overhead light cone onto the central Track Three console.
    mg.fillStyle(0x9b5de5, 0.08);
    mg.beginPath();
    mg.moveTo(570, -20);
    mg.lineTo(790, -20);
    mg.lineTo(880, 540);
    mg.lineTo(480, 540);
    mg.closePath();
    mg.fillPath();
    this.midLayer.add(mg);

    // Layer 2: Frosted steel deck (y=540), upper left archive catwalk (y=402), Track Three reel console.
    const deck = this.scene.add.graphics();
    deck.fillStyle(grading.solidFillHex, 1);
    deck.fillRect(-260, 540, DISPLAY.WIDTH + 520, 260);
    deck.fillStyle(grading.solidInnerHex, 0.96);
    deck.fillRect(-260, 548, DISPLAY.WIDTH + 520, 190);
    deck.fillStyle(0x9b5de5, 0.92);
    deck.fillRect(-260, 540, DISPLAY.WIDTH + 520, 5);
    deck.fillStyle(0x00e5ff, 0.35);
    for (let sx = -180; sx < DISPLAY.WIDTH + 220; sx += 72) {
      deck.fillRect(sx, 556, 30, 7);
    }

    // Upper left frosted steel gantry catwalk (for Kairo's Timeline Split fall!).
    if (this.scene.textures.exists('obs-world-02-ice-ledge')) {
      this.propLayer.add(this.scene.add.image(210, 412, 'obs-world-02-ice-ledge').setDisplaySize(320, 26));
    }
    deck.fillStyle(0x1e1938, 1);
    deck.fillRect(78, 418, 14, 122);
    deck.fillRect(330, 418, 14, 122);
    deck.lineStyle(1, 0x9b5de5, 0.65);
    deck.strokeRect(78, 418, 14, 122);
    deck.strokeRect(330, 418, 14, 122);

    // Recessed Ironwomb cryo pipes & switches anchoring the biome.
    if (this.scene.textures.exists('obs-world-02-valve-pipe')) {
      this.propLayer.add(this.scene.add.image(200, 456, 'obs-world-02-valve-pipe').setDisplaySize(50, 168).setAlpha(0.72));
      this.propLayer.add(this.scene.add.image(1058, 456, 'obs-world-02-valve-pipe').setDisplaySize(50, 168).setAlpha(0.72));
    }
    if (this.scene.textures.exists('obs-world-02-switch')) {
      this.propLayer.add(this.scene.add.image(400, 514, 'obs-world-02-switch').setDisplaySize(48, 48).setAlpha(0.85));
    }

    // Central Track Three Magnetic Tape Console (grounded cleanly at x=680, y=418..540).
    deck.fillStyle(0x191330, 1);
    deck.fillRect(610, 418, 140, 122);
    deck.lineStyle(2, 0x9b5de5, 0.92);
    deck.strokeRect(610, 418, 140, 122);
    deck.fillStyle(0x0c1628, 0.95);
    deck.fillRect(622, 430, 116, 62);
    deck.fillStyle(0xa8e600, 0.72);
    deck.fillRect(634, 508, 36, 6);
    deck.fillStyle(0x9b5de5, 0.85);
    deck.fillRect(680, 508, 48, 6);
    this.propLayer.add(deck);

    // Spinning twin magnetic tape reels mounted cleanly on the console!
    const mkReel = (cx: number): Phaser.GameObjects.Graphics => {
      const g = this.scene.add.graphics().setPosition(cx, 461);
      g.fillStyle(0x2a1e4a, 1);
      g.fillCircle(0, 0, 22);
      g.lineStyle(2, 0x9b5de5, 0.95);
      g.strokeCircle(0, 0, 22);
      g.fillStyle(0x0c1628, 1);
      g.fillCircle(0, 0, 7);
      g.lineStyle(2, 0xa8e600, 0.88);
      g.lineBetween(-16, 0, -7, 0);
      g.lineBetween(7, 0, 16, 0);
      g.lineBetween(0, -16, 0, -7);
      return g;
    };
    this.tapeReelL = mkReel(649);
    this.tapeReelR = mkReel(711);
    this.propLayer.add([this.tapeReelL, this.tapeReelR]);

    // Persistent frosted fracture overlay where Kairo crashes in Shot 3!
    this.damageLayer = this.scene.add.container(0, 0).setAlpha(0);
    const crack = this.scene.add.graphics();
    crack.lineStyle(2, 0x9bf6ff, 0.82);
    crack.beginPath();
    crack.moveTo(682, 540);
    crack.lineTo(646, 548);
    crack.lineTo(618, 558);
    crack.moveTo(682, 540);
    crack.lineTo(718, 550);
    crack.lineTo(748, 560);
    crack.strokePath();
    crack.fillStyle(0x090518, 0.65);
    crack.fillEllipse(682, 540, 136, 16);
    this.damageLayer.add(crack);
    this.propLayer.add(this.damageLayer);

    this.impactDustGfx = this.scene.add.graphics();
    this.propLayer.add(this.impactDustGfx);

    const fg = this.scene.add.graphics();
    fg.fillStyle(0x070512, 0.86);
    fg.fillRect(-160, -60, 108, DISPLAY.HEIGHT + 160);
    fg.fillRect(DISPLAY.WIDTH + 52, -60, 108, DISPLAY.HEIGHT + 160);
    this.fgLayer.add(fg);
  }

  private buildIronwombSiloSeven(grading: ReturnType<typeof getWorldGrading>): void {
    // Dynamic split-memory atmospheric wash (left = burning amber Collapse, right = frozen blue winter!).
    this.memorySplitGfx = this.scene.add.graphics();
    this.midLayer.add(this.memorySplitGfx);

    const mg = this.scene.add.graphics();
    // Silo rafters & twin watch towers framing the timeline seam at x=640.
    mg.fillStyle(0x13111c, 0.85);
    mg.fillRect(60, 80, 96, 460);
    mg.fillRect(260, 140, 74, 400);
    mg.fillRect(946, 140, 74, 400);
    mg.fillRect(1124, 80, 96, 460);
    mg.lineStyle(2, 0xffbe0b, 0.35);
    mg.strokeRect(60, 80, 96, 460);
    mg.lineStyle(2, 0x38bdf8, 0.35);
    mg.strokeRect(1124, 80, 96, 460);
    // Overhead catwalk truss.
    mg.fillStyle(0x181422, 0.96);
    mg.fillRect(-100, 120, DISPLAY.WIDTH + 200, 22);
    this.midLayer.add(mg);

    const deck = this.scene.add.graphics();
    deck.fillStyle(grading.solidFillHex, 1);
    deck.fillRect(-260, 540, DISPLAY.WIDTH + 520, 260);
    deck.fillStyle(grading.solidInnerHex, 0.96);
    deck.fillRect(-260, 548, DISPLAY.WIDTH + 520, 190);
    // Amber left rim (Ghost) meeting violet-blue right rim (Phantom) at x=640!
    deck.fillStyle(0xffbe0b, 0.9);
    deck.fillRect(-260, 540, 900, 5);
    deck.fillStyle(0x9b5de5, 0.92);
    deck.fillRect(640, 540, 900, 5);
    this.propLayer.add(deck);

    if (this.scene.textures.exists('obs-world-02-valve-pipe')) {
      this.propLayer.add(this.scene.add.image(190, 456, 'obs-world-02-valve-pipe').setDisplaySize(48, 168).setAlpha(0.75));
      this.propLayer.add(this.scene.add.image(1090, 456, 'obs-world-02-valve-pipe').setDisplaySize(48, 168).setAlpha(0.75));
    }

    const fg = this.scene.add.graphics();
    fg.fillStyle(0x07060d, 0.88);
    fg.fillRect(-160, -60, 108, DISPLAY.HEIGHT + 160);
    fg.fillRect(DISPLAY.WIDTH + 52, -60, 108, DISPLAY.HEIGHT + 160);
    this.fgLayer.add(fg);
  }

  private buildGlitchboneCapacitorGrid(grading: ReturnType<typeof getWorldGrading>): void {
    // Layer 1: Towering bio-electric capacitor pylons & toxic-lime / magenta haze.
    const mg = this.scene.add.graphics();
    for (const px of [120, 320, 680, 940, 1140]) {
      const h = px === 680 ? 390 : 320;
      mg.fillStyle(0x130b24, 0.9);
      mg.fillRect(px - 26, 540 - h, 52, h);
      mg.lineStyle(2, px === 680 ? 0xa8e600 : 0xff2e97, px === 680 ? 0.85 : 0.42);
      mg.strokeRect(px - 26, 540 - h, 52, h);
      for (let ry = 540 - h + 30; ry < 510; ry += 42) {
        mg.fillStyle(0xa8e600, px === 680 ? 0.82 : 0.35);
        mg.fillRect(px - 18, ry, 36, 8);
      }
    }
    // Volumetric toxic-lime glow radiating behind central capacitor coil (x=680).
    mg.fillStyle(0xa8e600, 0.1);
    mg.fillCircle(680, 390, 175);
    mg.fillStyle(0xff2e97, 0.06);
    mg.fillCircle(680, 390, 260);
    this.midLayer.add(mg);

    // Layer 2: Solid Glitchbone organic steel deck (y=540) + real world-03 props.
    const deck = this.scene.add.graphics();
    deck.fillStyle(grading.solidFillHex, 1);
    deck.fillRect(-260, 540, DISPLAY.WIDTH + 520, 260);
    deck.fillStyle(grading.solidInnerHex, 0.96);
    deck.fillRect(-260, 548, DISPLAY.WIDTH + 520, 190);
    deck.fillStyle(0xa8e600, 0.92);
    deck.fillRect(-260, 540, DISPLAY.WIDTH + 520, 5);
    deck.fillStyle(0xff2e97, 0.45);
    for (let sx = -180; sx < DISPLAY.WIDTH + 220; sx += 72) {
      deck.fillRect(sx, 556, 30, 8);
    }
    this.propLayer.add(deck);

    if (this.scene.textures.exists('obs-world-03-moss-ledge')) {
      this.propLayer.add(this.scene.add.image(204, 412, 'obs-world-03-moss-ledge').setDisplaySize(290, 28));
    }
    if (this.scene.textures.exists('obs-world-03-spore-bulbs')) {
      this.propLayer.add(this.scene.add.image(154, 514, 'obs-world-03-spore-bulbs').setDisplaySize(62, 54).setAlpha(0.85));
      this.propLayer.add(this.scene.add.image(1090, 514, 'obs-world-03-spore-bulbs').setDisplaySize(62, 54).setAlpha(0.85));
    }
    if (this.scene.textures.exists('obs-world-03-switch')) {
      this.propLayer.add(this.scene.add.image(502, 514, 'obs-world-03-switch').setDisplaySize(50, 50).setAlpha(0.9));
    }

    // Dynamic neon-lime lightning surge FX layer!
    this.capacitorSurgeGfx = this.scene.add.graphics();
    this.propLayer.add(this.capacitorSurgeGfx);

    const fg = this.scene.add.graphics();
    fg.fillStyle(0x090512, 0.86);
    fg.fillRect(-160, -60, 108, DISPLAY.HEIGHT + 160);
    fg.fillRect(DISPLAY.WIDTH + 52, -60, 108, DISPLAY.HEIGHT + 160);
    this.fgLayer.add(fg);
  }

  private buildIronwombOverrideLab(grading: ReturnType<typeof getWorldGrading>): void {
    const mg = this.scene.add.graphics();
    mg.fillStyle(0x0d1b2a, 0.72);
    mg.fillRect(140, -60, 54, 620);
    mg.fillRect(1086, -60, 54, 620);
    mg.fillStyle(0xffbe0b, 0.055);
    mg.beginPath();
    mg.moveTo(520, -40);
    mg.lineTo(760, -40);
    mg.lineTo(860, 560);
    mg.lineTo(420, 560);
    mg.closePath();
    mg.fillPath();
    this.midLayer.add(mg);

    const deck = this.scene.add.graphics();
    deck.fillStyle(grading.solidFillHex, 1);
    deck.fillRect(-260, 538, DISPLAY.WIDTH + 520, 260);
    deck.fillStyle(grading.solidInnerHex, 0.96);
    deck.fillRect(-260, 546, DISPLAY.WIDTH + 520, 190);
    deck.fillStyle(0x9bf6ff, 0.88);
    deck.fillRect(-260, 538, DISPLAY.WIDTH + 520, 4);
    this.propLayer.add(deck);

    // Recessed Ironwomb props for unmistakable cold-steel vault identity.
    if (this.scene.textures.exists('obs-world-02-valve-pipe')) {
      this.propLayer.add(this.scene.add.image(250, 444, 'obs-world-02-valve-pipe').setDisplaySize(54, 188).setAlpha(0.75));
      this.propLayer.add(this.scene.add.image(1030, 444, 'obs-world-02-valve-pipe').setDisplaySize(54, 188).setAlpha(0.75));
    }
    if (this.scene.textures.exists('obs-world-02-switch')) {
      this.propLayer.add(this.scene.add.image(380, 514, 'obs-world-02-switch').setDisplaySize(52, 52).setAlpha(0.85));
    }

    // Central Override Log Pedestal & holographic signature slate between VEX (560) & AXIOM (720)!
    const tab = this.scene.add.graphics();
    tab.fillStyle(0x1b263b, 1);
    tab.fillRect(610, 486, 60, 52);
    tab.lineStyle(2, 0xffbe0b, 0.9);
    tab.strokeRect(610, 486, 60, 52);
    // Floating amber/blue override slate showing VEX's blue authorization signature!
    tab.fillStyle(0x102033, 0.82);
    tab.fillRoundedRect(592, 412, 96, 62, 6);
    tab.lineStyle(2, 0xffbe0b, 0.95);
    tab.strokeRoundedRect(592, 412, 96, 62, 6);
    tab.fillStyle(0xffbe0b, 0.65);
    tab.fillRect(604, 424, 52, 4);
    tab.fillRect(604, 434, 72, 3);
    // Highlighted cyan/blue signature scrawl (VEX's own edit!)
    tab.lineStyle(2.5, 0x3a86ff, 1);
    tab.beginPath();
    tab.moveTo(604, 456);
    tab.lineTo(618, 448);
    tab.lineTo(630, 460);
    tab.lineTo(648, 446);
    tab.lineTo(668, 454);
    tab.strokePath();
    this.propLayer.add(tab);

    const fg = this.scene.add.graphics();
    fg.fillStyle(0x060a12, 0.82);
    fg.fillRect(-160, -60, 108, DISPLAY.HEIGHT + 160);
    fg.fillRect(DISPLAY.WIDTH + 52, -60, 108, DISPLAY.HEIGHT + 160);
    this.fgLayer.add(fg);
  }

  private buildZeroPulseCore(): void {
    // Volumetric golden Core pillar rays behind the turning rings.
    const rays = this.scene.add.graphics();
    rays.fillStyle(0xffe07d, 0.055);
    rays.fillRect(DISPLAY.WIDTH * 0.5 - 120, -80, 240, 720);
    rays.fillStyle(0x00e5ff, 0.05);
    rays.fillRect(DISPLAY.WIDTH * 0.5 - 52, -80, 104, 720);
    this.midLayer.add(rays);

    if (this.scene.textures.exists('obs-world-04-orbital-ring')) {
      this.scene.textures.get('obs-world-04-orbital-ring').setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.orbitalA = this.scene.add
        .image(DISPLAY.WIDTH * 0.5, 296, 'obs-world-04-orbital-ring')
        .setDisplaySize(470, 470)
        .setAlpha(0.78);
      this.midLayer.add(this.orbitalA);
    }
    if (this.scene.textures.exists('obs-world-04-plasma-ring')) {
      this.scene.textures.get('obs-world-04-plasma-ring').setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.orbitalB = this.scene.add
        .image(DISPLAY.WIDTH * 0.5, 296, 'obs-world-04-plasma-ring')
        .setDisplaySize(290, 290)
        .setAlpha(0.86);
      this.midLayer.add(this.orbitalB);
    }
    if (this.scene.textures.exists('obs-world-04-asteroid')) {
      this.floatRockA = this.scene.add.image(230, 250, 'obs-world-04-asteroid').setDisplaySize(76, 62).setAlpha(0.82);
      this.floatRockB = this.scene.add.image(1050, 270, 'obs-world-04-asteroid').setDisplaySize(84, 68).setAlpha(0.8);
      this.midLayer.add([this.floatRockA, this.floatRockB]);
    }

    // Core glass containment halo (where NOVA's hologram appears!).
    const halo = this.scene.add.graphics();
    halo.fillStyle(0xffe07d, 0.13);
    halo.fillCircle(DISPLAY.WIDTH * 0.5, 296, 224);
    halo.fillStyle(0x00e5ff, 0.12);
    halo.fillCircle(DISPLAY.WIDTH * 0.5, 296, 114);
    halo.lineStyle(2, 0x9bf6ff, 0.55);
    halo.strokeCircle(DISPLAY.WIDTH * 0.5, 296, 98);
    this.midLayer.add(halo);

    // Floating obsidian & gold core platform.
    const plat = this.scene.add.graphics();
    plat.fillStyle(0x161220, 1);
    plat.fillRect(190, 536, 900, 46);
    plat.fillStyle(0xffd166, 0.94);
    plat.fillRect(190, 536, 900, 4);
    plat.lineStyle(1.5, 0xffe377, 0.72);
    plat.strokeRect(190, 536, 900, 46);
    this.propLayer.add(plat);

    // Optional Forge containment barrier (drawn ONLY when fxState.forgeBarrierProgress is defined).
    this.forgeBarrierGfx = this.scene.add.graphics();
    this.propLayer.add(this.forgeBarrierGfx);
  }

  private spawnSparks(x: number, y: number, count: number, color: number, speed = 260): void {
    for (let i = 0; i < count; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * speed;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.65,
        color,
        size: 2 + Math.random() * 3.5,
      });
    }
  }

  /** Animates true zoom-coupled parallax layers, machinery, sparks, smoke & FX events. */
  update(
    dt: number,
    elapsedSec: number,
    camX: number,
    camY: number,
    camZoom: number,
    shakeX: number,
    shakeY: number,
    worldId: string,
    fxState: EnvironmentFxState,
  ): void {
    const bgT = computeLayerTransform(camX, camY, camZoom, shakeX, shakeY, 0.2, 0.25, 0.35);
    const midT = computeLayerTransform(camX, camY, camZoom, shakeX, shakeY, 0.45, 0.55, 0.65);
    const propT = computeLayerTransform(camX, camY, camZoom, shakeX, shakeY, 1.0, 1.0, 1.0);
    const fgT = computeLayerTransform(camX, camY, camZoom, shakeX, shakeY, 1.28, 1.18, 1.2);

    this.bgLayer.setPosition(bgT.x, bgT.y).setScale(bgT.scale);
    this.midLayer.setPosition(midT.x, midT.y).setScale(midT.scale);
    this.propLayer.setPosition(propT.x, propT.y).setScale(propT.scale);
    this.worldFxGfx.setPosition(propT.x, propT.y).setScale(propT.scale);
    this.fgLayer.setPosition(fgT.x, fgT.y).setScale(fgT.scale);

    if (this.towerBeacon) {
      const dim = 1 - fxState.damageProgress * 0.45;
      this.towerBeacon.setAlpha((0.35 + Math.abs(Math.sin(elapsedSec * (fxState.damageProgress > 0.5 ? 2.2 : 4.5))) * 0.65) * dim);
    }
    if (this.capsulePulse) {
      this.capsulePulse.clear();
      const postDamaged = fxState.damageProgress > 0.5;
      const flicker = postDamaged ? (Math.sin(elapsedSec * 19) > -0.3 ? 0.55 : 0.12) : 1;
      const pulse = (0.08 + Math.abs(Math.sin(elapsedSec * (fxState.alarmAlpha > 0 ? 11 : 3.2))) * 0.16) * flicker;
      const col = fxState.alarmAlpha > 0 ? 0x9bf6ff : 0x00e5ff;
      this.capsulePulse.fillStyle(col, pulse);
      this.capsulePulse.fillRoundedRect(816, 314, 120, 220, 14);
      // Scanline energy rings rising inside capsule (sputtering after damage).
      if (!postDamaged || Math.sin(elapsedSec * 13) > 0) {
        for (let i = 0; i < 3; i += 1) {
          const ry = 524 - ((elapsedSec * (postDamaged ? 52 : 120) + i * 72) % 210);
          this.capsulePulse.fillStyle(0x9bf6ff, postDamaged ? 0.22 : 0.45);
          this.capsulePulse.fillRect(822, ry, 108, 2);
        }
      }
    }
    if (this.orbitalA) this.orbitalA.rotation += dt * 0.28;
    if (this.orbitalB) this.orbitalB.rotation -= dt * 0.52;
    if (this.forgeSawProp) this.forgeSawProp.rotation += dt * 0.35;
    if (this.tapeReelL) this.tapeReelL.rotation += dt * 1.4;
    if (this.tapeReelR) this.tapeReelR.rotation += dt * 1.4;
    if (this.memorySplitGfx) {
      const mg = this.memorySplitGfx;
      mg.clear();
      const ma = fxState.memorySplitAlpha ?? 0;
      if (ma > 0.01) {
        const pulse = 0.85 + Math.sin(elapsedSec * 5) * 0.15;
        // Left half: burning amber Collapse (Ghost's Silo Seven memory).
        mg.fillStyle(0xf58835, 0.24 * ma * pulse);
        mg.fillRect(-120, -40, 760, 580);
        // Right half: frozen blue winter (Phantom's Silo Seven memory).
        mg.fillStyle(0x38bdf8, 0.24 * ma * pulse);
        mg.fillRect(640, -40, 760, 580);
        // Shimmering vertical fracture seam down x=640!
        mg.fillStyle(0x9b5de5, 0.55 * ma);
        mg.fillRect(634, -40, 12, 580);
        mg.fillStyle(0xfff6e9, 0.85 * ma * pulse);
        mg.fillRect(638, -40, 4, 580);
      }
    }
    if (this.capacitorSurgeGfx) {
      const cg = this.capacitorSurgeGfx;
      cg.clear();
      const ca = fxState.capacitorSurgeAlpha ?? 0;
      if (ca > 0.01) {
        const j = (elapsedSec * 60) % 1;
        cg.lineStyle(6, 0xa8e600, 0.42 * ca);
        cg.beginPath();
        cg.moveTo(680, 260);
        cg.lineTo(652 + Math.sin(elapsedSec * 40) * 18, 355);
        cg.lineTo(618 - Math.cos(elapsedSec * 37) * 14, 425);
        cg.lineTo(598, 488);
        cg.strokePath();
        cg.lineStyle(2.5, 0xfff6e9, 0.92 * ca);
        cg.beginPath();
        cg.moveTo(680, 260);
        cg.lineTo(652 + Math.sin(elapsedSec * 40) * 18, 355);
        cg.lineTo(618 - Math.cos(elapsedSec * 37) * 14, 425);
        cg.lineTo(598, 488);
        cg.strokePath();
        cg.fillStyle(0xa8e600, (0.28 + j * 0.25) * ca);
        cg.fillCircle(598, 488, 38 + j * 22);
      }
    }
    if (this.floatRockA) this.floatRockA.y = 250 + Math.sin(elapsedSec * 0.9) * 10;
    if (this.floatRockB) this.floatRockB.y = 270 + Math.cos(elapsedSec * 0.8) * 12;

    if (this.bulkheadDoor) {
      this.bulkheadDoor.y = 188 + fxState.bulkheadProgress * 234;
    }
    if (this.foundryLever) {
      const lp = Math.max(0, Math.min(1, fxState.leverPullProgress ?? 0));
      this.foundryLever.setRotation(-0.62 + lp * 1.24); // -35 deg -> +35 deg
    }
    if (this.relayCableGfx) {
      const cg = this.relayCableGfx;
      cg.clear();
      const snapped = (fxState.cableSnapProgress ?? 0) > 0;
      const sway = Math.sin(elapsedSec * 6.5) * (snapped ? 8 : 1.5);
      const isFurnace = this.activeMode === 'furnace';
      const ax = isFurnace ? 600 : 760;
      const bx = isFurnace ? 778 : 875;
      const midX = isFurnace ? 688 : 815;
      const midY = 396;
      if (!snapped) {
        cg.lineStyle(4, 0xff4d6d, 0.92);
        cg.beginPath();
        cg.moveTo(ax, 294);
        cg.lineTo(midX, midY);
        cg.lineTo(bx, 294);
        cg.strokePath();
        cg.fillStyle(0xffe377, 0.85 + Math.sin(elapsedSec * 12) * 0.15);
        cg.fillCircle(midX, midY, 6);
      } else {
        // Two dangling severed halves swaying softly!
        cg.lineStyle(4, 0xff4d6d, 0.85);
        cg.beginPath();
        cg.moveTo(ax, 294);
        cg.lineTo(midX - 24 + sway, 376);
        cg.strokePath();
        cg.beginPath();
        cg.moveTo(bx, 294);
        cg.lineTo(midX + 26 - sway, 384);
        cg.strokePath();
        if (!this.cableSparkFired) {
          this.cableSparkFired = true;
          this.spawnSparks(midX, midY, 34, 0xff4d6d, 280);
          this.spawnSparks(midX, midY, 24, 0xffe377, 300);
        }
      }
    }
    if (this.forgeBeamGfx) {
      const bg = this.forgeBeamGfx;
      bg.clear();
      const bp = fxState.forgeBeamProgress ?? 0;
      if (bp > 0 && bp < 1 && this.activeMode === 'furnace') {
        if (bp < 0.35) {
          // Telegraph warning charge glow at barrel tip (968, 446)!
          const charge = bp / 0.35;
          bg.fillStyle(0xff4d6d, 0.35 * charge);
          bg.fillCircle(968, 446, 12 + charge * 20);
          bg.fillStyle(0xffe377, 0.8 * charge);
          bg.fillCircle(968, 446, 5 + charge * 8);
          bg.lineStyle(2, 0xff4d6d, 0.45 * charge);
          bg.lineBetween(968, 446, 610, 446);
        } else {
          // Full searing crimson-gold Forge laser sweep!
          const fade = bp < 0.78 ? 1 : 1 - (bp - 0.78) / 0.22;
          bg.fillStyle(0xff2e4c, 0.35 * fade);
          bg.fillRect(580, 424, 392, 44);
          bg.fillStyle(0xff4d6d, 0.78 * fade);
          bg.fillRect(580, 434, 392, 24);
          bg.fillStyle(0xffe377, 0.96 * fade);
          bg.fillRect(580, 441, 392, 10);
          bg.fillCircle(968, 446, 20 * fade);
          bg.fillCircle(672, 446, 26 * fade);
        }
      }
    }
    if (this.forgeBarrierGfx) {
      const rg = this.forgeBarrierGfx;
      rg.clear();
      const barP = fxState.forgeBarrierProgress;
      if (barP !== undefined && this.activeMode === 'core') {
        if (barP < 1) {
          const pulse = 0.72 + Math.sin(elapsedSec * 14) * 0.2;
          rg.fillStyle(0xff2e4c, 0.22 * pulse);
          rg.fillRect(742, 326, 36, 210);
          rg.lineStyle(3, 0xff4d6d, 0.95 * pulse);
          rg.strokeRect(754, 326, 12, 210);
          rg.fillStyle(0xffe377, 0.88 * pulse);
          rg.fillRect(758, 326, 4, 210);
          // Energy crossbars.
          for (let hy = 350; hy < 520; hy += 36) {
            rg.fillStyle(0xff4d6d, 0.65 * pulse);
            rg.fillRect(742, hy, 36, 4);
          }
        } else if (!this.barrierSparkFired) {
          this.barrierSparkFired = true;
          this.spawnSparks(760, 440, 42, 0xff4d6d, 340);
          this.spawnSparks(760, 440, 28, 0xffe377, 360);
        }
      }
    }
    if (this.splitBlastGfx) {
      const sg2 = this.splitBlastGfx;
      sg2.clear();
      const ba = fxState.splitBlastAlpha ?? 0;
      if (ba > 0.01) {
        // Soft layered molten-orange furnace blast wash slamming RIGHT side of sealed Bulkhead Zero (x=674).
        sg2.fillStyle(0xf58835, 0.1 * ba);
        sg2.fillRect(674, 294, 420, 246);
        sg2.fillStyle(0xf58835, 0.16 * ba);
        sg2.fillRect(674, 304, 220, 236);
        sg2.fillStyle(0xffe377, 0.34 * ba);
        sg2.fillRect(674, 316, 18, 224);
        // Subtle safe cool-blue ambient wash reflected on VEX's LEFT side (x=430..636).
        sg2.fillStyle(0x3a86ff, 0.08 * ba);
        sg2.fillRect(430, 310, 206, 230);
        sg2.fillStyle(0x3a86ff, 0.12 * ba);
        sg2.fillRect(576, 318, 60, 222);
      }
    }
    if (this.girderProp) {
      // Continuously mounted at y=288 -> shakes loose -> falls cleanly -> STAYS resting on deck at y=522!
      const drop = Math.max(0, Math.min(1, fxState.girderProgress));
      const eased = drop * drop;
      const tremorX = drop === 0 && fxState.preFallTremor > 0 ? Math.sin(elapsedSec * 58) * fxState.preFallTremor : 0;
      const tremorRot = drop === 0 && fxState.preFallTremor > 0 ? Math.sin(elapsedSec * 41) * 0.025 * fxState.preFallTremor : 0;
      this.girderProp.setVisible(true);
      this.girderProp.x = 876 + tremorX;
      this.girderProp.y = 288 + eased * 234;
      this.girderProp.rotation = tremorRot + eased * 0.12;
    }
    if (this.damageLayer) {
      this.damageLayer.setAlpha(Math.max(0, Math.min(1, fxState.damageProgress)));
    }
    if (this.impactDustGfx) {
      const dg = this.impactDustGfx;
      dg.clear();
      if (fxState.dustSettleAlpha > 0.01) {
        const a = fxState.dustSettleAlpha;
        const spread = 1 + (1 - a) * 1.3;
        const dx = this.activeMode === 'foundry' ? 655 : this.activeMode === 'furnace' ? 672 : 876;
        dg.fillStyle(0xc8bfc9, 0.2 * a);
        dg.fillEllipse(dx, 526 - (1 - a) * 28, 158 * spread, 48 * spread * 0.75);
        dg.fillStyle(0xf58835, 0.1 * a);
        dg.fillEllipse(dx, 528, 110 * spread, 30);
      }
    }

    // Trigger real spark & dust shower on impact!
    if (fxState.impactFired && !this.impactDustFired) {
      this.impactDustFired = true;
      if (this.activeMode === 'foundry') {
        this.spawnSparks(655, 524, 34, 0xffe377, 300);
        this.spawnSparks(655, 420, 20, 0x3a86ff, 220);
      } else if (this.activeMode === 'furnace') {
        this.spawnSparks(672, 468, 38, 0xff4d6d, 320);
        this.spawnSparks(672, 520, 24, 0xffe377, 280);
      } else {
        this.spawnSparks(876, 515, 36, 0xffe377, 320);
        this.spawnSparks(778, 520, 22, 0x00e5ff, 220);
      }
    }
    if (fxState.eruptionProgress > 0 && Math.random() < 0.65) {
      this.spawnSparks(this.activeMode === 'foundry' ? 1040 : 118, 495, 2, 0xf58835, 160);
    }

    const wg = this.worldFxGfx;
    wg.clear();

    // Animated furnace / fire eruption plume (left in Relay Tower, far right in Foundry!).
    if (fxState.eruptionProgress > 0 && worldId === 'world-01') {
      const h = Math.sin(fxState.eruptionProgress * Math.PI) * 350;
      const fxX = this.activeMode === 'foundry' ? 1014 : 92;
      wg.fillStyle(0xf58835, 0.58);
      wg.fillRect(fxX, 512 - h, 52, h);
      wg.fillStyle(0xffe377, 0.72);
      wg.fillRect(fxX + 14, 512 - h * 0.78, 24, h * 0.78);
    }

    // Animated amber log transfer arc between AXIOM (668) & VEX (612) in Ironwomb!
    const lp = fxState.logTransferProgress ?? 0;
    if (lp > 0 && lp < 1 && this.activeMode === 'ironwomb') {
      const lx = 702 + (578 - 702) * lp;
      const ly = 468 - Math.sin(lp * Math.PI) * 30;
      wg.fillStyle(0xffbe0b, 0.35);
      wg.fillCircle(lx, ly, 16);
      wg.fillStyle(0xffe377, 0.96);
      wg.fillCircle(lx, ly, 7);
    }

    // Animated violet Track Three cassette transfer arc (Sable -> Kairo) in Archive Vault!
    const cp = fxState.cassetteTransferProgress ?? 0;
    if (cp > 0 && cp < 1 && this.activeMode === 'archive') {
      const cx = 566 + (654 - 566) * cp;
      const cy = 472 - Math.sin(cp * Math.PI) * 32;
      wg.fillStyle(0x9b5de5, 0.42);
      wg.fillCircle(cx, cy, 18);
      wg.fillStyle(0x160f28, 1);
      wg.fillRect(cx - 10, cy - 6, 20, 12);
      wg.lineStyle(1.5, 0xa8e600, 0.95);
      wg.strokeRect(cx - 10, cy - 6, 20, 12);
      wg.fillStyle(0x9b5de5, 0.95);
      wg.fillCircle(cx - 4, cy, 2.5);
      wg.fillCircle(cx + 4, cy, 2.5);
    }

    // Shimmering lime-violet audio waveform rising from Track Three console!
    const tw = fxState.tapeWaveProgress ?? 0;
    if (tw > 0 && this.activeMode === 'archive') {
      const fade = Math.sin(tw * Math.PI);
      const baseY = 392;
      for (let i = 0; i < 18; i += 1) {
        const bx = 590 + i * 11;
        const amp = (10 + Math.abs(Math.sin(elapsedSec * 9 + i * 0.65)) * 28) * fade;
        wg.fillStyle(i % 2 === 0 ? 0xa8e600 : 0x9b5de5, 0.85 * fade);
        wg.fillRect(bx, baseY - amp * 0.5, 5, amp);
      }
    }

    // 20 glowing Memory Shards spiraling upward into Zero-Pulse Engine Core!
    const sf = fxState.shardFeedProgress ?? 0;
    if (sf > 0 && this.activeMode === 'core') {
      for (let i = 0; i < 20; i += 1) {
        const p = Math.max(0, Math.min(1, sf * 1.4 - (i / 20) * 0.4));
        if (p <= 0 || p >= 1) continue;
        const sx = 640 + Math.cos(elapsedSec * 4 + i * 0.9) * (120 * (1 - p));
        const sy = 486 + (296 - 486) * p;
        wg.fillStyle(i % 3 === 0 ? 0x9b5de5 : i % 3 === 1 ? 0x00e5ff : 0xffe377, 0.92 * (1 - p * 0.4));
        wg.fillRect(sx - 4, sy - 4, 8, 8);
      }
    }

    // Animated cyan orb transfer arc between Nyx's right hand (662) & Nova's left hand (724)!
    if (fxState.orbTransferProgress > 0 && fxState.orbTransferProgress < 1) {
      const p = fxState.orbTransferProgress;
      const ox = 662 + (724 - 662) * p;
      const oy = 478 - Math.sin(p * Math.PI) * 34;
      wg.fillStyle(0x00e5ff, 0.35);
      wg.fillCircle(ox, oy, 18);
      wg.fillStyle(0x9bf6ff, 0.95);
      wg.fillCircle(ox, oy, 8);
    }

    // Subtle rising Echo shockwave ring centered on NYX's or RIVEN's actual Echo coordinates!
    if (fxState.echoRiseProgress > 0 && fxState.echoRiseProgress < 1) {
      const r = 18 + fxState.echoRiseProgress * 175;
      const echoCol = this.activeMode === 'furnace' ? 0xff4d6d : 0x00e5ff;
      wg.lineStyle(2.5, echoCol, (1 - fxState.echoRiseProgress) * 0.72);
      wg.strokeCircle(fxState.echoWorldX, 492, r);
    }

    // ATLAS: Low-gravity shaft drop trail (vertical ice-cyan speedlines + tether ribbon + ascending frost motes).
    const lgp = fxState.lowGravTrailProgress ?? 0;
    if (lgp > 0) {
      const lx = fxState.lowGravWorldX ?? 568;
      const ly = fxState.lowGravWorldY ?? 460;
      const fade = lgp < 0.85 ? 1 : (1 - lgp) / 0.15;
      // Soft descending cyan fall-ribbon anchored directly behind Atlas's shoulders.
      const ribbonH = 128 + Math.sin(elapsedSec * 12) * 14;
      wg.fillStyle(0x9bf6ff, 0.24 * fade);
      wg.fillRect(lx - 14, ly - 58 - ribbonH, 28, ribbonH);
      wg.fillStyle(0x00e5ff, 0.34 * fade);
      wg.fillRect(lx - 6, ly - 58 - ribbonH * 0.82, 12, ribbonH * 0.82);
      // Crisp vertical pixel speedlines framing the shaft drop.
      for (let i = 0; i < 12; i += 1) {
        const ox = ((i - 5.5) * 26) + Math.sin(i * 2.1) * 6;
        const speed = 260 + (i % 4) * 90;
        const sy = ((elapsedSec * speed + i * 73) % 420) + 120;
        const len = 30 + (i % 3) * 18;
        wg.fillStyle(i % 3 === 0 ? 0xffffff : 0x9bf6ff, (0.35 + (i % 3) * 0.16) * fade);
        wg.fillRect(lx + ox, sy, i % 2 === 0 ? 2 : 3, len);
      }
      // Ascending anti-gravity ice motes drifting upward past Atlas.
      for (let i = 0; i < 10; i += 1) {
        const mx = lx - 84 + i * 18 + Math.sin(elapsedSec * 4 + i) * 7;
        const my = 532 - ((elapsedSec * (55 + (i % 3) * 24) + i * 47) % 240);
        wg.fillStyle(i % 2 === 0 ? 0x9bf6ff : 0xffffff, 0.65 * fade);
        wg.fillRect(mx, my, 4, 4);
      }
      // Ground impact cryo-ring as Atlas touches down (progress 0.42..0.72).
      if (lgp >= 0.4 && lgp <= 0.78) {
        const rp = (lgp - 0.4) / 0.38;
        wg.lineStyle(3, 0x9bf6ff, (1 - rp) * 0.85);
        wg.strokeEllipse(lx, 538, 28 + rp * 180, 8 + rp * 26);
      }
    }

    // ATLAS: Intact holographic triage sheet held in front of Atlas (Sector 9 missing row!).
    const drawTriageHalf = (
      cx: number,
      cy: number,
      w: number,
      h: number,
      alpha: number,
      side: 'full' | 'left' | 'right',
    ): void => {
      const hw = w * 0.5;
      const x0 = side === 'right' ? cx + 1 : cx - hw;
      const segW = side === 'full' ? w : hw - 1;
      const y0 = cy - h * 0.5;
      wg.fillStyle(0x0d1b2a, 0.9 * alpha);
      wg.fillRect(x0, y0, segW, h);
      wg.lineStyle(2, 0x9bf6ff, 0.95 * alpha);
      wg.strokeRect(x0, y0, segW, h);
      // Amber header bar ("80% TRIAGE").
      wg.fillStyle(0xffbe0b, 0.92 * alpha);
      wg.fillRect(x0 + 3, y0 + 3, Math.max(2, segW - 6), 5);
      // Route rows (ice-cyan intact rows + blinking red-coral missing Sector 9 row!).
      for (let r = 0; r < 4; r += 1) {
        const ry = y0 + 12 + r * 6;
        const isS9 = r === 2;
        const col = isS9
          ? (Math.sin(elapsedSec * 12) > 0 ? 0xff4d6d : 0x5c1a28)
          : 0x9bf6ff;
        wg.fillStyle(col, (isS9 ? 0.95 : 0.72) * alpha);
        wg.fillRect(x0 + 3, ry, Math.max(2, segW - 6), 3);
      }
    };

    const th = fxState.triageHoldAlpha ?? 0;
    const ttp = fxState.triageTearProgress ?? 0;
    const tx = fxState.triageWorldX ?? 604;
    const ty = fxState.triageWorldY ?? 466;
    if (th > 0.02 && ttp <= 0) {
      const bob = Math.sin(elapsedSec * 3.5) * 3;
      wg.fillStyle(0x9bf6ff, 0.14 * th);
      wg.fillCircle(tx, ty + bob, 26);
      drawTriageHalf(tx, ty + bob, 32, 40, th, 'full');
    }

    // ATLAS: Triage sheet literally tearing in half & fluttering into pixel fragments!
    if (ttp > 0 && ttp < 1) {
      if (ttp < 0.36) {
        const jitter = ttp > 0.2 ? Math.sin(elapsedSec * 48) * 1.8 : 0;
        wg.fillStyle(0x9bf6ff, 0.22);
        wg.fillCircle(tx, ty, 28);
        drawTriageHalf(tx + jitter, ty, 32, 40, 1, 'full');
      } else {
        const sp = (ttp - 0.36) / 0.64;
        const fade = Math.max(0, 1 - sp * 1.05);
        const sep = 4 + sp * 46;
        const drop = sp * sp * 68;
        drawTriageHalf(tx - sep, ty - Math.sin(sp * Math.PI) * 18 + drop, 32, 40, fade, 'left');
        drawTriageHalf(tx + sep, ty - Math.sin(sp * Math.PI) * 12 + drop * 1.08, 32, 40, fade, 'right');
        // 12 fluttering torn holo/parchment shards drifting across Zero-Pulse wind.
        for (let i = 0; i < 12; i += 1) {
          const ang = (i / 12) * Math.PI * 2 + 0.3;
          const dist = 12 + sp * (54 + (i % 4) * 26);
          const sx = tx + Math.cos(ang) * dist;
          const sy = ty + Math.sin(ang) * dist * 0.65 + sp * sp * 48 - (i % 3) * 8 * sp;
          wg.fillStyle(i % 4 === 0 ? 0xffbe0b : i % 3 === 0 ? 0xffffff : 0x9bf6ff, fade * 0.92);
          wg.fillRect(sx - 3, sy - 2, i % 2 === 0 ? 6 : 4, i % 2 === 0 ? 3 : 5);
        }
      }
    }

    // KIRA: Soft diagonal rose-gold sunlight beams & drifting rose petals (glass Core Garden).
    const rs = fxState.roseSunlightAlpha ?? 0;
    if (rs > 0.02) {
      for (let i = 0; i < 3; i += 1) {
        const bx = 260 + i * 270;
        const bw = 96 + (i % 2) * 32;
        wg.fillStyle(i === 1 ? 0xffe4ec : 0xffb3c6, rs * (0.075 + Math.sin(elapsedSec * 1.1 + i) * 0.015));
        wg.beginPath();
        wg.moveTo(bx, -40);
        wg.lineTo(bx + bw, -40);
        wg.lineTo(bx + bw + 170, 560);
        wg.lineTo(bx + 170, 560);
        wg.closePath();
        wg.fillPath();
      }
      for (let i = 0; i < 14; i += 1) {
        const px = ((i * 109 + elapsedSec * (18 + (i % 3) * 7)) % (DISPLAY.WIDTH + 120)) - 60;
        const py = ((i * 61 + elapsedSec * (22 + (i % 4) * 5)) % 560);
        const sway = Math.sin(elapsedSec * 2.2 + i * 1.3) * 10;
        wg.fillStyle(i % 3 === 0 ? 0xffccd5 : 0xff758f, rs * 0.68);
        wg.fillRect(px + sway, py, i % 2 === 0 ? 5 : 4, 3);
      }
    }

    // KIRA: Lyra's lullaby — expanding magenta-rose acoustic rings & tiny harmonic bars.
    const lrp = fxState.lullabyRingsProgress ?? 0;
    if (lrp > 0 && lrp < 1) {
      const lx = fxState.lullabyOriginX ?? 740;
      const ly = fxState.lullabyOriginY ?? 484;
      const envFade = Math.sin(lrp * Math.PI);
      for (let i = 0; i < 4; i += 1) {
        const rp = (lrp * 2.2 + i * 0.25) % 1;
        wg.lineStyle(2.2, i % 2 === 0 ? 0xff758f : 0xff2e97, (1 - rp) * 0.72 * envFade);
        wg.strokeCircle(lx, ly, 16 + rp * 165);
      }
      for (let b = 0; b < 7; b += 1) {
        const bx = lx - 24 + b * 8;
        const bh = (6 + Math.abs(Math.sin(elapsedSec * 6.5 + b * 0.8)) * 18) * envFade;
        wg.fillStyle(b % 2 === 0 ? 0xffccd5 : 0xff2e97, 0.85 * envFade);
        wg.fillRect(bx, ly - 58 - bh, 4, bh);
      }
    }

    // KIRA: Heavy-gravity slam compression column & cracked glass-deck shards.
    const gsp = fxState.gravitySlamProgress ?? 0;
    if (gsp > 0) {
      const gx = fxState.gravitySlamX ?? 568;
      const deckY = 540;
      // Descending pressure column during first 45% of event.
      if (gsp < 0.45) {
        const cp = gsp / 0.45;
        wg.fillStyle(0xff758f, 0.28 * (1 - cp * 0.35));
        wg.fillRect(gx - 56, 0, 112, deckY * cp + 60);
        wg.fillStyle(0xffffff, 0.42 * (1 - cp * 0.5));
        wg.fillRect(gx - 18, 0, 36, deckY * cp + 60);
      }
      // Persistent cracked glass spiderweb on deck after impact!
      if (gsp >= 0.35) {
        const ip = Math.min(1, (gsp - 0.35) / 0.65);
        wg.lineStyle(2, 0xffe4ec, 0.85 * (1 - ip * 0.25));
        for (let c = 0; c < 6; c += 1) {
          const dx = (c - 2.5) * 32;
          wg.beginPath();
          wg.moveTo(gx, deckY);
          wg.lineTo(gx + dx * (0.6 + ip * 0.4), deckY + (c % 2 === 0 ? 12 : 7) + ip * 6);
          wg.strokePath();
        }
        // Impact shockwave ring & rising glass shards.
        if (ip < 0.65) {
          const rp = ip / 0.65;
          wg.lineStyle(3, 0xff9ec2, (1 - rp) * 0.9);
          wg.strokeEllipse(gx, deckY, 24 + rp * 200, 8 + rp * 24);
        }
        for (let s = 0; s < 10; s += 1) {
          const sx = gx + (s - 4.5) * (14 + ip * 20);
          const sy = deckY - Math.sin(ip * Math.PI) * (24 + (s % 4) * 14);
          wg.fillStyle(s % 2 === 0 ? 0xffffff : 0xffccd5, (1 - ip * 0.8) * 0.88);
          wg.fillRect(sx, sy, 4, 4);
        }
      }
    }

    // KIRA + ASTRA: Crisp pixel-art framed starfield photo carried & matched to Kira's memory!
    const sfp = fxState.starfieldPhotoProgress ?? 0;
    if (sfp > 0 && sfp < 1) {
      const fx = fxState.starfieldFromX ?? 716;
      const tx2 = fxState.starfieldToX ?? 604;
      const fy = fxState.starfieldY ?? 476;
      const arcP = Math.min(1, sfp * 1.4);
      const px = fx + (tx2 - fx) * arcP;
      const py = fy - Math.sin(arcP * Math.PI) * 26;
      const fade = sfp < 0.82 ? 1 : (1 - sfp) / 0.18;
      // Soft rose-ice memory aura + polaroid frame.
      wg.fillStyle(0x9bf6ff, 0.24 * fade);
      wg.fillCircle(px, py, 24);
      wg.fillStyle(0xfff5f8, 0.96 * fade);
      wg.fillRect(px - 12, py - 14, 24, 28);
      // Inner night sky + twinkling golden stars + rose horizon band.
      wg.fillStyle(0x101836, 0.98 * fade);
      wg.fillRect(px - 10, py - 12, 20, 18);
      wg.fillStyle(0xff758f, 0.65 * fade);
      wg.fillRect(px - 10, py + 2, 20, 4);
      for (let st = 0; st < 5; st += 1) {
        const sx = px - 7 + st * 3.5;
        const sy = py - 9 + ((st * 5) % 9);
        const tw = Math.sin(elapsedSec * 7 + st * 1.7) > -0.2 ? 1 : 0.4;
        wg.fillStyle(st % 2 === 0 ? 0xffe377 : 0xffffff, fade * tw);
        wg.fillRect(sx, sy, 2, 2);
      }
    }

    // NOVA: Translucent quantum phase-barrier wall with oscillating scanlines & desync fracture!
    const pbp = fxState.phaseBarrierProgress ?? 0;
    if (pbp > 0) {
      const bx = fxState.phaseBarrierX ?? 664;
      const desync = fxState.phaseBarrierDesync ?? 0;
      const envFade = pbp < 0.08 ? pbp / 0.08 : pbp > 0.92 ? (1 - pbp) / 0.08 : 1;
      const jitterX = desync > 0 ? Math.sin(elapsedSec * 52) * 5 * desync : 0;
      const wallCol = desync > 0.15 ? 0xff4d6d : 0x00e5ff;
      // Core glowing pillar & translucent veil field.
      wg.fillStyle(wallCol, 0.14 * envFade + desync * 0.18);
      wg.fillRect(bx - 12 + jitterX, 180, 24, 360);
      wg.fillStyle(0xffffff, (0.28 + desync * 0.35) * envFade);
      wg.fillRect(bx - 2 + jitterX, 180, 4, 360);
      // Base & ceiling emitters.
      wg.fillStyle(0x16243a, 0.95 * envFade);
      wg.fillRect(bx - 22, 526, 44, 14);
      wg.fillRect(bx - 22, 168, 44, 14);
      wg.lineStyle(2, wallCol, 0.9 * envFade);
      wg.strokeRect(bx - 22, 526, 44, 14);
      wg.strokeRect(bx - 22, 168, 44, 14);
      // Horizontal rippling scanlines across the barrier.
      for (let i = 0; i < 12; i += 1) {
        const sy = 192 + ((i * 30 + elapsedSec * (desync > 0 ? 180 : 48)) % 326);
        const sw = desync > 0 ? 28 + (i % 4) * 16 : 22;
        wg.fillStyle(i % 2 === 0 ? 0x9bf6ff : wallCol, (0.48 + desync * 0.35) * envFade);
        wg.fillRect(bx - sw * 0.5 + (desync > 0 ? Math.sin(elapsedSec * 40 + i) * 10 : 0), sy, sw, 3);
      }
      // Desync shock ring when Nova slips through / gets rattled.
      if (desync > 0.1) {
        wg.lineStyle(2.5, 0xff758f, Math.min(0.95, desync));
        wg.strokeEllipse(bx, 474, 34 + desync * 110, 74 + desync * 65);
      }
    }

    // NOVA: Glowing cyan memory orb slipping from Nova into the Loop Engine / Nyx!
    const mop = fxState.memoryOrbSlipProgress ?? 0;
    if (mop > 0 && mop < 1) {
      const mx = (fxState.memoryOrbFromX ?? 604) + ((fxState.memoryOrbToX ?? 706) - (fxState.memoryOrbFromX ?? 604)) * mop;
      const my = (fxState.memoryOrbY ?? 476) - Math.sin(mop * Math.PI) * 38;
      wg.fillStyle(0x00e5ff, 0.32);
      wg.fillCircle(mx, my, 22);
      wg.fillStyle(0x9bf6ff, 0.88);
      wg.fillCircle(mx, my, 10);
      wg.fillStyle(0xffffff, 0.96);
      wg.fillCircle(mx, my, 4.5);
    }

    // 22 converging colored runner memory threads + racing light pulses (Shots 6–7).
    if (fxState.convergenceProgress > 0 && worldId === 'world-04') {
      const colors = [
        0x00e5ff, 0x3a86ff, 0xff4d6d, 0x8338ec, 0xffbe0b, 0xc0cad8, 0x2ec4b6, 0xa8e600,
        0x9b5de5, 0x9bf6ff, 0x00e5ff, 0x9bf6ff, 0xff4d6d, 0x8338ec, 0xff2e97, 0xffbe0b,
        0x3a86ff, 0xa8e600, 0x9b5de5, 0xff758f, 0x22e8ff, 0xff4d6d,
      ];
      for (let i = 0; i < 22; i += 1) {
        const sx = 60 + (i / 21) * (DISPLAY.WIDTH - 120);
        const sy = DISPLAY.HEIGHT - 20;
        const isNyx = i === 0;
        wg.lineStyle(
          isNyx ? 4 : 1.6,
          colors[i],
          fxState.convergenceProgress * (isNyx ? 0.96 : 0.45),
        );
        wg.beginPath();
        wg.moveTo(sx, sy);
        wg.lineTo(DISPLAY.WIDTH * 0.5, 296);
        wg.strokePath();

        // Racing pulse packet traveling up each thread toward the Engine Core!
        const pkt = (elapsedSec * (isNyx ? 1.1 : 0.55) + i * 0.17) % 1;
        const px = sx + (DISPLAY.WIDTH * 0.5 - sx) * pkt;
        const py = sy + (296 - sy) * pkt;
        wg.fillStyle(colors[i], fxState.convergenceProgress * (isNyx ? 1 : 0.72));
        wg.fillCircle(px, py, isNyx ? 5.5 : 3);
      }
    }

    // Update & render dynamic impact sparks.
    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.vy += 420 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const a = 1 - s.life / s.maxLife;
      wg.fillStyle(s.color, a);
      wg.fillRect(s.x, s.y, s.size, s.size);
    }

    // Screen-space alarm strobe & drifting biome particles.
    const sg = this.screenFxGfx;
    sg.clear();
    if (fxState.alarmAlpha > 0) {
      const pulse = Math.abs(Math.sin(elapsedSec * 10));
      sg.fillStyle(0xff2e4c, fxState.alarmAlpha * (0.07 + pulse * 0.16));
      sg.fillRect(-160, -100, DISPLAY.WIDTH + 320, DISPLAY.HEIGHT + 200);
    }
    // ATLAS: Cold ice-cyan Cryo-Lock Alarm overlay (distinct from Ashfall's warm red furnace alarm).
    const ca = fxState.cryoAlarmAlpha ?? 0;
    if (ca > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 8.5);
      // Crisp top/bottom hazard lock bars with sweeping ice-cyan chevrons.
      sg.fillStyle(0x0b1a2e, ca * 0.42);
      sg.fillRect(0, 0, DISPLAY.WIDTH, 18);
      sg.fillRect(0, DISPLAY.HEIGHT - 18, DISPLAY.WIDTH, 18);
      sg.fillStyle(0x9bf6ff, ca * (0.28 + pulse * 0.45));
      for (let bx = -64 + ((elapsedSec * 140) % 64); bx < DISPLAY.WIDTH + 64; bx += 64) {
        sg.fillRect(bx, 0, 28, 6);
        sg.fillRect(DISPLAY.WIDTH - bx - 28, DISPLAY.HEIGHT - 6, 28, 6);
      }
      // Subtle frost-blue side vignette framing the cryo lock (never washes out characters).
      sg.fillStyle(0x1d3557, ca * (0.1 + pulse * 0.1));
      sg.fillRect(0, 0, 26, DISPLAY.HEIGHT);
      sg.fillRect(DISPLAY.WIDTH - 26, 0, 26, DISPLAY.HEIGHT);
      sg.lineStyle(3, 0x9bf6ff, ca * (0.35 + pulse * 0.42));
      sg.strokeRect(10, 10, DISPLAY.WIDTH - 20, DISPLAY.HEIGHT - 20);
      // Pulsing corner frost brackets.
      const br = 28;
      sg.lineStyle(4, 0xffffff, ca * (0.32 + pulse * 0.5));
      sg.beginPath();
      sg.moveTo(10, 10 + br); sg.lineTo(10, 10); sg.lineTo(10 + br, 10);
      sg.moveTo(DISPLAY.WIDTH - 10 - br, 10); sg.lineTo(DISPLAY.WIDTH - 10, 10); sg.lineTo(DISPLAY.WIDTH - 10, 10 + br);
      sg.moveTo(10, DISPLAY.HEIGHT - 10 - br); sg.lineTo(10, DISPLAY.HEIGHT - 10); sg.lineTo(10 + br, DISPLAY.HEIGHT - 10);
      sg.moveTo(DISPLAY.WIDTH - 10 - br, DISPLAY.HEIGHT - 10); sg.lineTo(DISPLAY.WIDTH - 10, DISPLAY.HEIGHT - 10); sg.lineTo(DISPLAY.WIDTH - 10, DISPLAY.HEIGHT - 10 - br);
      sg.strokePath();
    }
    for (let i = 0; i < this.motes.length; i += 1) {
      const m = this.motes[i];
      m.x += m.vx * dt * (worldId === 'world-04' ? 0.35 : 1);
      m.y += m.vy * dt * (worldId === 'world-04' ? 0.5 : 1);
      if (m.x < -110) m.x = DISPLAY.WIDTH + 90;
      if (m.y < -20) m.y = DISPLAY.HEIGHT + 10;
      const col =
        worldId === 'world-04'
          ? m.gold ? 0xffe377 : 0x00e5ff
          : m.gold ? 0xf58835 : 0xc8bfc9;
      sg.fillStyle(col, m.alpha);
      sg.fillCircle(m.x, m.y, m.r);
    }
  }

  destroy(): void {
    this.bgLayer.destroy(true);
    this.midLayer.destroy(true);
    this.propLayer.destroy(true);
    this.fgLayer.destroy(true);
    this.worldFxGfx.destroy();
    this.screenFxGfx.destroy();
  }
}
