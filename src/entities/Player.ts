import Phaser from 'phaser';
import { ANIMATED_SUITS, CharacterEntry } from '../characters/RosterCatalog';
import { PALETTE } from '../core/Constants';
import { getGraphicsProfile } from '../core/GraphicsSettings';
import { saveManager } from '../core/SaveManager';
import { PlayerPhysicsInput, PlayerPhysicsState, SolidRect } from '../physics/CollisionTypes';
import { DEFAULT_PHYSICS_CONFIG, PhysicsConfig } from '../physics/PhysicsConfig';
import { PlayerPhysics } from '../physics/PlayerPhysics';

export const HERO_SHEET_CELL_W = 80;
export const HERO_SHEET_CELL_H = 74;
/** Single source of truth for rendered character size (exact 1:1 pixel scale) across Menu, Gameplay & Echoes. */
export const HERO_DISPLAY_H = 74;
export const HERO_DISPLAY_W = HERO_DISPLAY_H * (HERO_SHEET_CELL_W / HERO_SHEET_CELL_H);

/** Drop distance from apex (px) required to trigger the 0.5s flat pancake splat. */
export const FLAT_FALL_DISTANCE_PX = 175;
/** Exact duration the character stays flattened after a high fall. */
export const FLAT_DURATION_SEC = 0.5;

export type HeroAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'wall-slide'
  | 'hurt'
  | 'flat';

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
  onFootstep?: (running: boolean) => void;
  onLand?: (impact: number) => void;
  onFlatSplat?: () => void;
  onHurt?: () => void;
}

const MAX_PARTICLES = 32;
const MAX_GHOSTS = 5;

/**
 * Registers all 8 unified animation clips (frames 0..23) for any character spritesheet:
 *   0..3 idle | 4..7 walk | 8..11 run | 12..13 jump | 14..15 fall | 16 wall-slide | 17..19 hurt | 20..23 flat
 */
export function ensureHeroAnimations(scene: Phaser.Scene, sheetKey: string): void {
  if (!scene.textures.exists(sheetKey)) return;
  const defs: Array<{ suffix: HeroAnimState; start: number; end: number; frameRate: number; repeat: number }> = [
    { suffix: 'idle', start: 0, end: 3, frameRate: 6, repeat: -1 },
    { suffix: 'walk', start: 4, end: 7, frameRate: 8, repeat: -1 },
    { suffix: 'run', start: 8, end: 11, frameRate: 13, repeat: -1 },
    { suffix: 'jump', start: 12, end: 13, frameRate: 8, repeat: 0 },
    { suffix: 'fall', start: 14, end: 15, frameRate: 8, repeat: -1 },
    { suffix: 'wall-slide', start: 16, end: 16, frameRate: 4, repeat: -1 },
    { suffix: 'hurt', start: 17, end: 19, frameRate: 11, repeat: 0 },
    { suffix: 'flat', start: 20, end: 23, frameRate: 8, repeat: 0 },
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
 * Unified animated Player controller supporting ALL 22 built-in characters.
 * Every character shares the same 24-frame spritesheet animations including `flat` (0.5s splat).
 */
export class Player {
  readonly physics: PlayerPhysics;
  private readonly scene: Phaser.Scene;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly debugGraphics: Phaser.GameObjects.Graphics;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly ghosts: GhostFrame[] = [];
  private ghostCursor = 0;
  private ghostSpawnTimer = 0;

  private readonly spawnX: number;
  private readonly spawnY: number;
  private readonly hooks: PlayerEventHooks;

  private character: CharacterEntry = ANIMATED_SUITS[0];
  private currentAnim: HeroAnimState = 'idle';
  private hurtTimer = 0;
  private flatTimer = 0;
  private fallApexY: number | null = null;
  private lastFallDistance = 0;
  private footstepTimer = 0;

  private readonly particles: DustParticle[] = [];
  private particleCursor = 0;
  private animTime = 0;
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

    this.graphics = scene.add.graphics().setDepth(12);
    this.debugGraphics = scene.add.graphics().setDepth(24);

    for (let i = 0; i < MAX_GHOSTS; i += 1) {
      const sp = scene.add.sprite(spawnX, spawnY, character.textureKey, 0);
      sp.setOrigin(0.5, 0.95);
      sp.setDepth(11);
      sp.setVisible(false);
      this.ghosts.push({ active: false, life: 0, maxLife: 0.18, sprite: sp });
    }

    this.sprite = scene.add.sprite(spawnX, spawnY, character.textureKey, 0);
    this.sprite.setOrigin(0.5, 0.95);
    this.sprite.setDepth(13);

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

  get isFlattened(): boolean {
    return this.flatTimer > 0;
  }

  get flatRemainingSec(): number {
    return this.flatTimer;
  }

  /** Normalized falling wind intensity in [0, 1] for continuous audio feedback. */
  get fallWindIntensity(): number {
    const s = this.physics.state;
    if (s.grounded || s.wallSliding || s.vy <= 210) return 0;
    return Math.max(0, Math.min(1, (s.vy - 210) / 520));
  }

  applyCharacter(entry: CharacterEntry): void {
    this.character = entry;
    this.sprite.stop();
    for (const gh of this.ghosts) {
      gh.active = false;
      gh.sprite.setVisible(false);
    }

    if (this.scene.textures.exists(entry.textureKey)) {
      ensureHeroAnimations(this.scene, entry.textureKey);
      this.sprite.setTexture(entry.textureKey, 0);
      this.sprite.setDisplaySize(HERO_DISPLAY_W, HERO_DISPLAY_H);
      this.sprite.setVisible(true);
      this.sprite.play(`${entry.textureKey}-idle`, true);
    }
  }

  triggerHurt(): void {
    if (this.flatTimer > 0) return;
    this.hurtTimer = 0.38;
    this.currentAnim = 'hurt';
    const s = this.physics.state;
    if (s.grounded) {
      s.vy = -170;
      s.grounded = false;
    }
    const gfx = getGraphicsProfile(saveManager.current.settings.graphicsPreset);
    if (saveManager.current.settings.particlesEnabled && gfx.particleFactor > 0) {
      this.emitBurst(s.x + s.width * 0.5, s.y + s.height * 0.5, 9, 0xff4d6d, 1.35);
    }
    this.hooks.onHurt?.();
    this.sprite.play(`${this.character.textureKey}-hurt`, true);
  }

  reset(solids: readonly SolidRect[], x: number = this.spawnX, y: number = this.spawnY): void {
    this.physics.reset(x, y);
    this.physics.refreshContacts(solids);
    this.animTime = 0;
    this.hurtTimer = 0;
    this.flatTimer = 0;
    this.fallApexY = null;
    this.lastFallDistance = 0;
    this.footstepTimer = 0;
    this.currentAnim = 'idle';
    this.wasGrounded = this.physics.state.grounded;
    this.slideDustTimer = 0;
    this.runDustTimer = 0;
    this.ghostSpawnTimer = 0;

    for (const gh of this.ghosts) {
      gh.active = false;
      gh.sprite.setVisible(false);
    }
    this.sprite.play(`${this.character.textureKey}-idle`, true);
    for (let i = 0; i < this.particles.length; i += 1) {
      this.particles[i].active = false;
    }
    this.render(1, false);
  }

  step(
    input: PlayerPhysicsInput,
    solids: readonly SolidRect[],
    dtSec: number,
    gravityScale = 1,
    abilityOverride?: { vx: number; vy: number } | null,
  ): void {
    const prevVy = this.physics.state.vy;
    const prevGrounded = this.physics.state.grounded;
    const prevState = this.physics.state.movementState;

    const effectiveInput: PlayerPhysicsInput =
      this.flatTimer > 0
        ? { moveX: 0, jumpHeld: false, jumpPressed: false }
        : input;

    if (abilityOverride && this.flatTimer <= 0) {
      this.physics.state.vx = abilityOverride.vx;
      this.physics.state.vy = abilityOverride.vy;
      this.physics.step(
        { moveX: 0, jumpHeld: false, jumpPressed: false },
        solids,
        dtSec,
        0,
      );
      this.physics.state.vx = abilityOverride.vx;
      this.physics.state.vy = abilityOverride.vy;
    } else {
      this.physics.step(effectiveInput, solids, dtSec, gravityScale);
    }

    const s = this.physics.state;
    this.animTime += dtSec;
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dtSec);
    if (this.flatTimer > 0) this.flatTimer = Math.max(0, this.flatTimer - dtSec);

    // Track continuous fall distance from apex (resets on wall slide or grounding).
    if (!s.grounded && !s.wallSliding && s.vy > 0) {
      if (this.fallApexY === null || s.y < this.fallApexY) {
        this.fallApexY = s.y;
      }
      this.lastFallDistance = s.y - this.fallApexY;
    } else if (s.wallSliding || s.vy < 0) {
      this.fallApexY = null;
      this.lastFallDistance = 0;
    }

    const gfx = getGraphicsProfile(saveManager.current.settings.graphicsPreset);
    const particlesOn = saveManager.current.settings.particlesEnabled && gfx.particleFactor > 0;
    const accent = this.character.accentHex;

    // Takeoff burst.
    if (prevGrounded && !s.grounded && s.vy < -150) {
      this.hooks.onJump?.();
      if (particlesOn) {
        this.emitBurst(s.x + s.width * 0.5, s.y + s.height, 6, accent, 1.05);
      }
    } else if (!this.wasGrounded && s.grounded) {
      const impact = Math.min(1, Math.abs(prevVy) / 520);
      if (this.lastFallDistance >= FLAT_FALL_DISTANCE_PX) {
        // HIGH FALL -> PANCAKED FLAT FOR EXACTLY 0.50 SECONDS!
        this.flatTimer = FLAT_DURATION_SEC;
        this.hurtTimer = 0;
        s.vx = 0;
        this.currentAnim = 'flat';
        this.sprite.play(`${this.character.textureKey}-flat`, true);
        this.hooks.onFlatSplat?.();
        if (particlesOn) {
          this.emitBurst(s.x + s.width * 0.5, s.y + s.height, 14, accent, 1.7);
          this.emitBurst(s.x + s.width * 0.5, s.y + s.height, 8, PALETTE.concreteTopHex, 1.35);
        }
      } else {
        this.hooks.onLand?.(impact);
        if (particlesOn) {
          this.emitBurst(s.x + s.width * 0.5, s.y + s.height, 6, accent, 0.75 + impact * 0.6);
        }
      }
      this.fallApexY = null;
      this.lastFallDistance = 0;
    } else if (prevState !== 'wall-jump' && s.movementState === 'wall-jump') {
      this.hooks.onWallJump?.();
      if (particlesOn) {
        const wallX = s.vx > 0 ? s.x : s.x + s.width;
        this.emitBurst(wallX, s.y + s.height * 0.55, 7, accent, 1.2);
      }
    }

    // Footstep audio synced to walk/run pace.
    if (s.grounded && Math.abs(s.vx) > 25 && this.flatTimer <= 0) {
      const running = Math.abs(s.vx) > 170;
      const interval = running ? 0.16 : 0.28;
      this.footstepTimer += dtSec;
      if (this.footstepTimer >= interval) {
        this.footstepTimer = 0;
        this.hooks.onFootstep?.(running);
      }
    } else {
      this.footstepTimer = 0.08;
    }

    // Wall-slide sparks.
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

    // Sprint dust puffs.
    if (particlesOn && s.grounded && Math.abs(s.vx) > 150 && this.flatTimer <= 0) {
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

    // Derive crisp 8-state animation clip name.
    const nextAnim: HeroAnimState =
      this.flatTimer > 0
        ? 'flat'
        : this.hurtTimer > 0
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
      this.sprite.play(`${this.character.textureKey}-${nextAnim}`, true);
    }

    // Afterimage trail during sprints, jumps, wall-jumps, or hurt recoil.
    if (particlesOn && this.flatTimer <= 0) {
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

    this.wasGrounded = s.grounded;
    this.updateParticles(dtSec);
    this.updateGhosts(dtSec);
  }

  private spawnGhost(tint: number): void {
    const s = this.physics.state;
    const gh = this.ghosts[this.ghostCursor];
    this.ghostCursor = (this.ghostCursor + 1) % MAX_GHOSTS;
    const frameName = this.sprite.frame?.name ?? 0;

    gh.active = true;
    gh.life = gh.maxLife;
    gh.sprite.stop();
    gh.sprite.setTexture(this.character.textureKey, frameName);
    gh.sprite.setDisplaySize(HERO_DISPLAY_W, HERO_DISPLAY_H);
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
    const factor = getGraphicsProfile(saveManager.current.settings.graphicsPreset).particleFactor;
    if (factor <= 0) return;
    const scaledCount = Math.max(1, Math.round(count * factor));
    for (let i = 0; i < scaledCount; i += 1) {
      const spread = (i / Math.max(1, scaledCount - 1) - 0.5) * 2;
      this.spawnParticle(
        cx + spread * 6,
        cy - 2,
        spread * 95 * power,
        (-28 - (i % 3) * 18) * power,
        3 + (i % 2),
        0.26 + (i % 2) * 0.1,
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
      const shadowW = this.flatTimer > 0 ? 48 : 24;
      g.fillStyle(0x0b0814, this.flatTimer > 0 ? 0.52 : 0.42);
      g.fillEllipse(rx + s.width * 0.5, ry + s.height + 1, shadowW, 6);
    }

    this.sprite.setDisplaySize(HERO_DISPLAY_W, HERO_DISPLAY_H);
    this.sprite.setPosition(rx + s.width * 0.5, ry + s.height + 1);
    this.sprite.setFlipX(s.wallSliding ? s.touchingWallLeft : s.facing < 0);

    if (getGraphicsProfile(saveManager.current.settings.graphicsPreset).decorativeGlow) {
      const auraCol =
        this.hurtTimer > 0
          ? 0xff4d6d
          : this.flatTimer > 0
            ? PALETTE.amberHex
            : this.character.accentHex;
      const auraY = this.flatTimer > 0 ? ry + s.height - 6 : ry + s.height - 26;
      g.fillStyle(auraCol, this.hurtTimer > 0 || this.flatTimer > 0 ? 0.22 : 0.12);
      g.fillCircle(rx + s.width * 0.5, auraY, this.flatTimer > 0 ? 22 : 16);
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
    this.sprite.destroy();
    for (const gh of this.ghosts) {
      gh.sprite.destroy();
    }
  }
}
