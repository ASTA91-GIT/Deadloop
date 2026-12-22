import Phaser from 'phaser';
import { MechanismState } from '../entities/Mechanisms';
import { LevelDefinition } from '../levels/LevelTypes';
import { SolidRect } from '../physics/CollisionTypes';
import { getWorldObstacleSprites, WorldSpriteSet } from './ObstacleSpriteCatalog';

const CEIL_BOTTOM = 48;
const FLOOR_TOP = 612;

interface ManagedSprite {
  readonly obj: Phaser.GameObjects.Image;
}

interface MountPalette {
  readonly beam: number;
  readonly trim: number;
  readonly accent: number;
  readonly track: number;
  readonly nozzle: number;
}

const MOUNT_PALETTES: Record<string, MountPalette> = {
  'world-01': { beam: 0x3b2d2b, trim: 0x6e473b, accent: 0xf58835, track: 0x8f5b46, nozzle: 0x453532 },
  'world-02': { beam: 0x263844, trim: 0x5c8091, accent: 0x6fb3b8, track: 0x527a8c, nozzle: 0x223642 },
  'world-03': { beam: 0x2b2436, trim: 0x4e6e58, accent: 0x00ff99, track: 0x487a5e, nozzle: 0x34243e },
  'world-04': { beam: 0x1f1c2e, trim: 0x6b5638, accent: 0xffe377, track: 0x9c7b38, nozzle: 0x242038 },
};

const WORLD_VARIANTS: Record<string, {
  floorSpikes: readonly string[];
  rotating: readonly string[];
  movingHazards: readonly string[];
  eruptingHazards: readonly string[];
  beamHazards: readonly string[];
  movingPlats: readonly string[];
  lasers: readonly string[];
  doors: readonly string[];
}> = {
  'world-01': {
    floorSpikes: ['obs-world-01-slag-spikes', 'obs-world-01-spike-grate', 'obs-world-01-lava-fissure'],
    rotating: ['obs-world-01-ashfall-saw', 'obs-world-01-mace'],
    movingHazards: ['obs-world-01-piston', 'obs-world-01-chain-saw', 'obs-world-01-mace'],
    eruptingHazards: ['obs-world-01-geyser'],
    beamHazards: ['obs-world-01-furnace-vent'],
    movingPlats: ['obs-world-01-hover-plat', 'obs-world-01-cage-lift'],
    lasers: ['obs-world-01-chain-saw', 'obs-world-01-lava-pipe'],
    doors: ['obs-world-01-door', 'obs-world-01-cage-lift'],
  },
  'world-02': {
    floorSpikes: ['obs-world-02-frost-spikes', 'obs-world-02-ice-blades', 'obs-world-02-frost-grate'],
    rotating: ['obs-world-02-saw', 'obs-world-02-anchor'],
    movingHazards: ['obs-world-02-piston', 'obs-world-02-drill', 'obs-world-02-anchor'],
    eruptingHazards: ['obs-world-02-cryo-geyser'],
    beamHazards: ['obs-world-02-valve-pipe'],
    movingPlats: ['obs-world-02-steam-lift', 'obs-world-02-cage-lift'],
    lasers: ['obs-world-02-drill', 'obs-world-02-valve-pipe'],
    doors: ['obs-world-02-door', 'obs-world-02-ice-barrier'],
  },
  'world-03': {
    floorSpikes: ['obs-world-03-thorns', 'obs-world-03-crystal-spike', 'obs-world-03-acid-pool'],
    rotating: ['obs-world-03-saw', 'obs-world-03-dart-blade'],
    movingHazards: ['obs-world-03-chomper', 'obs-world-03-mace', 'obs-world-03-snap-trap'],
    eruptingHazards: ['obs-world-03-toxic-plume'],
    beamHazards: ['obs-world-03-spore-bulbs'],
    movingPlats: ['obs-world-03-moss-island', 'obs-world-03-cage-lift'],
    lasers: ['obs-world-03-snap-trap', 'obs-world-03-dart-blade'],
    doors: ['obs-world-03-cage-lift', 'obs-world-03-vine-wall'],
  },
  'world-04': {
    floorSpikes: ['obs-world-04-crystal-spikes', 'obs-world-04-void-pool', 'obs-world-04-energy-grate'],
    rotating: ['obs-world-04-plasma-ring', 'obs-world-04-shuriken', 'obs-world-04-orbital-ring'],
    movingHazards: ['obs-world-04-energy-col', 'obs-world-04-gravity-pillar', 'obs-world-04-prism'],
    eruptingHazards: ['obs-world-04-flare'],
    beamHazards: ['obs-world-04-energy-col'],
    movingPlats: ['obs-world-04-solar-plat', 'obs-world-04-obsidian-deck'],
    lasers: ['obs-world-04-laser-beam', 'obs-world-04-prism'],
    doors: ['obs-world-04-portal', 'obs-world-04-gravity-pillar'],
  },
};

function pickVar(list: readonly string[], seed: number): string {
  return list[((seed % list.length) + list.length) % list.length];
}

function findSolidTopBelow(cx: number, fromY: number, solids: readonly SolidRect[]): number {
  let best = FLOOR_TOP;
  for (const s of solids) {
    if (s.id === 'ceiling-main' || s.id === 'wall-left' || s.id === 'wall-right') continue;
    if (s.y < fromY - 2) continue;
    if (cx >= s.x && cx <= s.x + s.width && s.y < best) {
      best = s.y;
    }
  }
  return best;
}

const PENDULUM_SPECS: Record<string, { originX: number; originY: number; neutralRad: number; normChainLen: number; aspect: number }> = {
  'obs-world-01-mace': { originX: 0.86, originY: 0.08, neutralRad: -0.456, normChainLen: 0.713, aspect: 82 / 128 },
  'obs-world-02-anchor': { originX: 0.86, originY: 0.08, neutralRad: -0.424, normChainLen: 0.702, aspect: 84 / 128 },
  'obs-world-03-mace': { originX: 0.88, originY: 0.07, neutralRad: -0.493, normChainLen: 0.715, aspect: 85 / 128 },
};

/**
 * Animated world-specific pixel-art obstacle renderer with dynamic physical mounts.
 * Every hazard is physically tethered, bolted, chained, or seated flush onto a surface —
 * zero floating props anywhere across all 400 levels!
 */
export class ObstacleSpritePool {
  private readonly sprites: WorldSpriteSet;
  private readonly pal: MountPalette;
  private readonly mountGfx: Phaser.GameObjects.Graphics;
  private readonly pinGfx: Phaser.GameObjects.Graphics;
  private readonly staticItems: ManagedSprite[] = [];
  private readonly movingPlatItems: Phaser.GameObjects.Image[] = [];
  private readonly statePlatItems: Phaser.GameObjects.Image[] = [];
  private readonly movingHazardItems: Array<{ img: Phaser.GameObjects.Image; baseW: number; baseH: number; isPendulum: boolean; neutralRad: number; isChomper: boolean }> = [];
  private readonly fallingHazardItems: Array<{ img: Phaser.GameObjects.Image; tumbles: boolean }> = [];
  private readonly timedHazardItems: Array<{
    img: Phaser.GameObjects.Image;
    baseScaleX: number;
    baseScaleY: number;
    yBottom: number;
    xCenter: number;
    isEruption: boolean;
  }> = [];
  private readonly rotatingItems: Array<{ img: Phaser.GameObjects.Image; isPendulum: boolean; neutralRad: number; mountTop: boolean; anchorY: number; supportY: number }> = [];
  private readonly laserItems: Array<{ img: Phaser.GameObjects.Image; baseX: number; baseY: number }> = [];
  private readonly switchItems: Phaser.GameObjects.Image[] = [];
  private readonly doorItems: Phaser.GameObjects.Image[] = [];
  private readonly phaseBarrierItems: Array<{ img: Phaser.GameObjects.Image; baseW: number; baseH: number }> = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly level: LevelDefinition,
    state: MechanismState,
  ) {
    this.sprites = getWorldObstacleSprites(level.worldId);
    this.pal = MOUNT_PALETTES[level.worldId] ?? MOUNT_PALETTES['world-01'];
    this.mountGfx = scene.add.graphics().setDepth(6);
    this.pinGfx = scene.add.graphics().setDepth(11);
    this.buildStatic();
    this.buildDynamic(state);
    this.drawMounts(state);
  }

  private addImg(key: string, x: number, y: number, w: number, h: number, depth: number): Phaser.GameObjects.Image {
    const safeKey = this.scene.textures.exists(key) ? key : '__DEFAULT';
    const img = this.scene.add.image(x, y, safeKey);
    img.setDisplaySize(Math.max(4, w), Math.max(4, h)).setDepth(depth);
    return img;
  }

  private buildStatic(): void {
    const s = this.sprites;
    const vars = WORLD_VARIANTS[this.level.worldId] ?? WORLD_VARIANTS['world-01'];

    for (const solid of this.level.solids) {
      if (solid.height <= 8) {
        this.staticItems.push({
          obj: this.addImg(
            s.thinDeck,
            solid.x + solid.width * 0.5,
            solid.y + solid.height * 0.5 + 3,
            solid.width + 6,
            Math.max(16, solid.height + 10),
            4,
          ),
        });
      } else if (solid.id === 'high-goal-deck') {
        this.staticItems.push({
          obj: this.addImg(
            s.movingPlatform,
            solid.x + solid.width * 0.5,
            solid.y + solid.height * 0.5 + 2,
            solid.width + 10,
            Math.max(24, solid.height + 12),
            5,
          ),
        });
      }
    }

    for (let sIdx = 0; sIdx < this.level.spikes.length; sIdx += 1) {
      const sp = this.level.spikes[sIdx];
      const isCeiling = sp.orientation === 'down';
      const texKey = isCeiling
        ? s.ceilingSpike
        : pickVar(vars.floorSpikes, this.level.index + sIdx);
      const tileW = Math.max(26, Math.min(50, sp.height * 2.1));
      const count = Math.max(1, Math.ceil(sp.width / tileW));
      const actualW = sp.width / count;
      const drawH = Math.max(24, sp.height + 12);
      for (let i = 0; i < count; i += 1) {
        const cx = sp.x + i * actualW + actualW * 0.5;
        const cy = isCeiling ? sp.y + drawH * 0.5 - 2 : sp.y + sp.height - drawH * 0.5 + 3;
        const img = this.addImg(texKey, cx, cy, actualW + 2, drawH, 7);
        if (sp.orientation === 'left') img.setAngle(-90);
        else if (sp.orientation === 'right') img.setAngle(90);
        this.staticItems.push({ obj: img });
      }
    }

    if (this.level.conveyors) {
      for (const cb of this.level.conveyors) {
        const tileW = 48;
        const count = Math.max(1, Math.ceil(cb.width / tileW));
        const actualW = cb.width / count;
        for (let i = 0; i < count; i += 1) {
          this.staticItems.push({
            obj: this.addImg(
              s.grateSurface,
              cb.x + i * actualW + actualW * 0.5,
              cb.y + cb.height * 0.5,
              actualW + 2,
              Math.max(18, cb.height + 6),
              5,
            ),
          });
        }
      }
    }
  }

  private buildDynamic(state: MechanismState): void {
    const s = this.sprites;
    const vars = WORLD_VARIANTS[this.level.worldId] ?? WORLD_VARIANTS['world-01'];

    for (let i = 0; i < state.movingPlatforms.length; i += 1) {
      const mp = state.movingPlatforms[i];
      const key = pickVar(vars.movingPlats, this.level.index + i);
      this.movingPlatItems.push(
        this.addImg(key, mp.x + mp.def.width * 0.5, mp.y + mp.def.height * 0.5 + 2, mp.def.width + 8, Math.max(22, mp.def.height + 12), 7),
      );
    }

    for (const sp of state.statePlatforms) {
      this.statePlatItems.push(
        this.addImg(s.statePlatform, sp.def.x + sp.def.width * 0.5, sp.def.y + sp.def.height * 0.5 + 2, sp.def.width + 6, Math.max(20, sp.def.height + 10), 7),
      );
    }

    for (let i = 0; i < state.movingHazards.length; i += 1) {
      const mh = state.movingHazards[i];
      const texKey = mh.def.kind === 'piston'
        ? pickVar(vars.movingHazards, this.level.index + i)
        : (this.level.worldId === 'world-01' ? 'obs-world-01-thin-beam' : s.rotatingAlt);
      const spec = PENDULUM_SPECS[texKey];
      const isPendulum = Boolean(spec);
      const isChomper = texKey.endsWith('chomper');
      const baseH = spec ? Math.max(76, Math.round(mh.def.width * 1.48)) : Math.max(38, mh.def.height + 10);
      const baseW = spec ? Math.round(baseH * spec.aspect) : Math.max(30, mh.def.width + 10);
      const img = this.addImg(texKey, mh.x + mh.def.width * 0.5, mh.y + mh.def.height * 0.5, baseW, baseH, 9);
      if (spec) img.setOrigin(spec.originX, spec.originY).setRotation(spec.neutralRad);
      this.movingHazardItems.push({ img, baseW, baseH, isPendulum, neutralRad: spec?.neutralRad ?? 0, isChomper });
    }

    for (const fh of state.fallingHazards) {
      const tumbles = s.fallingHazard.endsWith('boulder') || s.fallingHazard.endsWith('asteroid');
      this.fallingHazardItems.push({
        img: this.addImg(s.fallingHazard, fh.x + fh.def.width * 0.5, fh.y + fh.def.height * 0.5, Math.max(30, fh.def.width + 8), Math.max(30, fh.def.height + 8), 9),
        tumbles,
      });
    }

    if (this.level.timedHazards) {
      for (let i = 0; i < this.level.timedHazards.length; i += 1) {
        const th = this.level.timedHazards[i];
        // ALWAYS pair floor-erupting steam-vents with erupting flame/cryo/toxic/flare sprites,
        // and full-span vertical beams with tall column/fixture sprites!
        const isEruption = th.kind === 'steam-vent';
        const key = isEruption
          ? pickVar(vars.eruptingHazards, this.level.index + i)
          : pickVar(vars.beamHazards, this.level.index + i);
        const baseH = Math.max(40, th.height + 6);
        const img = this.addImg(key, th.x + th.width * 0.5, th.y + th.height, Math.max(30, th.width + 12), baseH, 8);
        img.setOrigin(0.5, 1);
        this.timedHazardItems.push({
          img,
          baseScaleX: img.scaleX,
          baseScaleY: img.scaleY,
          yBottom: th.y + th.height,
          xCenter: th.x + th.width * 0.5,
          isEruption,
        });
      }
    }

    if (this.level.rotatingHazards) {
      for (let i = 0; i < this.level.rotatingHazards.length; i += 1) {
        const hz = this.level.rotatingHazards[i];
        const mountTop = hz.cy <= 395;
        let texKey = hz.kind === 'geometric-blade'
          ? s.rotatingAlt
          : pickVar(vars.rotating, this.level.index + i);
        // Never put a hanging pendulum (mace/anchor) onto a floor-mounted pylon!
        if (!mountTop && PENDULUM_SPECS[texKey]) {
          texKey = vars.rotating[0];
        }
        const spec = mountTop ? PENDULUM_SPECS[texKey] : undefined;
        const isPendulum = Boolean(spec);
        const size = hz.radius * 2;
        const h = spec ? Math.round(size * 1.48) : size;
        const w = spec ? Math.round(h * spec.aspect) : size;
        // Exact top chain-ring pivot locked beneath CEIL_BOTTOM while keeping the ball aligned with (cx, cy).
        const anchorY = spec
          ? Math.max(CEIL_BOTTOM + 12, hz.cy - Math.round(h * spec.normChainLen))
          : hz.cy;
        const img = this.addImg(texKey, hz.cx, anchorY, w, h, 10);
        if (spec) img.setOrigin(spec.originX, spec.originY).setRotation(spec.neutralRad);
        const supportY = mountTop
          ? CEIL_BOTTOM
          : findSolidTopBelow(hz.cx, hz.cy, this.level.solids);
        this.rotatingItems.push({
          img,
          isPendulum,
          neutralRad: spec?.neutralRad ?? 0,
          mountTop,
          anchorY,
          supportY,
        });
      }
    }

    for (let i = 0; i < this.level.lasers.length; i += 1) {
      const l = this.level.lasers[i];
      const key = pickVar(vars.lasers, this.level.index + i);
      const img = this.addImg(key, l.x + l.width * 0.5, l.y + l.height * 0.5, Math.max(26, l.width + 16), Math.max(26, l.height), 9);
      if (l.width < l.height && key.endsWith('laser-beam')) {
        img.setAngle(90);
        img.setDisplaySize(Math.max(26, l.height), Math.max(26, l.width + 16));
      }
      this.laserItems.push({ img, baseX: l.x + l.width * 0.5, baseY: l.y + l.height * 0.5 });
    }

    for (const sw of this.level.switches) {
      this.switchItems.push(
        this.addImg(s.switchObj, sw.x + sw.width * 0.5, sw.y + sw.height * 0.5 - 6, Math.max(30, sw.width + 8), Math.max(30, sw.height + 16), 8),
      );
    }

    for (let i = 0; i < this.level.doors.length; i += 1) {
      const d = this.level.doors[i];
      const key = pickVar(vars.doors, this.level.index + i);
      this.doorItems.push(
        this.addImg(key, d.x + d.width * 0.5, d.y + d.height * 0.5, Math.max(34, d.width + 16), Math.max(44, d.height), 8),
      );
    }

    for (const pb of this.level.phaseBarriers) {
      const baseW = Math.max(34, pb.width + 18);
      const baseH = Math.max(44, pb.height);
      this.phaseBarrierItems.push({
        img: this.addImg(s.phaseBarrier, pb.x + pb.width * 0.5, pb.y + pb.height * 0.5, baseW, baseH, 8),
        baseW,
        baseH,
      });
    }
  }

  /** Draws dynamic physical mounting brackets, chains, hydraulic shafts, rails, and emitter caps. */
  private drawMounts(state: MechanismState): void {
    const g = this.mountGfx;
    const pin = this.pinGfx;
    const p = this.pal;
    const t = state.elapsedSec;
    g.clear();
    pin.clear();

    // A. Moving platform guide rails & end-stop caps.
    for (let i = 0; i < state.movingPlatforms.length; i += 1) {
      const mp = state.movingPlatforms[i];
      const x1 = mp.def.x + mp.def.width * 0.5;
      const y1 = mp.def.y + mp.def.height * 0.5;
      const x2 = mp.def.endX + mp.def.width * 0.5;
      const y2 = mp.def.endY + mp.def.height * 0.5;
      g.lineStyle(3, p.beam, 0.72);
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokePath();
      g.lineStyle(1, p.track, 0.85);
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokePath();
      g.fillStyle(p.trim, 1);
      g.fillCircle(x1, y1, 4);
      g.fillCircle(x2, y2, 4);
    }

    // B. State platform vertical anchor cables (crumbling/bridge/phase/disappearing decks).
    for (let i = 0; i < state.statePlatforms.length; i += 1) {
      const sp = state.statePlatforms[i];
      const def = sp.def;
      const supportY = findSolidTopBelow(def.x + def.width * 0.5, def.y + def.height, this.level.solids);
      const isGone = sp.phase === 'gone';
      g.lineStyle(2, p.beam, isGone ? 0.2 : 0.72);
      // Side anchor struts down into floor/deck below.
      g.beginPath();
      g.moveTo(def.x + 8, def.y + def.height);
      g.lineTo(def.x + 8, supportY);
      g.moveTo(def.x + def.width - 8, def.y + def.height);
      g.lineTo(def.x + def.width - 8, supportY);
      g.strokePath();
      g.fillStyle(p.trim, isGone ? 0.35 : 1);
      g.fillRect(def.x + 4, supportY - 4, 8, 5);
      g.fillRect(def.x + def.width - 12, supportY - 4, 8, 5);
    }

    // C. Rotating hazards: ceiling chain/strut OR floor steel pylon stanchion.
    if (this.level.rotatingHazards) {
      for (let i = 0; i < this.level.rotatingHazards.length; i += 1) {
        const hz = this.level.rotatingHazards[i];
        const meta = this.rotatingItems[i];
        if (!meta) continue;
        if (meta.mountTop) {
          if (this.level.worldId === 'world-04') {
            g.lineStyle(3, p.accent, 0.35 + Math.sin(t * 5 + i) * 0.12);
            g.beginPath();
            g.moveTo(hz.cx, CEIL_BOTTOM);
            g.lineTo(hz.cx, meta.anchorY);
            g.strokePath();
          }
          g.lineStyle(5, p.beam, 1);
          g.beginPath();
          g.moveTo(hz.cx, CEIL_BOTTOM);
          g.lineTo(hz.cx, meta.anchorY);
          g.strokePath();
          g.lineStyle(2, p.trim, 0.9);
          g.beginPath();
          g.moveTo(hz.cx, CEIL_BOTTOM);
          g.lineTo(hz.cx, meta.anchorY);
          g.strokePath();
          g.fillStyle(p.trim, 1);
          g.fillRect(hz.cx - 12, CEIL_BOTTOM - 2, 24, 9);
          g.fillStyle(p.accent, 0.9);
          g.fillRect(hz.cx - 4, CEIL_BOTTOM + 2, 8, 3);
          if (meta.isPendulum) {
            // Riveted steel shackle pivot pin drawn cleanly INSIDE the top chain ring (above sprite layer).
            pin.fillStyle(p.beam, 1);
            pin.fillCircle(hz.cx, meta.anchorY, 6);
            pin.fillStyle(0xb2a59e, 1);
            pin.fillCircle(hz.cx, meta.anchorY, 3.6);
            pin.fillStyle(p.accent, 1);
            pin.fillCircle(hz.cx, meta.anchorY, 1.6);
          }
        } else {
          // Grounded floor stanchion pylon.
          g.fillStyle(p.beam, 1);
          g.fillRect(hz.cx - 7, hz.cy, 14, meta.supportY - hz.cy);
          g.fillStyle(p.trim, 1);
          g.fillRect(hz.cx - 2, hz.cy, 4, meta.supportY - hz.cy);
          g.fillRect(hz.cx - 14, meta.supportY - 7, 28, 8);
          g.fillStyle(p.accent, 0.9);
          g.fillRect(hz.cx - 6, meta.supportY - 4, 12, 2);
        }
      }
    }

    // D. Moving hazards: dynamic telescoping hydraulic shaft / chain to CEIL_BOTTOM.
    for (let i = 0; i < state.movingHazards.length; i += 1) {
      const mh = state.movingHazards[i];
      const cx = mh.x + mh.def.width * 0.5;
      const topY = mh.y + 4;
      const shaftW = mh.def.kind === 'piston' ? 14 : 6;
      g.fillStyle(p.beam, 1);
      g.fillRect(cx - shaftW * 0.5, CEIL_BOTTOM, shaftW, Math.max(4, topY - CEIL_BOTTOM));
      g.fillStyle(p.trim, 1);
      g.fillRect(cx - shaftW * 0.25, CEIL_BOTTOM, Math.max(2, shaftW * 0.5), Math.max(4, topY - CEIL_BOTTOM));
      // Ceiling housing bracket.
      g.fillStyle(p.nozzle, 1);
      g.fillRect(cx - 16, CEIL_BOTTOM - 2, 32, 10);
      g.fillStyle(p.accent, 0.9);
      g.fillRect(cx - 8, CEIL_BOTTOM + 3, 16, 2);
    }

    // E. Falling hazards: ceiling release bracket + taut chain while armed/warning, snapped stub while falling.
    for (let i = 0; i < state.fallingHazards.length; i += 1) {
      const fh = state.fallingHazards[i];
      const cx = fh.x + fh.def.width * 0.5;
      g.fillStyle(p.nozzle, 1);
      g.fillRect(cx - 16, CEIL_BOTTOM - 2, 32, 9);
      if (fh.phase === 'armed' || fh.phase === 'warning') {
        const lineCol = fh.phase === 'warning' ? 0xffd166 : p.trim;
        g.lineStyle(2.5, lineCol, fh.phase === 'warning' ? 0.95 : 0.85);
        g.beginPath();
        g.moveTo(cx, CEIL_BOTTOM + 6);
        g.lineTo(cx, fh.y + 6);
        g.strokePath();
      } else {
        g.lineStyle(2, p.trim, 0.65);
        g.beginPath();
        g.moveTo(cx, CEIL_BOTTOM + 6);
        g.lineTo(cx, CEIL_BOTTOM + 18);
        g.strokePath();
      }
    }

    // F. Timed hazards: floor nozzle housing for eruptions, top/bottom emitter caps for vertical beams.
    if (this.level.timedHazards) {
      for (let i = 0; i < this.level.timedHazards.length; i += 1) {
        const th = this.level.timedHazards[i];
        const phase = state.timedHazardPhases[th.id] ?? 'idle';
        const cx = th.x + th.width * 0.5;
        if (th.kind === 'steam-vent') {
          const baseY = th.y + th.height;
          const glow = phase === 'active' ? 1 : phase === 'warning' ? 0.75 + Math.sin(t * 28) * 0.25 : 0.28;
          g.fillStyle(p.nozzle, 1);
          g.fillRect(cx - th.width * 0.72, baseY - 14, th.width * 1.44, 16);
          g.fillStyle(p.trim, 1);
          g.fillRect(cx - th.width * 0.55, baseY - 18, th.width * 1.1, 6);
          g.fillStyle(p.accent, glow);
          g.fillRect(cx - th.width * 0.38, baseY - 9, th.width * 0.76, 4);
        } else {
          const capCol = phase === 'active' ? p.accent : phase === 'warning' ? 0xffd166 : p.trim;
          g.fillStyle(p.nozzle, 1);
          g.fillRect(cx - 14, th.y - 2, 28, 10);
          g.fillRect(cx - 14, th.y + th.height - 8, 28, 10);
          g.fillStyle(capCol, phase === 'idle' ? 0.45 : 0.95);
          g.fillRect(cx - 8, th.y + 3, 16, 3);
          g.fillRect(cx - 8, th.y + th.height - 5, 16, 3);
        }
      }
    }

    // G. Lasers & Phase Barriers: solid emitter caps at top and bottom.
    for (const l of this.level.lasers) {
      const cx = l.x + l.width * 0.5;
      g.fillStyle(p.nozzle, 1);
      g.fillRect(cx - 12, l.y - 2, 24, 9);
      g.fillRect(cx - 12, l.y + l.height - 7, 24, 9);
      g.fillStyle(p.accent, state.lasersActive[l.id] ? 1 : 0.3);
      g.fillRect(cx - 6, l.y + 3, 12, 2);
      g.fillRect(cx - 6, l.y + l.height - 4, 12, 2);
    }
    for (const pb of this.level.phaseBarriers) {
      const cx = pb.x + pb.width * 0.5;
      g.fillStyle(p.nozzle, 1);
      g.fillRect(cx - 14, pb.y - 2, 28, 9);
      g.fillRect(cx - 14, pb.y + pb.height - 7, 28, 9);
    }
  }

  sync(state: MechanismState, canCrossPhaseBarrier: boolean): void {
    const t = state.elapsedSec;

    // Update dynamic physical mounts (pistons, falling chains, moving platforms, glowing collars).
    this.drawMounts(state);

    // 1. Moving platforms: gentle hover bob shimmer.
    for (let i = 0; i < state.movingPlatforms.length; i += 1) {
      const mp = state.movingPlatforms[i];
      const bob = Math.sin(t * 5 + i) * 1.2;
      this.movingPlatItems[i]?.setPosition(mp.x + mp.def.width * 0.5, mp.y + mp.def.height * 0.5 + 2 + bob);
    }

    // 2. Crumbling / disappearing platforms: urgent shake & flicker telegraph.
    for (let i = 0; i < state.statePlatforms.length; i += 1) {
      const sp = state.statePlatforms[i];
      const img = this.statePlatItems[i];
      if (!img) continue;
      if (sp.phase === 'gone') {
        img.setAlpha(0.14).setPosition(sp.def.x + sp.def.width * 0.5, sp.def.y + sp.def.height * 0.5 + 2);
      } else if (sp.phase === 'warning') {
        const shakeX = Math.sin(t * 58) * 3.5;
        const shakeY = Math.cos(t * 42) * 1.5;
        img.setAlpha(Math.floor(t * 18) % 2 === 0 ? 0.5 : 1)
          .setPosition(sp.def.x + sp.def.width * 0.5 + shakeX, sp.def.y + sp.def.height * 0.5 + 2 + shakeY);
      } else {
        img.setAlpha(1).setPosition(sp.def.x + sp.def.width * 0.5, sp.def.y + sp.def.height * 0.5 + 2);
      }
    }

    // 3. Moving hazards: pendulum sway (mace/anchor), chomper lunge/bite, hydraulic piston pulse.
    for (let i = 0; i < state.movingHazards.length; i += 1) {
      const mh = state.movingHazards[i];
      const item = this.movingHazardItems[i];
      if (!item) continue;
      item.img.setPosition(mh.x + mh.def.width * 0.5, mh.y + mh.def.height * 0.5);
      if (item.isPendulum) {
        item.img.setRotation(item.neutralRad + Math.sin(t * 2.6 + i * 1.3) * 0.48);
        this.pinGfx.fillStyle(this.pal.beam, 1);
        this.pinGfx.fillCircle(mh.x + mh.def.width * 0.5, mh.y + mh.def.height * 0.5, 5);
        this.pinGfx.fillStyle(0xb2a59e, 1);
        this.pinGfx.fillCircle(mh.x + mh.def.width * 0.5, mh.y + mh.def.height * 0.5, 3);
        this.pinGfx.fillStyle(this.pal.accent, 1);
        this.pinGfx.fillCircle(mh.x + mh.def.width * 0.5, mh.y + mh.def.height * 0.5, 1.4);
      } else if (item.isChomper) {
        const bite = Math.abs(Math.sin(t * 5.2 + i));
        item.img.setDisplaySize(item.baseW * (0.94 + bite * 0.14), item.baseH * (1.06 - bite * 0.12));
      }
    }

    // 4. Falling boulders / icicles / spore-pods / asteroids: warning shake + drop tumble!
    for (let i = 0; i < state.fallingHazards.length; i += 1) {
      const fh = state.fallingHazards[i];
      const item = this.fallingHazardItems[i];
      if (!item) continue;
      const shake = fh.phase === 'warning' ? Math.sin(t * 64) * 3.8 : 0;
      item.img.setPosition(fh.x + fh.def.width * 0.5 + shake, fh.y + fh.def.height * 0.5);
      if (item.tumbles && fh.phase === 'falling') {
        item.img.setRotation(t * 6.5 + i);
      } else if (fh.phase === 'armed') {
        item.img.setRotation(0);
      }
      item.img.setAlpha(fh.phase === 'impacted' ? 0.68 : 1);
    }

    // 5. Timed geysers / cryo plumes / toxic plumes / solar flares & solid vertical beams.
    if (this.level.timedHazards) {
      for (let i = 0; i < this.level.timedHazards.length; i += 1) {
        const th = this.level.timedHazards[i];
        const item = this.timedHazardItems[i];
        if (!item) continue;
        const phase = state.timedHazardPhases[th.id] ?? 'idle';
        if (item.isEruption) {
          if (phase === 'idle') {
            item.img
              .setAlpha(0.24)
              .setPosition(item.xCenter, item.yBottom)
              .setScale(item.baseScaleX * 0.9, item.baseScaleY * 0.22)
              .clearTint();
          } else if (phase === 'warning') {
            const jitter = Math.sin(t * 42) * 2;
            item.img
              .setAlpha(0.62 + Math.sin(t * 26) * 0.2)
              .setPosition(item.xCenter + jitter, item.yBottom)
              .setScale(
                item.baseScaleX * (1.0 + Math.sin(t * 32) * 0.06),
                item.baseScaleY * (0.4 + Math.abs(Math.sin(t * 14)) * 0.14),
              )
              .clearTint();
          } else {
            const surge = 0.96 + Math.sin(t * 28 + i) * 0.05;
            item.img
              .setAlpha(1)
              .setPosition(item.xCenter, item.yBottom)
              .setScale(item.baseScaleX * (1.0 + Math.sin(t * 18) * 0.05), item.baseScaleY * surge)
              .clearTint();
          }
        } else {
          if (phase === 'idle') {
            item.img
              .setAlpha(0.42)
              .setPosition(item.xCenter, item.yBottom)
              .setScale(item.baseScaleX, item.baseScaleY)
              .setTint(0x666677);
          } else if (phase === 'warning') {
            const jitter = Math.sin(t * 46) * 1.6;
            item.img
              .setAlpha(0.78 + Math.sin(t * 24) * 0.18)
              .setPosition(item.xCenter + jitter, item.yBottom)
              .setScale(item.baseScaleX * (1.0 + Math.sin(t * 28) * 0.03), item.baseScaleY)
              .setTint(0xffcc66);
          } else {
            const throb = 0.98 + Math.sin(t * 26 + i) * 0.025;
            item.img
              .setAlpha(1)
              .setPosition(item.xCenter, item.yBottom)
              .setScale(item.baseScaleX * (1.02 + Math.sin(t * 20 + i) * 0.03), item.baseScaleY * throb)
              .clearTint();
          }
        }
      }
    }

    // 6. Rotating saws / plasma rings / shurikens / pendulums.
    if (this.level.rotatingHazards) {
      for (let i = 0; i < this.level.rotatingHazards.length; i += 1) {
        const hz = this.level.rotatingHazards[i];
        const item = this.rotatingItems[i];
        if (!item) continue;
        if (item.isPendulum) {
          item.img.setRotation(item.neutralRad + Math.sin(t * hz.angularSpeedRad * 0.65 + i) * 0.56);
        } else {
          item.img.setRotation(t * hz.angularSpeedRad + (hz.phaseOffsetRad ?? 0));
        }
      }
    }

    // 7. Lasers / drills / chain-saws: active pulse & micro-vibration.
    for (let i = 0; i < this.level.lasers.length; i += 1) {
      const l = this.level.lasers[i];
      const item = this.laserItems[i];
      if (!item) continue;
      const active = Boolean(state.lasersActive[l.id]);
      if (active) {
        item.img.setAlpha(0.88 + Math.sin(t * 48) * 0.12);
        item.img.setPosition(item.baseX + Math.sin(t * 60 + i) * 1.4, item.baseY);
        item.img.clearTint();
      } else {
        item.img.setAlpha(0.22).setPosition(item.baseX, item.baseY).setTint(0x555566);
      }
    }

    // 8. Switches: crisp flip & emerald glow when pressed.
    for (let i = 0; i < this.level.switches.length; i += 1) {
      const sw = this.level.switches[i];
      const img = this.switchItems[i];
      if (!img) continue;
      const pressed = Boolean(state.switchesPressed[sw.id]);
      img.setFlipX(pressed);
      if (pressed) img.setTint(0x38d9a9);
      else img.clearTint();
    }

    // 9. Doors: smooth open fade.
    for (let i = 0; i < this.level.doors.length; i += 1) {
      const d = this.level.doors[i];
      const img = this.doorItems[i];
      if (!img) continue;
      const open = Boolean(state.doorsOpen[d.id]);
      img.setAlpha(open ? 0.2 : 1);
      if (open) img.setTint(0x38d9a9);
      else img.clearTint();
    }

    // 10. Phase barriers & portals: hypnotic breathing pulse.
    for (let i = 0; i < this.level.phaseBarriers.length; i += 1) {
      const pb = this.level.phaseBarriers[i];
      const item = this.phaseBarrierItems[i];
      if (!item) continue;
      const active = state.phaseBarriersActive[pb.id] !== false;
      const pulse = 1 + Math.sin(t * 4.2 + i) * 0.04;
      item.img.setDisplaySize(item.baseW * pulse, item.baseH * pulse);
      item.img.setAlpha(!active ? 0.14 : canCrossPhaseBarrier ? 0.36 : 0.88 + Math.sin(t * 6) * 0.1);
    }
  }

  destroy(): void {
    this.mountGfx.destroy();
    this.pinGfx.destroy();
    for (const s of this.staticItems) s.obj.destroy();
    this.staticItems.length = 0;
    for (const i of this.movingPlatItems) i.destroy();
    this.movingPlatItems.length = 0;
    for (const i of this.statePlatItems) i.destroy();
    this.statePlatItems.length = 0;
    for (const i of this.movingHazardItems) i.img.destroy();
    this.movingHazardItems.length = 0;
    for (const i of this.fallingHazardItems) i.img.destroy();
    this.fallingHazardItems.length = 0;
    for (const i of this.timedHazardItems) i.img.destroy();
    this.timedHazardItems.length = 0;
    for (const i of this.rotatingItems) i.img.destroy();
    this.rotatingItems.length = 0;
    for (const i of this.laserItems) i.img.destroy();
    this.laserItems.length = 0;
    for (const i of this.switchItems) i.destroy();
    this.switchItems.length = 0;
    for (const i of this.doorItems) i.destroy();
    this.doorItems.length = 0;
    for (const i of this.phaseBarrierItems) i.img.destroy();
    this.phaseBarrierItems.length = 0;
  }
}
