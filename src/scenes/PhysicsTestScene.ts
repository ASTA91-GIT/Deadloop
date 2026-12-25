import Phaser from 'phaser';
import { musicEngine } from '../audio/MusicEngine';
import { soundFX } from '../audio/SoundFX';
import {
  CharacterAbilities,
  createAbilityState,
} from '../characters/CharacterAbilities';
import { ALL_CHARACTERS, CharacterEntry, DEFAULT_CHARACTER_ID, getCharacterById } from '../characters/RosterCatalog';
import { BaseScene } from './BaseScene';
import {
  ensureCharacterAssets,
  ensureTrackLoaded,
  ensureWorldAssets,
  isCharacterAssetsLoaded,
  isWorldAssetsLoaded,
} from '../core/AssetLoader';
import { gameEvents } from '../core/EventBus';
import { FixedTimestep } from '../core/FixedTimestep';
import { DISPLAY, FONT_FAMILY, PALETTE, SIMULATION } from '../core/GameConfig';
import { getGraphicsProfile } from '../core/GraphicsSettings';
import { hasExistingPlayerProgress } from '../core/MenuState';
import {
  createOnboardingFlags,
  getActiveOnboardingPrompt,
} from '../core/OnboardingState';
import { getWorldGrading } from '../core/WorldPalette';
import { gameState } from '../core/GameState';
import { InputManager } from '../core/InputManager';
import { playerDataManager } from '../core/PlayerDataManager';
import { saveManager } from '../core/SaveManager';
import { GameSceneInitData, SceneKeys } from '../core/SceneKeys';
import {
  buildActiveSolids,
  createMechanismState,
  ExtraObstacleDefs,
  getConveyorPushSpeed,
  MechanismState,
  playerHitsHazardRect,
  playerHitsRotatingHazard,
  playerHitsSpike,
  rectsOverlap,
  resetTransientObstacles,
  stepMechanisms,
} from '../entities/Mechanisms';
import { ensureHeroAnimations, HERO_DISPLAY_H, HERO_DISPLAY_W, Player } from '../entities/Player';
import { LevelDefinition } from '../levels/LevelTypes';
import { getLevel, getWorldById, WorldDefinition } from '../levels/WorldCatalog';
import {
  ECHO_STORY_LINES,
  getShardsForLevel,
  getWorldNarrative,
  MemoryShard,
} from '../narrative/StoryLore';
import { PlayerPhysicsInput } from '../physics/CollisionTypes';
import { DEFAULT_PHYSICS_CONFIG } from '../physics/PhysicsConfig';
import { crazyGames } from '../platform/CrazyGamesIntegration';
import { EchoManager } from '../systems/EchoManager';
import { ObstacleSpritePool } from '../systems/ObstacleSpritePool';
import { renderLevelObstacles } from '../systems/ObstacleRenderer';
import { IndustrialButton } from '../ui/IndustrialButton';
import { BACKDROP_PAD_X, BACKDROP_PAD_Y } from '../ui/SunburstBackdrop';
import { isTouchDevice, TouchControls } from '../ui/TouchControls';

/**
 * Full DEADLOOP Campaign Scene powering ALL 40 levels across 4 Worlds:
 *  - Deterministic 60 Hz FixedTimestep simulation
 *  - Male Directional Dash & Female Phase-Shift (switch with C / TAB)
 *  - Deterministic Echo Recording & Multi-Echo Replay (toggle with E)
 *  - Spikes, Timed Lasers, Pressure Switches, Doors, Moving Platforms,
 *    Checkpoints, Phase Barriers, Gravity Zones, Death & Instant Respawn
 *  - Mobile Touch Controls & CrazyGames SDK lifecycle hooks
 */
export class PhysicsTestScene extends BaseScene {
  private readonly timestep = new FixedTimestep(
    SIMULATION.FIXED_DT_MS,
    SIMULATION.MAX_FRAME_DELTA_MS,
    SIMULATION.MAX_STEPS_PER_FRAME,
  );
  private readonly abilities = new CharacterAbilities();
  private readonly abilityState = createAbilityState('male');
  private readonly echoManager = new EchoManager(1);
  private readonly echoSprites: Phaser.GameObjects.Sprite[] = [];
  private obstaclePool?: ObstacleSpritePool;
  private readonly prevPlatX: number[] = [];
  private readonly prevPlatY: number[] = [];

  private world: WorldDefinition = getWorldById('world-01');
  private level: LevelDefinition = getLevel('world-01', 1);
  private levelIndex = 1;
  private mechState!: MechanismState;

  private readonly tickInput: {
    moveX: -1 | 0 | 1;
    moveY: -1 | 0 | 1;
    jumpHeld: boolean;
    jumpPressed: boolean;
    actionPressed: boolean;
  } = {
    moveX: 0,
    moveY: 0,
    jumpHeld: false,
    jumpPressed: false,
    actionPressed: false,
  };

  private inputManager?: InputManager;
  private touchControls?: TouchControls;
  private player?: Player;
  private dynamicGraphics?: Phaser.GameObjects.Graphics;
  private debugPanel?: Phaser.GameObjects.Container;
  private debugText?: Phaser.GameObjects.Text;
  private clearOverlay?: Phaser.GameObjects.Container;
  private toastText?: Phaser.GameObjects.Text;
  private timerText?: Phaser.GameObjects.Text;
  private statusText?: Phaser.GameObjects.Text;
  private onboardingText?: Phaser.GameObjects.Text;
  private objectiveText?: Phaser.GameObjects.Text;
  private hasPriorPlayerProgress = false;
  private static onboardingFlags = createOnboardingFlags();

  private activeCharacter!: CharacterEntry;
  private telemetryTimerMs = 0;
  private latchedJumpPress = false;
  private latchedActionPress = false;
  private debugRefreshAccumMs = 0;
  private runTimeSec = 0;
  private deathsThisRun = 0;
  private respawnTimer = 0;
  private levelCleared = false;
  private playtimeSaveAccum = 0;
  private clearNextWorldId = 'world-01';
  private clearNextLevelIndex = 1;
  private levelShards: ReadonlyArray<MemoryShard> = [];
  private static flowStreak = 0;

  constructor() {
    super(SceneKeys.PHYSICS_TEST);
  }

  init(data?: GameSceneInitData): void {
    const requestedWorld = data?.worldId ?? saveManager.current.profile.lastWorldId;
    const safeWorldId = playerDataManager.isWorldUnlocked(requestedWorld) ? requestedWorld : 'world-01';
    this.world = getWorldById(safeWorldId);
    const highest = playerDataManager.getHighestUnlockedLevel(this.world.id, this.world.levels.length);
    const requestedIdx = data?.levelIndex ?? playerDataManager.current.lastLevelIndex ?? 1;
    // Strict no-skip rule: cannot enter any level higher than the highest unlocked level.
    this.levelIndex = Math.max(1, Math.min(highest, Math.round(requestedIdx)));
    this.level = getLevel(this.world.id, this.levelIndex);
  }

  create(): void {
    this.bindLifecycleCleanup();
    this.bindResponsiveCamera();
    this.notifySceneActive();

    this.timestep.reset();
    this.latchedJumpPress = false;
    this.latchedActionPress = false;
    this.telemetryTimerMs = 0;
    this.debugRefreshAccumMs = 0;
    this.runTimeSec = 0;
    this.deathsThisRun = 0;
    this.respawnTimer = 0;
    this.levelCleared = false;
    this.playtimeSaveAccum = 0;
    this.hasPriorPlayerProgress = hasExistingPlayerProgress(playerDataManager.current);
    this.levelShards = getShardsForLevel(this.world.id, this.level.index);

    const rawActive = saveManager.getActiveCharacter();
    this.activeCharacter = playerDataManager.isCharacterUnlocked(rawActive.id)
      ? rawActive
      : getCharacterById(DEFAULT_CHARACTER_ID);
    if (!playerDataManager.isCharacterUnlocked(rawActive.id)) {
      saveManager.selectCharacter(DEFAULT_CHARACTER_ID);
    }

    // Safety net: if launched directly into a lazy world/character (e.g. dev jump), load first then restart.
    const worldReady = isWorldAssetsLoaded(
      this.world.id,
      (k) => this.textures.exists(k),
      (k) => this.cache.audio.exists(k),
    );
    const charReady = isCharacterAssetsLoaded(this.activeCharacter, (k) => this.textures.exists(k));
    if (!worldReady || !charReady) {
      this.cameras.main.setBackgroundColor(this.world.theme.skyTop);
      void Promise.all([
        ensureWorldAssets(this, this.world.id),
        ensureCharacterAssets(this, this.activeCharacter.id),
      ]).then(() => {
        if (this.scene.isActive(this.scene.key)) {
          this.scene.restart({ worldId: this.world.id, levelIndex: this.level.index });
        }
      });
      return;
    }
    this.abilities.reset(this.abilityState, this.activeCharacter.group);
    this.echoManager.setMaxEchoes(this.level.maxEchoes);
    this.echoManager.clearAll();
    this.mechState = createMechanismState(
      this.level.spawnX,
      this.level.spawnY,
      this.level.movingPlatforms,
      this.getExtraObstacleDefs(),
    );

    gameState.paused = false;
    gameState.activeWorldId = this.world.id;
    gameState.activeLevelId = this.level.id;
    gameState.selectedCharacter = this.activeCharacter.group;
    gameState.simulationTick = 0;
    const isDevBuild = Boolean(import.meta.env?.DEV);
    gameState.debugOverlay = isDevBuild && saveManager.current.settings.debugOverlayDefault;

    saveManager.current.profile.lastWorldId = this.world.id;
    saveManager.save();
    playerDataManager.current.lastWorldId = this.world.id;
    playerDataManager.current.lastLevelIndex = this.level.index;
    playerDataManager.recordAttempt(this.level.id);

    this.cameras.main.setBackgroundColor(this.world.theme.skyTop);
    musicEngine.setPaused(false, 'user');
    musicEngine.playForScene(this.scene.key, this.world.id);
    soundFX.silenceLoops();
    crazyGames.gameplayStart();

    // Render the biome background with world-specific atmospheric colour grading
    // so midground art never competes with playable platforms, Echoes, or hazards.
    const grading = getWorldGrading(this.world.id);
    const gfxProfile = getGraphicsProfile(saveManager.current.settings.graphicsPreset);
    const bgKey = `bg-${this.world.id}`;
    const bg = this.add.image(DISPLAY.WIDTH / 2, DISPLAY.HEIGHT / 2, bgKey);
    bg.setDisplaySize(DISPLAY.WIDTH, DISPLAY.HEIGHT).setDepth(0);
    this.add
      .rectangle(
        DISPLAY.WIDTH / 2,
        DISPLAY.HEIGHT / 2,
        DISPLAY.WIDTH + BACKDROP_PAD_X * 2,
        DISPLAY.HEIGHT + BACKDROP_PAD_Y * 2,
        grading.scrimHex,
        grading.scrimAlpha,
      )
      .setDepth(1);
    // Smooth feathered atmospheric depth gradient (no hard rectangle seams) without crushing blacks.
    if (gfxProfile.decorativeGlow) {
      const vig = this.add.graphics().setDepth(1);
      const steps = 12;
      const topH = 88;
      const botH = 88;
      const sideW = 104;
      for (let i = 0; i < steps; i += 1) {
        const falloff = (1 - i / steps) ** 1.75;
        const aTop = grading.vignetteAlpha * 0.65 * falloff;
        vig.fillStyle(grading.vignetteHex, aTop);
        const stripH = topH / steps + 1;
        vig.fillRect(0, 48 + (i * topH) / steps, DISPLAY.WIDTH, stripH);
        vig.fillRect(0, 612 - ((i + 1) * botH) / steps, DISPLAY.WIDTH, botH / steps + 1);
        const aSide = grading.vignetteAlpha * 0.45 * falloff;
        vig.fillStyle(grading.vignetteHex, aSide);
        const stripW = sideW / steps + 1;
        vig.fillRect((i * sideW) / steps, 48, stripW, 564);
        vig.fillRect(DISPLAY.WIDTH - ((i + 1) * sideW) / steps, 48, stripW, 564);
      }
    }
    this.renderStaticGeometry();
    this.dynamicGraphics = this.add.graphics().setDepth(8);

    // Pre-allocate up to 3 reusable Echo sprites.
    this.echoSprites.length = 0;
    for (let i = 0; i < 3; i += 1) {
      const sp = this.add.sprite(0, 0, this.activeCharacter.textureKey, 0);
      sp.setOrigin(0.5, 0.95).setDepth(9).setAlpha(0.5).setVisible(false);
      this.echoSprites.push(sp);
    }

    // Mount 100% world-specific pixel-art obstacle sprites (zero old generic shapes!).
    this.obstaclePool?.destroy();
    this.obstaclePool = new ObstacleSpritePool(this, this.level, this.mechState);

    this.inputManager = new InputManager(this);
    this.touchControls = new TouchControls(this, this.inputManager);

    this.player = new Player(
      this,
      this.level.spawnX,
      this.level.spawnY,
      DEFAULT_PHYSICS_CONFIG,
      this.activeCharacter,
      {
        onJump: () => {
          soundFX.jump();
          if (saveManager.recordJump()) this.showToast('ACHIEVEMENT: AIRBORNE');
        },
        onWallJump: () => {
          soundFX.wallJump();
          if (saveManager.recordWallJump()) this.showToast('ACHIEVEMENT: WALL RUNNER');
        },
        onFootstep: (running) => soundFX.footstep(running),
        onLand: (impact) => {
          soundFX.land(impact);
          if (this.canShake() && impact > 0.72) {
            this.cameras.main.shake(90, 0.004 * impact);
          }
        },
        onFlatSplat: () => {
          soundFX.flatSplat();
          if (this.canShake()) {
            this.cameras.main.shake(210, 0.014);
          }
        },
        onHurt: () => {
          soundFX.hurt();
          if (this.canShake()) {
            this.cameras.main.shake(120, 0.007);
          }
        },
      },
    );
    this.player.physics.refreshContacts(this.level.solids);

    this.buildHUDLabels();
    this.refreshOnboardingPrompt();
    if (isDevBuild) {
      this.buildDebugOverlay();
    }

    const kb = this.input.keyboard;
    if (kb && isDevBuild) {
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
        if (!gameState.paused && !this.levelCleared && this.respawnTimer <= 0) {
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
        this.latchedActionPress = false;
        soundFX.silenceLoops();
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
      this.latchedActionPress = false;
      musicEngine.setPaused(false, 'user');
      this.touchControls?.setVisible(!this.levelCleared);
      crazyGames.gameplayStart();
      gameEvents.emit('game:paused', { paused: false });
      this.emitTelemetry(this.timestep.alpha);
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.trackCleanup(() => this.events.off(Phaser.Scenes.Events.RESUME, onResume));

    this.emitTelemetry(0);
    this.cameras.main.fadeIn(180, 33, 24, 59);

    // Defer first-world narrative whisper on W1-01 for fresh players so objective stays front-and-center.
    const narrative = getWorldNarrative(this.world.id);
    if (this.level.index === 100) {
      this.showToast(`${narrative.boss.name}: "${narrative.boss.introLine}"`);
    } else if (
      !(this.world.id === 'world-01' && this.level.index === 1 && !this.hasPriorPlayerProgress) &&
      playerDataManager.recordWorldIntroSeen(this.world.id)
    ) {
      this.showToast(`${narrative.title}: ${narrative.openingWhisper}`);
    }
  }

  override update(_time: number, delta: number): void {
    const polled = this.inputManager?.poll();
    if (!polled || !this.player) return;

    if (polled.pausePressed) {
      this.openPauseMenu();
      return;
    }

    if (polled.restartPressed) {
      this.resetChamber(true);
      return;
    }

    if (this.levelCleared) return;

    if (polled.switchCharacterPressed && this.level.allowCharacterSwitch) {
      this.switchProtagonist();
    }

    if (polled.echoTogglePressed) {
      this.handleEchoToggle();
    }

    if (polled.moveX !== 0 && !PhysicsTestScene.onboardingFlags.moved) {
      PhysicsTestScene.onboardingFlags.moved = true;
      this.refreshOnboardingPrompt();
    }
    if (polled.jumpPressed) {
      this.latchedJumpPress = true;
      if (!PhysicsTestScene.onboardingFlags.jumped) {
        PhysicsTestScene.onboardingFlags.jumped = true;
        this.refreshOnboardingPrompt();
      }
    }
    if (polled.dashOrPhasePressed) this.latchedActionPress = true;

    this.tickInput.moveX = polled.moveX;
    this.tickInput.moveY = polled.moveY;
    this.tickInput.jumpHeld = polled.jumpHeld;

    const result = this.timestep.advance(delta, (dtSec, tick) => {
      this.tickInput.jumpPressed = this.latchedJumpPress;
      this.tickInput.actionPressed = this.latchedActionPress;
      this.latchedJumpPress = false;
      this.latchedActionPress = false;
      this.fixedUpdate(this.tickInput, dtSec, tick);
    });

    this.renderDynamicMechanisms();
    this.renderEchoSprites();
    this.player.render(result.alpha, gameState.debugOverlay);
    soundFX.updateFallWind(this.respawnTimer > 0 ? 0 : this.player.fallWindIntensity);
    soundFX.updateWallSlide(this.respawnTimer <= 0 && this.player.state.wallSliding);

    const timeLabel = `${this.runTimeSec.toFixed(2)}s`;
    this.timerText?.setText(timeLabel);
    this.touchControls?.updateHudTimer(timeLabel);
    this.updateStatusStrip();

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

  private switchProtagonist(): void {
    const targetGroup = this.activeCharacter.group === 'male' ? 'female' : 'male';
    const next = ALL_CHARACTERS.find(
      (c) => c.group === targetGroup && playerDataManager.isCharacterUnlocked(c.id),
    );
    if (next) {
      const applyNext = (): void => {
        this.activeCharacter = next;
        gameState.selectedCharacter = next.group;
        saveManager.selectCharacter(next.id);
        this.player?.applyCharacter(next);
        this.abilities.reset(this.abilityState, next.group);
        soundFX.click();
        this.showToast(
          next.group === 'male'
            ? `${next.name} — DASH MODE (SHIFT/X)`
            : `${next.name} — PHASE MODE (SHIFT/X)`,
        );
      };
      if (isCharacterAssetsLoaded(next, (k) => this.textures.exists(k))) {
        applyNext();
      } else {
        void ensureCharacterAssets(this, next.id).then(() => {
          if (this.scene.isActive(this.scene.key) && !this.levelCleared) applyNext();
        });
      }
      return;
    }

    // No unlocked runner of the opposite type yet: swap ability module so Phase barriers stay clearable!
    const nextKind = this.abilityState.kind === 'dash' ? 'phase' : 'dash';
    this.abilities.reset(this.abilityState, nextKind === 'dash' ? 'male' : 'female');
    soundFX.click();
    this.showToast(
      nextKind === 'dash'
        ? `${this.activeCharacter.name} — DASH MODULE (SHIFT/X)`
        : `${this.activeCharacter.name} — PHASE MODULE (SHIFT/X)`,
    );
  }

  private handleEchoToggle(): void {
    const action = this.echoManager.toggleRecording(
      this.activeCharacter.group,
      this.activeCharacter.accentHex,
      this.activeCharacter.textureKey,
    );
    if (action === 'started') {
      soundFX.echoToggle(true);
      this.showToast('● ECHO RECORDING (PRESS E TO DEPLOY)');
    } else if (action === 'spawned') {
      soundFX.echoToggle(false);
      if (!PhysicsTestScene.onboardingFlags.echoed) {
        PhysicsTestScene.onboardingFlags.echoed = true;
        this.refreshOnboardingPrompt();
      }
      const unlocked = playerDataManager.recordEchoUsed();
      const echoTotal = playerDataManager.current.totalEchoesUsed;
      const storyCue = ECHO_STORY_LINES.find((l) => l.minEchoCount === echoTotal);
      this.showToast(
        unlocked.length > 0
          ? 'ACHIEVEMENT: ECHO MASTER'
          : storyCue
            ? `${storyCue.title}: ${storyCue.text}`
            : `ECHO ACTIVE (${this.echoManager.echoCount}/${this.level.maxEchoes})`,
      );
    }
  }

  private fixedUpdate(
    input: PlayerPhysicsInput & { moveY: -1 | 0 | 1; actionPressed: boolean },
    dtSec: number,
    tick: number,
  ): void {
    gameState.simulationTick = tick;
    this.runTimeSec += dtSec;

    this.playtimeSaveAccum += dtSec;
    playerDataManager.recordCharacterTick(this.activeCharacter.group, dtSec);
    if (saveManager.recordPlaytime(dtSec) && this.playtimeSaveAccum > 2) {
      this.showToast('ACHIEVEMENT: LOOP VETERAN');
    }
    if (this.playtimeSaveAccum >= 10) {
      this.playtimeSaveAccum = 0;
      saveManager.save();
      playerDataManager.flushIfDirty();
    }

    if (!this.player) return;

    // Instant respawn countdown after hitting spikes/lasers.
    if (this.respawnTimer > 0) {
      this.respawnTimer = Math.max(0, this.respawnTimer - dtSec);
      if (this.respawnTimer <= 0) {
        resetTransientObstacles(this.mechState, true);
        this.player.reset(
          this.level.solids,
          this.mechState.activeRespawnX,
          this.mechState.activeRespawnY,
        );
        this.abilities.reset(this.abilityState, this.activeCharacter.group);
        this.echoManager.resetPlaybacks();
        if (this.canDecorParticles()) {
          this.cameras.main.flash(90, 255, 228, 184, false);
        }
      }
      return;
    }

    const s = this.player.state;
    const pBox = { x: s.x, y: s.y, width: s.width, height: s.height };

    // Step Echo playbacks & environmental mechanisms deterministically (zero-alloc buffers).
    const mpCount = this.mechState.movingPlatforms.length;
    for (let i = 0; i < mpCount; i += 1) {
      this.prevPlatX[i] = this.mechState.movingPlatforms[i].x;
      this.prevPlatY[i] = this.mechState.movingPlatforms[i].y;
    }

    this.echoManager.stepAll();
    const extras = this.getExtraObstacleDefs();
    const mechEvents = stepMechanisms(
      this.mechState,
      dtSec,
      pBox,
      (box) => this.echoManager.anyEchoPressing(box),
      this.level.lasers,
      this.level.switches,
      this.level.doors,
      this.level.checkpoints,
      extras,
    );
    if (mechEvents.slabFell && this.canShake()) {
      this.cameras.main.shake(90, 0.005);
    }
    if (mechEvents.platformCrumbled) {
      soundFX.hurt();
    }

    // Apply IRONWOMB conveyor belt horizontal push cleanly without altering PlayerPhysics tuning.
    const convSpeed = getConveyorPushSpeed(pBox, s.grounded, this.level.conveyors ?? []);
    if (convSpeed !== 0) {
      const dx = convSpeed * dtSec;
      const cand = { x: s.x + dx, y: s.y, width: s.width, height: s.height };
      let blocked = false;
      for (let j = 0; j < this.level.solids.length; j += 1) {
        if (rectsOverlap(cand, this.level.solids[j])) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        this.player.physics.translate(dx, 0);
        pBox.x = cand.x;
      }
    }

    // Carry grounded player cleanly along moving platforms without clipping into static solids.
    if (s.grounded && mpCount > 0) {
      for (let i = 0; i < mpCount; i += 1) {
        const mp = this.mechState.movingPlatforms[i];
        const px = this.prevPlatX[i];
        const py = this.prevPlatY[i];
        const footY = s.y + s.height;
        const horizOverlap = s.x + s.width > px + 1 && s.x < px + mp.def.width - 1;
        if (horizOverlap && Math.abs(footY - py) <= 4) {
          const nextX = s.x + (mp.x - px);
          const nextY = s.y + (mp.y - py);
          const candidate = { x: nextX, y: nextY, width: s.width, height: s.height };
          let blocked = false;
          for (let j = 0; j < this.level.solids.length; j += 1) {
            if (rectsOverlap(candidate, this.level.solids[j])) {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            this.player.physics.translate(mp.x - px, mp.y - py);
            pBox.x = nextX;
            pBox.y = nextY;
          }
          break;
        }
      }
    }
    if (mechEvents.switchFlipped) soundFX.switchOn();
    if (mechEvents.checkpointTriggered) {
      soundFX.checkpoint();
      this.showToast('CHECKPOINT SAVED');
    }

    // Refresh air Dash/Phase charge on wall or ground contact.
    if (s.grounded || s.wallContactSide !== 0) {
      this.abilities.refreshCharge(this.abilityState);
    }

    const triggered = this.abilities.step(
      this.abilityState,
      input.actionPressed,
      input.moveX,
      input.moveY,
      s.facing,
      s.grounded,
      dtSec,
    );
    if (triggered === 'dash') {
      soundFX.dash();
      if (!PhysicsTestScene.onboardingFlags.dashed) {
        PhysicsTestScene.onboardingFlags.dashed = true;
        this.refreshOnboardingPrompt();
      }
      if (this.canShake()) this.cameras.main.shake(75, 0.005);
    } else if (triggered === 'phase') {
      soundFX.phase();
    }

    // Determine effective gravity scale from overlapping Gravity Zones (World 3/4).
    let gravityScale = 1;
    for (let i = 0; i < this.level.gravityZones.length; i += 1) {
      const gz = this.level.gravityZones[i];
      if (rectsOverlap(pBox, gz)) {
        gravityScale = gz.gravityScale;
        break;
      }
    }

    // Build solid list dynamically (includes conveyors, moving/state platforms, closed doors, active phase barriers).
    const activeSolids = buildActiveSolids(
      this.level.solids,
      this.mechState,
      this.level.doors,
      this.level.phaseBarriers,
      this.abilityState.canCrossPhaseBarrier,
      this.level.conveyors ?? [],
    );

    const abilityVel = this.abilityState.active
      ? this.abilities.getActiveVelocity(this.abilityState)
      : null;

    this.player.step(input, activeSolids, dtSec, gravityScale, abilityVel);

    // Record Echo frame if currently recording.
    if (this.echoManager.isRecording) {
      this.echoManager.recordPlayerTick(
        s.x,
        s.y,
        s.width,
        s.height,
        s.facing,
        this.player.animationState,
        this.abilityState.kind,
      );
    }

    // Check lethal hazards (spikes & active lasers).
    const updatedBox = { x: s.x, y: s.y, width: s.width, height: s.height };

    // Collect hidden Memory Shards inside the level.
    for (let i = 0; i < this.levelShards.length; i += 1) {
      const sh = this.levelShards[i];
      if (playerDataManager.current.collectedShards.includes(sh.id)) continue;
      if (rectsOverlap(updatedBox, { x: sh.x - 16, y: sh.y - 16, width: 32, height: 32 })) {
        playerDataManager.recordShardCollected(sh.id);
        soundFX.achievement();
        this.showToast(`MEMORY SHARD: ${sh.title} (${playerDataManager.current.collectedShards.length}/20)`);
      }
    }
    for (let i = 0; i < this.level.spikes.length; i += 1) {
      if (playerHitsSpike(updatedBox, this.level.spikes[i])) {
        this.triggerDeath();
        return;
      }
    }
    // Visual-body hazard hitbox: solid physics stays 22x30 for jump/corridor determinism,
    // while hazard checks extend upward 18px to cover the visible torso/head (sprite is 27x63px).
    const hazardBox = {
      x: updatedBox.x - 2,
      y: updatedBox.y - 18,
      width: updatedBox.width + 4,
      height: updatedBox.height + 18,
    };
    for (let i = 0; i < this.level.lasers.length; i += 1) {
      const l = this.level.lasers[i];
      if (this.mechState.lasersActive[l.id] && rectsOverlap(hazardBox, l)) {
        this.triggerDeath();
        return;
      }
    }
    // Check world-specific timed hazards (electrical arcs, steam vents, cutting beams, timeline fractures, energy gates/columns).
    const timedList = this.level.timedHazards;
    if (timedList) {
      for (let i = 0; i < timedList.length; i += 1) {
        const th = timedList[i];
        if (this.mechState.timedHazardPhases[th.id] === 'active' && playerHitsHazardRect(hazardBox, th, 2)) {
          this.triggerDeath();
          return;
        }
      }
    }
    // Check moving hazards (hydraulic pistons, swinging steel beams).
    for (let i = 0; i < this.mechState.movingHazards.length; i += 1) {
      const mh = this.mechState.movingHazards[i];
      if (playerHitsHazardRect(hazardBox, { x: mh.x, y: mh.y, width: mh.def.width, height: mh.def.height }, 2)) {
        this.triggerDeath();
        return;
      }
    }
    // Check falling slabs & debris (lethal while falling).
    for (let i = 0; i < this.mechState.fallingHazards.length; i += 1) {
      const fh = this.mechState.fallingHazards[i];
      if (fh.phase === 'falling' && playerHitsHazardRect(hazardBox, { x: fh.x, y: fh.y, width: fh.def.width, height: fh.def.height }, 2)) {
        this.triggerDeath();
        return;
      }
    }
    // Check rotating hazards (vent fans, industrial gears, solar energy rings, geometric blades).
    const rotList = this.level.rotatingHazards;
    if (rotList) {
      for (let i = 0; i < rotList.length; i += 1) {
        if (playerHitsRotatingHazard(hazardBox, rotList[i], this.mechState.elapsedSec)) {
          this.triggerDeath();
          return;
        }
      }
    }

    this.checkGoalReached();
  }

  private canShake(): boolean {
    const st = saveManager.current.settings;
    return st.screenShake && getGraphicsProfile(st.graphicsPreset).allowScreenShake;
  }

  private canDecorParticles(): boolean {
    const st = saveManager.current.settings;
    return st.particlesEnabled && getGraphicsProfile(st.graphicsPreset).particleFactor > 0;
  }

  private triggerDeath(): void {
    this.respawnTimer = 0.18;
    this.deathsThisRun += 1;
    PhysicsTestScene.flowStreak = 0;
    soundFX.death();
    this.player?.triggerHurt();
    if (this.canShake()) {
      this.cameras.main.shake(160, 0.014);
    }
    const unlocked = playerDataManager.recordDeath(this.level.id);
    if (unlocked.length > 0) {
      this.showToast('ACHIEVEMENT: FIRST DEATH');
    }
  }

  private checkGoalReached(): void {
    if (!this.player || this.levelCleared) return;
    const s = this.player.state;
    const px = s.x + s.width * 0.5;
    const py = s.y + s.height * 0.5;
    const dx = Math.abs(px - this.level.goalX);
    const dy = Math.abs(py - (this.level.goalY - 22));
    if (dx <= 30 && dy <= 36) {
      this.onLevelCleared();
    }
  }

  private onLevelCleared(): void {
    this.levelCleared = true;
    soundFX.clear();
    crazyGames.gameplayStop();
    crazyGames.happytime();

    if (this.canShake()) {
      this.cameras.main.shake(160, 0.008);
    }

    const wasCompleted = playerDataManager.getLevelRecord(this.level.id).completed;
    const prevUnlockedCount = playerDataManager.getUnlockedCharacterCount();
    const res = playerDataManager.recordLevelComplete(
      this.level.id,
      this.world.id,
      this.runTimeSec,
      this.level.parTimeSec,
      this.deathsThisRun,
      this.world.nextWorldId,
    );
    const isBossRoom = this.level.index === this.world.levels.length;
    if (isBossRoom) {
      saveManager.recordWorldCompletion(this.world.id, this.runTimeSec, this.world.nextWorldId);
    }
    const newUnlockedCount = playerDataManager.getUnlockedCharacterCount();
    if (newUnlockedCount > prevUnlockedCount) {
      this.showToast(`★ NEW CHARACTER UNLOCKED! (${playerDataManager.getTotalShards()} SHARDS)`);
    } else if (!wasCompleted) {
      this.showToast(`+1 SHARD EARNED (${playerDataManager.getTotalShards()}/420)`);
    }
    const rec = playerDataManager.getLevelRecord(this.level.id);

    const narrative = getWorldNarrative(this.world.id);
    const isGameFinale = this.world.id === 'world-04' && isBossRoom;
    if (isBossRoom) {
      playerDataManager.recordBossDefeat(narrative.boss.id);
    }

    const hasNextInWorld = this.level.index < this.world.levels.length;
    const nextWorldId = hasNextInWorld ? this.world.id : (this.world.nextWorldId ?? this.world.id);
    const nextLevelIndex = hasNextInWorld ? this.level.index + 1 : 1;
    this.clearNextWorldId = nextWorldId;
    this.clearNextLevelIndex = nextLevelIndex;

    // Update addictive no-death Flow Streak & compute speed rank badge!
    if (this.deathsThisRun === 0) {
      PhysicsTestScene.flowStreak += 1;
    } else {
      PhysicsTestScene.flowStreak = 0;
    }
    const rank =
      this.deathsThisRun === 0 && this.runTimeSec <= this.level.parTimeSec * 0.85
        ? { label: 'S+', color: '#ffd166' }
        : this.deathsThisRun === 0 && this.runTimeSec <= this.level.parTimeSec
          ? { label: 'S', color: '#38d9a9' }
          : this.runTimeSec <= this.level.parTimeSec * 1.25
            ? { label: 'A', color: '#9bf6ff' }
            : { label: 'B', color: '#ff924c' };

    const cx = DISPLAY.WIDTH / 2;
    const cy = DISPLAY.HEIGHT / 2;
    const c = this.add.container(0, 0).setDepth(40);
    c.add(this.add.rectangle(cx, cy, DISPLAY.WIDTH + 2400, DISPLAY.HEIGHT + 1400, 0x160f24, 0.72).setInteractive());
    c.add(this.add.rectangle(cx, cy, 480, 358, PALETTE.deepSteelHex, 0.98).setStrokeStyle(3, this.world.theme.accentHex, 1));
    c.add(
      this.add.text(cx, cy - 134, `LEVEL ${this.level.index} CLEARED!`, {
        fontFamily: FONT_FAMILY,
        fontSize: '26px',
        fontStyle: 'bold',
        color: this.world.accent,
        letterSpacing: 3,
      }).setOrigin(0.5),
    );
    c.add(
      this.add.text(
        cx,
        cy - 92,
        `RANK ${rank.label}${PhysicsTestScene.flowStreak >= 2 ? `   ·   🔥 STREAK ×${PhysicsTestScene.flowStreak}` : ''}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '18px',
          fontStyle: 'bold',
          color: rank.color,
          letterSpacing: 2,
        },
      ).setOrigin(0.5),
    );
    c.add(
      this.add.text(
        cx,
        cy - 62,
        `TIME ${this.runTimeSec.toFixed(2)}s  ·  BEST ${rec.bestTimeSec.toFixed(2)}s${res.isNewBest ? ' ★' : ''}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: PALETTE.textPrimary,
        },
      ).setOrigin(0.5),
    );
    c.add(
      this.add.text(
        cx,
        cy - 38,
        `PAR ${this.level.parTimeSec.toFixed(0)}s  ·  DEATHS ${this.deathsThisRun}  ·  ENTER / SPACE = NEXT`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          color: PALETTE.textSecondary,
        },
      ).setOrigin(0.5),
    );

    if (res.unlockedAchievements.length > 0) {
      c.add(
        this.add.text(cx, cy - 14, `★ ${res.unlockedAchievements.join(', ').toUpperCase()}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#38d9a9',
        }).setOrigin(0.5),
      );
    }

    const transitionAfterClear = (targetWorldId: string, targetLevelIndex: number): void => {
      if (isGameFinale) {
        void ensureTrackLoaded(this, 'world-04').then(() => {
          if (this.scene.isActive(this.scene.key)) {
            this.scene.stop(SceneKeys.UI);
            this.scene.start(SceneKeys.NARRATIVE_ENDING, { showChoices: true });
          }
        });
        return;
      }
      if (isWorldAssetsLoaded(targetWorldId, (k) => this.textures.exists(k), (k) => this.cache.audio.exists(k))) {
        this.scene.restart({ worldId: targetWorldId, levelIndex: targetLevelIndex });
      } else {
        void ensureWorldAssets(this, targetWorldId).then(() => {
          if (this.scene.isActive(this.scene.key)) {
            this.scene.restart({ worldId: targetWorldId, levelIndex: targetLevelIndex });
          }
        });
      }
    };

    const kb = this.input.keyboard;
    if (kb) {
      const goNext = (): void => {
        if (!this.levelCleared) return;
        soundFX.click();
        transitionAfterClear(this.clearNextWorldId, this.clearNextLevelIndex);
      };
      const kEnter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
      const kSpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      kEnter.once('down', goNext);
      kSpace.once('down', goNext);
      this.trackCleanup(() => {
        kEnter.off('down', goNext);
        kSpace.off('down', goNext);
      });
    }

    c.add(
      new IndustrialButton(this, {
        x: cx,
        y: cy + 20,
        width: 260,
        height: 44,
        label: isGameFinale
          ? 'THE FINAL CHOICE →'
          : isBossRoom
            ? `${narrative.boss.name} CLEARED →`
            : hasNextInWorld
              ? 'NEXT LEVEL →'
              : 'NEXT WORLD →',
        accentHex: isGameFinale ? PALETTE.magentaHex : PALETTE.thinDeckHex,
        onClick: () => {
          soundFX.click();
          transitionAfterClear(nextWorldId, nextLevelIndex);
        },
      }),
    );

    c.add(
      new IndustrialButton(this, {
        x: cx,
        y: cy + 74,
        width: 260,
        height: 40,
        label: 'RETRY',
        accentHex: PALETTE.amberHex,
        onClick: () => {
          soundFX.click();
          this.resetChamber(false);
        },
      }),
    );

    c.add(
      new IndustrialButton(this, {
        x: cx,
        y: cy + 124,
        width: 260,
        height: 40,
        label: 'WORLD SELECT',
        accentHex: PALETTE.coralHex,
        onClick: () => {
          soundFX.click();
          this.scene.stop(SceneKeys.UI);
          this.scene.start(SceneKeys.OPTIONS_HUB, { tab: 'worlds' });
        },
      }),
    );

    this.clearOverlay = c;
    this.touchControls?.setVisible(false);
  }

  private resetChamber(recordResetStat: boolean): void {
    this.clearOverlay?.destroy();
    this.clearOverlay = undefined;
    this.levelCleared = false;
    this.touchControls?.setVisible(true);
    this.runTimeSec = 0;
    this.respawnTimer = 0;
    this.deathsThisRun = 0;
    this.timestep.reset();
    this.latchedJumpPress = false;
    this.latchedActionPress = false;
    this.abilities.reset(this.abilityState, this.activeCharacter.group);
    this.echoManager.clearAll();
    this.mechState = createMechanismState(
      this.level.spawnX,
      this.level.spawnY,
      this.level.movingPlatforms,
      this.getExtraObstacleDefs(),
    );
    gameState.simulationTick = 0;
    soundFX.reset();
    crazyGames.gameplayStart();
    if (recordResetStat && saveManager.recordReset()) {
      this.showToast('ACHIEVEMENT: TRY AGAIN');
    }
    this.player?.reset(this.level.solids, this.level.spawnX, this.level.spawnY);
    this.updateDebugPanel();
    this.emitTelemetry(0);
  }

  private openPauseMenu(): void {
    if (gameState.paused) return;
    gameState.paused = true;
    this.inputManager?.resetAll();
    this.latchedJumpPress = false;
    this.latchedActionPress = false;
    soundFX.silenceLoops();
    musicEngine.setPaused(true, 'user');
    this.touchControls?.setVisible(false);
    crazyGames.gameplayStop();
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
    if (!this.toastText) return;
    this.toastText.setText(msg).setAlpha(1);
    this.tweens.killTweensOf(this.toastText);
    this.tweens.add({
      targets: this.toastText,
      alpha: 0,
      delay: 1900,
      duration: 450,
    });
  }

  private buildHUDLabels(): void {
    const touch = isTouchDevice();
    const titleStr = `W${this.world.index}-${String(this.level.index).padStart(2, '0')} // ${this.level.name}`;

    // On touch devices, use the crisp viewport-native CSS-pixel HUD strip instead of zoomed canvas text.
    if (touch) {
      this.touchControls?.setHudTitle(titleStr, this.world.accent);
      this.toastText = this.add
        .text(DISPLAY.WIDTH / 2, 118, '', {
          fontFamily: FONT_FAMILY,
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#38d9a9',
          backgroundColor: '#181126',
          padding: { x: 16, y: 8 },
        })
        .setOrigin(0.5)
        .setAlpha(0)
        .setDepth(35);
      return;
    }

    const grading = getWorldGrading(this.world.id);
    this.add
      .text(60, 56, titleStr, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: this.world.accent,
        letterSpacing: 2,
        shadow: { offsetX: 0, offsetY: 1, color: grading.hudTextShadow, blur: 4, fill: true },
      })
      .setDepth(25);

    this.add
      .text(60, 74, this.level.hint, {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: grading.hudHintColor,
        shadow: { offsetX: 0, offsetY: 1, color: grading.hudTextShadow, blur: 3, fill: true },
      })
      .setDepth(25);

    this.timerText = this.add
      .text(DISPLAY.WIDTH - 60, 56, '0.00s', {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        fontStyle: 'bold',
        color: PALETTE.textPrimary,
        shadow: { offsetX: 0, offsetY: 1, color: grading.hudTextShadow, blur: 4, fill: true },
      })
      .setOrigin(1, 0)
      .setDepth(25);

    this.statusText = this.add
      .text(DISPLAY.WIDTH - 60, 76, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        fontStyle: 'bold',
        color: grading.hudStatusColor,
        shadow: { offsetX: 0, offsetY: 1, color: grading.hudTextShadow, blur: 3, fill: true },
      })
      .setOrigin(1, 0)
      .setDepth(25);

    this.toastText = this.add
      .text(DISPLAY.WIDTH / 2, 74, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#38d9a9',
        backgroundColor: grading.toastBgColor,
        padding: { x: 14, y: 6 },
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(35);
  }

  private updateStatusStrip(): void {
    const isPhase = this.abilityState.characterId !== 'male';
    const abilityLabel = isPhase ? 'PHASE' : 'DASH';
    const echoLabel = this.echoManager.isRecording
      ? '● REC ECHO'
      : `ECHO ${this.echoManager.echoCount}/${this.level.maxEchoes}`;
    this.touchControls?.updateActionLabel(isPhase);
    this.touchControls?.updateEchoStatus(
      this.echoManager.isRecording,
      this.echoManager.echoCount,
      this.level.maxEchoes,
    );
    const streakLabel = PhysicsTestScene.flowStreak >= 2 ? `  ·  🔥 ×${PhysicsTestScene.flowStreak}` : '';
    const attempts = playerDataManager.getLevelRecord(this.level.id).attempts;
    const attemptPart = isTouchDevice() ? `  ·  TRY ${attempts}` : '';
    const fullText = `${this.activeCharacter.name} [${abilityLabel}]  ·  ${echoLabel}  ·  ☠ ${this.deathsThisRun}${attemptPart}${streakLabel}`;
    this.touchControls?.updateHudStatus(fullText);
    this.statusText?.setText(fullText);
  }

  private refreshOnboardingPrompt(): void {
    const prompt = getActiveOnboardingPrompt({
      worldId: this.world.id,
      levelIndex: this.level.index,
      hasPriorProgress: this.hasPriorPlayerProgress,
      highestUnlockedLevel: playerDataManager.getHighestUnlockedLevel(
        this.world.id,
        this.world.levels.length,
      ),
      hasSwitchesAndDoors: this.level.switches.length > 0 && this.level.doors.length > 0,
      maxEchoes: this.level.maxEchoes,
      totalEchoesUsed: playerDataManager.current.totalEchoesUsed,
      abilityKind: this.abilityState.kind,
      ...PhysicsTestScene.onboardingFlags,
    });

    if (!prompt) {
      this.onboardingText?.setVisible(false);
      this.objectiveText?.setVisible(false);
      return;
    }

    const touch = isTouchDevice();
    const grading = getWorldGrading(this.world.id);
    const label = touch ? prompt.touchText : prompt.desktopText;

    if (!this.onboardingText) {
      this.onboardingText = this.add
        .text(
          touch ? DISPLAY.WIDTH * 0.5 : 60,
          touch ? 142 : 106,
          '',
          {
            fontFamily: FONT_FAMILY,
            fontSize: touch ? '17px' : '11px',
            fontStyle: 'bold',
            color: '#ffe377',
            backgroundColor: grading.toastBgColor,
            padding: { x: touch ? 14 : 10, y: touch ? 7 : 5 },
            letterSpacing: 1.1,
          },
        )
        .setOrigin(touch ? 0.5 : 0, 0.5)
        .setDepth(26);
    }

    this.onboardingText.setText(label).setVisible(true);

    if (prompt.objectiveBadge) {
      if (!this.objectiveText) {
        this.objectiveText = this.add
          .text(this.level.goalX, Math.max(82, this.level.goalY - 82), '', {
            fontFamily: FONT_FAMILY,
            fontSize: touch ? '14px' : '10px',
            fontStyle: 'bold',
            color: '#ffe377',
            letterSpacing: 1,
            shadow: { offsetX: 0, offsetY: 1, color: grading.hudTextShadow, blur: 4, fill: true },
          })
          .setOrigin(0.5)
          .setDepth(25);
      }
      this.objectiveText.setText(prompt.objectiveBadge).setVisible(true);
    } else {
      this.objectiveText?.setVisible(false);
    }
  }

  private renderStaticGeometry(): void {
    const g = this.add.graphics().setDepth(2);
    const grading = getWorldGrading(this.world.id);

    // Bleed world-matched chamber borders past 1280x720 for seamless ultrawide/tall viewports.
    g.fillStyle(grading.chamberBorderHex, 1);
    g.fillRect(-BACKDROP_PAD_X, 612, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, DISPLAY.HEIGHT - 612 + BACKDROP_PAD_Y);
    g.fillRect(-BACKDROP_PAD_X, -BACKDROP_PAD_Y, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 48 + BACKDROP_PAD_Y);
    g.fillRect(-BACKDROP_PAD_X, 48, 48 + BACKDROP_PAD_X, 564);
    g.fillRect(DISPLAY.WIDTH - 48, 48, 48 + BACKDROP_PAD_X, 564);
    g.fillStyle(grading.solidTopRimHex, 1);
    g.fillRect(-BACKDROP_PAD_X, 612, DISPLAY.WIDTH + BACKDROP_PAD_X * 2, 5);
    g.fillStyle(grading.hazardStripHex, 0.85);
    for (let hx = -BACKDROP_PAD_X; hx < DISPLAY.WIDTH + BACKDROP_PAD_X; hx += 36) {
      g.fillRect(hx, 617, 18, 5);
    }

    // Gravity zones backdrop tint.
    for (const gz of this.level.gravityZones) {
      const low = gz.gravityScale < 1;
      g.fillStyle(low ? 0x2ec4b6 : 0xff4d6d, 0.14);
      g.fillRect(gz.x, gz.y, gz.width, gz.height);
      g.lineStyle(1, low ? 0x9bf6ff : 0xff8fa3, 0.45);
      g.strokeRect(gz.x, gz.y, gz.width, gz.height);
    }

    // Static solids graded per world so decks pop cleanly ahead of the recessed background.
    for (let i = 0; i < this.level.solids.length; i += 1) {
      const s = this.level.solids[i];
      const id = s.id ?? '';
      const isThin = s.height <= 8;
      const isShaftWall = id.startsWith('shaft-left') || id.startsWith('shaft-right') || id.startsWith('shaft-b-');
      const isGoal = id === 'high-goal-deck';
      const isPerimeter =
        id === 'floor-main' || id === 'ceiling-main' || id === 'wall-left' || id === 'wall-right';

      if (!isPerimeter) {
        g.fillStyle(grading.solidShadowHex, 0.48);
        g.fillRect(s.x + 4, s.y + 6, s.width, s.height);
      }

      if (isThin) {
        // Rendered exclusively by world-specific ObstacleSpritePool thinDeck sprite.
        continue;
      }

      if (isShaftWall) {
        g.fillStyle(grading.solidInnerHex, 1);
        g.fillRect(s.x, s.y, s.width, s.height);
        const rightGrip = id.includes('left') || id.endsWith('-l');
        const innerX = rightGrip ? s.x + s.width - 8 : s.x;
        g.fillStyle(grading.wallGripHex, 1);
        g.fillRect(innerX, s.y + 4, 8, s.height - 8);
        g.fillStyle(grading.wallGripStripeHex, 0.9);
        for (let sy = s.y + 12; sy < s.y + s.height - 16; sy += 22) {
          g.fillRect(innerX + 1, sy, 6, 5);
        }
        g.fillStyle(grading.solidTopRimHex, 1);
        g.fillRect(s.x, s.y, s.width, 4);
        g.lineStyle(2, grading.solidOutlineHex, 1);
        g.strokeRect(s.x, s.y, s.width, s.height);
        continue;
      }

      if (isGoal) {
        // Skinned cleanly by ObstacleSpritePool using world-specific platform sprite.
        continue;
      }

      g.fillStyle(grading.solidFillHex, 1);
      g.fillRect(s.x, s.y, s.width, s.height);
      if (s.width >= 28 && s.height >= 16) {
        g.fillStyle(grading.solidInnerHex, 0.88);
        g.fillRect(s.x + 3, s.y + 5, s.width - 6, s.height - 8);
      }
      if (id !== 'ceiling-main' && id !== 'wall-left' && id !== 'wall-right') {
        g.fillStyle(grading.solidTopRimHex, 1);
        g.fillRect(s.x, s.y, s.width, id === 'floor-main' ? 5 : 4);
      }
      g.lineStyle(2, grading.solidOutlineHex, 0.96);
      g.strokeRect(s.x, s.y, s.width, s.height);
    }

    // Spikes rendered exclusively by world-specific ObstacleSpritePool (zero old triangles!).

    // Spawn marker pad.
    g.fillStyle(grading.spawnPadHex, 0.95);
    g.fillRect(this.level.spawnX - 8, this.level.spawnY + 26, 38, 4);

    // Goal beacon flag (world-matched highlight so it never clashes with biome or hazards).
    const fx = this.level.goalX;
    const fy = this.level.goalY;
    g.fillStyle(grading.goalGlowHex, 0.2);
    g.fillCircle(fx, fy - 24, 34);
    g.fillStyle(grading.goalPoleHex, 1);
    g.fillRect(fx - 2, fy - 50, 4, 50);
    g.fillStyle(grading.goalFlagHex, 1);
    g.beginPath();
    g.moveTo(fx + 2, fy - 50);
    g.lineTo(fx + 32, fy - 38);
    g.lineTo(fx + 2, fy - 26);
    g.closePath();
    g.fillPath();

    if (!isTouchDevice()) {
      const controlsHint = import.meta.env?.DEV
        ? 'A/D: MOVE · SPACE/W/UP: JUMP · SHIFT/X: DASH/PHASE · C: SWITCH · E: ECHO · R: RESET · F3: DEBUG'
        : 'A/D: MOVE · SPACE/W/UP: JUMP · SHIFT/X: DASH/PHASE · C: SWITCH · E: ECHO · R: RESET';
      this.add
        .text(
          DISPLAY.WIDTH / 2,
          674,
          controlsHint,
          {
            fontFamily: FONT_FAMILY,
            fontSize: '10px',
            color: PALETTE.textMuted,
            letterSpacing: 1.2,
          },
        )
        .setOrigin(0.5)
        .setDepth(4);
    }
  }

  private getExtraObstacleDefs(): ExtraObstacleDefs {
    return {
      timedHazards: this.level.timedHazards,
      movingHazards: this.level.movingHazards,
      fallingHazards: this.level.fallingHazards,
      statePlatforms: this.level.statePlatforms,
      conveyors: this.level.conveyors,
      phaseBarriers: this.level.phaseBarriers,
    };
  }

  private renderDynamicMechanisms(): void {
    const g = this.dynamicGraphics;
    if (!g) return;
    g.clear();

    // Render ONLY subtle fairness telegraphs (conduits + falling danger lanes) — ZERO old obstacle boxes!
    renderLevelObstacles(
      g,
      this.level,
      this.mechState,
      this.abilityState.canCrossPhaseBarrier,
      undefined,
      true,
    );

    // Update all animated world-specific pixel-art obstacle sprites.
    this.obstaclePool?.sync(this.mechState, this.abilityState.canCrossPhaseBarrier);

    // Lightweight world-matched ambient biome particles (muted so they never compete with hazards).
    const t = this.mechState.elapsedSec;
    const grading = getWorldGrading(this.world.id);
    const gfx = getGraphicsProfile(saveManager.current.settings.graphicsPreset);
    const isW2 = this.world.id === 'world-02';
    const ambientCount = Math.round(14 * gfx.particleFactor);
    if (saveManager.current.settings.particlesEnabled && ambientCount > 0) {
      for (let i = 0; i < ambientCount; i += 1) {
        const seed = i * 97.3;
        const px = 56 + ((seed * 13 + (isW2 ? Math.sin(t + i) * 28 : Math.sin(t * 0.7 + i) * 16)) % (DISPLAY.WIDTH - 112));
        const py = isW2
          ? 56 + ((t * (26 + (i % 4) * 9) + seed * 7) % 545)
          : 598 - ((t * (22 + (i % 4) * 10) + seed * 5) % 540);
        const col = i % 2 === 0 ? grading.ambientA : grading.ambientB;
        g.fillStyle(col, grading.ambientAlphaBase + Math.sin(t * 3 + i) * 0.08);
        g.fillCircle(px, py, isW2 ? 1.9 : 2.1);
      }
    }

    // Live high-contrast spark/frost/spore/plasma sprays attached directly to lethal rotating hazards.
    if (this.level.rotatingHazards) {
      for (const hz of this.level.rotatingHazards) {
        for (let k = 0; k < 5; k += 1) {
          const life = (t * 3.6 + k * 0.21) % 1;
          const sx = hz.cx + 6 + life * (22 + k * 5);
          const sy = hz.cy + hz.radius - 2 + Math.sin(life * 5 + k) * 5 + life * 4;
          g.fillStyle(k % 2 === 0 ? grading.sparkA : grading.sparkB, 1 - life);
          g.fillRect(sx, sy, 3 - life * 1.5, 2);
        }
      }
    }

    // Checkpoints.
    for (const cp of this.level.checkpoints) {
      const active = Boolean(this.mechState.checkpointsActivated[cp.id]);
      g.fillStyle(active ? grading.checkpointActiveHex : grading.checkpointIdleHex, 1);
      g.fillRect(cp.x + cp.width * 0.5 - 2, cp.y, 4, cp.height);
      g.fillCircle(cp.x + cp.width * 0.5, cp.y + 8, active ? 7 : 5);
    }

    // Collectible Memory Shards (pulsing world-harmonized crystal diamond).
    const pulse = Math.sin(this.runTimeSec * 4.5);

    // Subtle pulsing goal ring & directional chevron so the exit reads instantly left→right.
    if (getGraphicsProfile(saveManager.current.settings.graphicsPreset).ambientMotion) {
      const ringR = 26 + pulse * 5;
      g.lineStyle(2, grading.goalFlagHex, 0.34 + pulse * 0.14);
      g.strokeCircle(this.level.goalX, this.level.goalY - 34, ringR);
      const arrowY = this.level.goalY - 62 + pulse * 4;
      g.fillStyle(grading.goalFlagHex, 0.86);
      g.beginPath();
      g.moveTo(this.level.goalX - 6, arrowY - 7);
      g.lineTo(this.level.goalX + 6, arrowY - 7);
      g.lineTo(this.level.goalX, arrowY);
      g.closePath();
      g.fillPath();
    }
    for (const sh of this.levelShards) {
      if (playerDataManager.current.collectedShards.includes(sh.id)) continue;
      const sx = sh.x;
      const sy = sh.y + pulse * 5;
      const col = sh.requiresEcho ? grading.shardEchoHex : grading.shardHex;
      g.fillStyle(col, 0.22);
      g.fillCircle(sx, sy, 20 + pulse * 3);
      g.fillStyle(col, 1);
      g.beginPath();
      g.moveTo(sx, sy - 13);
      g.lineTo(sx + 10, sy);
      g.lineTo(sx, sy + 13);
      g.lineTo(sx - 10, sy);
      g.closePath();
      g.fillPath();
      g.lineStyle(1.5, 0xffffff, 0.9);
      g.strokePath();
    }
  }

  private renderEchoSprites(): void {
    const playbacks = this.echoManager.activePlaybacks;
    for (let i = 0; i < this.echoSprites.length; i += 1) {
      const sp = this.echoSprites[i];
      const pb = playbacks[i];
      const frame = pb?.currentFrame;
      if (!pb || !frame || !this.textures.exists(pb.recording.textureKey)) {
        sp.setVisible(false);
        continue;
      }
      ensureHeroAnimations(this, pb.recording.textureKey);
      const validState =
        frame.animState === 'idle' ||
        frame.animState === 'walk' ||
        frame.animState === 'run' ||
        frame.animState === 'jump' ||
        frame.animState === 'fall' ||
        frame.animState === 'wall-slide' ||
        frame.animState === 'hurt' ||
        frame.animState === 'flat'
          ? frame.animState
          : 'idle';
      const animKey = `${pb.recording.textureKey}-${validState}`;
      if (this.anims.exists(animKey)) {
        if (sp.anims.currentAnim?.key !== animKey || !sp.anims.isPlaying) {
          sp.play(animKey, true);
        }
      } else {
        sp.setTexture(pb.recording.textureKey, 0);
      }
      sp.setDisplaySize(HERO_DISPLAY_W, HERO_DISPLAY_H);
      sp.setPosition(frame.x + frame.width * 0.5, frame.y + frame.height + 1);
      sp.setFlipX(frame.facing < 0);
      sp.setTint(pb.recording.accentHex);
      sp.setAlpha(0.5);
      sp.setVisible(true);
    }
  }

  private buildDebugOverlay(): void {
    const bg = this.add
      .rectangle(0, 0, 300, 198, PALETTE.concreteShadowHex, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(2, PALETTE.amberHex, 0.9);

    this.debugText = this.add.text(12, 10, '', {
      fontFamily: FONT_FAMILY,
      fontSize: '11px',
      color: PALETTE.textPrimary,
      lineSpacing: 4,
    });

    this.debugPanel = this.add.container(60, 98, [bg, this.debugText]);
    this.debugPanel.setDepth(30);
    this.debugPanel.setVisible(gameState.debugOverlay);
    this.updateDebugPanel();
  }

  private updateDebugPanel(): void {
    if (!this.debugText || !this.player) return;
    const s = this.player.state;
    const wallLabel =
      s.wallContactSide === -1 ? 'LEFT' : s.wallContactSide === 1 ? 'RIGHT' : 'NONE';

    this.debugText.setText([
      `DEBUG // ${this.level.id.toUpperCase()}`,
      `POS      ${s.x.toFixed(1)}, ${s.y.toFixed(1)}`,
      `VEL      ${s.vx.toFixed(1)}, ${s.vy.toFixed(1)}`,
      `GROUNDED ${s.grounded ? 'TRUE' : 'FALSE'}  |  WALL ${wallLabel}`,
      `STATE    ${s.movementState.toUpperCase()} (${this.player.animationState.toUpperCase()})`,
      `ABILITY  ${this.abilityState.kind.toUpperCase()} CD ${this.abilityState.cooldownTimer.toFixed(2)}s`,
      `ECHOES   ${this.echoManager.echoCount}/${this.level.maxEchoes} ${this.echoManager.isRecording ? '[REC]' : ''}`,
      `FLAT     ${this.player.isFlattened ? this.player.flatRemainingSec.toFixed(2) + 's' : 'OFF'}`,
      `BUF/COY  ${(s.jumpBufferTimer * 1000).toFixed(0)}ms / ${(s.coyoteTimer * 1000).toFixed(0)}ms`,
    ]);
  }

  protected override onBeforeCleanup(): void {
    soundFX.silenceLoops();
    musicEngine.setPaused(false, 'user');
    crazyGames.gameplayStop();
    playerDataManager.flushIfDirty();
    this.inputManager?.destroy();
    this.touchControls?.destroy();
    this.player?.destroy();
    for (const sp of this.echoSprites) sp.destroy();
    this.echoSprites.length = 0;
    this.obstaclePool?.destroy();
    this.obstaclePool = undefined;

    this.inputManager = undefined;
    this.touchControls = undefined;
    this.player = undefined;
    this.debugPanel = undefined;
    this.debugText = undefined;
    this.clearOverlay = undefined;
    this.toastText = undefined;
    this.timerText = undefined;
    this.statusText = undefined;

    if (this.scene.isActive(SceneKeys.UI)) this.scene.stop(SceneKeys.UI);
    if (this.scene.isActive(SceneKeys.PAUSE)) this.scene.stop(SceneKeys.PAUSE);
  }
}
