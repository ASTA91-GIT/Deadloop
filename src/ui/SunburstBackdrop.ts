import Phaser from 'phaser';
import { DISPLAY, PALETTE } from '../core/Constants';

/**
 * Shared warm twilight-to-apricot atmospheric sky with golden sun disc,
 * diagonal light shafts, and layered industrial skyline silhouettes.
 */
export function drawSunburstBackdrop(
  scene: Phaser.Scene,
  options: { showSkyline?: boolean; sunX?: number; sunY?: number; sunRadius?: number } = {},
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.setDepth(-10);

  const W = DISPLAY.WIDTH;
  const H = DISPLAY.HEIGHT;
  const showSkyline = options.showSkyline ?? true;
  const sunX = options.sunX ?? W * 0.72;
  const sunY = options.sunY ?? H * 0.56;
  const sunRadius = options.sunRadius ?? 116;

  // Multi-stop vertical twilight sky gradient (royal plum -> berry -> coral -> apricot).
  const stops = [
    { t: 0.0, col: Phaser.Display.Color.ValueToColor(0x1f163b) },
    { t: 0.34, col: Phaser.Display.Color.ValueToColor(0x46265c) },
    { t: 0.64, col: Phaser.Display.Color.ValueToColor(0xa6445f) },
    { t: 0.85, col: Phaser.Display.Color.ValueToColor(0xee8561) },
    { t: 1.0, col: Phaser.Display.Color.ValueToColor(0xffc971) },
  ];

  const bands = 36;
  const bandH = Math.ceil(H / bands) + 1;
  for (let i = 0; i < bands; i += 1) {
    const t = i / (bands - 1);
    let a = stops[0];
    let b = stops[stops.length - 1];
    for (let s = 0; s < stops.length - 1; s += 1) {
      if (t >= stops[s].t && t <= stops[s + 1].t) {
        a = stops[s];
        b = stops[s + 1];
        break;
      }
    }
    const localT = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
    const rgb = Phaser.Display.Color.Interpolate.ColorWithColor(a.col, b.col, 100, localT * 100);
    const hex = Phaser.Display.Color.GetColor(rgb.r, rgb.g, rgb.b);
    g.fillStyle(hex, 1);
    g.fillRect(0, Math.floor((i * H) / bands), W, bandH);
  }

  // Soft diagonal atmospheric sun rays.
  g.fillStyle(PALETTE.skySunHex, 0.045);
  for (let r = 0; r < 4; r += 1) {
    const offsetX = -260 + r * 210;
    g.beginPath();
    g.moveTo(sunX + offsetX, 0);
    g.lineTo(sunX + offsetX + 95, 0);
    g.lineTo(sunX + offsetX - 180, H);
    g.lineTo(sunX + offsetX - 275, H);
    g.closePath();
    g.fillPath();
  }

  // Stylized graphic sun disc with retro horizontal slice bands.
  g.fillStyle(PALETTE.skySunHex, 0.14);
  g.fillCircle(sunX, sunY, sunRadius * 1.48);
  g.fillStyle(PALETTE.skySunHex, 0.24);
  g.fillCircle(sunX, sunY, sunRadius * 1.2);
  g.fillStyle(0xffe19c, 0.92);
  g.fillCircle(sunX, sunY, sunRadius);
  g.fillStyle(0xffa76b, 0.65);
  g.fillRect(sunX - sunRadius, sunY + sunRadius * 0.2, sunRadius * 2, 10);
  g.fillRect(sunX - sunRadius, sunY + sunRadius * 0.42, sunRadius * 2, 14);
  g.fillRect(sunX - sunRadius, sunY + sunRadius * 0.66, sunRadius * 2, 18);

  // Subtle starlight speckles in the upper plum sky.
  g.fillStyle(0xfff6e9, 0.55);
  for (let i = 0; i < 28; i += 1) {
    const sx = ((i * 197) % (W - 40)) + 20;
    const sy = ((i * 89) % 210) + 18;
    const sz = i % 4 === 0 ? 3 : 2;
    g.fillRect(sx, sy, sz, sz);
  }

  if (!showSkyline) return g;

  // Far atmospheric factory & tower silhouette (dusty berry haze).
  g.fillStyle(0x5d2e5c, 0.62);
  const farBuildings = [
    [0, 420, 120, 300],
    [100, 360, 80, 360],
    [180, 450, 140, 270],
    [320, 340, 64, 380],
    [384, 410, 110, 310],
    [510, 460, 140, 260],
    [660, 380, 90, 340],
    [760, 440, 150, 280],
    [930, 310, 72, 410],
    [1010, 390, 130, 330],
    [1140, 430, 140, 290],
  ];
  for (const [bx, by, bw, bh] of farBuildings) {
    g.fillRect(bx, by, bw, bh);
  }

  // Midground industrial cranes & trusses (rich violet-slate).
  g.fillStyle(0x3a234d, 0.78);
  const midBuildings = [
    [40, 490, 170, 230],
    [250, 470, 110, 250],
    [430, 500, 210, 220],
    [680, 480, 130, 240],
    [870, 460, 180, 260],
    [1090, 485, 160, 235],
  ];
  for (const [bx, by, bw, bh] of midBuildings) {
    g.fillRect(bx, by, bw, bh);
  }

  // Crane booms silhouette for unmistakable industrial story.
  g.lineStyle(4, 0x3a234d, 0.85);
  g.beginPath();
  g.moveTo(295, 470);
  g.lineTo(295, 310);
  g.lineTo(430, 275);
  g.moveTo(295, 310);
  g.lineTo(235, 328);
  g.moveTo(960, 460);
  g.lineTo(960, 270);
  g.lineTo(800, 248);
  g.strokePath();

  // Warm sunset window lights scattered across midground blocks.
  g.fillStyle(0xffd166, 0.35);
  for (let i = 0; i < 16; i += 1) {
    const wx = 70 + ((i * 173) % 1120);
    const wy = 500 + ((i * 41) % 86);
    g.fillRect(wx, wy, 10, 6);
  }

  return g;
}
