import * as THREE from "three";
import { canvasOf } from "../lib/canvas.js";

const PX_PER_UNIT = 48;

/**
 * Baked shading for a room surface: a soft gradient plus darkened edges, so corners and the
 * floor/wall crease read as depth even in an all-white room.
 *
 * @param {number} wU  surface width in world units (texture u)
 * @param {number} hU  surface height in world units (texture v)
 * @param {{ c0: string, c1: string, dir: "u" | "v", edges: [number, number, number, number], reach?: number }} o
 *   c0 → c1 gradient along `dir`; `edges` is the darkening strength at [u=0, u=1, v=0, v=1];
 *   `reach` is how far (in units) each edge shadow extends.
 */
export function surfaceTexture(wU, hU, { c0, c1, dir, edges, reach = 0.9 }) {
  const w = Math.max(32, Math.round(wU * PX_PER_UNIT)), h = Math.max(32, Math.round(hU * PX_PER_UNIT));
  const canvas = canvasOf(w, h, g => {
    const grad = dir === "u" ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, c0); grad.addColorStop(1, c1);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    const edge = (x0, y0, x1, y1, strength, rect) => {
      if (strength <= 0) return;
      const e = g.createLinearGradient(x0, y0, x1, y1);
      e.addColorStop(0, `rgba(70,60,50,${strength})`); e.addColorStop(1, "rgba(70,60,50,0)");
      g.fillStyle = e; g.fillRect(...rect);
    };
    const rx = reach * PX_PER_UNIT;
    edge(0, 0, rx, 0, edges[0], [0, 0, rx, h]);
    edge(w, 0, w - rx, 0, edges[1], [w - rx, 0, rx, h]);
    // canvas y runs top → bottom while texture v runs bottom → top, so v=0 is the canvas bottom edge
    edge(0, h, 0, h - rx, edges[2], [0, h - rx, w, rx]);
    edge(0, 0, 0, rx, edges[3], [0, 0, w, rx]);
  });
  const t = new THREE.CanvasTexture(canvas);
  t.encoding = THREE.sRGBEncoding;
  return t;
}
