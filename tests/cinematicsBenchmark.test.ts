import { describe, expect, it } from 'vitest';
import { getFullCinematic, hasFullCinematic } from '../src/cinematics/CharacterCinematicCatalog';
import { computeLayerTransform, findActiveShot, sampleCameraShot } from '../src/cinematics/CinematicCamera';
import {
  faceCharacter,
  facePosition,
  findActiveCue,
  getActiveFxEvents,
  resolveActorState,
  resolveAllActorsAtTime,
  sampleActorAtTime,
  setFacingDirection,
} from '../src/cinematics/CinematicTimeline';
import { CinematicActorDef, CinematicInteractionEvent } from '../src/cinematics/CinematicTypes';
import {
  CHARACTER_CINE_SHEETS,
  CINE_CLIP_DEFS,
  CINE_SHEET_LAYOUT,
  hasCineClip,
  resolvePlayableClip,
} from '../src/characters/CinematicAnimCatalog';
import { getCharacterById } from '../src/characters/RosterCatalog';

describe('Character Cinematic Engine — Stage 4 Benchmark (NYX)', () => {
  it('registers the NYX benchmark cinematic with multiple real characters, worlds, and shots', () => {
    expect(hasFullCinematic('roster-01')).toBe(true);
    const nyx = getFullCinematic('roster-01')!;
    expect(nyx.shots.length).toBeGreaterThanOrEqual(6);
    expect(nyx.worldsUsed.length).toBeGreaterThanOrEqual(2);
    expect(nyx.actors.length).toBeGreaterThanOrEqual(3);

    // Every actor references a real canonical character from RosterCatalog.
    const uniqueChars = new Set(nyx.actors.map((a) => a.characterId));
    expect(uniqueChars.size).toBeGreaterThanOrEqual(3);
    for (const cid of uniqueChars) {
      expect(getCharacterById(cid).id).toBe(cid);
    }

    // Uses more than idle/walk animations.
    const anims = new Set(nyx.actors.flatMap((a) => a.keyframes.map((k) => k.anim)));
    expect(anims.has('run')).toBe(true);
    expect(anims.has('jump')).toBe(true);
    expect(anims.has('fall')).toBe(true);
    expect(anims.has('hurt')).toBe(true);
    expect(anims.has('flat')).toBe(true);

    // Brief diegetic cues only — never bottom prose paragraphs.
    for (const cue of nyx.cues) {
      expect(cue.line.length).toBeLessThanOrEqual(60);
    }
  });

  it('smoothly interpolates camera shots and actor keyframes deterministically', () => {
    const nyx = getFullCinematic('roster-01')!;
    const shot0 = findActiveShot(nyx.shots, 0);
    expect(shot0.id).toBe('establishing');
    const midCam = sampleCameraShot(shot0, 2.1, 0);
    expect(midCam.x).toBeGreaterThan(Math.min(shot0.fromX, shot0.toX));
    expect(midCam.x).toBeLessThan(Math.max(shot0.fromX, shot0.toX));

    const nyxActor = nyx.actors.find((a) => a.actorId === 'nyx')!;
    const midRun = sampleActorAtTime(nyxActor, 5.0);
    expect(midRun.x).toBeGreaterThan(110);
    expect(midRun.x).toBeLessThan(350);
    expect(midRun.anim).toBe('run');

    const collapseEvents = getActiveFxEvents(nyx.events, 13.5);
    expect(collapseEvents.some((e) => e.event.kind === 'girder-fall')).toBe(true);
    expect(collapseEvents.some((e) => e.event.kind === 'alarm')).toBe(true);

    const cue = findActiveCue(nyx.cues, 8.0);
    expect(cue?.cue.speaker).toBe('NOVA');
    expect(cue?.alpha).toBeGreaterThan(0.5);
  });

  it('locks actors 1:1 with propLayer zoom/pan/shake and gives NYX a real jump arc', () => {
    const nyx = getFullCinematic('roster-01')!;
    const propT = computeLayerTransform(790, 410, 1.32, 6, -4, 1.0, 1.0, 1.0);
    const bgT = computeLayerTransform(790, 410, 1.32, 6, -4, 0.2, 0.25, 0.35);
    expect(propT.scale).toBeCloseTo(1.32, 4);
    expect(bgT.scale).toBeLessThan(propT.scale); // True parallax depth separation.

    // World point (874, 540) transforms identically for props & actors.
    const worldX = 874;
    const worldY = 540;
    const screenX = propT.x + worldX * propT.scale;
    const screenY = propT.y + worldY * propT.scale;
    expect(Number.isFinite(screenX) && Number.isFinite(screenY)).toBe(true);

    // Jump arc apex clearly rises above the catwalk (y=400).
    const nyxActor = nyx.actors.find((a) => a.actorId === 'nyx')!;
    const apex = sampleActorAtTime(nyxActor, 5.5);
    expect(apex.anim).toBe('jump');
    expect(apex.y).toBeLessThan(350);

    // Orb transfer event fires right between NYX arrival and escalation.
    expect(getActiveFxEvents(nyx.events, 7.8).some((e) => e.event.kind === 'orb-transfer')).toBe(true);
  });
});

describe('Cinematic Animation State, Facing & Interaction System', () => {
  it('1. handles running and stopping cleanly', () => {
    const actor: CinematicActorDef = {
      actorId: 'runner',
      characterId: 'roster-01',
      keyframes: [
        { t: 0, x: 100, y: 500, anim: 'run', ghostTrail: true },
        { t: 2, x: 400, y: 500, anim: 'idle' },
      ],
    };
    const running = sampleActorAtTime(actor, 1.0);
    expect(running.anim).toBe('run');
    expect(running.ghostTrail).toBe(true);

    const stopped = sampleActorAtTime(actor, 2.0);
    expect(stopped.anim).toBe('idle');
    expect(stopped.ghostTrail).toBe(false);
    expect(stopped.x).toBe(400);
  });

  it('2. transitions run -> idle automatically when stationary across a keyframe span', () => {
    const actor: CinematicActorDef = {
      actorId: 'stale-run',
      characterId: 'roster-01',
      keyframes: [
        { t: 0, x: 500, y: 540, anim: 'run', ghostTrail: true },
        { t: 1.5, x: 508, y: 540, anim: 'idle' },
      ],
    };
    const mid = sampleActorAtTime(actor, 0.75);
    expect(mid.anim).toBe('idle');
    expect(mid.ghostTrail).toBe(false);
  });

  it('3. transitions walk -> idle on arrival and guards stationary walk spans', () => {
    const actor: CinematicActorDef = {
      actorId: 'walker',
      characterId: 'roster-20',
      keyframes: [
        { t: 0, x: 800, y: 540, anim: 'walk' },
        { t: 2, x: 640, y: 540, anim: 'walk' },
        { t: 3, x: 644, y: 540, anim: 'walk' },
        { t: 4, x: 644, y: 540, anim: 'idle' },
      ],
    };
    expect(sampleActorAtTime(actor, 1.0).anim).toBe('walk');
    expect(sampleActorAtTime(actor, 2.5).anim).toBe('idle');
    expect(sampleActorAtTime(actor, 3.0).anim).toBe('idle');
  });

  it('4. faces left (flipX === true) when target is on the left', () => {
    expect(setFacingDirection('left')).toBe(true);
    expect(facePosition(740, 620)).toBe(true);
    expect(faceCharacter(740, 644)).toBe(true);
  });

  it('5. faces right (flipX === false) when target is on the right', () => {
    expect(setFacingDirection('right')).toBe(false);
    expect(facePosition(540, 640)).toBe(false);
    expect(faceCharacter(540, 736)).toBe(false);
  });

  it('6. makes two characters face each other during faceEachOther interactions', () => {
    const leftActor: CinematicActorDef = {
      actorId: 'a',
      characterId: 'roster-01',
      keyframes: [{ t: 0, x: 500, y: 540, anim: 'idle', flipX: true }],
    };
    const rightActor: CinematicActorDef = {
      actorId: 'b',
      characterId: 'roster-11',
      keyframes: [{ t: 0, x: 700, y: 540, anim: 'idle', flipX: false }],
    };
    const interactions: CinematicInteractionEvent[] = [
      { id: 'talk', startSec: 0, endSec: 2, kind: 'communicate', actorIds: ['a', 'b'], faceEachOther: true },
    ];
    const positions = { a: { x: 500, y: 540 }, b: { x: 700, y: 540 } };
    const resA = resolveActorState(leftActor, 0.5, positions, interactions);
    const resB = resolveActorState(rightActor, 0.5, positions, interactions);
    expect(resA.flipX).toBe(false); // faces right toward B
    expect(resB.flipX).toBe(true); // faces left toward A
  });

  it('7. switches animations at exact keyframe boundaries', () => {
    const nyx = getFullCinematic('roster-01')!;
    const nyxActor = nyx.actors.find((a) => a.actorId === 'nyx')!;
    expect(sampleActorAtTime(nyxActor, 5.499).anim).toBe('run');
    expect(sampleActorAtTime(nyxActor, 5.5).anim).toBe('jump');
    expect(sampleActorAtTime(nyxActor, 6.1).anim).toBe('fall');
    expect(sampleActorAtTime(nyxActor, 6.55).anim).toBe('run');
    expect(sampleActorAtTime(nyxActor, 6.95).anim).toBe('walk');
    expect(sampleActorAtTime(nyxActor, 7.35).anim).toBe('reach');
    expect(sampleActorAtTime(nyxActor, 7.4).anim).toBe('handoff');
  });

  it('8. prevents stale run animation after movement ends including at t >= last.t', () => {
    const trailingRun: CinematicActorDef = {
      actorId: 'trail',
      characterId: 'roster-01',
      keyframes: [
        { t: 0, x: 100, y: 540, anim: 'run' },
        { t: 2, x: 400, y: 540, anim: 'run' },
      ],
    };
    expect(sampleActorAtTime(trailingRun, 2.0).anim).toBe('idle');
    expect(sampleActorAtTime(trailingRun, 5.0).anim).toBe('idle');

    // Verify Shot 4 NOVA stops at the glass bulkhead (no stale run!), requesting REACH toward NYX.
    const nyx = getFullCinematic('roster-01')!;
    const shot4Mid = resolveAllActorsAtTime(nyx, 13.3);
    expect(shot4Mid.nova.anim).toBe('reach');
    expect(shot4Mid.nova.flipX).toBe(false); // facing right toward NYX
    expect(resolvePlayableClip('roster-11', shot4Mid.nova.anim, false).anim).toBe('idle');
  });

  it('9. changes actor facing without altering world x/y coordinates', () => {
    const actor: CinematicActorDef = {
      actorId: 'nyx',
      characterId: 'roster-01',
      keyframes: [{ t: 0, x: 644, y: 540, anim: 'idle', flipX: false }],
    };
    const interactions: CinematicInteractionEvent[] = [
      { id: 'look-left', startSec: 0, endSec: 2, kind: 'reaction', actorIds: ['nyx'], targetPos: { x: 118, y: 514 }, faceTarget: true },
    ];
    const resolved = resolveActorState(actor, 1.0, { nyx: { x: 644, y: 540 } }, interactions);
    expect(resolved.flipX).toBe(true);
    expect(resolved.x).toBe(644);
    expect(resolved.y).toBe(540);
  });

  it('10. drives animation and orientation across all NYX benchmark interaction events', () => {
    const nyx = getFullCinematic('roster-01')!;

    // Shot 2 handoff: NYX (644) performs HANDOFF & NOVA (742) requests RECEIVE, facing each other.
    const handoff = resolveAllActorsAtTime(nyx, 7.6);
    expect(handoff.nyx.anim).toBe('handoff');
    expect(handoff.nova.anim).toBe('receive');
    expect(handoff.nyx.flipX).toBe(false); // right toward Nova
    expect(handoff.nova.flipX).toBe(true); // left toward Nyx

    // Shot 3 alarm eruption: both GASP and face the furnace on the left (x=118).
    const alarm = resolveAllActorsAtTime(nyx, 8.8);
    expect(alarm.nyx.anim).toBe('gasp');
    expect(alarm.nova.anim).toBe('gasp');
    expect(alarm.nyx.flipX).toBe(true);
    expect(alarm.nova.flipX).toBe(true);

    // Shot 3 protect: Nyx inside capsule (874) plays SHIELD facing left toward Nova (718).
    const protect = resolveAllActorsAtTime(nyx, 11.4);
    expect(protect.nyx.anim).toBe('shield');
    expect(protect.nyx.flipX).toBe(true);
    expect(protect.nova.flipX).toBe(false);

    // Shot 5 full KIRA -> NYX choreography: walk -> kneel (check) -> synchronized gasp (Echo rise) -> point -> talk.
    const approach = resolveAllActorsAtTime(nyx, 18.0);
    expect(approach.kira.anim).toBe('walk');
    expect(approach.kira.flipX).toBe(true);
    expect(approach.kira.holdOrbHex).toBeUndefined();
    expect(approach.nyx.anim).toBe('flat');

    const kneel = resolveAllActorsAtTime(nyx, 19.35);
    expect(kneel.kira.anim).toBe('kneel');
    expect(kneel.kira.flipX).toBe(true);
    expect(kneel.kira.x - kneel.nyx.x).toBeGreaterThanOrEqual(72); // no clipping

    const stir = resolveAllActorsAtTime(nyx, 19.9);
    expect(stir.kira.anim).toBe('kneel');
    expect(stir.nyx.anim).toBe('recover');
    expect(stir.nyx.flipX).toBe(false);
    expect(hasCineClip('roster-01', 'recover')).toBe(true);
    expect(resolvePlayableClip('roster-01', 'recover', true, () => true)).toEqual({
      anim: 'recover',
      useCineSheet: true,
      overrideTextureKey: 'sheet-roster-01-cine-recover',
    });

    const shock = resolveAllActorsAtTime(nyx, 20.8);
    expect(shock.kira.anim).toBe('gasp');
    expect(shock.nyx.anim).toBe('gasp');
    expect(shock.kira.flipX).toBe(true);
    expect(shock.nyx.flipX).toBe(false);
    expect(shock['nyx-echo'].alpha).toBeGreaterThan(0.1);

    const pointBeat = resolveAllActorsAtTime(nyx, 22.0);
    expect(pointBeat.kira.anim).toBe('point');
    expect(pointBeat.kira.flipX).toBe(true);
    expect(pointBeat.nyx.anim).toBe('idle');

    const talkBeat = resolveAllActorsAtTime(nyx, 23.2);
    expect(talkBeat.kira.anim).toBe('talk');
    expect(talkBeat.nyx.anim).toBe('talk');
    expect(talkBeat.kira.flipX).toBe(true);
    expect(talkBeat.nyx.flipX).toBe(false);

    // Shot 7 final reveal (shifted +2.4s): Nova hologram REACHES facing Nyx consistently.
    const revealStart = resolveAllActorsAtTime(nyx, 28.6);
    const revealLate = resolveAllActorsAtTime(nyx, 30.4);
    expect(revealStart['nova-holo'].anim).toBe('reach');
    expect(revealStart['nova-holo'].flipX).toBe(true);
    expect(revealLate['nova-holo'].flipX).toBe(true);
  });

  it('13. maintains unbroken environment, camera, and character continuity from collapse into aftermath', () => {
    const nyx = getFullCinematic('roster-01')!;
    const collapseShot = nyx.shots.find((s) => s.id === 'collapse')!;
    const aftermathShot = nyx.shots.find((s) => s.id === 'aftermath')!;

    // Same world, same location label, cut with identical camera framing (0px/0zoom jump!).
    expect(collapseShot.worldId).toBe('world-01');
    expect(aftermathShot.worldId).toBe('world-01');
    expect(aftermathShot.locationLabel).toBe('ASHFALL · RELAY TOWER');
    expect(aftermathShot.transitionIn).toBe('cut');
    expect(aftermathShot.fromX).toBe(collapseShot.toX);
    expect(aftermathShot.fromY).toBe(collapseShot.toY);
    expect(aftermathShot.fromZoom).toBe(collapseShot.toZoom);

    // Zero teleport for NYX (874), NOVA (742 behind slammed bulkhead), and Echo (874)!
    const preCut = resolveAllActorsAtTime(nyx, 16.95);
    const postCut = resolveAllActorsAtTime(nyx, 17.0);
    expect(postCut.nyx.x).toBe(preCut.nyx.x);
    expect(postCut.nyx.x).toBe(874);
    expect(postCut.nova.x).toBe(preCut.nova.x);
    expect(postCut.nova.x).toBe(742);
    expect(postCut.nova.alpha).toBe(1);
    expect(postCut['nyx-echo'].x).toBe(postCut.nyx.x);
  });

  it('11. defines a non-overlapping 36-frame 9-clip extension layout and never fakes missing assets', () => {
    expect(CINE_SHEET_LAYOUT.cols * CINE_SHEET_LAYOUT.rows).toBe(CINE_SHEET_LAYOUT.totalFrames);
    expect(CINE_SHEET_LAYOUT.sheetWidth).toBe(CINE_SHEET_LAYOUT.cols * CINE_SHEET_LAYOUT.frameWidth);
    expect(CINE_SHEET_LAYOUT.sheetHeight).toBe(CINE_SHEET_LAYOUT.rows * CINE_SHEET_LAYOUT.frameHeight);
    expect(CINE_CLIP_DEFS).toHaveLength(9);

    const covered = new Set<number>();
    for (const def of CINE_CLIP_DEFS) {
      for (let f = def.start; f <= def.end; f += 1) {
        expect(covered.has(f)).toBe(false);
        covered.add(f);
      }
    }
    expect(covered.size).toBe(36);

    // Registered verified cine sheets: ALL 22/22 characters verified & packed!
    expect(Object.keys(CHARACTER_CINE_SHEETS)).toEqual([
      'roster-01',
      'roster-02',
      'roster-03',
      'roster-04',
      'roster-05',
      'roster-06',
      'roster-07',
      'roster-08',
      'roster-09',
      'roster-10',
      'roster-11',
      'roster-12',
      'roster-13',
      'roster-14',
      'roster-15',
      'roster-16',
      'roster-17',
      'roster-18',
      'roster-19',
      'roster-20',
      'builtin-kai',
      'builtin-nova',
    ]);
    expect(hasCineClip('roster-01', 'handoff')).toBe(true);
    expect(hasCineClip('roster-02', 'kneel')).toBe(true);
    expect(hasCineClip('roster-03', 'shield')).toBe(true);
    expect(hasCineClip('roster-03', 'point')).toBe(true);
    expect(hasCineClip('roster-03', 'kneel')).toBe(true);
    expect(hasCineClip('roster-03', 'celebrate')).toBe(true);
    expect(hasCineClip('roster-03', 'handoff')).toBe(false); // unused pose not faked!
    expect(hasCineClip('roster-03', 'receive')).toBe(false); // unused pose not faked!
    expect(hasCineClip('roster-05', 'handoff')).toBe(true);
    expect(hasCineClip('roster-05', 'reach')).toBe(true);
    expect(hasCineClip('roster-05', 'kneel')).toBe(true);
    expect(hasCineClip('roster-05', 'gasp')).toBe(true);
    expect(hasCineClip('roster-05', 'celebrate')).toBe(true);
    expect(hasCineClip('roster-05', 'shield')).toBe(false); // unused pose not faked!
    expect(hasCineClip('roster-13', 'talk')).toBe(true);
    expect(hasCineClip('roster-13', 'reach')).toBe(true);
    expect(hasCineClip('roster-13', 'point')).toBe(true);
    expect(hasCineClip('roster-13', 'kneel')).toBe(true);
    expect(hasCineClip('roster-13', 'shield')).toBe(false); // unused pose not faked!
    expect(hasCineClip('roster-20', 'kneel')).toBe(true);
    expect(hasCineClip('roster-20', 'point')).toBe(true);
    expect(hasCineClip('roster-11', 'receive')).toBe(true);
    expect(hasCineClip('roster-11', 'handoff')).toBe(true);
    expect(hasCineClip('roster-11', 'shield')).toBe(true);
    expect(hasCineClip('roster-11', 'kneel')).toBe(true);
    expect(hasCineClip('roster-11', 'celebrate')).toBe(false); // unused pose not faked

    expect(resolvePlayableClip('roster-01', 'handoff', true)).toEqual({
      anim: 'handoff',
      useCineSheet: true,
    });
    expect(resolvePlayableClip('roster-11', 'receive', false)).toEqual({
      anim: 'idle',
      useCineSheet: false,
      fellBackFrom: 'receive',
    });
    expect(resolvePlayableClip('roster-01', 'shield', false)).toEqual({
      anim: 'hurt',
      useCineSheet: false,
      fellBackFrom: 'shield',
    });
  });

});

describe('Character Cinematic Engine — VEX (BULKHEAD ZERO)', () => {
  it('registers VEX with 7 shots, 3 worlds, continuous Foundry shaft handoffs, and all canonical cast', () => {
    expect(hasFullCinematic('roster-02')).toBe(true);
    const vex = getFullCinematic('roster-02')!;
    expect(vex.shots).toHaveLength(7);
    expect(vex.worldsUsed).toEqual(['world-01', 'world-02', 'world-04']);
    expect(vex.actors.map((a) => a.characterId)).toEqual(['roster-02', 'roster-03', 'roster-05']);

    // Unbroken world-01:foundry environment & 0px/0zoom camera handoffs across Shots 1–5.
    for (let i = 0; i < 4; i += 1) {
      const a = vex.shots[i];
      const b = vex.shots[i + 1];
      expect(a.worldId).toBe('world-01');
      expect(b.worldId).toBe('world-01');
      expect(a.environmentSetId).toBe('foundry');
      expect(b.environmentSetId).toBe('foundry');
      expect(b.transitionIn).toBe('cut');
      expect(b.fromX).toBe(a.toX);
      expect(b.fromY).toBe(a.toY);
      expect(b.fromZoom).toBe(a.toZoom);
    }

    // Physical mechanism events present.
    const kinds = new Set(vex.events.map((e) => e.kind));
    expect(kinds.has('cable-snap')).toBe(true);
    expect(kinds.has('lever-pull')).toBe(true);
    expect(kinds.has('bulkhead-slam')).toBe(true);
    expect(kinds.has('eruption')).toBe(true);
    expect(kinds.has('log-transfer')).toBe(true);
  });

  it('resolves every single VEX, RIVEN, and AXIOM beat to real verified frames with zero fallbacks', () => {
    const vex = getFullCinematic('roster-02')!;
    for (const actor of vex.actors) {
      for (const kf of actor.keyframes) {
        const res = resolvePlayableClip(actor.characterId, kf.anim, true, () => true);
        expect(res.fellBackFrom).toBeUndefined();
      }
    }
    for (const inter of vex.interactions ?? []) {
      for (const [actorId, clip] of Object.entries(inter.animOverrides ?? {})) {
        const actor = vex.actors.find((a) => a.actorId === actorId)!;
        const res = resolvePlayableClip(actor.characterId, clip, true, () => true);
        expect(res.fellBackFrom).toBeUndefined();
      }
    }
  });

  it('synchronizes key physical interactions and dynamic facing across all 7 shots', () => {
    const vex = getFullCinematic('roster-02')!;

    // Shot 1: VEX kneels inspecting blueprint board left, then reaches & talks.
    expect(resolveAllActorsAtTime(vex, 0.8).vex.anim).toBe('kneel');
    expect(resolveAllActorsAtTime(vex, 2.5).vex.anim).toBe('reach');
    expect(resolveAllActorsAtTime(vex, 4.0).vex.anim).toBe('talk');

    // Shot 2: RIVEN reaches up for relay cable & shields sparks on snap.
    expect(resolveAllActorsAtTime(vex, 7.6).riven.anim).toBe('reach');
    expect(resolveAllActorsAtTime(vex, 8.6).riven.anim).toBe('shield');

    // Shot 3: VEX grabs & pulls lever, braces in SHIELD while RIVEN shields blast.
    expect(resolveAllActorsAtTime(vex, 9.9).vex.anim).toBe('reach');
    expect(resolveAllActorsAtTime(vex, 10.7).vex.anim).toBe('handoff');
    expect(resolveAllActorsAtTime(vex, 12.6).vex.anim).toBe('shield');
    expect(resolveAllActorsAtTime(vex, 12.6).riven.anim).toBe('shield');

    // Shot 4: VEX points & accuses RIVEN across sealed Bulkhead Zero, facing each other.
    const acc = resolveAllActorsAtTime(vex, 15.8);
    expect(acc.vex.anim).toBe('point');
    expect(acc.vex.flipX).toBe(false);
    expect(acc.riven.flipX).toBe(true);
    expect(acc.riven.x - acc.vex.x).toBeGreaterThanOrEqual(120); // separated by closed door!

    // Shot 6 (Ironwomb): AXIOM hands off log, VEX receives -> gasps at own signature.
    const handoff = resolveAllActorsAtTime(vex, 23.6);
    expect(handoff.axiom.anim).toBe('handoff');
    expect(handoff.vex.anim).toBe('receive');
    expect(handoff.axiom.flipX).toBe(true);
    expect(handoff.vex.flipX).toBe(false);

    const reveal = resolveAllActorsAtTime(vex, 25.2);
    expect(reveal.axiom.anim).toBe('point');
    expect(reveal.vex.anim).toBe('gasp');

    // Shot 7 (Zero-Pulse): VEX kneels tracing chalk, points to switch, RIVEN reaches in truce.
    expect(resolveAllActorsAtTime(vex, 29.0).vex.anim).toBe('kneel');
    const truce = resolveAllActorsAtTime(vex, 30.8);
    expect(truce.vex.anim).toBe('point');
    expect(truce.riven.anim).toBe('reach');
    expect(truce.vex.flipX).toBe(false);
    expect(truce.riven.flipX).toBe(true);
  });
});

describe('Character Cinematic Engine — RIVEN (ASHES & CRIMSON)', () => {
  it('registers RIVEN with 7 shots, 2 worlds, unbroken Furnace Core handoffs, and canonical cast', () => {
    expect(hasFullCinematic('roster-03')).toBe(true);
    const riven = getFullCinematic('roster-03')!;
    expect(riven.shots).toHaveLength(7);
    expect(riven.worldsUsed).toEqual(['world-01', 'world-04']);
    expect(riven.actors.map((a) => a.characterId)).toEqual([
      'roster-03',
      'roster-03',
      'roster-02',
      'roster-13',
    ]);

    // Unbroken world-01:furnace environment & 0px/0zoom camera handoffs across Shots 1–5.
    for (let i = 0; i < 4; i += 1) {
      const a = riven.shots[i];
      const b = riven.shots[i + 1];
      expect(a.worldId).toBe('world-01');
      expect(b.worldId).toBe('world-01');
      expect(a.environmentSetId).toBe('furnace');
      expect(b.environmentSetId).toBe('furnace');
      expect(b.transitionIn).toBe('cut');
      expect(b.fromX).toBe(a.toX);
      expect(b.fromY).toBe(a.toY);
      expect(b.fromZoom).toBe(a.toZoom);
    }

    // Continuous world-04:core handoff from Shot 6 -> Shot 7.
    expect(riven.shots[5].worldId).toBe('world-04');
    expect(riven.shots[6].worldId).toBe('world-04');
    expect(riven.shots[6].transitionIn).toBe('cut');
    expect(riven.shots[6].fromX).toBe(riven.shots[5].toX);
    expect(riven.shots[6].fromY).toBe(riven.shots[5].toY);
    expect(riven.shots[6].fromZoom).toBe(riven.shots[5].toZoom);

    // Physical mechanism events present.
    const kinds = new Set(riven.events.map((e) => e.kind));
    expect(kinds.has('alarm')).toBe(true);
    expect(kinds.has('echo-rise')).toBe(true);
    expect(kinds.has('cable-snap')).toBe(true);
    expect(kinds.has('forge-beam')).toBe(true);
    expect(kinds.has('forge-barrier')).toBe(true);
    expect(kinds.has('convergence-beams')).toBe(true);
    expect(kinds.has('title-card')).toBe(true);
  });

  it('resolves every single RIVEN, ECHO, VEX, and ROGUE beat to verified frames with zero fallbacks', () => {
    const riven = getFullCinematic('roster-03')!;
    for (const actor of riven.actors) {
      for (const kf of actor.keyframes) {
        const res = resolvePlayableClip(actor.characterId, kf.anim, true, () => true);
        expect(res.fellBackFrom).toBeUndefined();
      }
    }
    for (const inter of riven.interactions ?? []) {
      for (const [actorId, clip] of Object.entries(inter.animOverrides ?? {})) {
        const actor = riven.actors.find((a) => a.actorId === actorId)!;
        const res = resolvePlayableClip(actor.characterId, clip, true, () => true);
        expect(res.fellBackFrom).toBeUndefined();
      }
    }
  });

  it('synchronizes key physical interactions, dynamic facing, and Forge beam/barrier timing', () => {
    const riven = getFullCinematic('roster-03')!;

    // Shot 1: Riven sprints gantry, drops cleanly, checks lock (reach) & speaks.
    expect(resolveAllActorsAtTime(riven, 0.4).riven.anim).toBe('run');
    expect(resolveAllActorsAtTime(riven, 1.35).riven.anim).toBe('jump');
    expect(resolveAllActorsAtTime(riven, 2.8).riven.anim).toBe('reach');

    // Shot 2: Future Echo points warningly at cable facing Riven; Riven gasps facing Echo.
    const echoBeat = resolveAllActorsAtTime(riven, 5.8);
    expect(echoBeat['riven-echo'].alpha).toBeGreaterThan(0.5);
    expect(echoBeat['riven-echo'].anim).toBe('point');
    expect(echoBeat.riven.anim).toBe('gasp');
    expect(echoBeat.riven.flipX).toBe(false); // faces right toward Echo
    expect(echoBeat['riven-echo'].flipX).toBe(true); // faces left toward Riven

    // Shot 3: Confrontation (facing each other) -> Riven leaps & reaches overhead cable -> snaps -> shields!
    const confront = resolveAllActorsAtTime(riven, 10.7);
    expect(confront.vex.flipX).toBe(false);
    expect(confront.riven.flipX).toBe(true);
    const snapReach = resolveAllActorsAtTime(riven, 12.85);
    expect(snapReach.riven.anim).toBe('reach');
    expect(snapReach.riven.y).toBeLessThan(460);
    expect(getActiveFxEvents(riven.events, 13.0).some((e) => e.event.kind === 'cable-snap')).toBe(true);
    expect(resolveAllActorsAtTime(riven, 13.6).riven.anim).toBe('shield');

    // Shot 4: Forge beam clips Riven -> flat -> Rogue kneels & reaches to steady him (zero clipping).
    expect(getActiveFxEvents(riven.events, 16.4).some((e) => e.event.kind === 'forge-beam')).toBe(true);
    expect(resolveAllActorsAtTime(riven, 16.4).riven.anim).toBe('hurt');
    const steady = resolveAllActorsAtTime(riven, 19.85);
    expect(steady.rogue.anim).toBe('reach');
    expect(steady.riven.anim).toBe('kneel');
    expect(steady.rogue.x - steady.riven.x).toBeGreaterThanOrEqual(72);
    expect(steady.rogue.flipX).toBe(true);
    expect(steady.riven.flipX).toBe(false);

    // Shot 5: Rogue speaks warmly to Riven facing each other.
    const ceasefire = resolveAllActorsAtTime(riven, 21.0);
    expect(ceasefire.rogue.anim).toBe('talk');
    expect(ceasefire.rogue.flipX).toBe(true);
    expect(ceasefire.riven.flipX).toBe(false);

    // Shot 6–7: Riven leaps through Forge barrier & celebrates upright.
    const shatter = resolveAllActorsAtTime(riven, 28.05);
    expect(shatter.riven.anim).toBe('reach');
    expect(shatter.riven.x).toBeGreaterThanOrEqual(760);
    expect(getActiveFxEvents(riven.events, 28.1).some((e) => e.event.kind === 'forge-barrier')).toBe(true);
    expect(resolveAllActorsAtTime(riven, 31.5).riven.anim).toBe('celebrate');
  });
});

describe('Character Cinematic Engine — KAIRO (MIDNIGHT CIPHER)', () => {
  it('registers KAIRO with 7 shots, 2 worlds, unbroken Archive Vault handoffs, and canonical cast', () => {
    expect(hasFullCinematic('roster-04')).toBe(true);
    const kairo = getFullCinematic('roster-04')!;
    expect(kairo.shots).toHaveLength(7);
    expect(kairo.worldsUsed).toEqual(['world-02', 'world-04']);
    expect(kairo.actors.map((a) => a.characterId)).toEqual(['roster-04', 'roster-19', 'roster-18']);

    // Unbroken world-02:archive environment & 0px/0zoom camera handoffs across Shots 1–5.
    for (let i = 0; i < 4; i += 1) {
      const a = kairo.shots[i];
      const b = kairo.shots[i + 1];
      expect(a.worldId).toBe('world-02');
      expect(b.worldId).toBe('world-02');
      expect(a.environmentSetId).toBe('archive');
      expect(b.environmentSetId).toBe('archive');
      expect(b.transitionIn).toBe('cut');
      expect(b.fromX).toBe(a.toX);
      expect(b.fromY).toBe(a.toY);
      expect(b.fromZoom).toBe(a.toZoom);
    }

    // Continuous world-04:core handoff Shot 6 -> Shot 7.
    expect(kairo.shots[6].transitionIn).toBe('cut');
    expect(kairo.shots[6].fromX).toBe(kairo.shots[5].toX);
    expect(kairo.shots[6].fromZoom).toBe(kairo.shots[5].toZoom);

    const kinds = new Set(kairo.events.map((e) => e.kind));
    expect(kinds.has('cassette-transfer')).toBe(true);
    expect(kinds.has('tape-wave')).toBe(true);
    expect(kinds.has('shard-feed')).toBe(true);
    expect(kinds.has('convergence-beams')).toBe(true);
  });

  it('resolves every single KAIRO, SABLE, and ECHO beat to verified frames with zero fallbacks', () => {
    const kairo = getFullCinematic('roster-04')!;
    for (const actor of kairo.actors) {
      for (const kf of actor.keyframes) {
        const res = resolvePlayableClip(actor.characterId, kf.anim, true, () => true);
        expect(res.fellBackFrom).toBeUndefined();
      }
    }
    for (const inter of kairo.interactions ?? []) {
      for (const [actorId, clip] of Object.entries(inter.animOverrides ?? {})) {
        const actor = kairo.actors.find((a) => a.actorId === actorId)!;
        expect(resolvePlayableClip(actor.characterId, clip, true, () => true).fellBackFrom).toBeUndefined();
      }
    }
  });

  it('synchronizes cassette handoff, Track Three waveform discovery, and shard feed', () => {
    const kairo = getFullCinematic('roster-04')!;

    // Shot 2: Sable hands off cassette facing Kairo; Kairo receives facing Sable.
    const ho = resolveAllActorsAtTime(kairo, 6.8);
    expect(ho.sable.anim).toBe('handoff');
    expect(ho.kairo.anim).toBe('receive');
    expect(ho.sable.flipX).toBe(false);
    expect(ho.kairo.flipX).toBe(true);
    expect(getActiveFxEvents(kairo.events, 6.9).some((e) => e.event.kind === 'cassette-transfer')).toBe(true);

    // Shot 4: Echo kneels beside Kairo, plays Track Three waveform; Kairo pushes up & gasps.
    const disc = resolveAllActorsAtTime(kairo, 17.9);
    expect(disc.echo.anim).toBe('reach');
    expect(disc.kairo.anim).toBe('kneel');
    expect(disc.echo.x - disc.kairo.x).toBeGreaterThanOrEqual(72);
    expect(getActiveFxEvents(kairo.events, 18.2).some((e) => e.event.kind === 'tape-wave')).toBe(true);

    // Shot 6–7: Shard feed + celebrate.
    expect(getActiveFxEvents(kairo.events, 26.5).some((e) => e.event.kind === 'shard-feed')).toBe(true);
    expect(resolveAllActorsAtTime(kairo, 31.5).kairo.anim).toBe('celebrate');
  });
});

describe('Character Cinematic Engine — AXIOM (GOLDEN HORIZON)', () => {
  it('registers AXIOM with 7 shots, 2 worlds, unbroken Ironwomb handoffs, and canonical cast', () => {
    expect(hasFullCinematic('roster-05')).toBe(true);
    const axiom = getFullCinematic('roster-05')!;
    expect(axiom.shots).toHaveLength(7);
    expect(axiom.worldsUsed).toEqual(['world-02', 'world-04']);
    expect(axiom.actors.map((a) => a.characterId)).toEqual(['roster-05', 'roster-19', 'roster-02']);

    for (let i = 0; i < 4; i += 1) {
      const a = axiom.shots[i];
      const b = axiom.shots[i + 1];
      expect(a.worldId).toBe('world-02');
      expect(b.worldId).toBe('world-02');
      expect(a.environmentSetId).toBe('ironwomb');
      expect(b.environmentSetId).toBe('ironwomb');
      expect(b.transitionIn).toBe('cut');
      expect(b.fromX).toBe(a.toX);
      expect(b.fromY).toBe(a.toY);
      expect(b.fromZoom).toBe(a.toZoom);
    }

    expect(axiom.shots[6].transitionIn).toBe('cut');
    expect(axiom.shots[6].fromX).toBe(axiom.shots[5].toX);
    expect(axiom.shots[6].fromZoom).toBe(axiom.shots[5].toZoom);
  });

  it('resolves every single AXIOM, SABLE, and VEX beat to verified frames with zero fallbacks', () => {
    const axiom = getFullCinematic('roster-05')!;
    for (const actor of axiom.actors) {
      for (const kf of actor.keyframes) {
        expect(resolvePlayableClip(actor.characterId, kf.anim, true, () => true).fellBackFrom).toBeUndefined();
      }
    }
  });

  it('synchronizes refusal gasp, imprint confession, and override key finale', () => {
    const axiom = getFullCinematic('roster-05')!;
    expect(resolveAllActorsAtTime(axiom, 6.6).axiom.anim).toBe('gasp');
    expect(resolveAllActorsAtTime(axiom, 16.0).axiom.anim).toBe('kneel');
    expect(resolveAllActorsAtTime(axiom, 16.0).sable.anim).toBe('handoff');
    expect(resolveAllActorsAtTime(axiom, 16.0).sable.flipX).toBe(true);
    expect(resolveAllActorsAtTime(axiom, 16.0).axiom.flipX).toBe(false);
    expect(getActiveFxEvents(axiom.events, 16.2).some((e) => e.event.kind === 'log-transfer')).toBe(true);
    expect(resolveAllActorsAtTime(axiom, 31.2).axiom.anim).toBe('celebrate');
  });
});

describe('Character Cinematic Engine — GHOST (PALE STATIC)', () => {
  it('registers GHOST with 7 shots, 2 worlds, unbroken Silo Seven handoffs, and canonical cast', () => {
    expect(hasFullCinematic('roster-06')).toBe(true);
    const ghost = getFullCinematic('roster-06')!;
    expect(ghost.shots).toHaveLength(7);
    expect(ghost.worldsUsed).toEqual(['world-02', 'world-04']);
    expect(ghost.actors.map((a) => a.characterId)).toEqual(['roster-06', 'roster-09', 'roster-14']);

    for (let i = 0; i < 4; i += 1) {
      const a = ghost.shots[i];
      const b = ghost.shots[i + 1];
      expect(a.worldId).toBe('world-02');
      expect(b.worldId).toBe('world-02');
      expect(a.environmentSetId).toBe('silo');
      expect(b.environmentSetId).toBe('silo');
      expect(b.transitionIn).toBe('cut');
      expect(b.fromX).toBe(a.toX);
      expect(b.fromY).toBe(a.toY);
      expect(b.fromZoom).toBe(a.toZoom);
    }

    expect(ghost.shots[6].transitionIn).toBe('cut');
    expect(ghost.shots[6].fromX).toBe(ghost.shots[5].toX);
    expect(ghost.shots[6].fromZoom).toBe(ghost.shots[5].toZoom);
    expect(ghost.events.some((e) => e.kind === 'memory-split')).toBe(true);
  });

  it('resolves every single GHOST, PHANTOM, and WRAITH beat to verified frames with zero fallbacks', () => {
    const ghost = getFullCinematic('roster-06')!;
    for (const actor of ghost.actors) {
      for (const kf of actor.keyframes) {
        expect(resolvePlayableClip(actor.characterId, kf.anim, true, () => true).fellBackFrom).toBeUndefined();
      }
    }
  });

  it('synchronizes split-memory debate, Wraith rescue, and truce finale', () => {
    const ghost = getFullCinematic('roster-06')!;
    const debate = resolveAllActorsAtTime(ghost, 6.6);
    expect(debate.phantom.anim).toBe('point');
    expect(debate.phantom.flipX).toBe(true);
    expect(debate.ghost.flipX).toBe(false);
    expect(getActiveFxEvents(ghost.events, 6.6).some((e) => e.event.kind === 'memory-split')).toBe(true);

    const rescue = resolveAllActorsAtTime(ghost, 16.6);
    expect(rescue.wraith.anim).toBe('kneel');
    expect(rescue.ghost.anim).toBe('kneel');
    expect(rescue.wraith.x - rescue.ghost.x).toBeGreaterThanOrEqual(80);
    expect(resolveAllActorsAtTime(ghost, 31.2).ghost.anim).toBe('celebrate');
  });
});

describe('Character Cinematic Engine — ZENITH (APEX TELEMETRY)', () => {
  it('registers ZENITH with 7 shots, 2 worlds, unbroken Ironwomb handoffs, and canonical cast', () => {
    expect(hasFullCinematic('roster-07')).toBe(true);
    const zenith = getFullCinematic('roster-07')!;
    expect(zenith.shots).toHaveLength(7);
    expect(zenith.worldsUsed).toEqual(['world-02', 'world-04']);
    expect(zenith.actors.map((a) => a.characterId)).toEqual(['roster-07', 'roster-17', 'roster-15']);

    for (let i = 0; i < 4; i += 1) {
      const a = zenith.shots[i];
      const b = zenith.shots[i + 1];
      expect(a.worldId).toBe('world-02');
      expect(b.worldId).toBe('world-02');
      expect(a.environmentSetId).toBe('ironwomb');
      expect(b.environmentSetId).toBe('ironwomb');
      expect(b.transitionIn).toBe('cut');
      expect(b.fromX).toBe(a.toX);
      expect(b.fromY).toBe(a.toY);
      expect(b.fromZoom).toBe(a.toZoom);
    }

    expect(zenith.shots[6].transitionIn).toBe('cut');
    expect(zenith.shots[6].fromX).toBe(zenith.shots[5].toX);
    expect(zenith.shots[6].fromZoom).toBe(zenith.shots[5].toZoom);
  });

  it('resolves every single ZENITH, ARIA, and LYRA beat to verified frames with zero fallbacks', () => {
    const zenith = getFullCinematic('roster-07')!;
    for (const actor of zenith.actors) {
      for (const kf of actor.keyframes) {
        expect(resolvePlayableClip(actor.characterId, kf.anim, true, () => true).fellBackFrom).toBeUndefined();
      }
    }
  });

  it('synchronizes Aria catch, Lyra lullaby discovery, and team finale', () => {
    const zenith = getFullCinematic('roster-07')!;
    const catchBeat = resolveAllActorsAtTime(zenith, 6.6);
    expect(catchBeat.zenith.anim).toBe('reach');
    expect(catchBeat.aria.anim).toBe('reach');
    expect(catchBeat.zenith.flipX).toBe(false);
    expect(catchBeat.aria.flipX).toBe(true);

    const disc = resolveAllActorsAtTime(zenith, 16.5);
    expect(disc.lyra.anim).toBe('kneel');
    expect(disc.zenith.anim).toBe('kneel');
    expect(disc.zenith.x - disc.lyra.x).toBeGreaterThanOrEqual(80);
    expect(resolveAllActorsAtTime(zenith, 31.2).zenith.anim).toBe('celebrate');
  });
});

describe('Character Cinematic Engine — VOLT (OVERCHARGE)', () => {
  it('registers VOLT with 7 shots, 2 worlds (Glitchbone + Core), unbroken handoffs, and canonical cast', () => {
    expect(hasFullCinematic('roster-08')).toBe(true);
    const volt = getFullCinematic('roster-08')!;
    expect(volt.shots).toHaveLength(7);
    expect(volt.worldsUsed).toEqual(['world-03', 'world-04']);
    expect(volt.actors.map((a) => a.characterId)).toEqual(['roster-08', 'roster-13', 'roster-18']);

    for (let i = 0; i < 4; i += 1) {
      const a = volt.shots[i];
      const b = volt.shots[i + 1];
      expect(a.worldId).toBe('world-03');
      expect(b.worldId).toBe('world-03');
      expect(a.environmentSetId).toBe('capacitor');
      expect(b.environmentSetId).toBe('capacitor');
      expect(b.transitionIn).toBe('cut');
      expect(b.fromX).toBe(a.toX);
      expect(b.fromY).toBe(a.toY);
      expect(b.fromZoom).toBe(a.toZoom);
    }

    expect(volt.events.some((e) => e.kind === 'capacitor-surge')).toBe(true);
  });

  it('resolves every single VOLT, ROGUE, and ECHO beat to verified frames with zero fallbacks', () => {
    const volt = getFullCinematic('roster-08')!;
    for (const actor of volt.actors) {
      for (const kf of actor.keyframes) {
        expect(resolvePlayableClip(actor.characterId, kf.anim, true, () => true).fellBackFrom).toBeUndefined();
      }
    }
  });

  it('synchronizes capacitor surge, Echo discovery, and bypass relay finale', () => {
    const volt = getFullCinematic('roster-08')!;
    expect(getActiveFxEvents(volt.events, 6.2).some((e) => e.event.kind === 'capacitor-surge')).toBe(true);
    const disc = resolveAllActorsAtTime(volt, 16.6);
    expect(disc.echo.anim).toBe('kneel');
    expect(disc.volt.anim).toBe('kneel');
    expect(disc.echo.x - disc.volt.x).toBeGreaterThanOrEqual(80);
    expect(resolveAllActorsAtTime(volt, 31.2).volt.anim).toBe('celebrate');
  });
});

describe('Character Cinematic Engine — PHANTOM (HOLLOW FREQUENCY)', () => {
  it('registers PHANTOM with 7 shots, 2 worlds, unbroken Mirage/Silo handoffs, and zero fallbacks', () => {
    expect(hasFullCinematic('roster-09')).toBe(true);
    const phantom = getFullCinematic('roster-09')!;
    expect(phantom.shots).toHaveLength(7);
    expect(phantom.worldsUsed).toEqual(['world-02', 'world-04']);
    expect(phantom.actors.map((a) => a.characterId)).toEqual([
      'roster-09',
      'roster-09',
      'roster-06',
      'roster-14',
    ]);
    for (let i = 0; i < 4; i += 1) {
      const a = phantom.shots[i];
      const b = phantom.shots[i + 1];
      expect(a.environmentSetId).toBe('silo');
      expect(b.environmentSetId).toBe('silo');
      expect(b.transitionIn).toBe('cut');
      expect(b.fromX).toBe(a.toX);
      expect(b.fromZoom).toBe(a.toZoom);
    }
    for (const actor of phantom.actors) {
      for (const kf of actor.keyframes) {
        expect(resolvePlayableClip(actor.characterId, kf.anim, true, () => true).fellBackFrom).toBeUndefined();
      }
    }
  });

  it('synchronizes Echo Self offer, Ghost clash, and Wraith truce', () => {
    const phantom = getFullCinematic('roster-09')!;
    const echoBeat = resolveAllActorsAtTime(phantom, 6.2);
    expect(echoBeat['phantom-echo'].alpha).toBeGreaterThan(0.5);
    expect(echoBeat['phantom-echo'].flipX).toBe(false);
    expect(echoBeat.phantom.flipX).toBe(true);
    expect(resolveAllActorsAtTime(phantom, 21.0).ghost.flipX).toBe(false);
    expect(resolveAllActorsAtTime(phantom, 21.0).phantom.flipX).toBe(true);
  });
});

describe('Character Cinematic Engine — ATLAS, NOVA, ASTRA, ROGUE, WRAITH, LYRA, ECHO, SABLE, KIRA', () => {
  it.each([
    ['roster-10', ['roster-10', 'roster-17', 'roster-12'], 'ironwomb'],
    ['roster-11', ['roster-11', 'roster-01', 'builtin-nova'], 'capacitor'],
    ['roster-12', ['roster-12', 'roster-10', 'roster-20'], 'capacitor'],
    ['roster-13', ['roster-13', 'roster-03', 'roster-08'], 'furnace'],
    ['roster-14', ['roster-14', 'roster-18', 'roster-06'], 'capacitor'],
    ['roster-15', ['roster-15', 'roster-07', 'roster-20'], 'archive'],
    ['roster-16', ['roster-16', 'roster-17', 'roster-02'], 'foundry'],
    ['roster-17', ['roster-17', 'roster-10', 'roster-16'], 'ironwomb'],
    ['roster-18', ['roster-18', 'roster-18', 'roster-14', 'roster-04'], 'capacitor'],
    ['roster-19', ['roster-19', 'roster-04', 'roster-05'], 'ironwomb'],
    ['roster-20', ['roster-20', 'roster-15', 'roster-12', 'roster-01'], 'tower'],
    ['builtin-kai', ['builtin-kai', 'roster-05', 'builtin-nova'], 'ironwomb'],
    ['builtin-nova', ['builtin-nova', 'roster-11', 'builtin-kai'], 'tower'],
  ])('validates %s has 7 continuous shots and zero fallbacks', (id, expectedCast, envSet) => {
    expect(hasFullCinematic(id)).toBe(true);
    const def = getFullCinematic(id)!;
    expect(def.shots).toHaveLength(7);
    expect(def.actors.map((a) => a.characterId)).toEqual(expectedCast);
    for (let i = 0; i < 4; i += 1) {
      expect(def.shots[i].environmentSetId).toBe(envSet);
      expect(def.shots[i + 1].environmentSetId).toBe(envSet);
      expect(def.shots[i + 1].transitionIn).toBe('cut');
      expect(def.shots[i + 1].fromX).toBe(def.shots[i].toX);
    }
    for (const actor of def.actors) {
      for (const kf of actor.keyframes) {
        expect(resolvePlayableClip(actor.characterId, kf.anim, true, () => true).fellBackFrom).toBeUndefined();
      }
    }
  });

  it('verifies ATLAS (roster-10) Stage 4 bespoke upgrade: 7/9 clips, drop physics, and custom FX', () => {
    expect(hasCineClip('roster-10', 'handoff')).toBe(true);
    expect(hasCineClip('roster-10', 'shield')).toBe(true);
    expect(hasCineClip('roster-10', 'gasp')).toBe(true);
    expect(hasCineClip('roster-10', 'receive')).toBe(false); // unused pose not faked
    expect(hasCineClip('roster-10', 'celebrate')).toBe(false); // unused pose not faked

    const atlasDef = getFullCinematic('roster-10')!;
    const fxKinds = atlasDef.events.map((e) => e.kind);
    expect(fxKinds).toContain('cryo-alarm');
    expect(fxKinds).toContain('low-grav-trail');
    expect(fxKinds).toContain('triage-tear');

    // Direct timestamp seeking: Atlas actually drops from the low-grav shaft onto y=538.
    const dropTop = resolveAllActorsAtTime(atlasDef, 10.1);
    const landed = resolveAllActorsAtTime(atlasDef, 11.4);
    expect(dropTop.atlas.y).toBeLessThan(360);
    expect(dropTop.atlas.anim).toBe('fall');
    expect(landed.atlas.y).toBe(538);
    expect(landed.atlas.anim).toBe('shield');

    // Facing checks during key interactions (Atlas <-> Aria face each other cleanly).
    const debate = resolveAllActorsAtTime(atlasDef, 21.0);
    expect(debate.atlas.flipX).toBe(false); // Atlas (568) faces right toward Aria (736)
    expect(debate.aria.flipX).toBe(true);   // Aria (736) faces left toward Atlas (568)
    // Zero-Pulse triage tear beat uses verified handoff clip.
    const tearStart = resolveAllActorsAtTime(atlasDef, 25.2);
    expect(tearStart.atlas.anim).toBe('handoff');
  });

  it('verifies KIRA (roster-20) Stage 4 bespoke upgrade: ASTRA cameo, 9/9 choreography, and custom FX', () => {
    const kiraDef = getFullCinematic('roster-20')!;
    const fxKinds = kiraDef.events.map((e) => e.kind);
    expect(fxKinds).toContain('rose-sunlight');
    expect(fxKinds).toContain('lullaby-rings');
    expect(fxKinds).toContain('gravity-slam');
    expect(fxKinds).toContain('starfield-photo');

    // ASTRA matches her starfield photo to Kira (facing each other cleanly, Kira receives!).
    const photoBeat = resolveAllActorsAtTime(kiraDef, 17.4);
    expect(photoBeat.kira.anim).toBe('receive');
    expect(photoBeat.kira.flipX).toBe(false); // Kira (568) faces right toward Astra (732)
    expect(photoBeat.astra.flipX).toBe(true); // Astra (732) faces left toward Kira (568)

    // NYX arrives in Shot 5 and faces Kira cleanly.
    const griefBeat = resolveAllActorsAtTime(kiraDef, 21.5);
    expect(griefBeat.nyx.flipX).toBe(false); // Nyx (446) faces right toward Kira (568)
    expect(griefBeat.kira.flipX).toBe(true); // Kira (568) faces left toward Nyx (446)

    // Shot 6 Core empathy handoff uses verified handoff clip.
    expect(resolveAllActorsAtTime(kiraDef, 25.2).kira.anim).toBe('handoff');
  });

  it('verifies NOVA (roster-11) Stage 4 bespoke upgrade: 7/9 clips, NOVA-X cameo, and Veil Lab FX', () => {
    const novaDef = getFullCinematic('roster-11')!;
    const fxKinds = novaDef.events.map((e) => e.kind);
    expect(fxKinds).toContain('phase-barrier');
    expect(fxKinds).toContain('memory-orb-slip');

    // Shot 2: Nova slips memory orb across the barrier to Nyx (handoff <-> receive).
    const slipBeat = resolveAllActorsAtTime(novaDef, 6.0);
    expect(slipBeat.nova.anim).toBe('handoff');
    expect(slipBeat.nyx.anim).toBe('receive');
    expect(slipBeat.nova.flipX).toBe(false);
    expect(slipBeat.nyx.flipX).toBe(true);

    // Shot 5: canonical NOVA-X speaker faces Nova cleanly.
    const novaxBeat = resolveAllActorsAtTime(novaDef, 21.5);
    expect(novaxBeat['nova-x'].flipX).toBe(true);
    expect(novaxBeat.nova.flipX).toBe(false);
  });
});
