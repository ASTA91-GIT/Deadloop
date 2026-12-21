import Phaser from 'phaser';
import { hexStringToInt, PaletteSkinDefinition } from '../characters/SkinFormat';

/**
 * Draws a large animated preview of a PaletteSkinDefinition for menus and skin selector cards.
 */
export function drawPaletteSkinPreview(
  g: Phaser.GameObjects.Graphics,
  skin: PaletteSkinDefinition,
  footX: number,
  footY: number,
  scale: number,
  timeSec: number,
): void {
  const c = skin.colors;
  const outline = hexStringToInt(c.outline);
  const hair = hexStringToInt(c.hair);
  const hairLight = hexStringToInt(c.hairHighlight);
  const skinCol = hexStringToInt(c.skin);
  const coat = hexStringToInt(c.coat);
  const trim = hexStringToInt(c.coatTrim);
  const scarf = hexStringToInt(c.scarf);
  const scarfAlt = hexStringToInt(c.scarfAlt);
  const pants = hexStringToInt(c.pants);
  const shoes = hexStringToInt(c.shoes);
  const visor = hexStringToInt(c.visor);

  const bob = Math.sin(timeSec * 3.1) * 1.4;
  const wave = Math.sin(timeSec * 5.2);
  const wave2 = Math.cos(timeSec * 4.4);

  const nodes = Math.max(3, Math.min(8, Math.round(skin.scarfLength * 0.65)));
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < nodes; i += 1) {
    const t = i / Math.max(1, nodes - 1);
    pts.push([
      footX - 5 * scale - i * 11 * scale,
      footY - 20 * scale + bob * scale + (i % 2 === 0 ? wave : wave2) * (3 + t * 6) * scale * 0.55,
    ]);
  }
  for (let i = 0; i < pts.length - 1; i += 1) {
    g.lineStyle(Math.max(3, (6.5 - i * 0.65) * scale * 0.72), outline, 1);
    g.beginPath();
    g.moveTo(pts[i][0], pts[i][1]);
    g.lineTo(pts[i + 1][0], pts[i + 1][1]);
    g.strokePath();
    g.lineStyle(Math.max(2, (4.5 - i * 0.48) * scale * 0.72), i % 2 === 0 ? scarf : scarfAlt, 1);
    g.beginPath();
    g.moveTo(pts[i][0], pts[i][1]);
    g.lineTo(pts[i + 1][0], pts[i + 1][1]);
    g.strokePath();
  }

  const r = (lx: number, ly: number, lw: number, lh: number, col: number): void => {
    g.fillStyle(outline, 1);
    g.fillRect(footX + lx * scale - 1.2, footY + (ly + bob) * scale - 1.2, lw * scale + 2.4, lh * scale + 2.4);
    g.fillStyle(col, 1);
    g.fillRect(footX + lx * scale, footY + (ly + bob) * scale, lw * scale, lh * scale);
  };

  r(-4, -8, 4.5, 8, pants);
  r(1, -8, 4.5, 8, pants);
  r(-4, -2, 5.5, 3, shoes);
  r(1, -2, 5.5, 3, shoes);
  r(-5.5, -19, 11, 12, coat);
  r(-5.5, -19, 11, 3.2, trim);
  r(-6, -20.5, 12, 3.6, scarf);
  r(-5.5, -30, 11, 10, skinCol);
  r(-7, -33, 13, 6, hair);
  r(-10, -31.5, 5, 4, hairLight);
  r(4, -34, 5, 3.5, hairLight);
  r(2, -26.5, 6, 3.2, visor);
}
