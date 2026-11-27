import * as THREE from "three";
import { legalText, heading } from "./termsText.js";

export const TERMS_SCENE = 4;   // index into windows/scenes.js

const PX = 0.001375, LINE_PX = 14, LINES = 160, PAD = 12, FONT = "10px Helvetica, Arial, sans-serif", FONT_B = "bold 10px Helvetica, Arial, sans-serif";
const MAG = 3, STEP = 0.06, CROSS = 6, TILE_LEN = LINES * LINE_PX * PX;   // world length of one texture tile along a ribbon
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// Seven strips, coloured after the printed scrolls they are modelled on. `ink` is the text colour (dark on the pale papers).
const PAPERS = [
  { c: "#8fd68a", ink: "#16351a", x: -1.71, z: -4.3, w: 0.5, sp: 0.4, ph: 0.4 },
  { c: "#c8c2da", ink: "#26223a", x: -1.14, z: -4.15, w: 0.5, sp: 0.5, ph: 1.7 },
  { c: "#ff5a7e", ink: "#ffffff", x: -0.57, z: -4.3, w: 0.52, sp: 0.45, ph: 2.9 },
  { c: "#3aa0f0", ink: "#ffffff", x: 0, z: -4.15, w: 0.52, sp: 0.55, ph: 4.1 },
  { c: "#1f4fe0", ink: "#ffffff", x: 0.57, z: -4.3, w: 0.52, sp: 0.42, ph: 5.2 },
  { c: "#ffe81a", ink: "#3a3200", x: 1.14, z: -4.15, w: 0.5, sp: 0.5, ph: 0.9 },
  { c: "#e91e8c", ink: "#ffffff", x: 1.71, z: -4.3, w: 0.5, sp: 0.38, ph: 3.5 },
  // three more hang on the left wall facing the opening: from the hallway you look into the room along that wall, so these are the paper a passer-by sees
  { c: "#ffe81a", ink: "#3a3200", x: -2.1, z: -0.5, w: 0.5, sp: 0.46, ph: 2.2, side: true },
  { c: "#ff5a7e", ink: "#ffffff", x: -2.1, z: -1.05, w: 0.5, sp: 0.41, ph: 4.6, side: true },
  { c: "#3aa0f0", ink: "#ffffff", x: -2.1, z: -1.6, w: 0.5, sp: 0.5, ph: 1.3, side: true }
];

/** One tile of tiny legal text, drawn once. Returns the canvas and the lines, so the lens can redraw the same text large. */
function makeTile(p) {
  const W = Math.round(p.w / PX), H = LINES * LINE_PX, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"); g.fillStyle = p.c; g.fillRect(0, 0, W, H); g.fillStyle = p.ink; g.textBaseline = "alphabetic";
  const words = legalText(LINES * 90).split(" "), lines = []; let wi = 0;
  for (let l = 0; l < LINES; l++) {
    if (l % 23 === 0) lines.push({ t: heading(), b: true });
    else {
      g.font = FONT; const max = (W - PAD * 2) * (0.5 + Math.random() * 0.5); let line = "";
      while (wi < words.length) { const t = line ? line + " " + words[wi] : words[wi]; if (line && g.measureText(t).width > max) break; line = t; wi++; }
      lines.push({ t: line, b: false });
    }
    g.font = lines[l].b ? FONT_B : FONT; g.fillText(lines[l].t, PAD, l * LINE_PX + 11);
  }
  return { canvas: c, lines, W, H };
}

/**
 * Centre lines for every ribbon. Each hangs in its own lane (lanes never overlap sideways), curls onto the floor and wanders over a pile.
 * The floor sections are laid down together, step by step, on a shared height grid: every new piece of paper sits just above whatever is
 * already under it, so no sheet ever cuts into another.
 */
function buildPaths(RM) {
  const R = 0.8, GAP = 0.03, CELL = 0.04, GX = Math.ceil((RM.X1 - RM.X0) / CELL) + 1, GZ = Math.ceil(-RM.Z0 / CELL) + 1;
  const H = new Float32Array(GX * GZ).fill(RM.Y0), cell = (x, z) => [Math.round((x - RM.X0) / CELL), Math.round((z - RM.Z0) / CELL)];
  const disc = (x, z, r, fn) => { const [cx, cz] = cell(x, z), n = Math.ceil(r / CELL);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const gx = cx + i, gz = cz + j; if (gx >= 0 && gz >= 0 && gx < GX && gz < GZ && i * i + j * j <= n * n) fn(gz * GX + gx); } };
  const top = (x, z, r) => { let m = -1e9; disc(x, z, r, k => { m = Math.max(m, H[k]); }); return m; };
  const st = PAPERS.map(p => ({ x: p.side ? p.x + R : p.x, z: p.side ? p.z : p.z + R, th: p.side ? Math.PI / 2 : 0, y: RM.Y0 + GAP, pts: [], nrm: [], floor: [], lag: [] }));
  for (let q = 0; q < 17; q += STEP) {
    st.forEach((s, i) => {
      const p = PAPERS[i], settle = smooth(q / 2), lane = p.w / 2;
      s.y = Math.max(top(s.x, s.z, lane + 0.12) + GAP, s.y - 0.02); if (q === 0) s.y = RM.Y0 + GAP;
      s.floor.push(new THREE.Vector3(s.x, s.y, s.z)); s.lag.push([s.x, s.z, s.y]);
      if (s.lag.length > 16) { const [lx, lz, ly] = s.lag.shift(); disc(lx, lz, lane, k => { H[k] = Math.max(H[k], ly + 0.012); }); }   // a sheet only counts as "underneath" once the paper has moved on past it, so it never stacks on itself
      let d = (0.6 * Math.sin(q * 0.45 + p.ph) + 0.3 * Math.sin(q * 1.1 + p.ph * 3)) * STEP * settle;
      const out = q > 1.2 && (s.x < -1.0 || s.x > 1.7 || s.z < -2.6 || s.z > -1.75), want = Math.atan2(0.0 - s.x, -1.95 - s.z);
      let diff = want - s.th; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      d += clamp(diff, -1, 1) * (out ? 2.5 : 0.3 * settle) * STEP; s.th += d; s.x += Math.sin(s.th) * STEP; s.z += Math.cos(s.th) * STEP;
    });
  }
  return st.map((s, i) => {
    const p = PAPERS[i], floorY = s.floor[0].y, yTop = RM.Y1 - 0.2, yArc = floorY + R, zc = p.z + R, pts = [], nrm = [];
    for (let y = yTop; y > yArc; y -= STEP) {
      const k = (y - yArc) / (yTop - yArc), sw = 0.02 * Math.sin(y * 0.7 + p.ph) * k, sz = 0.03 * Math.sin(y * 0.45 + p.ph * 2) * k;
      pts.push(new THREE.Vector3(p.x + (p.side ? sz : sw), y, p.z + (p.side ? sw : sz))); nrm.push(new THREE.Vector3(p.side ? 1 : 0, 0, p.side ? 0 : 1));
    }
    for (let a = 0; a < Math.PI / 2; a += STEP / R) {   // the curl from hanging to lying: toward +z for back strips, toward +x for wall strips
      const d = R - R * Math.cos(a);
      pts.push(new THREE.Vector3(p.side ? p.x + d : p.x, yArc - R * Math.sin(a), p.side ? p.z : p.z + d)); nrm.push(p.side ? new THREE.Vector3(Math.cos(a), Math.sin(a), 0) : new THREE.Vector3(0, Math.sin(a), Math.cos(a)));
    }
    s.floor.forEach(v => { pts.push(v); nrm.push(new THREE.Vector3(0, 1, 0)); });
    return { pts, nrm };
  });
}

function buildRibbon(p, i, path) {
  const { pts, nrm } = path, n = pts.length;
  const pos = [], uv = [], idx = [], T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(); let s = 0;
  for (let j = 0; j < n; j++) {
    T.subVectors(pts[Math.min(n - 1, j + 1)], pts[Math.max(0, j - 1)]).normalize();
    if (j) s += pts[j].distanceTo(pts[j - 1]);
    N.copy(nrm[j]).addScaledVector(T, -T.dot(nrm[j])).normalize();
    B.crossVectors(N, T).normalize();
    const curl = 0.01 * Math.sin(s * 1.7 + p.ph);
    for (let k = 0; k <= CROSS; k++) {
      const u = k / CROSS, o = (u - 0.5) * p.w, bow = (1 - 4 * (u - 0.5) ** 2) * curl;
      pos.push(pts[j].x + B.x * o + N.x * bow, pts[j].y + B.y * o + N.y * bow, pts[j].z + B.z * o + N.z * bow); uv.push(u, -s / TILE_LEN);
    }
    if (j < n - 1) for (let k = 0; k < CROSS; k++) { const a = j * (CROSS + 1) + k, b = a + CROSS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

export function createTerms(parent, RM) {
  const group = new THREE.Group(); parent.add(group);
  const paths = buildPaths(RM), ribbons = PAPERS.map((p, i) => {
    const tile = makeTile(p), tex = new THREE.CanvasTexture(tile.canvas);
    tex.wrapT = THREE.RepeatWrapping; tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
    const mat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 });
    const mesh = new THREE.Mesh(buildRibbon(p, i, paths[i]), mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh);
    return { ...p, ...tile, tex, mesh, off: Math.random() };
  });
  const meshes = ribbons.map(r => r.mesh);
  let flow = 1, reading = false;

  return {
    update(dt) {
      dt = Math.min(dt, 1 / 30); flow += ((reading ? 0 : 1) - flow) * (1 - Math.exp(-dt * 7));
      for (const r of ribbons) { r.off += dt * r.sp * flow / TILE_LEN; r.tex.offset.y = r.off; }   // the paper runs on; it stops while someone reads it
    },
    setReading(v) { reading = v; },
    /** The paper under the ray: which strip, and where on its tile (in tile pixels), or null. */
    sample(ray) {
      const h = ray.intersectObjects(meshes, false)[0]; if (!h || !h.uv) return null;
      const r = ribbons[meshes.indexOf(h.object)], vt = h.uv.y + r.tex.offset.y, fr = vt - Math.floor(vt);
      return { r, cx: h.uv.x * r.W, cy: (1 - fr) * r.H };
    },
    /** Paints the magnified text for a sample into a lens canvas of `size` css pixels. */
    drawLens(g, size, s) {
      g.fillStyle = "#f3f0ea"; g.fillRect(0, 0, size, size);
      if (!s) return;
      const { r, cx, cy } = s, rows = Math.ceil(size / 2 / MAG / LINE_PX) + 2, mid = Math.floor(cy / LINE_PX);
      g.save(); g.translate(size / 2, size / 2); g.scale(MAG, MAG); g.translate(-cx, -cy);
      g.fillStyle = r.c; g.fillRect(0, cy - size, r.W, size * 2); g.fillStyle = r.ink; g.textBaseline = "alphabetic";
      for (let d = -rows; d <= rows; d++) {
        const i = mid + d, ln = r.lines[((i % LINES) + LINES) % LINES]; g.font = ln.b ? FONT_B : FONT; g.fillText(ln.t, PAD, i * LINE_PX + 11);
      }
      g.restore();
    }
  };
}
