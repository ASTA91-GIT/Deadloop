import Phaser from 'phaser';
import { ANIMATED_SUITS, CharacterEntry } from '../characters/RosterCatalog';
import { PALETTE } from '../core/Constants';
import { saveManager } from '../core/SaveManager';
import { PlayerPhysicsInput, PlayerPhysicsState, SolidRect } from '../physics/CollisionTypes';
import { DEFAULT_PHYSICS_CONFIG, PhysicsConfig } from '../physics/PhysicsConfig';
import { PlayerPhysics } from '../physics/PlayerPhysics';

export const HERO_SHEET_CELL_W = 80;
export const HERO_SHEET_CELL_H = 92;
const HERO_DISPLAY_H = 60;
const HERO_DISPLAY_W = HERO_DISPLAY_H * (HERO_SHEET_CELL_W / HERO_SHEET_CELL_H);
const ROSTER_DISPLAY_H = 48;

export type HeroAnimState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'wall-slide' | 'hurt';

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
  life: number;
  maxLife: number;
  sprite: Phaser.GameObjects.Sprite;
}

export interface PlayerEventHooks {
  onJump?: () => void;
  onWallJump?: () => void;
  onLand?: (impact: number) => void;
  onHurt?: () => void;
}

const MAX_PARTICLES = 28;
const MAX_GHOSTS = 5;

/**
 * Registers all 7 animation clips (`idle`, `walk`, `run`, `jump`, `fall`, `wall-slide`, `hurt`)
 * for an animated cyber-armor spritesheet if not already registered.
 */
export function ensureHeroAnimations(scene: Phaser.Scene, sheetKey: string): void {
  if (!scene.textures.exists(sheetKey)) return;
  const defs: Array<{ suffix: HeroAnimState; start: number; end: number; frameRate: number; repeat: number }> = [
    { suffix: 'idle', start: 0, end: 3, frameRate: 6, repeat: -1 },
    { suffix: 'walk', start: 4, end: 9, frameRate: 10, repeat: -1 },
    { suffix: 'run', start: 10, end: 15, frameRate: 14, repeat: -1 },
    { suffix: 'jump', start: 16, end: 17, frameRate: 8, repeat: 0 },
    { suffix: 'fall', start: 18, end: 19, frameRate: 8, repeat: -1 },
    { suffix: 'wall-slide', start: 20, end: 20, frameRate: 4, repeat: -1 },
    { suffix: 'hurt', start: 21, end: 23, frameRate: 11, repeat: 0 },
  ];

  for (const d of defs) {
    const key = `${sheetKey}-${d.suffix}`;
    if (scene.anims.exists(key)) continue;
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(sheetKey, { start: d.start, end: d.end }),
      frameRate: d.frameRate,
      repeat: d.repeat,
    });
  }
}

/**
 * Player entity rendering all 22 built-in characters:
 *  - 20 Roster pixel-art skins (breathing, stride bob, tilt, stretch/squash, hurt flash, afterimages)
 *  - 2 Animated 24-frame cyber armor suits (`idle/walk/run/jump/fall/wall-slide/hurt`)
 */
export class Player {
  readonly physics: PlayerPhysics;
  private readonly scene: Phaser.Scene;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly debugGraphics: Phaser.GameObjects.Graphics;
  private readonly animatedSprite: Phaser.GameObjects.Sprite;
  private readonly rosterSprite: Phaser.GameObjects.Image;
  private readonly ghosts: GhostFrame[] = [];
  private ghostCursor = 0;
  private ghostSpawnTimer = 0;

  private readonly spawnX: number;
  private readonly spawnY: number;
  private readonly hooks: PlayerEventHooks;

  private character: CharacterEntry = ANIMATED_SUITS[0];
  private currentAnim: HeroAnimState = 'idle';
  private hurtTimer = 0;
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
    character: CharacterEntry = ANIMATED_SUITS[0],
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

    for (let i = 0; i < MAX_GHOSTS; i += 1) {
      const sp = scene.add.sprite(spawnX, spawnY, ANIMATED_SUITS[0].textureKey, 0);
      sp.setOrigin(0.5, 0.96);
      sp.setDepth(11);
      sp.setVisible(false);
      this.ghosts.push({
        active: false,
        life: 0,
        maxLife: 0.18,
        sprite: sp,
      });
    }

    this.animatedSprite = scene.add.sprite(spawnX, spawnY, ANIMATED_SUITS[0].textureKey, 0);
    this.animatedSprite.setOrigin(0.5, 0.96);
    this.animatedSprite.setDepth(13);
    this.animatedSprite.setVisible(false);

    this.rosterSprite = scene.add.image(spawnX, spawnY, '__DEFAULT');
    this.rosterSprite.setOrigin(0.5, 1);
    this.rosterSprite.setDepth(13);
    this.rosterSprite.setVisible(false);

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

    this.applyCharacter(character);
    this.render(1, false);
  }

  get state(): Readonly<PlayerPhysicsState> {
    return this.physics.state;
  }

  get animationState(): HeroAnimState {
    return this.currentAnim;
  }

  applyCharacter(entry: CharacterEntry): void {
    this.character = entry;
    this.animatedSprite.stop();
    this.animatedSprite.setVisible(false);
    this.rosterSprite.setVisible(false);
    this.rosterSprite.clearTint();

    for (const gh of this.ghosts) {
      gh.active = false;
      gh.sprite.setVisible(false);
    }

    if (entry.kind === 'animated' && this.scene.textures.exists(entry.textureKey)) {
      ensureHeroAnimations(this.scene, entry.textureKey);
      this.animatedSprite.setTexture(entry.textureKey, 0);
      this.animatedSprite.setDisplaySize(HERO_DISPLAY_W, HERO_DISPLAY_H);
      this.animatedSprite.setVisible(true);
      this.animatedSprite.play(`${entry.textureKey}-idle`, true);
    } else if (this.scene.textures.exists(entry.textureKey)) {
      this.rosterSprite.setTexture(entry.textureKey);
      this.rosterSprite.setDisplaySize(
        ROSTER_DISPLAY_H * (entry.width / entry.height),
        ROSTER_DISPLAY_H,
      );
      this.rosterSprite.setVisible(true);
    }
  }

  triggerHurt(): void {
    this.hurtTimer = 0.38;
    this.currentAnim = 'hurt';
    const s = this.physics.state;
    if (s.grounded) {
      s.vy = -170;
      s.grounded = false;
    }
    this.scaleX = 1.18;
    this.scaleY = 0.86;
    if (saveManager.current.settings.particlesEnabled) {
      this.emitBurst(s.x + s.width * 0.5, s.y + s.height * 0.5, 9, 0xff4d6d, 1.35);
    }
    this.hooks.onHurt?.();
    if (this.character.kind === 'animated') {
      this.animatedSprite.play(`${this.character.textureKey}-hurt`, true);
    }
  }

  reset(solids: readonly SolidRect[], x: number = this.spawnX, y: number = this.spawnY): void {
    this.physics.reset(x, y);
    this.physics.refreshContacts(solids);
    this.animTime = 0;
    this.stridePhase = 0;
    this.hurtTimer = 0;
    this.currentAnim = 'idle';
    this.scaleX = 1;
    this.scaleY = 1;
    this.tiltRad = 0;
    this.wasGrounded = this.physics.state.grounded;
    this.slideDustTimer = 0;
    this.runDustTimer = 0;
    this.ghostSpawnTimer = 0;
    this.rosterSprite.clearTint();

    for (const gh of this.ghosts) {
      gh.active = false;
      gh.sprite.setVisible(false);
    }
    if (this.character.kind === 'animated') {
      this.animatedSprite.play(`${this.character.textureKey}-idle`, true);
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
    if (this.hurtTimer > 0) {
      this.hurtTimer = Math.max(0, this.hurtTimer - dtSec);
    }

    const particlesOn = saveManager.current.settings.particlesEnabled;
    const accent = this.character.accentHex;

    if (prevGrounded && !s.grounded && s.vy < -150) {
      this.scaleX = 0.86;
      this.scaleY = 1.15;
      this.hooks.onJump?.();
      if (particlesOn) {
        this.emitBurst(s.x + s.width * 0.5, s.y + s.height, 6, accent, 1.05);
      }
    } else if (!this.wasGrounded && s.grounded) {
      const impact = Math.min(1, Math.abs(prevVy) / 520);
      this.scaleX = 1 + 0.18 * impact;
      this.scaleY = 1 - 0.15 * impact;
      this.hooks.onLand?.(impact);
      if (particlesOn) {
        this.emitBurst(s.x + s.width * 0.5, s.y + s.height, 6, accent, 0.75 + impact * 0.6);
      }
      if (prevVy > 680 && this.hurtTimer <= 0) {
        this.hurtTimer = 0.34;
        this.hooks.onHurt?.();
      }
    } else if (prevState !== 'wall-jump' && s.movementState === 'wall-jump') {
      this.scaleX = 0.84;
      this.scaleY = 1.16;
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

    let targetTilt = 0;
    if (s.wallSliding) {
      targetTilt = s.wallContactSide * -0.14;
    } else if (!s.grounded) {
      targetTilt = (s.vx / 280) * 0.16;
    } else if (Math.abs(s.vx) > 15) {
      targetTilt = (s.vx / 280) * 0.12;
    }
    this.tiltRad += (targetTilt - this.tiltRad) * Math.min(1, dtSec * 14);

    const nextAnim: HeroAnimState =
      this.hurtTimer > 0
        ? 'hurt'
        : s.wallSliding
          ? 'wall-slide'
          : !s.grounded
            ? s.vy < 0
              ? 'jump'
              : 'fall'
            : Math.abs(s.vx) > 170
              ? 'run'
              : Math.abs(s.vx) > 12
                ? 'walk'
                : 'idle';

    if (nextAnim !== this.currentAnim) {
      this.currentAnim = nextAnim;
      if (this.character.kind === 'animated') {
        this.animatedSprite.play(`${this.character.textureKey}-${nextAnim}`, true);
      }
    }

    if (particlesOn) {
      const fast = Math.hypot(s.vx, s.vy) > 250 || s.movementState === 'wall-jump' || this.hurtTimer > 0;
      if (fast) {
        this.ghostSpawnTimer += dtSec;
        if (this.ghostSpawnTimer >= 0.05) {
          this.ghostSpawnTimer = 0;
          this.spawnGhost(this.hurtTimer > 0 ? 0xff4d6d : accent);
        }
      } else {
        this.ghostSpawnTimer = 0;
      }
    }

    const recover = Math.min(1, dtSec * 14);
    this.scaleX += (1 - this.scaleX) * recover;
    this.scaleY += (1 - this.scaleY) * recover;

    this.wasGrounded = s.grounded;
    this.updateParticles(dtSec);
    this.updateGhosts(dtSec);
  }

  private spawnGhost(tint: number): void {
    const s = this.physics.state;
    const gh = this.ghosts[this.ghostCursor];
    this.ghostCursor = (this.ghostCursor + 1) % MAX_GHOSTS;
    gh.active = true;
    gh.life = gh.maxLife;
    gh.sprite.stop();

    if (this.character.kind === 'roster') {
      const rW = ROSTER_DISPLAY_H * (this.character.width / this.character.height);
      gh.sprite.setTexture(this.character.textureKey);
      gh.sprite.setDisplaySize(rW * this.scaleX, ROSTER_DISPLAY_H * this.scaleY);
      gh.sprite.setRotation(this.tiltRad);
    } else {
      const frameName = this.animatedSprite.frame?.name ?? 0;
      gh.sprite.setTexture(this.character.textureKey, frameName);
      gh.sprite.setDisplaySize(HERO_DISPLAY_W * this.scaleX, HERO_DISPLAY_H * this.scaleY);
      gh.sprite.setRotation(0);
    }

    gh.sprite.setTint(tint);
    gh.sprite.setPosition(s.x + s.width * 0.5, s.y + s.height + 1);
    gh.sprite.setFlipX(s.facing < 0);
    gh.sprite.setAlpha(0.36);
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
      gh.sprite.setAlpha((gh.life / gh.maxLife) * 0.32);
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

    if (this.character.kind === 'roster') {
      this.animatedSprite.setVisible(false);
      this.rosterSprite.setVisible(true);

      const isMoving = s.grounded && Math.abs(s.vx) > 12;
      const breath = !isMoving && s.grounded ? 1 + Math.sin(this.animTime * 4) * 0.03 : 1;
      const strideBob = isMoving ? Math.abs(Math.sin(this.stridePhase)) * -4.2 : 0;
      const rW = ROSTER_DISPLAY_H * (this.character.width / this.character.height);

      this.rosterSprite.setDisplaySize(rW * this.scaleX, ROSTER_DISPLAY_H * this.scaleY * breath);
      this.rosterSprite.setPosition(rx + s.width * 0.5, ry + s.height + 1 + strideBob);
      this.rosterSprite.setFlipX(s.wallSliding ? s.touchingWallLeft : s.facing < 0);
      this.rosterSprite.setRotation(this.hurtTimer > 0 ? -s.facing * 0.25 : this.tiltRad);
      if (this.hurtTimer > 0) {
        this.rosterSprite.setTint(this.hurtTimer > 0.24 ? 0xffffff : 0xff4d6d);
      } else {
        this.rosterSprite.clearTint();
      }
      g.fillStyle(this.hurtTimer > 0 ? 0xff4d6d : this.character.accentHex, 0.16);
      g.fillCircle(rx + s.width * 0.5, ry + s.height - 26 + strideBob, 18);
    } else {
      this.rosterSprite.setVisible(false);
      this.animatedSprite.setVisible(true);
      this.animatedSprite.setDisplaySize(HERO_DISPLAY_W * this.scaleX, HERO_DISPLAY_H * this.scaleY);
      this.animatedSprite.setPosition(rx + s.width * 0.5, ry + s.height + 1);
      this.animatedSprite.setFlipX(s.wallSliding ? s.touchingWallLeft : s.facing < 0);
      g.fillStyle(this.hurtTimer > 0 ? 0xff4d6d : this.character.accentHex, this.hurtTimer > 0 ? 0.25 : 0.12);
      g.fillCircle(rx + s.width * 0.5, ry + s.height - 28, 16);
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

  destroy(): void {
    this.graphics.destroy();
    this.debugGraphics.destroy();
    this.animatedSprite.destroy();
    this.rosterSprite.destroy();
    for (const gh of this.ghosts) {
      gh.sprite.destroy();
    }
  }
}
