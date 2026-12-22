import Phaser from 'phaser';
import {
  ConduitLink,
  ConveyorBeltDef,
  MechanismState,
  MovingPlatformDef,
  PhaseBarrier,
  RotatingHazardDef,
  TimedHazardDef,
} from '../entities/Mechanisms';
import { LevelDefinition } from '../levels/LevelTypes';

/**
 * Renders world-specific functional obstacles in each world's exact visual identity
 * without mixing decorative background elements into gameplay geometry.
 *
 *   ASHFALL    — Cracked concrete, rebar, rusted fans, electric arcs, dust/debris
 *   IRONWOMB   — Hydraulic pistons, steel gears, steam vents, conveyor belts, cold teal lights
 *   GLITCHBONE — Crystalline purple fractures, glitching phase decks, floating shards
 *   ZERO-PULSE — Obsidian metal, solar-gold energy rings, crimson gates & conduits
 */
export function renderLevelObstacles(
  g: Phaser.GameObjects.Graphics,
  level: LevelDefinition,
  state: MechanismState,
  canCrossPhaseBarrier: boolean,
  skipRotatingIds?: ReadonlySet<string>,
  telegraphsOnly = false,
): void {
  const t = state.elapsedSec;

  // 1. Energy conduits (pure visual wiring showing switch -> door links).
  if (level.conduits && level.conduits.length > 0) {
    renderConduits(g, level.conduits, state, t);
  }

  // When sprite pool handles all obstacles, draw ONLY fairness telegraphs (conduits + drop danger lanes).
  if (telegraphsOnly) {
    for (let i = 0; i < state.fallingHazards.length; i += 1) {
      const fh = state.fallingHazards[i];
      if (fh.phase !== 'warning') continue;
      const def = fh.def;
      g.fillStyle(0xff6b4a, 0.14);
      g.fillRect(def.x, def.y + def.height, def.width, Math.max(0, def.stopY - def.y));
      g.lineStyle(1.5, 0xffd166, 0.8);
      g.strokeRect(def.x, def.y + def.height, def.width, Math.max(0, def.stopY - def.y));
    }
    return;
  }

  // 2. Conveyor belts (IRONWOMB industrial rollers).
  if (level.conveyors && level.conveyors.length > 0) {
    renderConveyors(g, level.conveyors, t);
  }

  // 3. Moving platforms (variant-matched styling).
  for (let i = 0; i < state.movingPlatforms.length; i += 1) {
    const mp = state.movingPlatforms[i];
    renderMovingPlatform(g, mp.def, mp.x, mp.y, level.worldId, t);
  }

  // 4. State-switching platforms (crumbling, unstable-bridge, unstable-phase, temporary, disappearing).
  for (let i = 0; i < state.statePlatforms.length; i += 1) {
    const sp = state.statePlatforms[i];
    const def = sp.def;
    const shakeX = sp.phase === 'warning' ? Math.sin(t * 58) * 3 : 0;
    const shakeY = sp.phase === 'warning' && (def.kind === 'crumbling' || def.kind === 'unstable-bridge')
      ? Math.cos(t * 46) * 1.5
      : 0;
    const px = def.x + shakeX;
    const py = def.y + shakeY;

    if (sp.phase === 'gone') {
      // Clear ghost silhouette so player knows exactly where it returns.
      const ghostColor =
        def.kind === 'unstable-phase' || def.kind === 'temporary'
          ? 0xc77dff
          : def.kind === 'disappearing'
            ? 0xffd166
            : 0xffb4a2;
      g.lineStyle(1, ghostColor, 0.28);
      g.strokeRect(def.x, def.y, def.width, def.height);
      continue;
    }

    if (def.kind === 'crumbling' || def.kind === 'unstable-bridge') {
      // Cracked concrete slab with exposed rusted rebar underside.
      g.fillStyle(sp.phase === 'warning' ? 0x9b5d4e : 0x5d4c49, 1);
      g.fillRect(px, py, def.width, def.height);
      g.fillStyle(0xffd6ba, sp.phase === 'warning' ? 0.95 : 0.8);
      g.fillRect(px, py, def.width, 4);
      // Exposed rebar rods.
      g.fillStyle(0xb56576, 0.95);
      for (let rx = px + 8; rx < px + def.width - 8; rx += 16) {
        g.fillRect(rx, py + def.height - 2, 2, 6);
      }
      // Crack lines.
      g.lineStyle(1.2, 0x1a1423, 0.9);
      g.beginPath();
      g.moveTo(px + def.width * 0.35, py);
      g.lineTo(px + def.width * 0.42, py + def.height * 0.6);
      g.lineTo(px + def.width * 0.5, py + def.height);
      g.strokePath();
      g.strokeRect(px, py, def.width, def.height);
    } else if (def.kind === 'unstable-phase' || def.kind === 'temporary') {
      // Translucent crystalline purple platform with glitch flicker on warning.
      const blink = sp.phase === 'warning' ? (Math.floor(t * 18) % 2 === 0 ? 0.32 : 0.85) : 0.82;
      g.fillStyle(def.kind === 'temporary' ? 0x5a189a : 0x7b2cbf, blink);
      g.fillRect(px, py, def.width, def.height);
      g.fillStyle(0xe0aaff, blink);
      g.fillRect(px + 2, py, def.width - 4, 3);
      g.lineStyle(1.5, 0xf3d5ff, sp.phase === 'warning' ? 1 : 0.75);
      g.strokeRect(px, py, def.width, def.height);
    } else {
      // ZERO-PULSE disappearing obsidian/gold deck.
      const blink = sp.phase === 'warning' ? (Math.floor(t * 16) % 2 === 0 ? 0.28 : 0.9) : 0.96;
      g.fillStyle(0x16141d, blink);
      g.fillRect(px, py, def.width, def.height);
      g.fillStyle(sp.phase === 'warning' ? 0xff4d6d : 0xffd166, blink);
      g.fillRect(px, py, def.width, 3);
      g.fillRect(px, py + def.height - 2, def.width, 2);
      g.lineStyle(1.2, 0xffd166, blink);
      g.strokeRect(px, py, def.width, def.height);
    }
  }

  // 5. Phase barriers (supports alternating active/inactive timelines).
  for (let i = 0; i < level.phaseBarriers.length; i += 1) {
    renderPhaseBarrier(g, level.phaseBarriers[i], state.phaseBarriersActive[level.phaseBarriers[i].id] !== false, canCrossPhaseBarrier, t);
  }

  // 6. Timed hazards (electrical arcs, steam vents, cutting beams, timeline fractures, energy gates, energy columns).
  if (level.timedHazards) {
    for (let i = 0; i < level.timedHazards.length; i += 1) {
      const th = level.timedHazards[i];
      renderTimedHazard(g, th, state.timedHazardPhases[th.id] ?? 'idle', t);
    }
  }

  // 7. Moving hazards (hydraulic pistons, swinging structural beams).
  for (let i = 0; i < state.movingHazards.length; i += 1) {
    const mh = state.movingHazards[i];
    const def = mh.def;
    if (def.kind === 'piston') {
      // Piston guide shaft from top/origin down to head.
      const shaftX = mh.x + def.width * 0.3;
      const shaftW = def.width * 0.4;
      const topY = Math.min(def.y, mh.y);
      g.fillStyle(0x415a77, 1);
      g.fillRect(shaftX, Math.max(48, topY - 40), shaftW, mh.y - Math.max(48, topY - 40) + 4);
      // Crushing piston head with industrial hazard stripes.
      g.fillStyle(0x22333b, 1);
      g.fillRect(mh.x, mh.y, def.width, def.height);
      g.fillStyle(0xff9f1c, 1);
      for (let sx = mh.x + 2; sx < mh.x + def.width - 8; sx += 14) {
        g.fillRect(sx, mh.y + def.height - 8, 8, 6);
      }
      g.fillStyle(0x9bf6ff, 0.9);
      g.fillRect(mh.x + 4, mh.y + 4, 6, 4);
      g.lineStyle(2, 0x0d1b2a, 1);
      g.strokeRect(mh.x, mh.y, def.width, def.height);
    } else {
      // ASHFALL collapsed swinging steel beam with cable hangers.
      g.lineStyle(2, 0x8d6e63, 0.85);
      g.beginPath();
      g.moveTo(mh.x + 10, 48);
      g.lineTo(mh.x + 10, mh.y);
      g.moveTo(mh.x + def.width - 10, 48);
      g.lineTo(mh.x + def.width - 10, mh.y);
      g.strokePath();

      g.fillStyle(0x6c4c47, 1);
      g.fillRect(mh.x, mh.y, def.width, def.height);
      g.fillStyle(0xff6b4a, 0.95);
      g.fillRect(mh.x, mh.y + def.height - 5, def.width, 5);
      g.fillStyle(0xffd6ba, 0.65);
      g.fillRect(mh.x + 2, mh.y + 2, def.width - 4, 3);
      g.lineStyle(2, 0x160f24, 1);
      g.strokeRect(mh.x, mh.y, def.width, def.height);
    }
  }

  // 8. Falling concrete slabs & debris (ASHFALL).
  for (let i = 0; i < state.fallingHazards.length; i += 1) {
    const fh = state.fallingHazards[i];
    const def = fh.def;
    const shake = fh.phase === 'warning' ? Math.sin(t * 62) * 3.5 : 0;
    const fx = fh.x + shake;
    const fy = fh.y;

    if (fh.phase === 'warning') {
      // Vertical danger drop lane telegraph.
      g.fillStyle(0xff6b4a, 0.14);
      g.fillRect(def.x, def.y + def.height, def.width, Math.max(0, def.stopY - def.y));
      g.lineStyle(1.5, 0xffd166, 0.8);
      g.strokeRect(def.x, def.y + def.height, def.width, Math.max(0, def.stopY - def.y));
    }

    const bodyCol = def.kind === 'falling-slab' ? 0x5c4f4d : 0x775a4f;
    g.fillStyle(bodyCol, fh.phase === 'impacted' ? 0.68 : 1);
    g.fillRect(fx, fy, def.width, def.height);
    g.fillStyle(0xff6b4a, fh.phase === 'warning' ? 1 : 0.8);
    g.fillRect(fx, fy + def.height - 4, def.width, 4);
    // Exposed rebar spikes along top/bottom.
    g.fillStyle(0x9d8189, 1);
    g.fillRect(fx + 6, fy - 5, 2, 5);
    g.fillRect(fx + def.width - 8, fy - 5, 2, 5);
    g.lineStyle(1.8, 0x160f24, 1);
    g.strokeRect(fx, fy, def.width, def.height);
  }

  // 9. Rotating hazards (vent fans, industrial gears, solar energy rings, geometric blades).
  if (level.rotatingHazards) {
    for (let i = 0; i < level.rotatingHazards.length; i += 1) {
      const haz = level.rotatingHazards[i];
      if (skipRotatingIds?.has(haz.id)) continue;
      renderRotatingHazard(g, haz, t);
    }
  }
}

function renderConduits(
  g: Phaser.GameObjects.Graphics,
  conduits: readonly ConduitLink[],
  state: MechanismState,
  t: number,
): void {
  for (let i = 0; i < conduits.length; i += 1) {
    const c = conduits[i];
    const active = Boolean(state.switchesPressed[c.switchId]);
    const pulse = 0.55 + Math.sin(t * 7) * 0.25;
    g.lineStyle(active ? 3.5 : 2, active ? 0x38d9a9 : 0xffd166, active ? pulse : 0.3);
    g.beginPath();
    g.moveTo(c.fromX, c.fromY);
    g.lineTo(c.fromX, c.toY);
    g.lineTo(c.toX, c.toY);
    g.strokePath();
  }
}

function renderConveyors(
  g: Phaser.GameObjects.Graphics,
  conveyors: readonly ConveyorBeltDef[],
  t: number,
): void {
  for (let i = 0; i < conveyors.length; i += 1) {
    const cb = conveyors[i];
    const dir = cb.speedPxPerSec >= 0 ? 1 : -1;
    const offset = ((t * cb.speedPxPerSec) % 24 + 24) % 24;

    g.fillStyle(0x1b263b, 1);
    g.fillRect(cb.x, cb.y, cb.width, cb.height);
    g.fillStyle(0x415a77, 1);
    g.fillRect(cb.x, cb.y, cb.width, 4);

    // Animated directional tread marks.
    g.fillStyle(0xffbe0b, 0.92);
    for (let x = cb.x + offset; x < cb.x + cb.width - 8; x += 24) {
      g.beginPath();
      g.moveTo(x, cb.y + 4);
      g.lineTo(x + dir * 7, cb.y + cb.height * 0.5);
      g.lineTo(x, cb.y + cb.height - 3);
      g.closePath();
      g.fillPath();
    }

    // End roller wheels.
    g.fillStyle(0x2ec4b6, 1);
    g.fillCircle(cb.x + 6, cb.y + cb.height * 0.5, 5);
    g.fillCircle(cb.x + cb.width - 6, cb.y + cb.height * 0.5, 5);
    g.lineStyle(1.8, 0x0d1b2a, 1);
    g.strokeRect(cb.x, cb.y, cb.width, cb.height);
  }
}

function renderMovingPlatform(
  g: Phaser.GameObjects.Graphics,
  def: MovingPlatformDef,
  x: number,
  y: number,
  worldId: string,
  t: number,
): void {
  const variant =
    def.variant ??
    (worldId === 'world-02'
      ? 'hydraulic'
      : worldId === 'world-03'
        ? 'fragment'
        : worldId === 'world-04'
          ? 'precision'
          : 'girder');

  if (variant === 'hydraulic') {
    g.fillStyle(0x203a43, 1);
    g.fillRect(x, y, def.width, def.height);
    g.fillStyle(0x2ec4b6, 1);
    g.fillRect(x + 2, y, def.width - 4, 3);
    g.fillStyle(0xff9f1c, 0.95);
    g.fillRect(x + 2, y + def.height - 4, 10, 3);
    g.fillRect(x + def.width - 12, y + def.height - 4, 10, 3);
  } else if (variant === 'fragment') {
    g.fillStyle(0x3c096c, 0.94);
    g.fillRect(x, y, def.width, def.height);
    g.fillStyle(0xe0aaff, 0.9);
    g.fillRect(x + 3, y, def.width - 6, 3);
  } else if (variant === 'precision') {
    g.fillStyle(0x14121d, 1);
    g.fillRect(x, y, def.width, def.height);
    g.fillStyle(0xffd166, 0.75 + Math.sin(t * 6) * 0.2);
    g.fillRect(x, y, def.width, 3);
  } else {
    g.fillStyle(0x4a3f42, 1);
    g.fillRect(x, y, def.width, def.height);
    g.fillStyle(0xff6b4a, 0.95);
    g.fillRect(x, y, def.width, 3);
  }
  g.lineStyle(1.6, 0x120d1c, 0.95);
  g.strokeRect(x, y, def.width, def.height);
}

function renderPhaseBarrier(
  g: Phaser.GameObjects.Graphics,
  pb: PhaseBarrier,
  active: boolean,
  phasing: boolean,
  t: number,
): void {
  if (!active) {
    g.lineStyle(1, 0xc77dff, 0.24);
    g.strokeRect(pb.x, pb.y, pb.width, pb.height);
    return;
  }
  const shimmer = 0.06 * Math.sin(t * 14);
  g.fillStyle(0xc77dff, (phasing ? 0.14 : 0.42) + shimmer);
  g.fillRect(pb.x, pb.y, pb.width, pb.height);
  g.fillStyle(0xff2e97, phasing ? 0.12 : 0.26);
  g.fillRect(pb.x + pb.width * 0.3, pb.y, pb.width * 0.4, pb.height);
  g.lineStyle(2, phasing ? 0x9bf6ff : 0xf3d5ff, 0.85);
  g.strokeRect(pb.x, pb.y, pb.width, pb.height);
}

function renderTimedHazard(
  g: Phaser.GameObjects.Graphics,
  th: TimedHazardDef,
  phase: 'idle' | 'warning' | 'active',
  t: number,
): void {
  const isVertical = th.height >= th.width;

  if (th.kind === 'electrical-arc') {
    if (phase === 'idle') {
      g.fillStyle(0x4cc9f0, 0.12);
      g.fillRect(th.x + th.width * 0.35, th.y, Math.max(2, th.width * 0.3), th.height);
      return;
    }
    if (phase === 'warning') {
      const flicker = Math.floor(t * 24) % 2 === 0;
      g.lineStyle(1.5, 0xffd166, flicker ? 0.9 : 0.35);
      g.strokeRect(th.x, th.y, th.width, th.height);
      return;
    }
    // Jagged live electric arc!
    g.fillStyle(0x4cc9f0, 0.28);
    g.fillRect(th.x, th.y, th.width, th.height);
    g.lineStyle(2.5, 0xe0fbfc, 1);
    g.beginPath();
    const steps = 6;
    for (let i = 0; i <= steps; i += 1) {
      const r = i / steps;
      const zig = Math.sin(t * 50 + i * 2.1) * (isVertical ? th.width * 0.42 : th.height * 0.42);
      const px = isVertical ? th.x + th.width * 0.5 + zig : th.x + th.width * r;
      const py = isVertical ? th.y + th.height * r : th.y + th.height * 0.5 + zig;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.strokePath();
    return;
  }

  if (th.kind === 'steam-vent') {
    // Base vent nozzle.
    g.fillStyle(0x2f3e46, 1);
    g.fillRect(th.x - 4, th.y + th.height - 10, th.width + 8, 10);
    if (phase === 'idle') return;
    if (phase === 'warning') {
      g.fillStyle(0xffe4b8, 0.25 + Math.sin(t * 28) * 0.12);
      g.fillRect(th.x, th.y + th.height - 28, th.width, 20);
      return;
    }
    // Pressurized teal-white steam plume.
    g.fillStyle(0xcaf0f8, 0.72);
    g.fillRect(th.x + 2, th.y, th.width - 4, th.height - 8);
    g.fillStyle(0xffffff, 0.45);
    for (let i = 0; i < 4; i += 1) {
      const puffY = th.y + th.height - 14 - ((t * 180 + i * 32) % Math.max(20, th.height - 12));
      g.fillCircle(th.x + th.width * 0.5 + Math.sin(t * 12 + i) * 4, puffY, th.width * 0.36);
    }
    return;
  }

  if (th.kind === 'timeline-fracture') {
    if (phase === 'idle') {
      g.lineStyle(1, 0xc77dff, 0.2);
      g.strokeRect(th.x, th.y, th.width, th.height);
      return;
    }
    if (phase === 'warning') {
      const pulse = 0.25 + Math.sin(t * 26) * 0.18;
      g.fillStyle(0xc77dff, pulse);
      g.fillRect(th.x, th.y, th.width, th.height);
      g.lineStyle(1.5, 0xf3d5ff, 0.85);
      g.strokeRect(th.x, th.y, th.width, th.height);
      return;
    }
    g.fillStyle(0x9d4edd, 0.85);
    g.fillRect(th.x, th.y, th.width, th.height);
    g.fillStyle(0xf8edff, 0.9);
    g.fillRect(th.x + th.width * 0.32, th.y, th.width * 0.36, th.height);
    return;
  }

  // Shared precision beam rendering: cutting-beam (IRONWOMB), energy-gate & energy-column (ZERO-PULSE).
  const isGold = th.kind === 'energy-column';
  const mainCol = isGold ? 0xffd166 : th.kind === 'cutting-beam' ? 0xff9f1c : 0xff4d6d;
  if (phase === 'idle') {
    g.fillStyle(mainCol, 0.1);
    g.fillRect(th.x, th.y, th.width, th.height);
    return;
  }
  if (phase === 'warning') {
    const flash = Math.floor(t * 20) % 2 === 0 ? 0.65 : 0.22;
    g.fillStyle(0xffd166, flash * 0.45);
    g.fillRect(th.x, th.y, th.width, th.height);
    g.lineStyle(1.5, 0xfff3b0, flash);
    g.strokeRect(th.x, th.y, th.width, th.height);
    return;
  }
  g.fillStyle(mainCol, 0.92);
  g.fillRect(th.x, th.y, th.width, th.height);
  g.fillStyle(0xffffff, 0.82);
  if (isVertical) {
    g.fillRect(th.x + th.width * 0.32, th.y, th.width * 0.36, th.height);
  } else {
    g.fillRect(th.x, th.y + th.height * 0.32, th.width, th.height * 0.36);
  }
}

function renderRotatingHazard(
  g: Phaser.GameObjects.Graphics,
  haz: RotatingHazardDef,
  t: number,
): void {
  const angle = t * haz.angularSpeedRad + (haz.phaseOffsetRad ?? 0);

  if (haz.kind === 'industrial-gear') {
    const teeth = Math.max(8, haz.bladeCount * 2);
    g.fillStyle(0x415a77, 1);
    g.fillCircle(haz.cx, haz.cy, haz.radius * 0.82);
    g.fillStyle(0xff6b4a, 0.92);
    for (let i = 0; i < teeth; i += 1) {
      const a = angle + (i * Math.PI * 2) / teeth;
      const tx = haz.cx + Math.cos(a) * haz.radius * 0.92;
      const ty = haz.cy + Math.sin(a) * haz.radius * 0.92;
      g.fillCircle(tx, ty, 5.5);
    }
    g.lineStyle(2, 0x0d1b2a, 1);
    g.strokeCircle(haz.cx, haz.cy, haz.radius * 0.82);
    g.fillStyle(0xffbe0b, 1);
    g.fillCircle(haz.cx, haz.cy, 8);
    return;
  }

  if (haz.kind === 'energy-ring') {
    const thick = haz.ringThickness ?? 8;
    // Two glowing solar-gold orbital arcs with clear safe entry/exit gaps.
    g.lineStyle(thick, 0xffd166, 0.92);
    g.beginPath();
    g.arc(haz.cx, haz.cy, haz.radius, angle + 0.55, angle + Math.PI - 0.55);
    g.strokePath();
    g.beginPath();
    g.arc(haz.cx, haz.cy, haz.radius, angle + Math.PI + 0.55, angle + Math.PI * 2 - 0.55);
    g.strokePath();
    // Bright crimson outer warning rim.
    g.lineStyle(2, 0xff4d6d, 0.85);
    g.beginPath();
    g.arc(haz.cx, haz.cy, haz.radius + thick * 0.5, angle + 0.55, angle + Math.PI - 0.55);
    g.strokePath();
    g.beginPath();
    g.arc(haz.cx, haz.cy, haz.radius + thick * 0.5, angle + Math.PI + 0.55, angle + Math.PI * 2 - 0.55);
    g.strokePath();
    // Solar center core (decorative glow only).
    g.fillStyle(0xfff3b0, 0.35);
    g.fillCircle(haz.cx, haz.cy, 10);
    return;
  }

  // Blade hazards: `vent-fan` (ASHFALL rusted steel) & `geometric-blade` (ZERO-PULSE obsidian-gold).
  const isEnergy = haz.kind === 'geometric-blade';
  const bladeCol = isEnergy ? 0xff4d6d : 0x8d5b4c;
  const edgeCol = isEnergy ? 0xffd166 : 0xff6b4a;
  const blades = Math.max(2, haz.bladeCount);

  for (let i = 0; i < blades; i += 1) {
    const a = angle + (i * Math.PI * 2) / blades;
    const x2 = haz.cx + Math.cos(a) * haz.radius;
    const y2 = haz.cy + Math.sin(a) * haz.radius;
    g.lineStyle(9, bladeCol, 1);
    g.beginPath();
    g.moveTo(haz.cx, haz.cy);
    g.lineTo(x2, y2);
    g.strokePath();

    g.lineStyle(2.5, edgeCol, 0.95);
    g.beginPath();
    g.moveTo(haz.cx, haz.cy);
    g.lineTo(x2, y2);
    g.strokePath();
  }
  g.fillStyle(isEnergy ? 0x16141d : 0x2b2224, 1);
  g.fillCircle(haz.cx, haz.cy, 9);
  g.lineStyle(2, edgeCol, 1);
  g.strokeCircle(haz.cx, haz.cy, 9);
}
