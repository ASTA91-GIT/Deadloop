import Phaser from 'phaser';
import { soundFX } from '../audio/SoundFX';
import { getCharacterById } from '../characters/RosterCatalog';
import { CINE_CLIP_DEFS, getCineSheetSpec, resolvePlayableClip } from '../characters/CinematicAnimCatalog';
import { DISPLAY, FONT_FAMILY, UI_FONT_FAMILY } from '../core/GameConfig';
import { ensureHeroAnimations } from '../entities/Player';
import { computeLayerTransform, findActiveShot, sampleCameraShot } from './CinematicCamera';
import { CinematicEnvironment } from './CinematicEnvironment';
import { findActiveCue, getActiveFxEvents, resolveAllActorsAtTime } from './CinematicTimeline';
import { CinematicDefinition } from './CinematicTypes';

interface ActorRuntime {
  characterId: string;
  sprite: Phaser.GameObjects.Sprite;
  ghosts: Phaser.GameObjects.Sprite[];
  orb: Phaser.GameObjects.Arc;
  currentAnimKey: string;
  textureKey: string;
  cineTextureKey: string | null;
}

function ensureHeroCineAnimations(scene: Phaser.Scene, cineSheetKey: string): void {
  if (!scene.textures.exists(cineSheetKey)) return;
  for (const def of CINE_CLIP_DEFS) {
    const key = `${cineSheetKey}-${def.clip}`;
    if (scene.anims.exists(key)) continue;
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(cineSheetKey, { start: def.start, end: def.end }),
      frameRate: def.frameRate,
      repeat: def.repeat,
    });
  }
}

export interface CinematicPlayerCallbacks {
  onComplete: () => void;
  onExit: () => void;
  onPlayAsCharacter: () => void;
}

/**
 * Reusable full-screen directed cinematic player.
 * Renders multi-layer parallax biome sets, multiple interacting characters,
 * real sprite animations, diegetic short cues, camera pans/zooms/shakes,
 * flash/dissolve transitions, and ZERO bottom story paragraph walls.
 */
export class CharacterCinematicPlayer {
  private readonly scene: Phaser.Scene;
  private readonly def: CinematicDefinition;
  private readonly env: CinematicEnvironment;
  private readonly actorMap = new Map<string, ActorRuntime>();
  private readonly uiObjects: Phaser.GameObjects.GameObject[] = [];
  private readonly callbacks: CinematicPlayerCallbacks;

  private readonly flashOverlay: Phaser.GameObjects.Rectangle;
  private readonly cueText: Phaser.GameObjects.Text;
  private readonly locationText: Phaser.GameObjects.Text;
  private readonly titleCardText: Phaser.GameObjects.Text;
  private readonly titleSubText: Phaser.GameObjects.Text;
  private readonly progressFill: Phaser.GameObjects.Rectangle;
  private readonly pauseLabel: Phaser.GameObjects.Text;

  private elapsedSec = 0;
  private playing = true;
  private lastShotId = '';
  private completed = false;
  private triggeredSfx = new Set<string>();
  private reportedFallbacks = new Set<string>();

  constructor(
    scene: Phaser.Scene,
    def: CinematicDefinition,
    callbacks: CinematicPlayerCallbacks,
  ) {
    this.scene = scene;
    this.def = def;
    this.callbacks = callbacks;

    // Smooth sub-pixel camera motion for cinematic pans & zooms!
    scene.cameras.main.setRoundPixels(false);
    scene.cameras.main.setBackgroundColor(0x09060e);

    this.env = new CinematicEnvironment(scene);

    // Spawn all actors (crisp NEAREST pixel-art filtering so close-ups stay sharp!).
    for (const actor of def.actors) {
      const entry = getCharacterById(actor.characterId);
      if (scene.textures.exists(entry.textureKey)) {
        scene.textures.get(entry.textureKey).setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
      ensureHeroAnimations(scene, entry.textureKey);
      const texKey = entry.textureKey;
      const cineSpec = getCineSheetSpec(actor.characterId);
      const cineTextureKey =
        cineSpec && scene.textures.exists(cineSpec.textureKey) ? cineSpec.textureKey : null;
      if (cineTextureKey) {
        scene.textures.get(cineTextureKey).setFilter(Phaser.Textures.FilterMode.NEAREST);
        ensureHeroCineAnimations(scene, cineTextureKey);
      }
      if (cineSpec?.extraClips) {
        for (const extra of cineSpec.extraClips) {
          if (!scene.textures.exists(extra.textureKey)) continue;
          scene.textures.get(extra.textureKey).setFilter(Phaser.Textures.FilterMode.NEAREST);
          const animKey = `${extra.textureKey}-${extra.clip}`;
          if (!scene.anims.exists(animKey)) {
            scene.anims.create({
              key: animKey,
              frames: scene.anims.generateFrameNumbers(extra.textureKey, {
                start: 0,
                end: extra.frameCount - 1,
              }),
              frameRate: extra.frameRate,
              repeat: extra.repeat,
            });
          }
        }
      }
      const ghosts: Phaser.GameObjects.Sprite[] = [];
      for (let i = 0; i < 2; i += 1) {
        const g = scene.add
          .sprite(0, 0, texKey, 0)
          .setOrigin(0.5, 0.96)
          .setDisplaySize(134 * (80 / 74), 134)
          .setTint(entry.accentHex)
          .setAlpha(0)
          .setDepth(6 - i);
        ghosts.push(g);
      }
      const sprite = scene.add
        .sprite(0, 0, texKey, 0)
        .setOrigin(0.5, 0.96)
        .setDisplaySize(134 * (80 / 74), 134)
        .setDepth(actor.isHologram ? 9 : 8)
        .setAlpha(0);
      if (actor.isHologram) {
        sprite.setBlendMode(Phaser.BlendModes.ADD);
      }
      const orb = scene.add
        .circle(0, 0, 10, entry.accentHex, 0)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(10);

      this.actorMap.set(actor.actorId, {
        characterId: actor.characterId,
        sprite,
        ghosts,
        orb,
        currentAnimKey: '',
        textureKey: texKey,
        cineTextureKey,
      });
    }

    // Subtle thin cinema bars (2.39:1 feel — ZERO bottom text paragraph box!).
    const topBar = scene.add.rectangle(DISPLAY.WIDTH * 0.5, 0, DISPLAY.WIDTH + 600, 46, 0x06040a, 0.92).setOrigin(0.5, 0).setDepth(20);
    const botBar = scene.add.rectangle(DISPLAY.WIDTH * 0.5, DISPLAY.HEIGHT, DISPLAY.WIDTH + 600, 44, 0x06040a, 0.92).setOrigin(0.5, 1).setDepth(20);

    this.flashOverlay = scene.add
      .rectangle(DISPLAY.WIDTH * 0.5, DISPLAY.HEIGHT * 0.5, DISPLAY.WIDTH + 600, DISPLAY.HEIGHT + 400, 0xffffff, 0)
      .setDepth(25);

    this.locationText = scene.add
      .text(28, 22, '', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffd166',
        letterSpacing: 1.8,
        resolution: 2,
      })
      .setOrigin(0, 0.5)
      .setDepth(22);

    // Floating crisp diegetic short cue (NOT a bottom paragraph — max 1 short line, auto-fades!).
    this.cueText = scene.add
      .text(DISPLAY.WIDTH * 0.5, 220, '', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fff6e9',
        align: 'center',
        stroke: '#09060e',
        strokeThickness: 5,
        resolution: 2,
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(21);

    // Final cinematic reveal title card (positioned cleanly ABOVE the Engine Core halo!).
    this.titleCardText = scene.add
      .text(DISPLAY.WIDTH * 0.5, 92, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#fff6e9',
        letterSpacing: 5,
        stroke: '#09060e',
        strokeThickness: 6,
        resolution: 2,
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(23);

    this.titleSubText = scene.add
      .text(DISPLAY.WIDTH * 0.5, 132, '', {
        fontFamily: UI_FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#00e5ff',
        letterSpacing: 3,
        stroke: '#09060e',
        strokeThickness: 4,
        resolution: 2,
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(23);

    // Hairline scrub progress bar.
    const progBg = scene.add.rectangle(0, DISPLAY.HEIGHT - 44, DISPLAY.WIDTH, 3, 0x2f2544, 0.9).setOrigin(0, 0.5).setDepth(22);
    this.progressFill = scene.add.rectangle(0, DISPLAY.HEIGHT - 44, 0, 3, 0x00e5ff, 1).setOrigin(0, 0.5).setDepth(23);

    // Minimal unobtrusive bottom bar controls.
    const makeCtrl = (x: number, label: string, color: string, onClick: () => void): Phaser.GameObjects.Text => {
      const t = scene.add
        .text(x, DISPLAY.HEIGHT - 22, label, {
          fontFamily: UI_FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color,
          letterSpacing: 1.4,
          resolution: 2,
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .setDepth(24);
      t.on('pointerover', () => t.setColor('#ffe377'));
      t.on('pointerout', () => t.setColor(color));
      t.on('pointerup', () => {
        soundFX.click();
        onClick();
      });
      this.uiObjects.push(t);
      return t;
    };

    makeCtrl(72, '← ROSTER', '#d5c6e8', () => this.callbacks.onExit());
    makeCtrl(DISPLAY.WIDTH * 0.5 - 110, '↻ REPLAY', '#ffd166', () => this.replay());
    this.pauseLabel = makeCtrl(DISPLAY.WIDTH * 0.5, 'PAUSE', '#fff6e9', () => this.togglePause());
    makeCtrl(DISPLAY.WIDTH * 0.5 + 110, 'SKIP →', '#9bf6ff', () => this.skipToEnd());
    makeCtrl(DISPLAY.WIDTH - 96, `PLAY AS ${getCharacterById(def.characterId).name} →`, '#38d9a9', () =>
      this.callbacks.onPlayAsCharacter(),
    );

    this.uiObjects.push(
      topBar,
      botBar,
      this.flashOverlay,
      this.locationText,
      this.cueText,
      this.titleCardText,
      this.titleSubText,
      progBg,
      this.progressFill,
    );

    this.stepFrame(0);
  }

  togglePause(): void {
    this.playing = !this.playing;
    this.pauseLabel.setText(this.playing ? 'PAUSE' : 'PLAY');
  }

  replay(): void {
    this.elapsedSec = 0;
    this.playing = true;
    this.completed = false;
    this.lastShotId = '';
    this.triggeredSfx.clear();
    this.pauseLabel.setText('PAUSE');
    this.stepFrame(0);
  }

  skipToEnd(): void {
    this.elapsedSec = this.def.durationSec;
    this.playing = false;
    this.pauseLabel.setText('PLAY');
    this.stepFrame(0);
    if (!this.completed) {
      this.completed = true;
      this.callbacks.onComplete();
    }
  }

  update(dt: number): void {
    if (this.playing) {
      this.elapsedSec = Math.min(this.def.durationSec, this.elapsedSec + dt);
      if (this.elapsedSec >= this.def.durationSec) {
        this.playing = false;
        this.pauseLabel.setText('PLAY');
        if (!this.completed) {
          this.completed = true;
          this.callbacks.onComplete();
        }
      }
    }
    this.stepFrame(dt);
  }

  private stepFrame(dt: number): void {
    const t = this.elapsedSec;
    const shot = findActiveShot(this.def.shots, t);
    const activeEvents = getActiveFxEvents(this.def.events, t);

    // Switch layered parallax biome when entering a new shot.
    if (shot.id !== this.lastShotId) {
      this.lastShotId = shot.id;
      this.env.setWorld(shot.worldId, shot.id, shot.environmentSetId);
      this.locationText.setText(`${this.def.title}   //   ${shot.locationLabel}`);
      if (shot.transitionIn === 'flash-white') {
        this.flashOverlay.setFillStyle(0xffffff, 0.92);
        soundFX.flatSplat();
      } else if (shot.transitionIn === 'flash-cyan') {
        this.flashOverlay.setFillStyle(0x00e5ff, 0.72);
        soundFX.dash();
      } else if (shot.transitionIn === 'fade') {
        this.flashOverlay.setFillStyle(0x06040a, 1);
      }
    }

    // Decay transition flash cleanly.
    const nextFlashAlpha = Math.max(0, this.flashOverlay.alpha - dt * 2.2);
    this.flashOverlay.setAlpha(nextFlashAlpha);

    // Derive monotonic mechanical progress directly from THIS cinematic's event timeline!
    const slamEv = this.def.events.find((e) => e.kind === 'bulkhead-slam');
    const girderEv = this.def.events.find((e) => e.kind === 'girder-fall');
    const leverEv = this.def.events.find((e) => e.kind === 'lever-pull');
    const cableEv = this.def.events.find((e) => e.kind === 'cable-snap');
    const chalkEv = this.def.events.find((e) => e.kind === 'chalk-draw');
    const beamEv = this.def.events.find((e) => e.kind === 'forge-beam');
    const barrierEv = this.def.events.find((e) => e.kind === 'forge-barrier');
    const erupEv = this.def.events.find((e) => e.kind === 'eruption');

    let shake = 0;
    let alarmAlpha = 0;
    let bulkheadProgress = slamEv && t >= slamEv.t + slamEv.durationSec ? 1 : 0;
    let leverPullProgress = leverEv && t >= leverEv.t + leverEv.durationSec ? 1 : 0;
    let cableSnapProgress = cableEv && t >= cableEv.t ? 1 : 0;
    let chalkProgress = chalkEv && t >= chalkEv.t + chalkEv.durationSec ? 1 : 0;
    let forgeBeamProgress = 0;
    let cassetteTransferProgress = 0;
    let tapeWaveProgress = 0;
    let shardFeedProgress = 0;
    let memorySplitAlpha = 0;
    let capacitorSurgeAlpha = 0;
    let forgeBarrierProgress: number | undefined = barrierEv
      ? t >= barrierEv.t
        ? 1
        : 0
      : undefined;
    let girderProgress =
      girderEv && t >= girderEv.t + girderEv.durationSec && shot.worldId === 'world-01' ? 1 : 0;
    const impactStartT = girderEv
      ? girderEv.t + 0.9
      : beamEv
        ? beamEv.t + 0.72
        : slamEv
          ? slamEv.t + slamEv.durationSec
          : Infinity;
    const damageProgress =
      shot.worldId === 'world-01' && (girderEv || beamEv) && t >= impactStartT
        ? Math.min(1, (t - impactStartT) / 0.45)
        : 0;
    const dustSettleAlpha =
      shot.worldId === 'world-01' && t >= impactStartT
        ? Math.max(0, 1 - (t - impactStartT) / 7.5)
        : 0;
    const preFallTremor =
      shot.worldId === 'world-01' && girderEv && t >= 10.2 && t < girderEv.t ? 2.5 : 0;
    let echoRiseProgress = 0;
    let convergenceProgress = 0;
    let eruptionProgress = 0;
    let orbTransferProgress = 0;
    let logTransferProgress = 0;
    let cryoAlarmAlpha = 0;
    let lowGravTrailProgress = 0;
    let triageTearProgress = 0;
    let roseSunlightAlpha = 0;
    let lullabyRingsProgress = 0;
    let gravitySlamProgress = 0;
    let starfieldPhotoProgress = 0;
    let phaseBarrierProgress = 0;
    let phaseBarrierDesync = 0;
    let memoryOrbSlipProgress = 0;
    let splitBlastAlpha = 0;
    let titleAlpha = 0;
    let titleStr = '';
    let subtitleStr = '';

    for (const { event, progress } of activeEvents) {
      if (event.kind === 'shake') {
        shake = Math.max(shake, (event.intensity ?? 6) * (1 - progress * 0.65));
        if (!this.triggeredSfx.has(`shake-${event.t}`)) {
          this.triggeredSfx.add(`shake-${event.t}`);
          soundFX.hurt();
        }
      } else if (event.kind === 'alarm') {
        alarmAlpha = 1;
      } else if (event.kind === 'eruption') {
        eruptionProgress = progress;
        if (shot.environmentSetId === 'foundry' && erupEv && t >= (slamEv?.t ?? 0) + 0.8) {
          splitBlastAlpha = Math.sin(progress * Math.PI);
        }
      } else if (event.kind === 'orb-transfer') {
        orbTransferProgress = progress;
      } else if (event.kind === 'log-transfer') {
        logTransferProgress = progress;
      } else if (event.kind === 'cryo-alarm') {
        cryoAlarmAlpha = Math.sin(progress * Math.PI) > 0.15 ? 1 : progress * 6.5;
        if (!this.triggeredSfx.has(`cryo-${event.t}`)) {
          this.triggeredSfx.add(`cryo-${event.t}`);
          soundFX.click();
        }
      } else if (event.kind === 'low-grav-trail') {
        lowGravTrailProgress = progress;
        if (!this.triggeredSfx.has(`lowgrav-${event.t}`)) {
          this.triggeredSfx.add(`lowgrav-${event.t}`);
          soundFX.dash();
        }
      } else if (event.kind === 'triage-tear') {
        triageTearProgress = progress;
        if (progress >= 0.36 && !this.triggeredSfx.has(`tear-${event.t}`)) {
          this.triggeredSfx.add(`tear-${event.t}`);
          soundFX.dash();
        }
      } else if (event.kind === 'rose-sunlight') {
        roseSunlightAlpha = Math.min(1, progress * 3.5) * (progress > 0.85 ? (1 - progress) / 0.15 : 1);
      } else if (event.kind === 'lullaby-rings') {
        lullabyRingsProgress = progress;
      } else if (event.kind === 'gravity-slam') {
        gravitySlamProgress = progress;
        if (progress >= 0.35 && !this.triggeredSfx.has(`gslam-${event.t}`)) {
          this.triggeredSfx.add(`gslam-${event.t}`);
          soundFX.flatSplat();
        }
      } else if (event.kind === 'starfield-photo') {
        starfieldPhotoProgress = progress;
      } else if (event.kind === 'phase-barrier') {
        phaseBarrierProgress = progress;
        // Desync spike cleanly synchronized with Shot 3 (barrier-desync: progress ~0.64..0.95).
        phaseBarrierDesync = progress >= 0.62 && progress <= 0.95 ? Math.sin(((progress - 0.62) / 0.33) * Math.PI) : 0;
        if (progress >= 0.65 && !this.triggeredSfx.has(`pdesync-${event.t}`)) {
          this.triggeredSfx.add(`pdesync-${event.t}`);
          soundFX.hurt();
        }
      } else if (event.kind === 'memory-orb-slip') {
        memoryOrbSlipProgress = progress;
      } else if (event.kind === 'lever-pull') {
        leverPullProgress = Math.max(leverPullProgress, progress);
        if (!this.triggeredSfx.has(`lever-${event.t}`)) {
          this.triggeredSfx.add(`lever-${event.t}`);
          soundFX.click();
        }
      } else if (event.kind === 'cable-snap') {
        cableSnapProgress = Math.max(cableSnapProgress, progress);
        if (!this.triggeredSfx.has(`cable-${event.t}`)) {
          this.triggeredSfx.add(`cable-${event.t}`);
          soundFX.dash();
        }
      } else if (event.kind === 'forge-beam') {
        forgeBeamProgress = progress;
        if (progress >= 0.35 && !this.triggeredSfx.has(`beam-${event.t}`)) {
          this.triggeredSfx.add(`beam-${event.t}`);
          soundFX.hurt();
        }
      } else if (event.kind === 'forge-barrier') {
        forgeBarrierProgress = Math.max(forgeBarrierProgress ?? 0, 1);
        if (!this.triggeredSfx.has(`barrier-${event.t}`)) {
          this.triggeredSfx.add(`barrier-${event.t}`);
          soundFX.flatSplat();
        }
      } else if (event.kind === 'cassette-transfer') {
        cassetteTransferProgress = progress;
      } else if (event.kind === 'tape-wave') {
        tapeWaveProgress = progress;
      } else if (event.kind === 'shard-feed') {
        shardFeedProgress = progress;
      } else if (event.kind === 'memory-split') {
        memorySplitAlpha = Math.min(1, progress * 3.5);
      } else if (event.kind === 'capacitor-surge') {
        capacitorSurgeAlpha = Math.sin(progress * Math.PI);
        if (!this.triggeredSfx.has(`cap-${event.t}`)) {
          this.triggeredSfx.add(`cap-${event.t}`);
          soundFX.dash();
        }
      } else if (event.kind === 'chalk-draw') {
        chalkProgress = Math.max(chalkProgress, progress);
      } else if (event.kind === 'bulkhead-slam') {
        bulkheadProgress = Math.min(1, progress * 1.4);
        if (!this.triggeredSfx.has(`slam-${event.t}`)) {
          this.triggeredSfx.add(`slam-${event.t}`);
          soundFX.flatSplat();
        }
      } else if (event.kind === 'girder-fall') {
        girderProgress = Math.max(girderProgress, progress);
      } else if (event.kind === 'echo-rise') {
        echoRiseProgress = progress;
      } else if (event.kind === 'convergence-beams') {
        convergenceProgress = Math.min(1, progress * 2.5);
      } else if (event.kind === 'title-card') {
        titleAlpha = Math.min(1, progress * 2.2);
        titleStr = event.title ?? '';
        subtitleStr = event.subtitle ?? '';
      }
    }

    const resolvedActors = resolveAllActorsAtTime(this.def, t);
    const echoActor = resolvedActors['nyx-echo'] ?? resolvedActors['riven-echo'];
    const atlasActor = this.def.characterId === 'roster-10' ? resolvedActors['atlas'] : undefined;
    const atlasHoldAlpha =
      atlasActor && t >= 1.2 && t < 9.75 ? Math.min(1, (t - 1.2) / 0.5) * (t > 9.1 ? (9.75 - t) / 0.65 : 1) : 0;
    const kiraActor = this.def.characterId === 'roster-20' ? resolvedActors['kira'] : undefined;
    const kiraLyraActor = this.def.characterId === 'roster-20' ? resolvedActors['lyra'] : undefined;
    const kiraAstraActor = this.def.characterId === 'roster-20' ? resolvedActors['astra'] : undefined;
    const novaActor = this.def.characterId === 'roster-11' ? resolvedActors['nova'] : undefined;
    const novaNyxActor = this.def.characterId === 'roster-11' ? resolvedActors['nyx'] : undefined;
    const cam = sampleCameraShot(shot, t, shake);
    this.env.update(dt, t, cam.x, cam.y, cam.zoom, cam.shakeX, cam.shakeY, shot.worldId, {
      alarmAlpha,
      bulkheadProgress,
      girderProgress,
      damageProgress,
      dustSettleAlpha,
      preFallTremor,
      echoRiseProgress,
      echoWorldX: echoActor ? echoActor.x : 874,
      convergenceProgress,
      eruptionProgress,
      orbTransferProgress,
      impactFired: shot.worldId === 'world-01' && t >= impactStartT && t < this.def.durationSec,
      leverPullProgress,
      cableSnapProgress,
      forgeBeamProgress,
      forgeBarrierProgress,
      cassetteTransferProgress,
      tapeWaveProgress,
      shardFeedProgress,
      memorySplitAlpha,
      capacitorSurgeAlpha,
      logTransferProgress,
      chalkProgress,
      splitBlastAlpha,
      cryoAlarmAlpha,
      lowGravTrailProgress,
      lowGravWorldX: atlasActor ? atlasActor.x : 568,
      lowGravWorldY: atlasActor ? atlasActor.y : 460,
      triageHoldAlpha: atlasHoldAlpha,
      triageTearProgress,
      triageWorldX: atlasActor ? atlasActor.x + (atlasActor.flipX ? -40 : 40) : 608,
      triageWorldY: atlasActor ? atlasActor.y - 68 : 468,
      roseSunlightAlpha,
      lullabyRingsProgress,
      lullabyOriginX: kiraLyraActor ? kiraLyraActor.x : 740,
      lullabyOriginY: kiraLyraActor ? kiraLyraActor.y - 56 : 484,
      gravitySlamProgress,
      gravitySlamX: kiraActor ? kiraActor.x : 568,
      starfieldPhotoProgress,
      starfieldFromX: kiraAstraActor ? kiraAstraActor.x - 24 : 716,
      starfieldToX: kiraActor ? kiraActor.x + 34 : 602,
      starfieldY: kiraActor ? kiraActor.y - 64 : 476,
      phaseBarrierProgress,
      phaseBarrierX: 660,
      phaseBarrierDesync,
      memoryOrbSlipProgress,
      memoryOrbFromX: novaActor ? novaActor.x + 32 : 600,
      memoryOrbToX: novaNyxActor ? novaNyxActor.x - 28 : 712,
      memoryOrbY: novaActor ? novaActor.y - 66 : 474,
    });

    // Apply EXACT 1:1 propLayer camera transform to all world-space actors so feet,
    // catwalks, bulkheads, and capsules NEVER drift apart during zooms or shakes!
    const propT = computeLayerTransform(cam.x, cam.y, cam.zoom, cam.shakeX, cam.shakeY, 1.0, 1.0, 1.0);

    for (const actorDef of this.def.actors) {
      const rt = this.actorMap.get(actorDef.actorId);
      if (!rt) continue;
      const sample = resolvedActors[actorDef.actorId];
      if (!sample) continue;
      const sx = propT.x + sample.x * propT.scale;
      const sy = propT.y + sample.y * propT.scale;
      const sizeH = 134 * sample.scale * propT.scale;
      const sizeW = sizeH * (80 / 74);

      rt.sprite.setPosition(sx, sy);
      rt.sprite.setDisplaySize(sizeW, sizeH);
      rt.sprite.setFlipX(sample.flipX);
      rt.sprite.setAlpha(sample.alpha);
      if (sample.tintHex !== undefined) rt.sprite.setTint(sample.tintHex);
      else rt.sprite.clearTint();

      const resolution = resolvePlayableClip(
        rt.characterId,
        sample.anim,
        rt.cineTextureKey !== null,
        (texKey) => this.scene.textures.exists(texKey),
      );
      if (resolution.fellBackFrom) {
        const warnKey = `${actorDef.actorId}:${resolution.fellBackFrom}`;
        if (!this.reportedFallbacks.has(warnKey)) {
          this.reportedFallbacks.add(warnKey);
          console.info(
            `[Cinematic] Actor "${actorDef.actorId}" (${rt.characterId}) has no "${resolution.fellBackFrom}" cine-sheet frames yet; falling back to "${resolution.anim}".`,
          );
        }
      }
      const activeTexKey =
        resolution.overrideTextureKey ??
        (resolution.useCineSheet && rt.cineTextureKey ? rt.cineTextureKey : rt.textureKey);
      const animKey = `${activeTexKey}-${resolution.anim}`;
      if (rt.currentAnimKey !== animKey) {
        rt.currentAnimKey = animKey;
        if (this.scene.anims.exists(animKey)) {
          rt.sprite.play(animKey, true);
          rt.sprite.setDisplaySize(sizeW, sizeH);
        }
      }

      // Ghost motion trails during sprint/dash/leaps.
      rt.ghosts.forEach((g, i) => {
        const show = sample.ghostTrail && sample.alpha > 0.1;
        g.setVisible(show);
        if (show) {
          g.setPosition(sx - (sample.flipX ? -1 : 1) * (i + 1) * 26 * cam.zoom, sy);
          g.setDisplaySize(sizeW, sizeH);
          g.setFlipX(sample.flipX);
          g.setAlpha((0.28 - i * 0.1) * sample.alpha);
        }
      });

      // Glowing handheld prop orb (cyan relay key / rose starlight).
      if (sample.holdOrbHex !== undefined && sample.alpha > 0.1) {
        const ox = sx + (sample.flipX ? -18 : 18) * cam.zoom;
        const oy = sy - 58 * sample.scale * cam.zoom + Math.sin(t * 7) * 3;
        rt.orb.setPosition(ox, oy).setFillStyle(sample.holdOrbHex, 0.85 * sample.alpha).setRadius(8 * cam.zoom);
      } else {
        rt.orb.setAlpha(0);
      }
    }

    // Optional short diegetic film cue (zero bottom story paragraph!).
    const cueInfo = findActiveCue(this.def.cues, t);
    if (cueInfo) {
      this.cueText
        .setText(`${cueInfo.cue.speaker}: ${cueInfo.cue.line}`)
        .setColor(cueInfo.cue.accent)
        .setPosition(cueInfo.cue.x, cueInfo.cue.y)
        .setAlpha(cueInfo.alpha);
    } else {
      this.cueText.setAlpha(0);
    }

    // Title card reveal on final hook shot.
    if (titleAlpha > 0) {
      this.titleCardText.setText(titleStr).setAlpha(titleAlpha);
      this.titleSubText.setText(subtitleStr).setAlpha(titleAlpha);
    } else {
      this.titleCardText.setAlpha(0);
      this.titleSubText.setAlpha(0);
    }

    // Hairline scrub progress bar.
    const ratio = Math.max(0, Math.min(1, t / Math.max(0.001, this.def.durationSec)));
    this.progressFill.setDisplaySize(DISPLAY.WIDTH * ratio, 3);
  }

  destroy(): void {
    this.env.destroy();
    for (const rt of this.actorMap.values()) {
      rt.sprite.destroy();
      rt.ghosts.forEach((g) => g.destroy());
      rt.orb.destroy();
    }
    this.actorMap.clear();
    for (const obj of this.uiObjects) obj.destroy();
    this.uiObjects.length = 0;
  }
}
