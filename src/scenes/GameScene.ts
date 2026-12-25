import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { gameEvents } from '../core/EventBus';
import { FixedTimestep } from '../core/FixedTimestep';
import { DISPLAY, FONT_FAMILY, PALETTE, SIMULATION } from '../core/GameConfig';
import { gameState } from '../core/GameState';
import { InputManager } from '../core/InputManager';
import { GameSceneInitData, SceneKeys } from '../core/SceneKeys';

/**
 * Primary gameplay scene scaffold.
 * Drives a deterministic FixedTimestep accumulator and hosts the parallel UIScene
 * and PauseScene transitions. Player physics, characters, and Echoes plug into
 * `fixedUpdate(dtSec, tick)` starting in Milestones 2–4.
 */
export class GameScene extends BaseScene {
  private readonly timestep = new FixedTimestep(
    SIMULATION.FIXED_DT_MS,
    SIMULATION.MAX_FRAME_DELTA_MS,
    SIMULATION.MAX_STEPS_PER_FRAME,
  );

  private inputManager?: InputManager;
  private beaconGraphics?: Phaser.GameObjects.Graphics;
  private worldId = 'world-01';
  private levelId = 'chamber-00';
  private telemetryTimerMs = 0;

  // Simulated calibration phase driven exclusively by fixed ticks (never raw delta).
  private simPhase = 0;

  constructor() {
    super(SceneKeys.GAME);
  }

  init(data?: GameSceneInitData): void {
    this.worldId = data?.worldId ?? 'world-01';
    this.levelId = data?.levelId ?? 'chamber-00';
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();

    this.timestep.reset();
    this.simPhase = 0;
    this.telemetryTimerMs = 0;
    gameState.paused = false;
    gameState.activeWorldId = this.worldId;
    gameState.activeLevelId = this.levelId;
    gameState.simulationTick = 0;

    this.cameras.main.setBackgroundColor(PALETTE.bgVoidHex);
    this.buildChamberBackdrop();

    this.inputManager = new InputManager(this);

    const isDevBuild = Boolean(import.meta.env?.DEV);
    if (!isDevBuild) {
      gameState.debugOverlay = false;
    }

    const kb = this.input.keyboard;
    if (kb && isDevBuild) {
      const debugKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.F3);
      const onDebugKey = (): void => {
        gameState.debugOverlay = !gameState.debugOverlay;
        gameEvents.emit('game:debug-toggled', { enabled: gameState.debugOverlay });
        this.emitTelemetry(0);
      };
      debugKey.on('down', onDebugKey);
      this.trackCleanup(() => debugKey.off('down', onDebugKey));
    }

    // Launch parallel HUD overlay if not already active.
    if (!this.scene.isActive(SceneKeys.UI)) {
      this.scene.launch(SceneKeys.UI);
    }

    // Clear held inputs and flush frame spikes across window focus transitions.
    this.trackCleanup(
      gameEvents.on('window:blur', () => {
        this.inputManager?.resetAll();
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
      gameEvents.emit('game:paused', { paused: false });
      this.emitTelemetry(this.timestep.alpha);
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.trackCleanup(() => this.events.off(Phaser.Scenes.Events.RESUME, onResume));

    this.emitTelemetry(0);
    this.cameras.main.fadeIn(180, 8, 11, 16);
  }

  override update(_time: number, delta: number): void {
    const input = this.inputManager?.poll();
    if (input?.pausePressed) {
      this.openPauseMenu();
      return;
    }

    if (input?.restartPressed) {
      this.resetSimulation();
      return;
    }

    const result = this.timestep.advance(delta, (dtSec, tick) => {
      this.fixedUpdate(dtSec, tick);
    });

    this.renderChamberBeacon(result.alpha);

    this.telemetryTimerMs += delta;
    if (this.telemetryTimerMs >= 100) {
      this.telemetryTimerMs = 0;
      this.emitTelemetry(result.alpha);
    }
  }

  private fixedUpdate(dtSec: number, tick: number): void {
    gameState.simulationTick = tick;
    // Deterministic calibration oscillator proves fixed-timestep independence before physics arrives.
    this.simPhase += dtSec * Math.PI;
  }

  private resetSimulation(): void {
    this.timestep.reset();
    this.simPhase = 0;
    gameState.simulationTick = 0;
    this.emitTelemetry(0);
  }

  private openPauseMenu(): void {
    if (gameState.paused) return;
    gameState.paused = true;
    this.inputManager?.resetAll();
    gameEvents.emit('game:paused', { paused: true });
    this.emitTelemetry(this.timestep.alpha);

    this.scene.pause();
    this.scene.launch(SceneKeys.PAUSE, { parentSceneKey: SceneKeys.GAME });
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

  private buildChamberBackdrop(): void {
    const g = this.add.graphics();
    const tile = DISPLAY.TILE_SIZE;

    // Chamber background grid.
    g.lineStyle(1, PALETTE.gridLineHex, 0.55);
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

    // Perimeter containment walls (visual reference for Milestone 2 geometry).
    g.fillStyle(PALETTE.deepSteelHex, 1);
    g.fillRect(0, 0, DISPLAY.WIDTH, tile * 2);
    g.fillRect(0, DISPLAY.HEIGHT - tile * 3, DISPLAY.WIDTH, tile * 3);
    g.fillRect(0, 0, tile * 2, DISPLAY.HEIGHT);
    g.fillRect(DISPLAY.WIDTH - tile * 2, 0, tile * 2, DISPLAY.HEIGHT);

    g.lineStyle(2, PALETTE.edgeHex, 0.9);
    g.strokeRect(tile * 2, tile * 2, DISPLAY.WIDTH - tile * 4, DISPLAY.HEIGHT - tile * 5);

    // Subtle spawn and exit marker pads (architectural reference only).
    g.fillStyle(PALETTE.cyanHex, 0.12);
    g.fillRect(tile * 4, DISPLAY.HEIGHT - tile * 3 - 6, tile * 2, 6);
    g.fillStyle(PALETTE.magentaHex, 0.12);
    g.fillRect(DISPLAY.WIDTH - tile * 6, DISPLAY.HEIGHT - tile * 3 - 6, tile * 2, 6);

    this.add
      .text(DISPLAY.WIDTH / 2, DISPLAY.HEIGHT / 2 - 96, 'CHAMBER 00 // SIMULATION SHELL', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        letterSpacing: 4,
      })
      .setOrigin(0.5);

    this.add
      .text(
        DISPLAY.WIDTH / 2,
        DISPLAY.HEIGHT / 2 - 64,
        `${this.worldId.toUpperCase()}  ·  FIXED ${SIMULATION.TICK_RATE_HZ} HZ TIMESTEP ACTIVE`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: PALETTE.textSecondary,
          letterSpacing: 2,
        },
      )
      .setOrigin(0.5);

    this.add
      .text(
        DISPLAY.WIDTH / 2,
        DISPLAY.HEIGHT / 2 + 128,
        'Player physics, playable protagonists & Echo replay begin in Milestones 2–4.',
        {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          color: PALETTE.textMuted,
        },
      )
      .setOrigin(0.5);

    this.beaconGraphics = this.add.graphics();
  }

  private renderChamberBeacon(_alpha: number): void {
    const g = this.beaconGraphics;
    if (!g) return;

    const cx = DISPLAY.WIDTH / 2;
    const cy = DISPLAY.HEIGHT / 2 + 24;
    const orbitX = Math.cos(this.simPhase) * 96;
    const orbitY = Math.sin(this.simPhase * 2) * 18;

    g.clear();

    // Guide track.
    g.lineStyle(1, PALETTE.edgeHex, 0.6);
    g.beginPath();
    g.moveTo(cx - 110, cy);
    g.lineTo(cx + 110, cy);
    g.strokePath();

    // Dual-phase cyan/magenta nodes driven strictly by fixed simulation ticks.
    g.fillStyle(PALETTE.cyanHex, 0.9);
    g.fillRect(cx + orbitX - 6, cy + orbitY - 6, 12, 12);
    g.lineStyle(1, PALETTE.cyanHex, 0.35);
    g.strokeRect(cx + orbitX - 11, cy + orbitY - 11, 22, 22);

    g.fillStyle(PALETTE.magentaHex, 0.9);
    g.fillRect(cx - orbitX - 6, cy - orbitY - 6, 12, 12);
    g.lineStyle(1, PALETTE.magentaHex, 0.35);
    g.strokeRect(cx - orbitX - 11, cy - orbitY - 11, 22, 22);
  }

  protected override onBeforeCleanup(): void {
    this.inputManager?.destroy();
    this.inputManager = undefined;
    this.beaconGraphics = undefined;

    if (this.scene.isActive(SceneKeys.UI)) {
      this.scene.stop(SceneKeys.UI);
    }
    if (this.scene.isActive(SceneKeys.PAUSE)) {
      this.scene.stop(SceneKeys.PAUSE);
    }
  }
}
