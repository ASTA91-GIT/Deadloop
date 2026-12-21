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
    this.cameras.main.fadeIn(160, 8, 11, 16);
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

    // Latch jump edge press until a fixed tick consumes it.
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
    const tile = DISPLAY.TILE_SIZE;

    // Subtle background blueprint grid.
    g.lineStyle(1, PALETTE.gridLineHex, 0.45);
    for (let x = tile; x < DISPLAY.WIDTH; x += tile) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, DISPLAY.HEIGHT);
      g.strokePath();
    }
    for (let y = tile; y < DISPLAY.HEIGHT; y += tile) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(DISPLAY.WIDTH, y);
      g.strokePath();
    }

    // Solid geometry blocks.
    for (let i = 0; i < this.solids.length; i += 1) {
      const s = this.solids[i];
      const isThin = s.height <= 8;
      g.fillStyle(isThin ? 0x223044 : PALETTE.deepSteelHex, 1);
      g.fillRect(s.x, s.y, s.width, s.height);

      g.lineStyle(1, isThin ? PALETTE.cyanHex : PALETTE.edgeHex, isThin ? 0.75 : 0.9);
      g.strokeRect(s.x + 0.5, s.y + 0.5, s.width - 1, s.height - 1);

      // Top highlight strip on playable platforms for crisp silhouette readability.
      if (s.y > 48 && s.y < 612 && s.width >= 24) {
        g.fillStyle(isThin ? PALETTE.cyanHex : PALETTE.edgeHex, isThin ? 0.65 : 0.55);
        g.fillRect(s.x, s.y, s.width, 2);
      }
    }

    // Spawn marker pad.
    g.fillStyle(PALETTE.cyanHex, 0.25);
    g.fillRect(SPAWN_X - 8, 608, 38, 4);

    // Subtle zone annotations.
    const labelStyle = {
      fontFamily: FONT_FAMILY,
      fontSize: '10px',
      color: PALETTE.textMuted,
      letterSpacing: 2,
    };

    this.add.text(96, 636, 'SPAWN / OVERHANG', labelStyle);
    this.add.text(320, 444, 'STEPS & HEIGHTS', labelStyle);
    this.add.text(654, 588, 'WALL SHAFT', labelStyle);
    this.add.text(858, 276, 'THIN DECKS (6-8px)', labelStyle);
    this.add.text(1028, 560, 'NARROW GAPS', labelStyle);
    this.add.text(140, 132, 'UPPER CEILING TEST', labelStyle);

    // Controls reminder on bottom center.
    this.add
      .text(
        DISPLAY.WIDTH / 2,
        668,
        'A/D OR ARROWS: MOVE   ·   SPACE / W / UP: JUMP   ·   HOLD TOWARD WALL: SLIDE   ·   R: RESET   ·   F3: DEBUG',
        {
          fontFamily: FONT_FAMILY,
          fontSize: '10px',
          color: PALETTE.textMuted,
          letterSpacing: 1.5,
        },
      )
      .setOrigin(0.5);
  }

  private buildDebugOverlay(): void {
    const bg = this.add
      .rectangle(0, 0, 278, 164, PALETTE.bgVoidHex, 0.86)
      .setOrigin(0, 0)
      .setStrokeStyle(1, PALETTE.cyanHex, 0.55);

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
