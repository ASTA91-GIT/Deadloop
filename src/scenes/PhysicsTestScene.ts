import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { gameEvents } from '../core/EventBus';
import { FixedTimestep } from '../core/FixedTimestep';
import { DISPLAY, FONT_FAMILY, PALETTE, SIMULATION } from '../core/GameConfig';
import { gameState } from '../core/GameState';
import { InputManager } from '../core/InputManager';
import { SceneKeys } from '../core/SceneKeys';
import { Player } from '../entities/Player';
import { PlayerPhysicsInput, SolidRect } from '../physics/CollisionTypes';
import { DEFAULT_PHYSICS_CONFIG } from '../physics/PhysicsConfig';
import { drawSunburstBackdrop, BACKDROP_PAD_X, BACKDROP_PAD_Y } from '../ui/SunburstBackdrop';

const SPAWN_X = 96;
const SPAWN_Y = 582; // Rests flush on floor y=612 with player height=30.

/**
 * Handcrafted Milestone 2 test chamber covering every precision movement case:
 * flat ground, small platforms, tall walls, narrow footings, vertical gaps,
 * ceiling overhang, wall-jump shaft, and thin anti-tunneling decks.
 */
function buildChamberGeometry(): SolidRect[] {
  const W = DISPLAY.WIDTH;
  const H = DISPLAY.HEIGHT;
  return [
    // Perimeter bounds.
    { id: 'floor-main', x: 0, y: 612, width: W, height: H - 612 },
    { id: 'ceiling-main', x: 0, y: 0, width: W, height: 48 },
    { id: 'wall-left', x: 0, y: 48, width: 48, height: 564 },
    { id: 'wall-right', x: W - 48, y: 48, width: 48, height: 564 },

    // Zone 1: Low ceiling overhang above spawn runway (head-bonk & jump-cut test).
    { id: 'low-ceiling-runway', x: 120, y: 528, width: 108, height: 22 },

    // Zone 2: Ascending small platforms (hop sequence).
    { id: 'step-1', x: 268, y: 548, width: 88, height: 20 },
    { id: 'step-2', x: 396, y: 484, width: 72, height: 20 },
    { id: 'step-3', x: 500, y: 420, width: 64, height: 18 },

    // Zone 3: Tall wall-jump shaft / chimney (enter from below or left steps).
    { id: 'shaft-left', x: 616, y: 200, width: 32, height: 340 },
    { id: 'shaft-right', x: 752, y: 168, width: 32, height: 372 },
    { id: 'shaft-exit-ledge', x: 784, y: 168, width: 112, height: 20 },

    // Zone 4: Thin high-speed anti-tunneling decks (8px and 6px thick).
    { id: 'thin-deck-1', x: 848, y: 296, width: 120, height: 8 },
    { id: 'thin-deck-2', x: 868, y: 412, width: 112, height: 6 },
    { id: 'thin-deck-3', x: 844, y: 520, width: 128, height: 6 },

    // Zone 5: Narrow precision platforms & vertical gap climb on far right.
    { id: 'narrow-1', x: 1036, y: 520, width: 32, height: 16 },
    { id: 'narrow-2', x: 1120, y: 444, width: 32, height: 16 },
    { id: 'narrow-3', x: 1032, y: 364, width: 36, height: 16 },
    { id: 'narrow-4', x: 1116, y: 280, width: 44, height: 16 },
    { id: 'high-goal-deck', x: 964, y: 168, width: 184, height: 20 },

    // Upper-left high platform connected across vertical gap from shaft exit.
    { id: 'upper-mid-1', x: 420, y: 200, width: 120, height: 16 },
    { id: 'upper-mid-2', x: 140, y: 248, width: 140, height: 16 },
    { id: 'upper-ceiling-beam', x: 140, y: 152, width: 140, height: 20 },
  ];
}

export class PhysicsTestScene extends BaseScene {
  private readonly timestep = new FixedTimestep(
    SIMULATION.FIXED_DT_MS,
    SIMULATION.MAX_FRAME_DELTA_MS,
    SIMULATION.MAX_STEPS_PER_FRAME,
  );
  private readonly solids: SolidRect[] = [];
  private readonly tickInput: {
    moveX: -1 | 0 | 1;
    jumpHeld: boolean;
    jumpPressed: boolean;
  } = {
    moveX: 0,
    jumpHeld: false,
    jumpPressed: false,
  };

  private inputManager?: InputManager;
  private player?: Player;
  private debugPanel?: Phaser.GameObjects.Container;
  private debugText?: Phaser.GameObjects.Text;
  private telemetryTimerMs = 0;

  // Latch jump edge presses so 144Hz frames with 0 fixed ticks never drop inputs.
  private latchedJumpPress = false;
  private debugRefreshAccumMs = 0;

  constructor() {
    super(SceneKeys.PHYSICS_TEST);
    this.solids = buildChamberGeometry();
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();

    this.timestep.reset();
    this.latchedJumpPress = false;
    this.telemetryTimerMs = 0;
    this.debugRefreshAccumMs = 0;
    gameState.paused = false;
    gameState.activeWorldId = 'test-chamber';
    gameState.activeLevelId = 'physics-m2';
    gameState.simulationTick = 0;

    this.cameras.main.setBackgroundColor(PALETTE.bgVoidHex);
    drawSunburstBackdrop(this, { showSkyline: true, sunX: 980, sunY: 420, sunRadius: 96 });
    this.renderChamberGeometry();

    this.inputManager = new InputManager(this);
    this.player = new Player(this, SPAWN_X, SPAWN_Y, DEFAULT_PHYSICS_CONFIG);
    this.player.physics.refreshContacts(this.solids);

    this.buildDebugOverlay();

    const kb = this.input.keyboard;
    if (kb) {
      const debugKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.F3);
      const onDebugToggle = (): void => {
        gameState.debugOverlay = !gameState.debugOverlay;
        gameEvents.emit('game:debug-toggled', { enabled: gameState.debugOverlay });
        this.debugPanel?.setVisible(gameState.debugOverlay);
        this.updateDebugPanel();
        this.emitTelemetry(0);
      };
      debugKey.on('down', onDebugToggle);
      this.trackCleanup(() => debugKey.off('down', onDebugToggle));
    }

    if (!this.scene.isActive(SceneKeys.UI)) {
      this.scene.launch(SceneKeys.UI);
    }

    this.trackCleanup(
      gameEvents.on('window:blur', () => {
        this.inputManager?.resetAll();
        this.latchedJumpPress = false;
      }),
    );
    this.trackCleanup(
      gameEvents.on('window:focus', () => {
        this.timestep.flushAccumulator();
      }),
    );

    const onResume = (): void => {
      gameState.paused = false;
      this.timestep.flushAccumulator();
      this.inputManager?.resetAll();
      this.latchedJumpPress = false;
      gameEvents.emit('game:paused', { paused: false });
      this.emitTelemetry(this.timestep.alpha);
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.trackCleanup(() => this.events.off(Phaser.Scenes.Events.RESUME, onResume));

    this.emitTelemetry(0);
    this.cameras.main.fadeIn(180, 33, 24, 59);
  }

  override update(_time: number, delta: number): void {
    const polled = this.inputManager?.poll();
    if (!polled || !this.player) return;

    if (polled.pausePressed) {
      this.openPauseMenu();
      return;
    }

    if (polled.restartPressed) {
      this.resetChamber();
      return;
    }

    if (polled.jumpPressed) {
      this.latchedJumpPress = true;
    }

    this.tickInput.moveX = polled.moveX;
    this.tickInput.jumpHeld = polled.jumpHeld;

    const result = this.timestep.advance(delta, (dtSec, tick) => {
      this.tickInput.jumpPressed = this.latchedJumpPress;
      this.latchedJumpPress = false;
      this.fixedUpdate(this.tickInput, dtSec, tick);
    });

    this.player.render(result.alpha, gameState.debugOverlay);

    this.telemetryTimerMs += delta;
    if (this.telemetryTimerMs >= 100) {
      this.telemetryTimerMs = 0;
      this.emitTelemetry(result.alpha);
    }

    if (gameState.debugOverlay) {
      this.debugRefreshAccumMs += delta;
      if (this.debugRefreshAccumMs >= 50) {
        this.debugRefreshAccumMs = 0;
        this.updateDebugPanel();
      }
    }
  }

  private fixedUpdate(input: PlayerPhysicsInput, dtSec: number, tick: number): void {
    gameState.simulationTick = tick;
    this.player?.step(input, this.solids, dtSec);
  }

  private resetChamber(): void {
    this.timestep.reset();
    this.latchedJumpPress = false;
    gameState.simulationTick = 0;
    this.player?.reset(this.solids, SPAWN_X, SPAWN_Y);
    this.updateDebugPanel();
    this.emitTelemetry(0);
  }

  private openPauseMenu(): void {
    if (gameState.paused) return;
    gameState.paused = true;
    this.inputManager?.resetAll();
    this.latchedJumpPress = false;
    gameEvents.emit('game:paused', { paused: true });
    this.emitTelemetry(this.timestep.alpha);

    this.scene.pause();
    this.scene.launch(SceneKeys.PAUSE, { parentSceneKey: SceneKeys.PHYSICS_TEST });
  }

  private emitTelemetry(alpha: number): void {
    gameEvents.emit('sim:stats', {
      fps: this.game.loop.actualFps,
      tick: this.timestep.tick,
      alpha,
      paused: gameState.paused,
      debugVisible: gameState.debugOverlay,
    });
  }

  private renderChamberGeometry(): void {
    const g = this.add.graphics();
    g.setDepth(2);

    // Bleed solid concrete borders past the 1280x720 playfield so ultrawide/tall screens stay seamless.
    g.fillStyle(PALETTE.deepSteelHex, 1);
    g.fillRect(-BACKDROP_PAD_X, 612, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, DISPLAY.HEIGHT - 612 + BACKDROP_PAD_Y);
    g.fillRect(-BACKDROP_PAD_X, -BACKDROP_PAD_Y, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 48 + BACKDROP_PAD_Y);
    g.fillRect(-BACKDROP_PAD_X, 48, 48 + BACKDROP_PAD_X, 564);
    g.fillRect(DISPLAY.WIDTH - 48, 48, 48 + BACKDROP_PAD_X, 564);
    g.fillStyle(PALETTE.concreteTopHex, 1);
    g.fillRect(-BACKDROP_PAD_X, 612, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 5);
    g.fillStyle(PALETTE.amberHex, 0.9);
    for (let hx = -BACKDROP_PAD_X; hx < DISPLAY.WIDTH + BACKDROP_PAD_X; hx += 36) {
      g.fillRect(hx, 617, 18, 5);
    }

    // Subtle floating dust motes / sunlit atmosphere.
    g.fillStyle(PALETTE.skySunHex, 0.35);
    for (let i = 0; i < 22; i += 1) {
      const mx = 80 + ((i * 211) % (DISPLAY.WIDTH - 160));
      const my = 80 + ((i * 97) % 500);
      g.fillRect(mx, my, 3, 3);
    }

    // Draw each surface with distinct material storytelling so affordances read instantaneously.
    for (let i = 0; i < this.solids.length; i += 1) {
      const s = this.solids[i];
      const id = s.id ?? '';
      const isThin = s.height <= 8;
      const isShaftWall = id === 'shaft-left' || id === 'shaft-right';
      const isGoal = id === 'high-goal-deck';
      const isPerimeter =
        id === 'floor-main' ||
        id === 'ceiling-main' ||
        id === 'wall-left' ||
        id === 'wall-right';

      // Grounded drop shadow for floating platforms.
      if (!isPerimeter) {
        g.fillStyle(PALETTE.concreteShadowHex, 0.42);
        g.fillRect(s.x + 5, s.y + 6, s.width, s.height);
      }

      if (isThin) {
        // Vivid emerald-mint thin decks with bright top rim & steel brackets.
        g.fillStyle(PALETTE.thinDeckDarkHex, 1);
        g.fillRect(s.x, s.y, s.width, s.height);
        g.fillStyle(PALETTE.thinDeckHex, 1);
        g.fillRect(s.x, s.y, s.width, Math.max(3, s.height - 2));
        g.fillStyle(PALETTE.thinDeckLightHex, 0.95);
        g.fillRect(s.x + 2, s.y, s.width - 4, 2);
        g.lineStyle(1, PALETTE.concreteShadowHex, 0.85);
        g.strokeRect(s.x, s.y, s.width, s.height);
        // End-cap caution pips.
        g.fillStyle(PALETTE.amberHex, 1);
        g.fillRect(s.x, s.y, 4, s.height);
        g.fillRect(s.x + s.width - 4, s.y, 4, s.height);
        continue;
      }

      if (isShaftWall) {
        // Coral painted wall-jump grip panels with warm gold traction chevrons!
        g.fillStyle(PALETTE.structureHex, 1);
        g.fillRect(s.x, s.y, s.width, s.height);

        const innerX = id === 'shaft-left' ? s.x + s.width - 8 : s.x;
        const outerX = id === 'shaft-left' ? s.x : s.x + s.width - 8;
        g.fillStyle(PALETTE.wallGripHex, 1);
        g.fillRect(innerX, s.y + 4, 8, s.height - 8);
        g.fillStyle(PALETTE.wallGripHex, 0.55);
        g.fillRect(outerX, s.y + 4, 5, s.height - 8);

        // Diagonal gold traction stripes along grip surface.
        g.fillStyle(PALETTE.wallGripStripeHex, 0.92);
        for (let sy = s.y + 12; sy < s.y + s.height - 16; sy += 22) {
          g.fillRect(innerX + 1, sy, 6, 5);
        }

        // Cream top cap + ink border.
        g.fillStyle(PALETTE.concreteTopHex, 1);
        g.fillRect(s.x, s.y, s.width, 4);
        g.lineStyle(2, PALETTE.concreteShadowHex, 1);
        g.strokeRect(s.x, s.y, s.width, s.height);
        continue;
      }

      if (isGoal) {
        // Sun-gold beacon platform!
        g.fillStyle(PALETTE.structureHex, 1);
        g.fillRect(s.x, s.y, s.width, s.height);
        g.fillStyle(PALETTE.amberHex, 1);
        g.fillRect(s.x, s.y, s.width, 6);
        g.lineStyle(2, PALETTE.concreteShadowHex, 1);
        g.strokeRect(s.x, s.y, s.width, s.height);

        // Painted hazard stripes along gold deck belly.
        g.fillStyle(PALETTE.amberHex, 0.8);
        for (let hx = s.x + 8; hx < s.x + s.width - 12; hx += 20) {
          g.fillRect(hx, s.y + 10, 10, 5);
        }

        // Simple vibrant goal pennant flag.
        const flagX = s.x + s.width - 36;
        g.fillStyle(PALETTE.concreteTopHex, 1);
        g.fillRect(flagX, s.y - 46, 3, 46);
        g.fillStyle(PALETTE.magentaHex, 1);
        g.beginPath();
        g.moveTo(flagX + 3, s.y - 46);
        g.lineTo(flagX + 30, s.y - 36);
        g.lineTo(flagX + 3, s.y - 26);
        g.closePath();
        g.fillPath();
        continue;
      }

      // Standard warm concrete/slate industrial blocks.
      g.fillStyle(PALETTE.deepSteelHex, 1);
      g.fillRect(s.x, s.y, s.width, s.height);

      // Painted inner panel bevel.
      if (s.width >= 28 && s.height >= 16) {
        g.fillStyle(PALETTE.structureHex, 0.9);
        g.fillRect(s.x + 3, s.y + 5, s.width - 6, s.height - 8);
      }

      // Warm cream top ledge highlight so walkable surfaces pop clearly!
      if (id !== 'ceiling-main' && id !== 'wall-left' && id !== 'wall-right') {
        g.fillStyle(PALETTE.concreteTopHex, 1);
        g.fillRect(s.x, s.y, s.width, id === 'floor-main' ? 5 : 4);
      }

      // Painted yellow-gold industrial hazard stripe along main floor curb.
      if (id === 'floor-main') {
        g.fillStyle(PALETTE.amberHex, 0.9);
        for (let hx = 48; hx < DISPLAY.WIDTH - 64; hx += 36) {
          g.fillRect(hx, s.y + 5, 18, 5);
        }
        // Subtle architectural concrete seams.
        g.lineStyle(1, PALETTE.concreteShadowHex, 0.45);
        for (let sx = 96; sx < DISPLAY.WIDTH; sx += 96) {
          g.beginPath();
          g.moveTo(sx, s.y + 12);
          g.lineTo(sx, DISPLAY.HEIGHT);
          g.strokePath();
        }
      }

      // Rivets on small platforms.
      if (!isPerimeter && s.width >= 32 && s.height >= 16) {
        g.fillStyle(PALETTE.edgeHex, 0.9);
        g.fillRect(s.x + 6, s.y + s.height - 6, 3, 3);
        g.fillRect(s.x + s.width - 9, s.y + s.height - 6, 3, 3);
      }

      g.lineStyle(2, PALETTE.concreteShadowHex, 0.95);
      g.strokeRect(s.x, s.y, s.width, s.height);
    }

    // Vibrant spawn pad marker with upward chevron glow.
    g.fillStyle(PALETTE.cyanHex, 0.95);
    g.fillRect(SPAWN_X - 8, 608, 38, 4);
    g.fillStyle(PALETTE.heroScarfHex, 0.9);
    g.fillRect(SPAWN_X - 8, 604, 10, 4);

    // Subtle crisp zone labels on concrete surfaces.
    const labelStyle = {
      fontFamily: FONT_FAMILY,
      fontSize: '10px',
      fontStyle: 'bold',
      color: PALETTE.textSecondary,
      letterSpacing: 2,
    };

    this.add.text(96, 636, 'SPAWN / OVERHANG', labelStyle).setDepth(4);
    this.add.text(320, 444, 'STEPS & HEIGHTS', labelStyle).setDepth(4);
    this.add.text(654, 588, 'GRIP SHAFT', { ...labelStyle, color: '#ff9e7d' }).setDepth(4);
    this.add.text(858, 274, 'THIN DECKS (6-8px)', { ...labelStyle, color: '#9bf6ff' }).setDepth(4);
    this.add.text(1028, 560, 'NARROW GAPS', labelStyle).setDepth(4);
    this.add.text(140, 130, 'CEILING TEST', labelStyle).setDepth(4);

    this.add
      .text(
        DISPLAY.WIDTH / 2,
        674,
        'A/D OR ARROWS: MOVE   ·   SPACE / W / UP: JUMP   ·   HOLD WALL: SLIDE   ·   R: RESET   ·   F3: DEBUG',
        {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: PALETTE.textMuted,
          letterSpacing: 1.5,
        },
      )
      .setOrigin(0.5)
      .setDepth(4);
  }

  private buildDebugOverlay(): void {
    const bg = this.add
      .rectangle(0, 0, 278, 166, PALETTE.concreteShadowHex, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(2, PALETTE.amberHex, 0.9);

    this.debugText = this.add.text(12, 10, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '11px',
      color: PALETTE.textPrimary,
      lineSpacing: 5,
    });

    this.debugPanel = this.add.container(60, 60, [bg, this.debugText]);
    this.debugPanel.setDepth(30);
    this.debugPanel.setVisible(gameState.debugOverlay);
    this.updateDebugPanel();
  }

  private updateDebugPanel(): void {
    if (!this.debugText || !this.player) return;
    const s = this.player.state;
    const wallLabel =
      s.wallContactSide === -1
        ? 'LEFT'
        : s.wallContactSide === 1
          ? 'RIGHT'
          : 'NONE';

    this.debugText.setText([
      `PHYSICS DEBUG // F3`,
      `POS      ${s.x.toFixed(1)}, ${s.y.toFixed(1)}`,
      `VEL      ${s.vx.toFixed(1)}, ${s.vy.toFixed(1)}`,
      `GROUNDED ${s.grounded ? 'TRUE' : 'FALSE'}`,
      `WALL     ${wallLabel}${s.wallSliding ? ' (SLIDE)' : ''}`,
      `STATE    ${s.movementState.toUpperCase()}`,
      `BUFFER   ${(s.jumpBufferTimer * 1000).toFixed(0)} ms`,
      `COYOTE   ${(s.coyoteTimer * 1000).toFixed(0)} ms`,
    ]);
  }

  protected override onBeforeCleanup(): void {
    this.inputManager?.destroy();
    this.inputManager = undefined;
    this.player?.destroy();
    this.player = undefined;
    this.debugPanel = undefined;
    this.debugText = undefined;

    if (this.scene.isActive(SceneKeys.UI)) {
      this.scene.stop(SceneKeys.UI);
    }
    if (this.scene.isActive(SceneKeys.PAUSE)) {
      this.scene.stop(SceneKeys.PAUSE);
    }
  }
}
