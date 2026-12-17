import type { Graphics } from 'pixi.js';
import { campParts } from '../../camp';

/** Draw the camp at screen point (x, y) on the ground, `scale` pixels per tile, with the parts reached by `progress`. */
export function drawCamp(g: Graphics, x: number, y: number, progress: number, scale: number, t: number): void {
  const parts = new Set(campParts(progress));
  const s = scale;
  if (parts.has('bedroll')) {
    g.roundRect(x - 1.9 * s, y + 0.3 * s, 1.3 * s, 0.5 * s, 0.2 * s).fill(0x7a4a2a).stroke({ color: 0x2b1a0e, width: 1.5 });
    g.ellipse(x - 1.75 * s, y + 0.55 * s, 0.2 * s, 0.2 * s).fill(0xd8c8a0);
  }
  if (parts.has('stones')) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.ellipse(x + Math.cos(a) * 0.55 * s, y + Math.sin(a) * 0.3 * s, 0.14 * s, 0.1 * s).fill(0x8a8a8a).stroke({ color: 0x3a3a3a, width: 1 });
    }
  }
  if (parts.has('firewood')) {
    g.moveTo(x - 0.35 * s, y + 0.12 * s).lineTo(x + 0.35 * s, y - 0.12 * s).stroke({ color: 0x5a3a1a, width: Math.max(2, 0.14 * s) });
    g.moveTo(x - 0.35 * s, y - 0.12 * s).lineTo(x + 0.35 * s, y + 0.12 * s).stroke({ color: 0x6b4423, width: Math.max(2, 0.14 * s) });
  }
  if (parts.has('tent')) {
    const tx = x + 1.5 * s, ty = y - 0.1 * s;
    g.poly([tx - 0.9 * s, ty + 0.5 * s, tx, ty - 0.9 * s, tx + 0.9 * s, ty + 0.5 * s]).fill(0xd9c9a3).stroke({ color: 0x5a4a30, width: 1.5 });
    g.poly([tx - 0.2 * s, ty + 0.5 * s, tx, ty - 0.1 * s, tx + 0.2 * s, ty + 0.5 * s]).fill(0x3a2a18);
  }
  if (parts.has('fire')) {
    const f = 0.85 + 0.15 * Math.sin(t * 11) + 0.08 * Math.sin(t * 23);
    g.ellipse(x, y - 0.2 * s * f, 0.3 * s, 0.5 * s * f).fill({ color: 0xff7a1a, alpha: 0.9 });
    g.ellipse(x, y - 0.1 * s * f, 0.16 * s, 0.3 * s * f).fill({ color: 0xffd34d, alpha: 0.95 });
    g.circle(x, y, 1.6 * s).fill({ color: 0xffa040, alpha: 0.08 * f });
  }
}
