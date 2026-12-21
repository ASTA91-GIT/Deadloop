import Phaser from 'phaser';
import { PALETTE } from '../core/Constants';
import { PlayerPhysicsInput, PlayerPhysicsState, SolidRect } from '../physics/CollisionTypes';
import { DEFAULT_PHYSICS_CONFIG, PhysicsConfig } from '../physics/PhysicsConfig';
import { PlayerPhysics } from '../physics/PlayerPhysics';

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

const SCARF_NODES = 7;
const MAX_PARTICLES = 28;
const INK_OUTLINE = 0x160f24;

/**
 * Handcrafted animated protagonist entity wrapping the pure `PlayerPhysics` controller.
 * Features an expressive silhouette (spiky coral hair, cobalt/cream cropped jacket,
 * dark ink outlines, articulated stride), a 7-node flowing amber scarf, squash & stretch,
 * and pooled takeoff/landing/wall-slide dust particles.
 *
 * Hitbox alignment remains strictly identical to `physics.state` (22x30).
 */
export class Player {
  readonly physics: PlayerPhysics;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly debugGraphics: Phaser.GameObjects.Graphics;
  private readonly spawnX: number;
  private readonly spawnY: number;

  private readonly scarf: ScarfNode[] = [];
  private readonly particles: DustParticle[] = [];
  private particleCursor = 0;

  // Visual animation state (never feeds back into deterministic physics).
  private animTime = 0;
  private stridePhase = 0;
  private scaleX = 1;
  private scaleY = 1;
  private wasGrounded = false;
  private slideDustTimer = 0;
  private runDustTimer = 0;

  constructor(
    scene: Phaser.Scene,
    spawnX: number,
    spawnY: number,
    config: PhysicsConfig = DEFAULT_PHYSICS_CONFIG,
  ) {
    this.spawnX = spawnX;
    this.spawnY = spawnY;
    this.physics = new PlayerPhysics(spawnX, spawnY, config);

    this.graphics = scene.add.graphics();
    this.graphics.setDepth(12);
    this.debugGraphics = scene.add.graphics();
    this.debugGraphics.setDepth(24);

    for (let i = 0; i < SCARF_NODES; i += 1) {
      this.scarf.push({ x: spawnX + 11 - i * 4, y: spawnY + 13 });
    }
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

    this.render(1, false);
  }

  get state(): Readonly<PlayerPhysicsState> {
    return this.physics.state;
  }

  reset(solids: readonly SolidRect[], x: number = this.spawnX, y: number = this.spawnY): void {
    this.physics.reset(x, y);
    this.physics.refreshContacts(solids);
    this.animTime = 0;
    this.stridePhase = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.wasGrounded = this.physics.state.grounded;
    this.slideDustTimer = 0;
    this.runDustTimer = 0;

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

    // Detect takeoff / landing / wall-jump transitions for squash-and-stretch + dust puffs.
    if (prevGrounded && !s.grounded && s.vy < -150) {
      this.scaleX = 0.78;
      this.scaleY = 1.24;
      this.emitBurst(s.x + s.width * 0.5, s.y + s.height, 5, PALETTE.concreteTopHex, 1.0);
    } else if (!this.wasGrounded && s.grounded) {
      const impact = Math.min(1, Math.abs(prevVy) / 520);
      this.scaleX = 1 + 0.28 * impact;
      this.scaleY = 1 - 0.24 * impact;
      this.emitBurst(s.x + s.width * 0.5, s.y + s.height, 6, PALETTE.skyHorizonHex, 0.8 + impact * 0.6);
    } else if (prevState !== 'wall-jump' && s.movementState === 'wall-jump') {
      this.scaleX = 0.76;
      this.scaleY = 1.22;
      const wallX = s.vx > 0 ? s.x : s.x + s.width;
      this.emitBurst(wallX, s.y + s.height * 0.55, 6, PALETTE.amberHex, 1.15);
    }

    // Continuous subtle wall-slide friction sparks.
    if (s.wallSliding) {
      this.slideDustTimer += dtSec;
      if (this.slideDustTimer >= 0.055) {
        this.slideDustTimer = 0;
        const wallX = s.touchingWallLeft ? s.x : s.x + s.width;
        this.spawnParticle(
          wallX,
          s.y + 8 + ((this.animTime * 197) % 14),
          -s.wallContactSide * 26,
          -35,
          3,
          0.26,
          PALETTE.amberHex,
        );
      }
    } else {
      this.slideDustTimer = 0;
    }

    // Footstep dust puffs when sprinting on ground.
    if (s.grounded && Math.abs(s.vx) > 150) {
      this.runDustTimer += dtSec;
      if (this.runDustTimer >= 0.11) {
        this.runDustTimer = 0;
        this.spawnParticle(
          s.x + s.width * 0.5 - s.facing * 5,
          s.y + s.height - 1,
          -s.facing * 32,
          -20,
          3,
          0.24,
          PALETTE.concreteTopHex,
        );
      }
    } else {
      this.runDustTimer = 0;
    }

    // Advance stride animation when moving on ground.
    if (s.grounded && Math.abs(s.vx) > 12) {
      this.stridePhase += (Math.abs(s.vx) / 280) * dtSec * 15;
    } else {
      this.stridePhase = 0;
    }

    // Relax squash & stretch smoothly toward (1, 1).
    const recover = Math.min(1, dtSec * 14);
    this.scaleX += (1 - this.scaleX) * recover;
    this.scaleY += (1 - this.scaleY) * recover;

    this.wasGrounded = s.grounded;

    this.updateScarf(dtSec);
    this.updateParticles(dtSec);
  }

  private updateScarf(dtSec: number): void {
    const s = this.physics.state;
    const anchorX = s.x + s.width * 0.5 - s.facing * 3;
    const anchorY = s.y + 13;

    this.scarf[0].x = anchorX;
    this.scarf[0].y = anchorY;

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

  /**
   * Draws the animated hero silhouette, flowing scarf, particles, and optional F3 debug hitbox.
   */
  render(alpha: number, showDebug: boolean): void {
    const s = this.physics.state;
    const t = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
    const rx = s.prevX + (s.x - s.prevX) * t;
    const ry = s.prevY + (s.y - s.prevY) * t;
    const g = this.graphics;
    g.clear();

    // 1. Pooled particles drawn behind hero.
    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      if (!p.active) continue;
      const ratio = p.life / p.maxLife;
      const sz = Math.max(1, p.size * ratio);
      g.fillStyle(p.color, ratio * 0.9);
      g.fillRect(p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
    }

    // 2. Flowing amber scarf ribbon behind torso.
    for (let i = this.scarf.length - 1; i >= 1; i -= 1) {
      const n0 = this.scarf[i - 1];
      const n1 = this.scarf[i];
      const thickness = Math.max(2, 6 - i * 0.55);
      g.lineStyle(thickness + 2, INK_OUTLINE, 0.95);
      g.beginPath();
      g.moveTo(n0.x, n0.y);
      g.lineTo(n1.x, n1.y);
      g.strokePath();

      const col = i % 2 === 0 ? PALETTE.heroScarfHex : PALETTE.heroScarfDarkHex;
      g.lineStyle(thickness, col, 1);
      g.beginPath();
      g.moveTo(n0.x, n0.y);
      g.lineTo(n1.x, n1.y);
      g.strokePath();
    }

    // 3. Soft contact shadow directly under feet when grounded.
    if (s.grounded) {
      g.fillStyle(INK_OUTLINE, 0.35);
      g.fillEllipse(rx + s.width * 0.5, ry + s.height + 1, 20, 5);
    }

    // Helper mapping local character coords (centered horizontally at x=0, feet at y=0)
    // with squash/stretch and facing direction.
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
        g.fillStyle(INK_OUTLINE, 1);
        g.fillRect(px - 1.2, py - 1.2, pw + 2.4, ph + 2.4);
      }
      g.fillStyle(color, 1);
      g.fillRect(px, py, pw, ph);
    };

    // Determine pose offsets.
    const isRunning = s.grounded && Math.abs(s.vx) > 12;
    const stride = isRunning ? Math.sin(this.stridePhase) : 0;
    const lean = s.wallSliding ? -2 : isRunning ? 1.5 : s.movementState === 'wall-jump' ? 2 : 0;

    // Back leg.
    const backLegX = s.wallSliding ? -3 : !s.grounded ? (s.vy < 0 ? -5 : -3) : -4 - stride * 5;
    const backLegY = !s.grounded && s.vy < 0 ? -7 : -8;
    rectLocal(backLegX, backLegY, 5, 8, PALETTE.heroPantsHex);
    rectLocal(backLegX, backLegY + 6, 6, 3, PALETTE.heroHairHex); // bright sneaker!

    // Front leg.
    const frontLegX = s.wallSliding ? 2 : !s.grounded ? (s.vy < 0 ? 2 : 1) : 1 + stride * 5;
    const frontLegY = !s.grounded && s.vy < 0 ? -9 : -8;
    rectLocal(frontLegX, frontLegY, 5, 8, PALETTE.heroPantsHex);
    rectLocal(frontLegX, frontLegY + 6, 6, 3, PALETTE.heroHairHex);

    // Back arm.
    const armSwing = isRunning ? -stride * 4 : s.wallSliding ? -4 : !s.grounded ? -5 : 0;
    rectLocal(-5 + lean * 0.5, -18 + (s.wallSliding ? -3 : 0), 4, 8 + armSwing * 0.25, PALETTE.cyanHex);

    // Cropped ivory bomber jacket torso.
    rectLocal(-6 + lean, -19, 12, 12, PALETTE.heroCoatHex);
    // Cobalt jacket trim & side stripe.
    rectLocal(-6 + lean, -19, 12, 3, PALETTE.cyanHex, false);
    rectLocal(3 + lean, -16, 2.5, 8, PALETTE.cyanHex, false);
    // Warm amber belt/hem.
    rectLocal(-6 + lean, -9, 12, 2.5, PALETTE.heroCoatShadeHex, false);

    // Collar scarf wrap.
    rectLocal(-6.5 + lean, -20.5, 13, 3.8, PALETTE.heroScarfHex);

    // Head base.
    const headX = -6 + lean;
    const headY = -30;
    rectLocal(headX, headY, 12, 10, PALETTE.heroSkinHex);

    // Bold spiky windswept coral-flame hair!
    rectLocal(headX - 2, headY - 3, 14, 6, PALETTE.heroHairHex);
    rectLocal(headX - 4.5, headY - 1, 6, 4.5, PALETTE.heroHairHex); // back spike
    rectLocal(headX - 6, headY - 4, 5, 3, PALETTE.heroHairLightHex); // top trailing tuft
    rectLocal(headX + 5, headY - 4.5, 6, 3.5, PALETTE.heroHairLightHex); // front swoop

    // Expressive pilot goggles / visor band resting across brow/eyes.
    rectLocal(headX + 3, headY + 3, 9.5, 4.5, INK_OUTLINE, false);
    rectLocal(headX + 5, headY + 4, 6.5, 2.6, 0x72efdd, false);
    rectLocal(headX + 8.5, headY + 4.3, 2, 1.5, 0xffffff, false);

    // Front arm reaching during jump/wall-slide.
    const fArmY = s.wallSliding ? -21 : !s.grounded && s.vy < 0 ? -22 : -18;
    const fArmX = s.wallSliding ? 4 : isRunning ? 3 + stride * 3 : 3 + lean;
    rectLocal(fArmX, fArmY, 4, 8, PALETTE.cyanHex);
    rectLocal(fArmX, fArmY + 6, 4, 2.5, PALETTE.heroSkinHex, false);

    // 4. Optional debug hitbox + velocity vector (F3).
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

    // Show active contact lines in debug mode.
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
  }
}
