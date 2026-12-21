import Phaser from 'phaser';
import { DISPLAY } from '../core/Constants';
import { WorldTheme } from '../levels/WorldCatalog';

/** Generous bleed padding so sky and silhouettes fill ultrawide and tall viewports cleanly. */
export const BACKDROP_PAD_X = 1200;
export const BACKDROP_PAD_Y = 700;

export const DEFAULT_SUNBURST_THEME: WorldTheme = {
  skyTop: 0x1f163b,
  skyMid: 0x46265c,
  skyWarm: 0xa6445f,
  skyHorizon: 0xee8561,
  sunHex: 0xffd166,
  accentHex: 0xffbe0b,
  farCityHex: 0x5d2e5c,
  midCityHex: 0x3a234d,
};

/**
 * Shared warm atmospheric twilight gradient sky with golden sun disc,
 * diagonal light shafts, and layered industrial skyline silhouettes.
 */
export function drawSunburstBackdrop(
  scene: Phaser.Scene,
  options: {
    showSkyline?: boolean;
    sunX?: number;
    sunY?: number;
    sunRadius?: number;
    theme?: WorldTheme;
  } = {},
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.setDepth(-10);

  const theme = options.theme ?? DEFAULT_SUNBURST_THEME;
  const W = DISPLAY.WIDTH;
  const H = DISPLAY.HEIGHT;
  const startX = -BACKDROP_PAD_X;
  const totalW = W + BACKDROP_PAD_X * 2;
  const showSkyline = options.showSkyline ?? true;
  const sunX = options.sunX ?? W * 0.72;
  const sunY = options.sunY ?? H * 0.56;
  const sunRadius = options.sunRadius ?? 116;

  g.fillStyle(theme.skyTop, 1);
  g.fillRect(startX, -BACKDROP_PAD_Y, totalW, BACKDROP_PAD_Y + 2);
  g.fillStyle(theme.sunHex, 1);
  g.fillRect(startX, H - 2, totalW, BACKDROP_PAD_Y + 4);

  const stops = [
    { t: 0.0, col: Phaser.Display.Color.ValueToColor(theme.skyTop) },
    { t: 0.36, col: Phaser.Display.Color.ValueToColor(theme.skyMid) },
    { t: 0.68, col: Phaser.Display.Color.ValueToColor(theme.skyWarm) },
    { t: 0.9, col: Phaser.Display.Color.ValueToColor(theme.skyHorizon) },
    { t: 1.0, col: Phaser.Display.Color.ValueToColor(theme.sunHex) },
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
    g.fillRect(startX, Math.floor((i * H) / bands), totalW, bandH);
  }

  g.fillStyle(theme.sunHex, 0.045);
  for (let r = -2; r < 6; r += 1) {
    const offsetX = -260 + r * 240;
    g.beginPath();
    g.moveTo(sunX + offsetX, -BACKDROP_PAD_Y);
    g.lineTo(sunX + offsetX + 100, -BACKDROP_PAD_Y);
    g.lineTo(sunX + offsetX - 240, H + BACKDROP_PAD_Y);
    g.lineTo(sunX + offsetX - 340, H + BACKDROP_PAD_Y);
    g.closePath();
    g.fillPath();
  }

  g.fillStyle(theme.sunHex, 0.14);
  g.fillCircle(sunX, sunY, sunRadius * 1.48);
  g.fillStyle(theme.sunHex, 0.24);
  g.fillCircle(sunX, sunY, sunRadius * 1.2);
  g.fillStyle(theme.sunHex, 0.92);
  g.fillCircle(sunX, sunY, sunRadius);
  g.fillStyle(theme.skyHorizon, 0.55);
  g.fillRect(sunX - sunRadius, sunY + sunRadius * 0.2, sunRadius * 2, 10);
  g.fillRect(sunX - sunRadius, sunY + sunRadius * 0.42, sunRadius * 2, 14);
  g.fillRect(sunX - sunRadius, sunY + sunRadius * 0.66, sunRadius * 2, 18);

  g.fillStyle(0xfff6e9, 0.5);
  for (let i = 0; i < 64; i += 1) {
    const sx = startX + ((i * 239) % totalW);
    const sy = ((i * 89) % 240) - 30;
    const sz = i % 4 === 0 ? 3 : 2;
    g.fillRect(sx, sy, sz, sz);
  }

  if (!showSkyline) return g;

  g.fillStyle(theme.farCityHex, 0.62);
  const farBuildings = [
    [-700, 420, 140, 900],
    [-540, 350, 90, 970],
    [-420, 430, 160, 890],
    [-230, 370, 110, 950],
    [-110, 450, 120, 870],
    [0, 420, 120, 900],
    [100, 360, 80, 960],
    [180, 450, 140, 870],
    [320, 340, 64, 980],
    [384, 410, 110, 910],
    [510, 460, 140, 860],
    [660, 380, 90, 940],
    [760, 440, 150, 880],
    [930, 310, 72, 1010],
    [1010, 390, 130, 930],
    [1140, 430, 140, 890],
    [1290, 360, 110, 960],
    [1420, 420, 160, 900],
    [1600, 380, 120, 940],
    [1740, 440, 260, 880],
  ];
  for (const [bx, by, bw, bh] of farBuildings) {
    g.fillRect(bx, by, bw, bh);
  }

  g.fillStyle(theme.midCityHex, 0.78);
  const midBuildings = [
    [-640, 490, 220, 840],
    [-360, 470, 160, 860],
    [-150, 505, 180, 825],
    [40, 490, 170, 840],
    [250, 470, 110, 860],
    [430, 500, 210, 830],
    [680, 480, 130, 850],
    [870, 460, 180, 870],
    [1090, 485, 160, 845],
    [1280, 475, 190, 855],
    [1510, 500, 240, 830],
  ];
  for (const [bx, by, bw, bh] of midBuildings) {
    g.fillRect(bx, by, bw, bh);
  }

  g.lineStyle(4, theme.midCityHex, 0.85);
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

  g.fillStyle(theme.sunHex, 0.32);
  for (let i = 0; i < 28; i += 1) {
    const wx = -540 + ((i * 191) % 2100);
    const wy = 500 + ((i * 41) % 86);
    g.fillRect(wx, wy, 10, 6);
  }

  return g;
}
