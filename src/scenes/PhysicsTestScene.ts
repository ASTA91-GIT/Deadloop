import Phaser from 'phaser';
import { musicEngine } from '../audio/MusicEngine';
import { soundFX } from '../audio/SoundFX';
import { BaseScene } from './BaseScene';
import { gameEvents } from '../core/EventBus';
import { FixedTimestep } from '../core/FixedTimestep';
import { DISPLAY, FONT_FAMILY, PALETTE, SIMULATION } from '../core/GameConfig';
import { gameState } from '../core/GameState';
import { InputManager } from '../core/InputManager';
import { saveManager } from '../core/SaveManager';
import { GameSceneInitData, SceneKeys } from '../core/SceneKeys';
import { Player } from '../entities/Player';
import { getWorldById, WorldDefinition } from '../levels/WorldCatalog';
import { PlayerPhysicsInput, SolidRect } from '../physics/CollisionTypes';
import { DEFAULT_PHYSICS_CONFIG } from '../physics/PhysicsConfig';
import { IndustrialButton } from '../ui/IndustrialButton';
import { BACKDROP_PAD_X, BACKDROP_PAD_Y, drawSunburstBackdrop } from '../ui/SunburstBackdrop';

export class PhysicsTestScene extends BaseScene {
  private readonly timestep = new FixedTimestep(
    SIMULATION.FIXED_DT_MS,
    SIMULATION.MAX_FRAME_DELTA_MS,
    SIMULATION.MAX_STEPS_PER_FRAME,
  );
  private solids: SolidRect[] = [];
  private world: WorldDefinition = getWorldById('world-01');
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
  private clearOverlay?: Phaser.GameObjects.Container;
  private toastText?: Phaser.GameObjects.Text;
  private timerText?: Phaser.GameObjects.Text;
  private telemetryTimerMs = 0;
  private latchedJumpPress = false;
  private debugRefreshAccumMs = 0;
  private runTimeSec = 0;
  private levelCleared = false;
  private playtimeSaveAccum = 0;

  constructor() {
    super(SceneKeys.PHYSICS_TEST);
  }

  init(data?: GameSceneInitData): void {
    this.world = getWorldById(data?.worldId ?? saveManager.current.profile.lastWorldId);
    this.solids = this.world.solids();
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();

    this.timestep.reset();
    this.latchedJumpPress = false;
    this.telemetryTimerMs = 0;
    this.debugRefreshAccumMs = 0;
    this.runTimeSec = 0;
    this.levelCleared = false;
    this.playtimeSaveAccum = 0;

    gameState.paused = false;
    gameState.activeWorldId = this.world.id;
    gameState.activeLevelId = `world-0${this.world.index}`;
    gameState.simulationTick = 0;
    gameState.debugOverlay = saveManager.current.settings.debugOverlayDefault;

    saveManager.current.profile.lastWorldId = this.world.id;
    saveManager.save();

    this.cameras.main.setBackgroundColor(this.world.theme.skyTop);
    musicEngine.play(this.world.id);
    soundFX.silenceLoops();
    drawSunburstBackdrop(this, {
      showSkyline: true,
      sunX: 960,
      sunY: 420,
      sunRadius: 98,
      theme: this.world.theme,
    });
    this.renderChamberGeometry();

    this.inputManager = new InputManager(this);
    const activeCharacter = saveManager.getActiveCharacter();
    this.player = new Player(
      this,
      this.world.spawnX,
      this.world.spawnY,
      DEFAULT_PHYSICS_CONFIG,
      activeCharacter,
      {
        onJump: () => {
          soundFX.jump();
          if (saveManager.recordJump()) this.showToast('ACHIEVEMENT: AIRBORNE');
        },
        onWallJump: () => {
          soundFX.wallJump();
          if (saveManager.recordWallJump()) this.showToast('ACHIEVEMENT: WALL RUNNER');
        },
        onFootstep: (running) => {
          soundFX.footstep(running);
        },
        onLand: (impact) => {
          soundFX.land(impact);
          if (saveManager.current.settings.screenShake && impact > 0.72) {
            this.cameras.main.shake(90, 0.004 * impact);
          }
        },
        onFlatSplat: () => {
          soundFX.flatSplat();
          if (saveManager.current.settings.screenShake) {
            this.cameras.main.shake(210, 0.014);
          }
        },
        onHurt: () => {
          soundFX.hurt();
          if (saveManager.current.settings.screenShake) {
            this.cameras.main.shake(120, 0.007);
          }
        },
      },
    );
    this.player.physics.refreshContacts(this.solids);

    this.buildHUDLabels();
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

      const hurtKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.H);
      const onHurtKey = (): void => {
        if (!gameState.paused && !this.levelCleared) {
          this.player?.triggerHurt();
        }
      };
      hurtKey.on('down', onHurtKey);
      this.trackCleanup(() => hurtKey.off('down', onHurtKey));
    }

    if (!this.scene.isActive(SceneKeys.UI)) {
      this.scene.launch(SceneKeys.UI);
    }

    this.trackCleanup(
      gameEvents.on('window:blur', () => {
        this.inputManager?.resetAll();
        this.latchedJumpPress = false;
        soundFX.silenceLoops();
        musicEngine.setPaused(true);
      }),
    );
    this.trackCleanup(
      gameEvents.on('window:focus', () => {
        this.timestep.flushAccumulator();
        if (!gameState.paused) musicEngine.setPaused(false);
      }),
    );

    const onResume = (): void => {
      gameState.paused = false;
      this.timestep.flushAccumulator();
      this.inputManager?.resetAll();
      this.latchedJumpPress = false;
      musicEngine.setPaused(false);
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

    if (this.levelCleared) {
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
    soundFX.updateFallWind(this.player.fallWindIntensity);
    soundFX.updateWallSlide(this.player.state.wallSliding);
    this.timerText?.setText(`${this.runTimeSec.toFixed(2)}s`);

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
    this.runTimeSec += dtSec;

    this.playtimeSaveAccum += dtSec;
    if (saveManager.recordPlaytime(dtSec) && this.playtimeSaveAccum > 2) {
      this.showToast('ACHIEVEMENT: LOOP VETERAN');
      this.playtimeSaveAccum = 0;
    }
    if (this.playtimeSaveAccum >= 10) {
      this.playtimeSaveAccum = 0;
      saveManager.save();
    }

    this.player?.step(input, this.solids, dtSec);
    this.checkGoalReached();
  }

  private checkGoalReached(): void {
    if (!this.player || this.levelCleared) return;
    const s = this.player.state;
    const px = s.x + s.width * 0.5;
    const py = s.y + s.height * 0.5;
    const dx = Math.abs(px - this.world.goalX);
    const dy = Math.abs(py - (this.world.goalY - 22));
    if (dx <= 28 && dy <= 34) {
      this.onWorldCleared();
    }
  }

  private onWorldCleared(): void {
    this.levelCleared = true;
    soundFX.clear();
    if (saveManager.current.settings.screenShake) {
      this.cameras.main.shake(160, 0.008);
    }

    const newlyUnlocked = saveManager.recordWorldCompletion(
      this.world.id,
      this.runTimeSec,
      this.world.nextWorldId,
    );
    const best = saveManager.current.stats.bestTimesSec[this.world.id];

    const cx = DISPLAY.WIDTH / 2;
    const cy = DISPLAY.HEIGHT / 2;
    const c = this.add.container(0, 0).setDepth(40);
    c.add(this.add.rectangle(cx, cy, DISPLAY.WIDTH + 2400, DISPLAY.HEIGHT + 1400, 0x160f24, 0.72).setInteractive());
    c.add(this.add.rectangle(cx, cy, 460, 310, PALETTE.deepSteelHex, 0.98).setStrokeStyle(3, this.world.theme.accentHex, 1));
    c.add(
      this.add.text(cx, cy - 108, 'SECTOR CLEARED!', {
        fontFamily: FONT_FAMILY,
        fontSize: '28px',
        fontStyle: 'bold',
        color: this.world.accent,
        letterSpacing: 4,
      }).setOrigin(0.5),
    );
    c.add(
      this.add.text(cx, cy - 64, `${this.world.name}  ·  ${this.runTimeSec.toFixed(2)}s  (BEST ${best?.toFixed(2) ?? '--'}s)`, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
      }).setOrigin(0.5),
    );

    if (newlyUnlocked.length > 0) {
      c.add(
        this.add.text(cx, cy - 34, `ACHIEVEMENT UNLOCKED: ${newlyUnlocked.join(', ').toUpperCase()}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#38d9a9',
        }).setOrigin(0.5),
      );
    }

    c.add(
      new IndustrialButton(this, {
        x: cx,
        y: cy + 16,
        width: 240,
        height: 44,
        label: this.world.nextWorldId ? 'NEXT WORLD →' : 'REPLAY WORLD',
        accentHex: PALETTE.thinDeckHex,
        onClick: () => {
          soundFX.click();
          this.scene.restart({ worldId: this.world.nextWorldId ?? this.world.id });
        },
      }),
    );

    c.add(
      new IndustrialButton(this, {
        x: cx,
        y: cy + 72,
        width: 240,
        height: 42,
        label: 'RETRY',
        accentHex: PALETTE.amberHex,
        onClick: () => {
          soundFX.click();
          this.resetChamber();
        },
      }),
    );

    c.add(
      new IndustrialButton(this, {
        x: cx,
        y: cy + 124,
        width: 240,
        height: 40,
        label: 'MAIN MENU',
        accentHex: PALETTE.coralHex,
        onClick: () => {
          soundFX.click();
          this.scene.stop(SceneKeys.UI);
          this.scene.start(SceneKeys.MENU);
        },
      }),
    );

    this.clearOverlay = c;
  }

  private resetChamber(): void {
    this.clearOverlay?.destroy();
    this.clearOverlay = undefined;
    this.levelCleared = false;
    this.runTimeSec = 0;
    this.timestep.reset();
    this.latchedJumpPress = false;
    gameState.simulationTick = 0;
    soundFX.reset();
    if (saveManager.recordReset()) {
      this.showToast('ACHIEVEMENT: TRY AGAIN');
    }
    this.player?.reset(this.solids, this.world.spawnX, this.world.spawnY);
    this.updateDebugPanel();
    this.emitTelemetry(0);
  }

  private openPauseMenu(): void {
    if (gameState.paused) return;
    gameState.paused = true;
    this.inputManager?.resetAll();
    this.latchedJumpPress = false;
    soundFX.silenceLoops();
    musicEngine.setPaused(true);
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

  private showToast(msg: string): void {
    soundFX.achievement();
    if (!this.toastText) return;
    this.toastText.setText(msg).setAlpha(1);
    this.tweens.killTweensOf(this.toastText);
    this.tweens.add({
      targets: this.toastText,
      alpha: 0,
      delay: 2000,
      duration: 500,
    });
  }

  private buildHUDLabels(): void {
    this.add
      .text(60, 62, `WORLD 0${this.world.index} // ${this.world.name}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: this.world.accent,
        letterSpacing: 2,
      })
      .setDepth(25);

    this.timerText = this.add
      .text(DISPLAY.WIDTH - 60, 62, '0.00s', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
      })
      .setOrigin(1, 0)
      .setDepth(25);

    this.toastText = this.add
      .text(DISPLAY.WIDTH / 2, 74, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#38d9a9',
        backgroundColor: '#181126',
        padding: { x: 14, y: 6 },
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(35);
  }

  private renderChamberGeometry(): void {
    const g = this.add.graphics();
    g.setDepth(2);

    // Bleed solid concrete borders past 1280x720 for seamless ultrawide/tall viewports.
    g.fillStyle(PALETTE.deepSteelHex, 1);
    g.fillRect(-BACKDROP_PAD_X, 612, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, DISPLAY.HEIGHT - 612 + BACKDROP_PAD_Y);
    g.fillRect(-BACKDROP_PAD_X, -BACKDROP_PAD_Y, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 48 + BACKDROP_PAD_Y);
    g.fillRect(-BACKDROP_PAD_X, 48, 48 + BACKDROP_PAD_X, 564);
    g.fillRect(DISPLAY.WIDTH - 48, 48, 48 + BACKDROP_PAD_X, 564);
    g.fillStyle(PALETTE.concreteTopHex, 1);
    g.fillRect(-BACKDROP_PAD_X, 612, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 5);
    g.fillStyle(this.world.theme.accentHex, 0.9);
    for (let hx = -BACKDROP_PAD_X; hx < DISPLAY.WIDTH + BACKDROP_PAD_X; hx += 36) {
      g.fillRect(hx, 617, 18, 5);
    }

    // Subtle floating sunlit dust motes.
    g.fillStyle(this.world.theme.sunHex, 0.35);
    for (let i = 0; i < 22; i += 1) {
      const mx = 80 + ((i * 211) % (DISPLAY.WIDTH - 160));
      const my = 80 + ((i * 97) % 500);
      g.fillRect(mx, my, 3, 3);
    }

    for (let i = 0; i < this.solids.length; i += 1) {
      const s = this.solids[i];
      const id = s.id ?? '';
      const isThin = s.height <= 8;
      const isShaftWall = id.startsWith('shaft-left') || id.startsWith('shaft-right') || id.startsWith('shaft-b-');
      const isGoal = id === 'high-goal-deck';
      const isPerimeter =
        id === 'floor-main' ||
        id === 'ceiling-main' ||
        id === 'wall-left' ||
        id === 'wall-right';

      if (!isPerimeter) {
        g.fillStyle(PALETTE.concreteShadowHex, 0.42);
        g.fillRect(s.x + 5, s.y + 6, s.width, s.height);
      }

      if (isThin) {
        g.fillStyle(PALETTE.thinDeckDarkHex, 1);
        g.fillRect(s.x, s.y, s.width, s.height);
        g.fillStyle(PALETTE.thinDeckHex, 1);
        g.fillRect(s.x, s.y, s.width, Math.max(3, s.height - 2));
        g.fillStyle(PALETTE.thinDeckLightHex, 0.95);
        g.fillRect(s.x + 2, s.y, s.width - 4, 2);
        g.lineStyle(1, PALETTE.concreteShadowHex, 0.85);
        g.strokeRect(s.x, s.y, s.width, s.height);
        g.fillStyle(PALETTE.amberHex, 1);
        g.fillRect(s.x, s.y, 4, s.height);
        g.fillRect(s.x + s.width - 4, s.y, 4, s.height);
        continue;
      }

      if (isShaftWall) {
        g.fillStyle(PALETTE.structureHex, 1);
        g.fillRect(s.x, s.y, s.width, s.height);

        const rightGrip = id.includes('left') || id.endsWith('-l');
        const innerX = rightGrip ? s.x + s.width - 8 : s.x;
        const outerX = rightGrip ? s.x : s.x + s.width - 8;
        g.fillStyle(PALETTE.wallGripHex, 1);
        g.fillRect(innerX, s.y + 4, 8, s.height - 8);
        g.fillStyle(PALETTE.wallGripHex, 0.55);
        g.fillRect(outerX, s.y + 4, 5, s.height - 8);

        g.fillStyle(PALETTE.wallGripStripeHex, 0.92);
        for (let sy = s.y + 12; sy < s.y + s.height - 16; sy += 22) {
          g.fillRect(innerX + 1, sy, 6, 5);
        }

        g.fillStyle(PALETTE.concreteTopHex, 1);
        g.fillRect(s.x, s.y, s.width, 4);
        g.lineStyle(2, PALETTE.concreteShadowHex, 1);
        g.strokeRect(s.x, s.y, s.width, s.height);
        continue;
      }

      if (isGoal) {
        g.fillStyle(PALETTE.structureHex, 1);
        g.fillRect(s.x, s.y, s.width, s.height);
        g.fillStyle(this.world.theme.accentHex, 1);
        g.fillRect(s.x, s.y, s.width, 6);
        g.lineStyle(2, PALETTE.concreteShadowHex, 1);
        g.strokeRect(s.x, s.y, s.width, s.height);
        continue;
      }

      g.fillStyle(PALETTE.deepSteelHex, 1);
      g.fillRect(s.x, s.y, s.width, s.height);

      if (s.width >= 28 && s.height >= 16) {
        g.fillStyle(PALETTE.structureHex, 0.9);
        g.fillRect(s.x + 3, s.y + 5, s.width - 6, s.height - 8);
      }

      if (id !== 'ceiling-main' && id !== 'wall-left' && id !== 'wall-right') {
        g.fillStyle(PALETTE.concreteTopHex, 1);
        g.fillRect(s.x, s.y, s.width, id === 'floor-main' ? 5 : 4);
      }

      if (!isPerimeter && s.width >= 32 && s.height >= 16) {
        g.fillStyle(PALETTE.edgeHex, 0.9);
        g.fillRect(s.x + 6, s.y + s.height - 6, 3, 3);
        g.fillRect(s.x + s.width - 9, s.y + s.height - 6, 3, 3);
      }

      g.lineStyle(2, PALETTE.concreteShadowHex, 0.95);
      g.strokeRect(s.x, s.y, s.width, s.height);
    }

    // Spawn marker pad.
    g.fillStyle(PALETTE.cyanHex, 0.95);
    g.fillRect(this.world.spawnX - 8, 608, 38, 4);

    // Goal beacon flag (live objective!).
    const fx = this.world.goalX;
    const fy = this.world.goalY;
    g.fillStyle(this.world.theme.sunHex, 0.25);
    g.fillCircle(fx, fy - 24, 34);
    g.fillStyle(PALETTE.concreteTopHex, 1);
    g.fillRect(fx - 2, fy - 50, 4, 50);
    g.fillStyle(PALETTE.magentaHex, 1);
    g.beginPath();
    g.moveTo(fx + 2, fy - 50);
    g.lineTo(fx + 32, fy - 38);
    g.lineTo(fx + 2, fy - 26);
    g.closePath();
    g.fillPath();

    this.add
      .text(
        DISPLAY.WIDTH / 2,
        674,
        'A/D: MOVE   ·   SPACE/W/UP: JUMP   ·   H: HURT ANIM   ·   R: RESET   ·   F3: DEBUG',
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
      .rectangle(0, 0, 290, 186, PALETTE.concreteShadowHex, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(2, PALETTE.amberHex, 0.9);

    this.debugText = this.add.text(12, 10, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '11px',
      color: PALETTE.textPrimary,
      lineSpacing: 5,
    });

    this.debugPanel = this.add.container(60, 96, [bg, this.debugText]);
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
      `STATE    ${s.movementState.toUpperCase()} (${this.player.animationState.toUpperCase()})`,
      `FLAT     ${this.player.isFlattened ? this.player.flatRemainingSec.toFixed(2) + 's' : 'OFF'}`,
      `BUFFER   ${(s.jumpBufferTimer * 1000).toFixed(0)} ms`,
      `COYOTE   ${(s.coyoteTimer * 1000).toFixed(0)} ms`,
    ]);
  }

  protected override onBeforeCleanup(): void {
    soundFX.silenceLoops();
    this.inputManager?.destroy();
    this.inputManager = undefined;
    this.player?.destroy();
    this.player = undefined;
    this.debugPanel = undefined;
    this.debugText = undefined;
    this.clearOverlay = undefined;
    this.toastText = undefined;
    this.timerText = undefined;

    if (this.scene.isActive(SceneKeys.UI)) {
      this.scene.stop(SceneKeys.UI);
    }
    if (this.scene.isActive(SceneKeys.PAUSE)) {
      this.scene.stop(SceneKeys.PAUSE);
    }
  }
}
