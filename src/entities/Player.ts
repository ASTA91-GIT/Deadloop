import Phaser from 'phaser';
import { PALETTE } from '../core/Constants';
import { PlayerPhysicsInput, PlayerPhysicsState, SolidRect } from '../physics/CollisionTypes';
import { DEFAULT_PHYSICS_CONFIG, PhysicsConfig } from '../physics/PhysicsConfig';
import { PlayerPhysics } from '../physics/PlayerPhysics';

/**
 * Thin Phaser entity wrapper around the pure deterministic `PlayerPhysics` controller.
 * Uses geometric placeholder graphics for Milestone 2 (final character art arrives in M3/M9).
 */
export class Player {
  readonly physics: PlayerPhysics;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly debugGraphics: Phaser.GameObjects.Graphics;
  private readonly spawnX: number;
  private readonly spawnY: number;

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
    this.debugGraphics = scene.add.graphics();
    this.debugGraphics.setDepth(20);
    this.graphics.setDepth(10);

    this.render(1, false);
  }

  get state(): Readonly<PlayerPhysicsState> {
    return this.physics.state;
  }

  reset(solids: readonly SolidRect[], x: number = this.spawnX, y: number = this.spawnY): void {
    this.physics.reset(x, y);
    this.physics.refreshContacts(solids);
    this.render(1, false);
  }

  step(input: PlayerPhysicsInput, solids: readonly SolidRect[], dtSec: number): void {
    this.physics.step(input, solids, dtSec);
  }

  /**
   * Draws interpolated placeholder geometry and optional debug hitbox/contact overlays.
   */
  render(alpha: number, showDebug: boolean): void {
    const s = this.physics.state;
    const t = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
    const rx = s.prevX + (s.x - s.prevX) * t;
    const ry = s.prevY + (s.y - s.prevY) * t;
    const w = s.width;
    const h = s.height;

    const g = this.graphics;
    g.clear();

    // Accent reflects movement state for immediate readability without character art.
    let accent: number = PALETTE.cyanHex;
    if (s.wallSliding) {
      accent = PALETTE.amberHex;
    } else if (s.movementState === 'wall-jump') {
      accent = PALETTE.successHex;
    } else if (!s.grounded && s.vy > 0) {
      accent = PALETTE.magentaHex;
    }

    // Subtle ground/wall contact indicator strips.
    if (s.grounded) {
      g.fillStyle(PALETTE.cyanHex, 0.35);
      g.fillRect(rx - 1, ry + h, w + 2, 2);
    }
    if (s.touchingWallLeft) {
      g.fillStyle(PALETTE.amberHex, 0.7);
      g.fillRect(rx - 3, ry + 3, 2, h - 6);
    }
    if (s.touchingWallRight) {
      g.fillStyle(PALETTE.amberHex, 0.7);
      g.fillRect(rx + w + 1, ry + 3, 2, h - 6);
    }

    // Main geometric body.
    g.fillStyle(PALETTE.deepSteelHex, 1);
    g.fillRect(rx, ry, w, h);

    g.lineStyle(2, accent, 1);
    g.strokeRect(rx + 1, ry + 1, w - 2, h - 2);

    // Core fill bar.
    g.fillStyle(accent, 0.25);
    g.fillRect(rx + 3, ry + 3, w - 6, h - 6);

    // Directional visor indicator so facing direction reads immediately.
    const visorX = s.facing > 0 ? rx + w - 9 : rx + 3;
    g.fillStyle(0xffffff, 0.95);
    g.fillRect(visorX, ry + 7, 6, 4);

    // Optional debug AABB + velocity vector overlay (F3).
    const dg = this.debugGraphics;
    dg.clear();
    if (!showDebug) return;

    dg.lineStyle(1, PALETTE.successHex, 0.9);
    dg.strokeRect(s.x, s.y, w, h);

    // Velocity vector line from box center.
    const cx = s.x + w * 0.5;
    const cy = s.y + h * 0.5;
    dg.lineStyle(1.5, PALETTE.amberHex, 0.95);
    dg.beginPath();
    dg.moveTo(cx, cy);
    dg.lineTo(cx + s.vx * 0.08, cy + s.vy * 0.08);
    dg.strokePath();
  }

  destroy(): void {
    this.graphics.destroy();
    this.debugGraphics.destroy();
  }
}
