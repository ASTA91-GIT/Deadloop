import Phaser from 'phaser';
import {
  BUILTIN_SKINS,
  hexStringToInt,
  PaletteSkinDefinition,
  SkinDefinition,
  SpriteSheetSkinDefinition,
} from '../characters/SkinFormat';
import { PALETTE } from '../core/Constants';
import { saveManager } from '../core/SaveManager';
import { PlayerPhysicsInput, PlayerPhysicsState, SolidRect } from '../physics/CollisionTypes';
import { DEFAULT_PHYSICS_CONFIG, PhysicsConfig } from '../physics/PhysicsConfig';
import { PlayerPhysics } from '../physics/PlayerPhysics';

export const HERO_CYBER_TEXTURE = 'hero-cyber';
export const HERO_NOVA_TEXTURE = 'hero-cyber-nova';
const HERO_SPRITE_HEIGHT = 50;
const HERO_SPRITE_ASPECT = 93 / 234;

interface ScarfNode {
  x: number;
  y: number;
}

interface DustParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: number;
}

interface GhostFrame {
  active: boolean;
  x: number;
  y: number;
  flipX: boolean;
  rotation: number;
  scaleX: number;
  scaleY: number;
  life: number;
  maxLife: number;
  sprite: Phaser.GameObjects.Image;
}

interface ResolvedColors {
  outline: number;
  hair: number;
  hairHighlight: number;
  skin: number;
  coat: number;
  coatTrim: number;
  coatShade: number;
  scarf: number;
  scarfAlt: number;
  pants: number;
  shoes: number;
  visor: number;
  particle: number;
}

export interface PlayerEventHooks {
  onJump?: () => void;
  onWallJump?: () => void;
  onLand?: (impact: number) => void;
}

const MAX_PARTICLES = 28;
const MAX_GHOSTS = 5;

function resolvePalette(def: PaletteSkinDefinition): ResolvedColors {
  const c = def.colors;
  return {
    outline: hexStringToInt(c.outline),
    hair: hexStringToInt(c.hair),
    hairHighlight: hexStringToInt(c.hairHighlight),
    skin: hexStringToInt(c.skin),
    coat: hexStringToInt(c.coat),
    coatTrim: hexStringToInt(c.coatTrim),
    coatShade: hexStringToInt(c.coatShade),
    scarf: hexStringToInt(c.scarf),
    scarfAlt: hexStringToInt(c.scarfAlt),
    pants: hexStringToInt(c.pants),
    shoes: hexStringToInt(c.shoes),
    visor: hexStringToInt(c.visor),
    particle: hexStringToInt(c.particle),
  };
}

export function getBuiltinHeroTextureKey(skinId: string): string | null {
  if (skinId === BUILTIN_SKINS.male.id) return HERO_CYBER_TEXTURE;
  if (skinId === BUILTIN_SKINS.female.id) return HERO_NOVA_TEXTURE;
  return null;
}

export function ensureSpriteSheetTexture(
  scene: Phaser.Scene,
  skin: SpriteSheetSkinDefinition,
  onReady: (textureKey: string) => void,
): void {
  const key = `custom-skin-${skin.id}`;
  if (scene.textures.exists(key)) {
    onReady(key);
    return;
  }

  const img = new Image();
  img.onload = () => {
    if (!scene.sys || !scene.textures) return;
    if (!scene.textures.exists(key)) {
      scene.textures.addSpriteSheet(key, img, {
        frameWidth: skin.frameWidth,
        frameHeight: skin.frameHeight,
      });
    }
    onReady(key);
  };
  img.src = skin.imageDataUrl;
}

/**
 * Player entity rendering:
 *  - Built-in KAI / NOVA: crisp pixel-art cyber armor sprites with lean, bob,
 *    squash/stretch, glowing energy afterimages, and matching dust sparks.
 *  - Custom JSON palette skins: articulated scarf hero recolored to user hexes.
 *  - Custom PNG spritesheets: 6-frame 32x32 pixel-art animation.
 */
export class Player {
  readonly physics: PlayerPhysics;
  private readonly scene: Phaser.Scene;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly debugGraphics: Phaser.GameObjects.Graphics;
  private readonly heroSprite: Phaser.GameObjects.Image;
  private readonly customSprite: Phaser.GameObjects.Image;
  private readonly ghosts: GhostFrame[] = [];
  private ghostCursor = 0;
  private ghostSpawnTimer = 0;

  private readonly spawnX: number;
  private readonly spawnY: number;
  private readonly hooks: PlayerEventHooks;

  private activeSkin: SkinDefinition = BUILTIN_SKINS.male;
  private colors: ResolvedColors = resolvePalette(BUILTIN_SKINS.male);
  private builtinTextureKey: string | null = null;
  private customTextureKey: string | null = null;
  private scarf: ScarfNode[] = [];
  private readonly particles: DustParticle[] = [];
  private particleCursor = 0;

  private animTime = 0;
  private stridePhase = 0;
  private scaleX = 1;
  private scaleY = 1;
  private tiltRad = 0;
  private wasGrounded = false;
  private slideDustTimer = 0;
  private runDustTimer = 0;

  constructor(
    scene: Phaser.Scene,
    spawnX: number,
    spawnY: number,
    config: PhysicsConfig = DEFAULT_PHYSICS_CONFIG,
    skin: SkinDefinition = BUILTIN_SKINS.male,
    hooks: PlayerEventHooks = {},
  ) {
    this.scene = scene;
    this.spawnX = spawnX;
    this.spawnY = spawnY;
    this.hooks = hooks;
    this.physics = new PlayerPhysics(spawnX, spawnY, config);

    this.graphics = scene.add.graphics();
    this.graphics.setDepth(12);
    this.debugGraphics = scene.add.graphics();
    this.debugGraphics.setDepth(24);

    // Pooled translucent energy afterimages behind hero sprite.
    for (let i = 0; i < MAX_GHOSTS; i += 1) {
      const sp = scene.add.image(spawnX, spawnY, HERO_CYBER_TEXTURE);
      sp.setOrigin(0.5, 1);
      sp.setDepth(11);
      sp.setVisible(false);
      this.ghosts.push({
        active: false,
        x: spawnX,
        y: spawnY,
        flipX: false,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        life: 0,
        maxLife: 0.18,
        sprite: sp,
      });
    }

    this.heroSprite = scene.add.image(spawnX, spawnY, HERO_CYBER_TEXTURE);
    this.heroSprite.setOrigin(0.5, 1);
    this.heroSprite.setDepth(13);
    this.heroSprite.setVisible(false);

    this.customSprite = scene.add.image(spawnX, spawnY, '__DEFAULT');
    this.customSprite.setOrigin(0.5, 1);
    this.customSprite.setDepth(13);
    this.customSprite.setVisible(false);

    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        life: 0,
        maxLife: 0.3,
        color: PALETTE.concreteTopHex,
      });
    }

    this.applySkin(skin);
    this.render(1, false);
  }

  get state(): Readonly<PlayerPhysicsState> {
    return this.physics.state;
  }

  private getAccentColor(): number {
    if (this.activeSkin.id === BUILTIN_SKINS.female.id) return 0xff4d6d;
    if (this.activeSkin.id === BUILTIN_SKINS.male.id) return 0x22e8ff;
    return this.colors.particle;
  }

  applySkin(skin: SkinDefinition): void {
    this.activeSkin = skin;
    this.customTextureKey = null;
    this.builtinTextureKey = null;
    this.customSprite.setVisible(false);
    this.heroSprite.setVisible(false);

    for (const gh of this.ghosts) {
      gh.active = false;
      gh.sprite.setVisible(false);
    }

    const builtinKey = getBuiltinHeroTextureKey(skin.id);
    if (builtinKey && this.scene.textures.exists(builtinKey)) {
      this.builtinTextureKey = builtinKey;
      this.heroSprite.setTexture(builtinKey);
      this.heroSprite.setDisplaySize(HERO_SPRITE_HEIGHT * HERO_SPRITE_ASPECT, HERO_SPRITE_HEIGHT);
      this.heroSprite.setVisible(true);
      this.colors = resolvePalette(skin as PaletteSkinDefinition);
      this.rebuildScarf(0, this.physics.state.x, this.physics.state.y);
      return;
    }

    if (skin.type === 'palette') {
      this.colors = resolvePalette(skin);
      this.rebuildScarf(skin.scarfLength, this.physics.state.x, this.physics.state.y);
    } else {
      this.colors = resolvePalette(BUILTIN_SKINS.male);
      this.rebuildScarf(0, this.physics.state.x, this.physics.state.y);
      ensureSpriteSheetTexture(this.scene, skin, (key) => {
        if (this.activeSkin.id !== skin.id) return;
        this.customTextureKey = key;
        this.customSprite.setTexture(key, 0);
        this.customSprite.setVisible(true);
      });
    }
  }

  private rebuildScarf(count: number, x: number, y: number): void {
    this.scarf = [];
    for (let i = 0; i < count; i += 1) {
      this.scarf.push({ x: x + 11 - i * 4, y: y + 13 });
    }
  }

  reset(solids: readonly SolidRect[], x: number = this.spawnX, y: number = this.spawnY): void {
    this.physics.reset(x, y);
    this.physics.refreshContacts(solids);
    this.animTime = 0;
    this.stridePhase = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.tiltRad = 0;
    this.wasGrounded = this.physics.state.grounded;
    this.slideDustTimer = 0;
    this.runDustTimer = 0;
    this.ghostSpawnTimer = 0;

    for (const gh of this.ghosts) {
      gh.active = false;
      gh.sprite.setVisible(false);
    }
    for (let i = 0; i < this.scarf.length; i += 1) {
      this.scarf[i].x = x + 11 - i * 4;
      this.scarf[i].y = y + 13;
    }
    for (let i = 0; i < this.particles.length; i += 1) {
      this.particles[i].active = false;
    }
    this.render(1, false);
  }

  step(input: PlayerPhysicsInput, solids: readonly SolidRect[], dtSec: number): void {
    const prevVy = this.physics.state.vy;
    const prevGrounded = this.physics.state.grounded;
    const prevState = this.physics.state.movementState;

    this.physics.step(input, solids, dtSec);

    const s = this.physics.state;
    this.animTime += dtSec;

    const particlesOn = saveManager.current.settings.particlesEnabled;
    const accent = this.getAccentColor();

    if (prevGrounded && !s.grounded && s.vy < -150) {
      this.scaleX = 0.8;
      this.scaleY = 1.2;
      this.hooks.onJump?.();
      if (particlesOn) {
        this.emitBurst(s.x + s.width * 0.5, s.y + s.height, 6, accent, 1.05);
      }
    } else if (!this.wasGrounded && s.grounded) {
      const impact = Math.min(1, Math.abs(prevVy) / 520);
      this.scaleX = 1 + 0.24 * impact;
      this.scaleY = 1 - 0.2 * impact;
      this.hooks.onLand?.(impact);
      if (particlesOn) {
        this.emitBurst(s.x + s.width * 0.5, s.y + s.height, 6, accent, 0.75 + impact * 0.6);
      }
    } else if (prevState !== 'wall-jump' && s.movementState === 'wall-jump') {
      this.scaleX = 0.78;
      this.scaleY = 1.2;
      this.hooks.onWallJump?.();
      if (particlesOn) {
        const wallX = s.vx > 0 ? s.x : s.x + s.width;
        this.emitBurst(wallX, s.y + s.height * 0.55, 7, accent, 1.2);
      }
    }

    if (particlesOn && s.wallSliding) {
      this.slideDustTimer += dtSec;
      if (this.slideDustTimer >= 0.05) {
        this.slideDustTimer = 0;
        const wallX = s.touchingWallLeft ? s.x : s.x + s.width;
        this.spawnParticle(
          wallX,
          s.y + 8 + ((this.animTime * 197) % 14),
          -s.wallContactSide * 30,
          -40,
          3,
          0.26,
          accent,
        );
      }
    } else {
      this.slideDustTimer = 0;
    }

    if (particlesOn && s.grounded && Math.abs(s.vx) > 150) {
      this.runDustTimer += dtSec;
      if (this.runDustTimer >= 0.1) {
        this.runDustTimer = 0;
        this.spawnParticle(
          s.x + s.width * 0.5 - s.facing * 5,
          s.y + s.height - 1,
          -s.facing * 36,
          -22,
          3,
          0.22,
          accent,
        );
      }
    } else {
      this.runDustTimer = 0;
    }

    if (s.grounded && Math.abs(s.vx) > 12) {
      this.stridePhase += (Math.abs(s.vx) / 280) * dtSec * 15;
    } else {
      this.stridePhase = 0;
    }

    // Dynamic lean angle for expressive cyber-armor motion.
    let targetTilt = 0;
    if (s.wallSliding) {
      targetTilt = s.wallContactSide * -0.14;
    } else if (!s.grounded) {
      targetTilt = (s.vx / 280) * 0.16;
    } else if (Math.abs(s.vx) > 15) {
      targetTilt = (s.vx / 280) * 0.12;
    }
    this.tiltRad += (targetTilt - this.tiltRad) * Math.min(1, dtSec * 14);

    // Spawn sleek cyan/coral afterimages when airborne or moving swiftly.
    if (this.builtinTextureKey && particlesOn) {
      const fast = Math.hypot(s.vx, s.vy) > 240 || s.movementState === 'wall-jump';
      if (fast) {
        this.ghostSpawnTimer += dtSec;
        if (this.ghostSpawnTimer >= 0.045) {
          this.ghostSpawnTimer = 0;
          this.spawnGhost(accent);
        }
      } else {
        this.ghostSpawnTimer = 0;
      }
    }

    const recover = Math.min(1, dtSec * 14);
    this.scaleX += (1 - this.scaleX) * recover;
    this.scaleY += (1 - this.scaleY) * recover;

    this.wasGrounded = s.grounded;
    this.updateScarf(dtSec);
    this.updateParticles(dtSec);
    this.updateGhosts(dtSec);
  }

  private spawnGhost(tint: number): void {
    if (!this.builtinTextureKey) return;
    const gh = this.ghosts[this.ghostCursor];
    this.ghostCursor = (this.ghostCursor + 1) % MAX_GHOSTS;
    const s = this.physics.state;
    gh.active = true;
    gh.x = s.x + s.width * 0.5;
    gh.y = s.y + s.height + 1;
    gh.flipX = s.facing < 0;
    gh.rotation = this.tiltRad;
    gh.scaleX = this.scaleX;
    gh.scaleY = this.scaleY;
    gh.life = gh.maxLife;
    gh.sprite.setTexture(this.builtinTextureKey);
    gh.sprite.setTint(tint);
    gh.sprite.setDisplaySize(
      HERO_SPRITE_HEIGHT * HERO_SPRITE_ASPECT * gh.scaleX,
      HERO_SPRITE_HEIGHT * gh.scaleY,
    );
    gh.sprite.setPosition(gh.x, gh.y);
    gh.sprite.setFlipX(gh.flipX);
    gh.sprite.setRotation(gh.rotation);
    gh.sprite.setAlpha(0.38);
    gh.sprite.setVisible(true);
  }

  private updateGhosts(dtSec: number): void {
    for (let i = 0; i < this.ghosts.length; i += 1) {
      const gh = this.ghosts[i];
      if (!gh.active) continue;
      gh.life -= dtSec;
      if (gh.life <= 0) {
        gh.active = false;
        gh.sprite.setVisible(false);
        continue;
      }
      gh.sprite.setAlpha((gh.life / gh.maxLife) * 0.34);
    }
  }

  private updateScarf(dtSec: number): void {
    if (this.scarf.length === 0) return;
    const s = this.physics.state;
    this.scarf[0].x = s.x + s.width * 0.5 - s.facing * 3;
    this.scarf[0].y = s.y + 13;

    const segLen = 4.4;
    const breeze = Math.sin(this.animTime * 6.5) * 18;
    const dragX = -s.facing * 38 - s.vx * 0.14;
    const dragY = s.wallSliding ? -40 : s.vy < 0 ? 35 : -24;

    for (let i = 1; i < this.scarf.length; i += 1) {
      const prev = this.scarf[i - 1];
      const cur = this.scarf[i];
      cur.x += (dragX + breeze * (i * 0.22)) * dtSec;
      cur.y += (dragY + Math.cos(this.animTime * 9 + i * 0.9) * 16) * dtSec;

      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      if (dist > segLen) {
        const k = segLen / dist;
        cur.x = prev.x + dx * k;
        cur.y = prev.y + dy * k;
      }
    }
  }

  private emitBurst(cx: number, cy: number, count: number, color: number, power: number): void {
    for (let i = 0; i < count; i += 1) {
      const spread = (i / Math.max(1, count - 1) - 0.5) * 2;
      this.spawnParticle(
        cx + spread * 5,
        cy - 2,
        spread * 75 * power,
        (-28 - (i % 3) * 18) * power,
        3 + (i % 2),
        0.24 + (i % 2) * 0.09,
        color,
      );
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: number,
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
  }

  private updateParticles(dtSec: number): void {
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dtSec;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vx *= 0.92;
      p.vy += 45 * dtSec;
    }
  }

  render(alpha: number, showDebug: boolean): void {
    const s = this.physics.state;
    const t = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
    const rx = s.prevX + (s.x - s.prevX) * t;
    const ry = s.prevY + (s.y - s.prevY) * t;
    const g = this.graphics;
    g.clear();

    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      if (!p.active) continue;
      const ratio = p.life / p.maxLife;
      const sz = Math.max(1, p.size * ratio);
      g.fillStyle(p.color, ratio * 0.92);
      g.fillRect(p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
    }

    if (s.grounded) {
      g.fillStyle(0x0b0814, 0.42);
      g.fillEllipse(rx + s.width * 0.5, ry + s.height + 1, 22, 5);
    }

    // 1. Built-in uploaded cyber-armor pixel sprite (KAI / NOVA).
    if (this.builtinTextureKey) {
      this.customSprite.setVisible(false);
      this.heroSprite.setVisible(true);

      const isRunning = s.grounded && Math.abs(s.vx) > 12;
      const idleBreath = s.grounded && !isRunning ? 1 + Math.sin(this.animTime * 4) * 0.025 : 1;
      const strideBob = isRunning ? Math.abs(Math.sin(this.stridePhase)) * -3.5 : 0;

      const baseW = HERO_SPRITE_HEIGHT * HERO_SPRITE_ASPECT;
      const baseH = HERO_SPRITE_HEIGHT;
      this.heroSprite.setDisplaySize(
        baseW * this.scaleX,
        baseH * this.scaleY * idleBreath,
      );
      this.heroSprite.setPosition(rx + s.width * 0.5, ry + s.height + 1 + strideBob);
      this.heroSprite.setFlipX(s.facing < 0);
      this.heroSprite.setRotation(this.tiltRad);

      // Subtle glowing aura halo around torso/visor.
      g.fillStyle(this.getAccentColor(), 0.14);
      g.fillCircle(rx + s.width * 0.5, ry + s.height - 32 + strideBob, 16);
    } else if (this.activeSkin.type === 'spritesheet' && this.customTextureKey) {
      this.heroSprite.setVisible(false);
      let frameIdx = 0;
      if (s.wallSliding) {
        frameIdx = 5;
      } else if (!s.grounded) {
        frameIdx = s.vy < 0 ? 3 : 4;
      } else if (Math.abs(s.vx) > 12) {
        frameIdx = Math.sin(this.stridePhase) >= 0 ? 1 : 2;
      }

      this.customSprite.setVisible(true);
      this.customSprite.setPosition(rx + s.width * 0.5, ry + s.height + 1);
      this.customSprite.setFrame(frameIdx);
      this.customSprite.setFlipX(s.facing < 0);
      this.customSprite.setScale(this.scaleX, this.scaleY);
    } else {
      this.heroSprite.setVisible(false);
      this.customSprite.setVisible(false);
      this.renderPaletteHero(g, rx, ry);
    }

    const dg = this.debugGraphics;
    dg.clear();
    if (!showDebug) return;

    dg.lineStyle(1.5, PALETTE.successHex, 0.95);
    dg.strokeRect(s.x, s.y, s.width, s.height);

    const cx = s.x + s.width * 0.5;
    const cy = s.y + s.height * 0.5;
    dg.lineStyle(2, PALETTE.amberHex, 1);
    dg.beginPath();
    dg.moveTo(cx, cy);
    dg.lineTo(cx + s.vx * 0.08, cy + s.vy * 0.08);
    dg.strokePath();

    if (s.grounded) {
      dg.lineStyle(2.5, PALETTE.thinDeckLightHex, 1);
      dg.beginPath();
      dg.moveTo(s.x, s.y + s.height + 1);
      dg.lineTo(s.x + s.width, s.y + s.height + 1);
      dg.strokePath();
    }
    if (s.touchingWallLeft) {
      dg.lineStyle(2.5, PALETTE.wallGripHex, 1);
      dg.beginPath();
      dg.moveTo(s.x - 1, s.y);
      dg.lineTo(s.x - 1, s.y + s.height);
      dg.strokePath();
    }
    if (s.touchingWallRight) {
      dg.lineStyle(2.5, PALETTE.wallGripHex, 1);
      dg.beginPath();
      dg.moveTo(s.x + s.width + 1, s.y);
      dg.lineTo(s.x + s.width + 1, s.y + s.height);
      dg.strokePath();
    }
  }

  private renderPaletteHero(g: Phaser.GameObjects.Graphics, rx: number, ry: number): void {
    const s = this.physics.state;
    const c = this.colors;

    for (let i = this.scarf.length - 1; i >= 1; i -= 1) {
      const n0 = this.scarf[i - 1];
      const n1 = this.scarf[i];
      const thickness = Math.max(2, 6 - i * 0.48);
      g.lineStyle(thickness + 2, c.outline, 0.95);
      g.beginPath();
      g.moveTo(n0.x, n0.y);
      g.lineTo(n1.x, n1.y);
      g.strokePath();

      g.lineStyle(thickness, i % 2 === 0 ? c.scarf : c.scarfAlt, 1);
      g.beginPath();
      g.moveTo(n0.x, n0.y);
      g.lineTo(n1.x, n1.y);
      g.strokePath();
    }

    const footX = rx + s.width * 0.5;
    const footY = ry + s.height;
    const f = s.facing;
    const sx = this.scaleX;
    const sy = this.scaleY;

    const bob =
      s.grounded && Math.abs(s.vx) <= 12
        ? Math.sin(this.animTime * 4.5) * 1.1
        : s.grounded
          ? Math.abs(Math.sin(this.stridePhase)) * -1.8
          : 0;

    const rectLocal = (
      lx: number,
      ly: number,
      lw: number,
      lh: number,
      color: number,
      outline = true,
    ): void => {
      const px = footX + (f > 0 ? lx : -lx - lw) * sx;
      const py = footY + (ly + bob) * sy;
      const pw = lw * sx;
      const ph = lh * sy;
      if (outline) {
        g.fillStyle(c.outline, 1);
        g.fillRect(px - 1.2, py - 1.2, pw + 2.4, ph + 2.4);
      }
      g.fillStyle(color, 1);
      g.fillRect(px, py, pw, ph);
    };

    const isRunning = s.grounded && Math.abs(s.vx) > 12;
    const stride = isRunning ? Math.sin(this.stridePhase) : 0;
    const lean = s.wallSliding ? -2 : isRunning ? 1.5 : s.movementState === 'wall-jump' ? 2 : 0;

    const backLegX = s.wallSliding ? -3 : !s.grounded ? (s.vy < 0 ? -5 : -3) : -4 - stride * 5;
    const backLegY = !s.grounded && s.vy < 0 ? -7 : -8;
    rectLocal(backLegX, backLegY, 5, 8, c.pants);
    rectLocal(backLegX, backLegY + 6, 6, 3, c.shoes);

    const frontLegX = s.wallSliding ? 2 : !s.grounded ? (s.vy < 0 ? 2 : 1) : 1 + stride * 5;
    const frontLegY = !s.grounded && s.vy < 0 ? -9 : -8;
    rectLocal(frontLegX, frontLegY, 5, 8, c.pants);
    rectLocal(frontLegX, frontLegY + 6, 6, 3, c.shoes);

    const armSwing = isRunning ? -stride * 4 : s.wallSliding ? -4 : !s.grounded ? -5 : 0;
    rectLocal(-5 + lean * 0.5, -18 + (s.wallSliding ? -3 : 0), 4, 8 + armSwing * 0.25, c.coatTrim);

    rectLocal(-6 + lean, -19, 12, 12, c.coat);
    rectLocal(-6 + lean, -19, 12, 3, c.coatTrim, false);
    rectLocal(3 + lean, -16, 2.5, 8, c.coatTrim, false);
    rectLocal(-6 + lean, -9, 12, 2.5, c.coatShade, false);

    rectLocal(-6.5 + lean, -20.5, 13, 3.8, c.scarf);

    const headX = -6 + lean;
    const headY = -30;
    rectLocal(headX, headY, 12, 10, c.skin);

    rectLocal(headX - 2, headY - 3, 14, 6, c.hair);
    rectLocal(headX - 4.5, headY - 1, 6, 4.5, c.hair);
    rectLocal(headX - 6, headY - 4, 5, 3, c.hairHighlight);
    rectLocal(headX + 5, headY - 4.5, 6, 3.5, c.hairHighlight);

    rectLocal(headX + 3, headY + 3, 9.5, 4.5, c.outline, false);
    rectLocal(headX + 5, headY + 4, 6.5, 2.6, c.visor, false);
    rectLocal(headX + 8.5, headY + 4.3, 2, 1.5, 0xffffff, false);

    const fArmY = s.wallSliding ? -21 : !s.grounded && s.vy < 0 ? -22 : -18;
    const fArmX = s.wallSliding ? 4 : isRunning ? 3 + stride * 3 : 3 + lean;
    rectLocal(fArmX, fArmY, 4, 8, c.coatTrim);
    rectLocal(fArmX, fArmY + 6, 4, 2.5, c.skin, false);
  }

  destroy(): void {
    this.graphics.destroy();
    this.debugGraphics.destroy();
    this.heroSprite.destroy();
    this.customSprite.destroy();
    for (const gh of this.ghosts) {
      gh.sprite.destroy();
    }
  }
}
