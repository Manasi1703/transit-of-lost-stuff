import * as THREE from "three";
import { mergeBufferGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { canvasOf } from "../lib/canvas.js";
import { RM } from "./dimensions.js";

// ======================= prints: crayon / watercolour on paper =======================
// Texture x runs cuff (0) → toe (1); y runs around the sock. The canvas is sized so its pixels are
// about square on the sock, which keeps dots round and checks square.
const TW = 512, TH = 450, HEEL_U = 0.61;

const SOCK_STYLES = [
  { base: "#e9e3d6", heel: "#8e3b32", ink: "#6e6470", pat: "plaid" },
  { base: "#a65a2e", heel: "#34502e", ink: "#e2b13c", pat: "stripes" },
  { base: "#8f9a48", heel: "#e8c24f", ink: "#f7f3e8", pat: "flowers" },
  { base: "#2f4659", heel: "#d6d6d2", ink: "#f2f0ea", pat: "dots" },
  { base: "#e2b43a", heel: "#8c7a5c", ink: "#4a3626", pat: "leopard" },
  { base: "#4a4744", heel: "#3a3735", ink: "#b33a2e", pat: "argyle" },
  { base: "#f3d9d4", heel: "#c2453d", ink: "#d9483f", pat: "hearts" },
  { base: "#1f2b3a", heel: "#e8a33a", ink: "#e8a33a", pat: "zigzag" },
  { base: "#efe9dd", heel: "#2d2d2d", ink: "#2d2d2d", pat: "checker" },
  { base: "#f6efe0", heel: "#3f6b3a", ink: "#c3272b", pat: "cherries" },
  { base: "#fbf7ee", heel: "#5b4b8a", ink: "#000", pat: "rainbow" },
  { base: "#24315e", heel: "#f1d36b", ink: "#f6d65a", pat: "stars" },
  { base: "#d8c7a6", heel: "#7b3f2a", ink: "#b8352c", pat: "mushrooms" },
  { base: "#6f9fbf", heel: "#f2dc5d", ink: "#f2dc5d", pat: "lemons" },
  { base: "#8b2f2a", heel: "#f1e8d6", ink: "#f1e8d6", pat: "fairisle" },
  { base: "#f4f1ea", heel: "#6d9bc3", ink: "#6d9bc3", pat: "gingham" }
];

function crayon(g, w, h, color, alpha, count) {
  g.strokeStyle = color; g.lineCap = "round";
  for (let i = 0; i < count; i++) {
    g.globalAlpha = Math.random() * alpha; g.lineWidth = 0.8 + Math.random() * 2;
    const x = Math.random() * w, y = Math.random() * h, a = -0.8 + Math.random() * 0.3, l = 4 + Math.random() * 14;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  g.globalAlpha = 1;
}
// soft watercolour blotches and paper grain, so colour is uneven like a real wash
function wash(g, w, h) {
  for (let i = 0; i < 46; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 40 + Math.random() * 100, light = Math.random() < 0.5;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, light ? "rgba(255,255,255,0.12)" : "rgba(70,45,25,0.09)");
    gr.addColorStop(1, light ? "rgba(255,255,255,0)" : "rgba(70,45,25,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.10)" : "rgba(40,30,20,0.08)"; g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6); }
}

function sockTexture(s) {
  const K = TH / 128, n = c => Math.round(c * K * 0.8);
  const c = canvasOf(TW, TH, (g, w, h) => {
    g.fillStyle = s.base; g.fillRect(0, 0, w, h);
    g.fillStyle = s.ink; g.strokeStyle = s.ink;
    const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    if (s.pat === "stripes") for (let x = 50; x < 280; x += 34) g.fillRect(x, 0, 13, h);
    if (s.pat === "plaid") { g.globalAlpha = 0.75; g.lineWidth = 4;
      for (let x = 40; x < 500; x += 26) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = 6; y < h; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.globalAlpha = 1; }
    if (s.pat === "dots") for (let x = 52; x < 440; x += 30) for (let y = 10; y < h; y += 30) dot(x + ((y / 30) % 2) * 15, y, 5.5);
    if (s.pat === "flowers") for (let i = 0; i < n(14); i++) { const x = 50 + Math.random() * 380, y = Math.random() * h;
      for (let p = 0; p < 5; p++) dot(x + Math.cos(p * 1.257) * 7, y + Math.sin(p * 1.257) * 7, 5); g.fillStyle = "#e9b93c"; dot(x, y, 4); g.fillStyle = s.ink; }
    if (s.pat === "leopard") for (let i = 0; i < n(40); i++) { const x = 45 + Math.random() * 390, y = Math.random() * h;
      g.save(); g.translate(x, y); g.rotate(Math.random() * 3); g.beginPath(); g.ellipse(0, 0, 8, 6, 0, 0, 7); g.fill();
      g.fillStyle = "#b8862e"; g.beginPath(); g.ellipse(0, 0, 4, 3, 0, 0, 7); g.fill(); g.restore(); g.fillStyle = s.ink; }
    if (s.pat === "argyle") { const cols = [s.ink, "#d8b23e", "#3e4f8a"];
      for (let i = 0, x = 50; x < 440; x += 38, i++) for (let j = 0, y = (i % 2) * 22; y < h + 40; y += 44, j++) { g.fillStyle = cols[(i + j) % 3];
        g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x + 19, y); g.lineTo(x, y + 22); g.lineTo(x - 19, y); g.fill(); } }
    if (s.pat === "hearts") for (let x = 56; x < 440; x += 34) for (let y = 14; y < h; y += 34) { const cx = x + ((y / 34) % 2) * 17;
      g.beginPath(); g.moveTo(cx, y + 7); g.bezierCurveTo(cx - 13, y - 4, cx - 6, y - 12, cx, y - 4); g.bezierCurveTo(cx + 6, y - 12, cx + 13, y - 4, cx, y + 7); g.fill(); }
    if (s.pat === "zigzag") { g.lineWidth = 6; for (let y = 12; y < h; y += 30) { g.beginPath(); for (let x = 40; x <= 450; x += 16) g.lineTo(x, y + ((x / 16) % 2 ? 9 : -9)); g.stroke(); } }
    if (s.pat === "checker") for (let x = 40; x < 450; x += 22) for (let y = 0; y < h; y += 22) if (((x - 40) / 22 + y / 22) % 2 < 1) g.fillRect(x, y, 22, 22);
    if (s.pat === "cherries") for (let i = 0; i < n(12); i++) { const x = 60 + Math.random() * 370, y = 10 + Math.random() * (h - 20);
      g.strokeStyle = "#3f6b3a"; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 6, y); g.quadraticCurveTo(x, y - 18, x + 6, y - 16); g.moveTo(x + 7, y); g.lineTo(x + 6, y - 16); g.stroke();
      g.fillStyle = s.ink; dot(x - 6, y + 4, 6); dot(x + 7, y + 4, 6); }
    if (s.pat === "rainbow") { const rb = ["#e05a4f", "#f0a243", "#f2d45c", "#6fbf73", "#5a9fd6", "#8c6bc7"];
      for (let x = 40, i = 0; x < 440; x += 22, i++) { g.fillStyle = rb[i % rb.length]; g.fillRect(x, 0, 22, h); } }
    if (s.pat === "stars") for (let i = 0; i < n(18); i++) { const x = 50 + Math.random() * 390, y = Math.random() * h, r = 6 + Math.random() * 4;
      g.beginPath(); for (let p = 0; p < 10; p++) { const a = p * Math.PI / 5 - Math.PI / 2, rr = p % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
    if (s.pat === "mushrooms") for (let i = 0; i < n(11); i++) { const x = 60 + Math.random() * 370, y = 18 + Math.random() * (h - 30);
      g.fillStyle = "#f3ead8"; g.fillRect(x - 3, y, 6, 10); g.fillStyle = s.ink; g.beginPath(); g.arc(x, y + 1, 10, Math.PI, 0); g.fill();
      g.fillStyle = "#fff"; dot(x - 4, y - 3, 1.8); dot(x + 4, y - 5, 1.6); }
    if (s.pat === "lemons") for (let i = 0; i < n(13); i++) { const x = 55 + Math.random() * 380, y = Math.random() * h;
      g.save(); g.translate(x, y); g.rotate(Math.random() * 3); g.beginPath(); g.ellipse(0, 0, 10, 7, 0, 0, 7); g.fill();
      g.fillStyle = "#5c8a3a"; g.beginPath(); g.ellipse(9, -5, 5, 2.5, 0.6, 0, 7); g.fill(); g.restore(); g.fillStyle = s.ink; }
    if (s.pat === "fairisle") { for (let x = 44; x < 280; x += 60) { g.fillRect(x, 0, 4, h); g.fillRect(x + 22, 0, 4, h);
        for (let y = 8; y < h; y += 20) { g.beginPath(); g.moveTo(x + 13, y - 7); g.lineTo(x + 20, y); g.lineTo(x + 13, y + 7); g.lineTo(x + 6, y); g.fill(); } } }
    if (s.pat === "gingham") { g.globalAlpha = 0.45; for (let x = 40; x < 450; x += 24) g.fillRect(x, 0, 12, h); for (let y = 0; y < h; y += 24) g.fillRect(0, y, w, 12); g.globalAlpha = 1; }

    // Toe cap: the last stretch, with a hand-cut edge.
    g.fillStyle = s.heel; g.beginPath(); g.moveTo(0.88 * w, 0);
    for (let y = 0; y <= h; y += 10) g.lineTo(0.88 * w + (Math.random() - 0.5) * 8, y);
    g.lineTo(w, h); g.lineTo(w, 0); g.fill();
    // Heel cup: sits on the outer edge of the bend. The edge is the seam v = 0 / 1, so draw it on both ends to wrap.
    for (const cy of [0, h]) { g.beginPath(); g.ellipse(HEEL_U * w, cy, 0.095 * w, 0.2 * h, 0, 0, 7); g.fill(); }
    // Ribbed cuff.
    g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(0, 0, 0.075 * w, h);
    g.strokeStyle = "rgba(0,0,0,0.22)"; g.lineWidth = 2; for (let y = 3; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(0.075 * w, y); g.stroke(); }
    g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 2; g.beginPath(); g.moveTo(0.075 * w, 0); g.lineTo(0.075 * w, h); g.stroke();

    wash(g, w, h);
    crayon(g, w, h, "#ffffff", 0.34, 5200); crayon(g, w, h, "#000000", 0.17, 3000);
  });
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  return t;
}

// knit stitches and grit, shared by every sock as a bump map
function grainTexture() {
  const c = canvasOf(TW, TH, (g, w, h) => {
    g.fillStyle = "#808080"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(255,255,255,0.4)"; g.lineWidth = 1.8;
    for (let y = 0; y < h; y += 7) for (let x = 0; x < w; x += 9) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4.5, y + 5); g.lineTo(x + 9, y); g.stroke(); }
    for (let i = 0; i < 6000; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.18)"; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
  return new THREE.CanvasTexture(c);
}

let mats = null;
function getMats() {
  if (mats) return mats;
  const bump = grainTexture();
  // Matte, with the print lifted into the shadows so it keeps the flat crayon look instead of going glossy and dark.
  return (mats = SOCK_STYLES.map(s => { const map = sockTexture(s);
    return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: new THREE.Color(0.2, 0.2, 0.2), bumpMap: bump, bumpScale: 0.6,
      roughness: 1, metalness: 0, side: THREE.DoubleSide }); }));
}

// ======================= soft socks =======================
// A sock is a chain of particles (Verlet). Distance constraints keep its length, bend constraints give it body,
// air drag on its flat faces makes it flutter as it falls, and particle collisions let socks drape over each other.
// Its mesh is a flat, collapsed tube rebuilt along the chain whenever the sock is moving.

const SEG = 12;                    // particles per sock
const SCALE = 0.5;
const RAD = 0.17 * SCALE;          // half-width of the flat tube
const GRAV = -8.0, DAMP = 0.993, ITER = 6, SUB = 3;
const INTERNAL = 0.92;             // cloth doesn't ripple: motion relative to the sock's own average is damped
const FLUTTER = 0.025;               // air drag across the flat faces, so socks sway and tumble like leaves
const BEND_AIR = 0.35, BEND_LANDED = 0.1;
const LANDED_G = 1.4;
const LANDED_DAMP = 0.88;           // landed cloth loses most of its speed each step, so it settles instead of buzzing
const HEAP = { x: 0, z: -2.0, pull: 2.6, reach: 2.3, spread: 0.75 };   // landed socks near the heap are drawn gently toward its centre, so they pile up instead of spreading               // once down, socks sag harder so they flop over the pile instead of standing in it
const CELL = 0.26;                // grid cell: bigger than the widest pair of touching socks
const THICK_RATIO = 0.4, ALONG = 0.05;   // a point is a flat disc: half-thickness = 0.55 x half-width, half-length 0.05
const MAX_SOCKS = 560, PRE_PILE = 420;
const MAXP = MAX_SOCKS * SEG;
const SHADOW_MAX_Y = RM.Y0 + 3.4;   // socks higher than this are above the visible window, so they cast no shadow

const pos = new Float32Array(MAXP * 3), prev = new Float32Array(MAXP * 3);
const socks = [];
const pile = { warm: false, room: null, timer: 0, toDrop: 0 };

const SAMPLES = 24, RING = 14, LIP = 0.72, INNER_DEPTH = 0.12;   // lighter meshes: there are hundreds of small socks
const RINGS = SAMPLES + 3;        // inside the cuff, cuff lip, then the outer surface
const sharedIndex = (() => { const a = [];
  for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < RING; j++) { const p = i * (RING + 1) + j, q = p + RING + 1; a.push(p, q, p + 1, q, q + 1, p + 1); }
  return new THREE.Uint16BufferAttribute(a, 1); })();

function makeShape(leg, foot) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, leg, 0), new THREE.Vector3(0, leg * 0.35, 0), new THREE.Vector3(0.03, 0.02, 0),
    new THREE.Vector3(0.18, -0.06, 0), new THREE.Vector3(foot, -0.07, 0)]);
  const lens = curve.getLengths(200), hs = lens[100] / lens[200];        // where the bend sits along the sock
  // remap so the bend always lands on the heel patch of the texture
  const tt = t => (t < hs ? HEEL_U * t / hs : HEEL_U + (1 - HEEL_U) * (t - hs) / (1 - hs));
  const uv = [];
  for (let k = 0; k < RINGS; k++) { const u = k < 2 ? 0.012 : tt((k - 2) / SAMPLES); for (let j = 0; j <= RING; j++) uv.push(u, j / RING); }
  return { base: curve.getSpacedPoints(SEG - 1), hs, hi: Math.round(hs * (SEG - 1)), tt, uv: new THREE.Float32BufferAttribute(uv, 2) };
}
const SHAPES = [makeShape(0.55, 0.45), makeShape(0.4, 0.42), makeShape(0.7, 0.48)];

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.3;

// half-width of each point along a sock, matching the shape the mesh draws
function setRadii(p0, shape, k) {
  for (let i = 0; i < SEG; i++) {
    const tt = shape.tt(i / (SEG - 1));
    const prof = 1 - 0.2 * Math.exp(-(((tt - 0.47) / 0.1) ** 2)) + 0.08 * Math.exp(-(((tt - 0.6) / 0.06) ** 2));
    const toe = tt > 0.86 ? Math.sqrt(Math.max(0, 1 - ((tt - 0.86) / 0.14) ** 2)) : 1;
    RW[p0 + i] = Math.max(0.03, RAD * k * prof * toe);
  }
}

function spawn(preload) {
  if (socks.length >= MAX_SOCKS) return;
  const shapeIdx = Math.floor(Math.random() * SHAPES.length), shape = SHAPES[shapeIdx], styleIdx = Math.floor(Math.random() * SOCK_STYLES.length), k = 0.8 + Math.random() * 0.6;
  const pts = shape.base.map(p => p.clone().multiplyScalar(SCALE * k));
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28));
  // most socks land in a central heap; the rest are scattered across the floor, including near the window
  let x, z;
  if (Math.random() < 0.92) { x = HEAP.x + gauss() * HEAP.spread; z = HEAP.z + gauss() * HEAP.spread; }
  else { x = (Math.random() - 0.5) * 3.6; z = -0.75 - Math.random() * 3.0; }
  x = Math.max(RM.X0 + 0.5, Math.min(RM.X1 - 0.5, x)); z = Math.max(-3.9, Math.min(-0.75, z));
  const y = preload ? RM.Y0 + 1.0 + (socks.length / PRE_PILE) * 2.4 + Math.random() * 1.0 : RM.Y1 - 0.8 - Math.random() * 0.6;
  const at = new THREE.Vector3(x, y, z);
  const drift = new THREE.Vector3((Math.random() - 0.5) * 0.004, -0.004, (Math.random() - 0.5) * 0.004);
  const p0 = socks.length * SEG;
  pts.forEach((p, i) => {
    p.applyQuaternion(q).add(at);
    const o = (p0 + i) * 3;
    pos[o] = p.x; pos[o + 1] = p.y; pos[o + 2] = p.z;
    prev[o] = p.x - drift.x; prev[o + 1] = p.y - drift.y; prev[o + 2] = p.z - drift.z;
  });
  const rest = [], bend = [];
  for (let i = 0; i < SEG - 1; i++) rest.push(pts[i].distanceTo(pts[i + 1]));
  for (let i = 0; i < SEG - 2; i++) bend.push(pts[i].distanceTo(pts[i + 2]));
  const a = new THREE.Vector3().subVectors(pts[shape.hi], pts[0]), b = new THREE.Vector3().subVectors(pts[SEG - 1], pts[shape.hi]);
  const s = { p0, i: socks.length, rest, bend, shape, shapeIdx, styleIdx, k, ph: Math.random() * 6.28, asleep: false, still: 0, landed: false,
    pn: new THREE.Vector3().crossVectors(a, b).normalize(),                                         // normal of the plane the sock bends in
    out: pts[shape.hi].clone().sub(pts[0].clone().add(pts[SEG - 1]).multiplyScalar(0.5)).normalize(), // points out of the heel
    sgn: 1, mesh: null, geo: null };
  setRadii(p0, shape, k);
  socks.push(s);
  updateFrames(s);
  if (pile.room) attach(s);
}

// ----- simulation -----
// Spatial grid as typed arrays (a linked list per cell), so there is no per-step allocation.
const GX = 20, GY = 22, GZ = 22, GO = { x: RM.X0 - 0.3, y: RM.Y0 - 0.3, z: RM.Z0 - 0.3 };
const cellHead = new Int32Array(GX * GY * GZ), nextIn = new Int32Array(MAXP);
const clampI = (v, hi) => (v < 0 ? 0 : v > hi ? hi : v);
const gx = x => clampI(Math.floor((x - GO.x) / CELL), GX - 1);
const gy = y => clampI(Math.floor((y - GO.y) / CELL), GY - 1);
const gz = z => clampI(Math.floor((z - GO.z) / CELL), GZ - 1);
function buildHash() {
  cellHead.fill(-1);
  const n = socks.length * SEG;
  for (let p = 0; p < n; p++) {
    const c = (gz(pos[p * 3 + 2]) * GY + gy(pos[p * 3 + 1])) * GX + gx(pos[p * 3]);
    nextIn[p] = cellHead[c]; cellHead[c] = p;
  }
}
function satisfy(a, b, restLen, k) {
  const ax = a * 3, bx = b * 3;
  const dx = pos[bx] - pos[ax], dy = pos[bx + 1] - pos[ax + 1], dz = pos[bx + 2] - pos[ax + 2];
  const d = Math.hypot(dx, dy, dz) || 1e-6, c = ((d - restLen) / d) * 0.5 * k;
  pos[ax] += dx * c; pos[ax + 1] += dy * c; pos[ax + 2] += dz * c;
  pos[bx] -= dx * c; pos[bx + 1] -= dy * c; pos[bx + 2] -= dz * c;
}
const _pnNew = new THREE.Vector3();
function planeNormal(s) {
  const a = s.p0 * 3, h = (s.p0 + s.shape.hi) * 3, t = (s.p0 + SEG - 1) * 3;
  const ax = pos[h] - pos[a], ay = pos[h + 1] - pos[a + 1], az = pos[h + 2] - pos[a + 2];
  const bx = pos[t] - pos[h], by = pos[t + 1] - pos[h + 1], bz = pos[t + 2] - pos[h + 2];
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz);
  if (l < 1e-3) return;                                   // straight sock: keep the last normal
  const sg = nx * s.pn.x + ny * s.pn.y + nz * s.pn.z < 0 ? -1 : 1;
  s.pn.lerp(_pnNew.set(sg * nx / l, sg * ny / l, sg * nz / l), 0.3).normalize();   // eased, so the flat axis doesn't jitter
}
// Carries the sock's flat axis along its length (parallel transport), so the fabric twists gradually instead of
// pinching where the sock curls. `Ts` are the unit tangents, `Fs` receive the flat axis for each of `n` stations.
const _q = new THREE.Quaternion(), _UP2 = new THREE.Vector3(0, 1, 0), _U2 = new THREE.Vector3();
function transportFlats(Ts, Fs, n, s, anchor, mem) {
  // start at the heel: the bend plane's normal is a good flat axis there, whereas at the cuff it can be nearly along the sock
  const A = Fs[anchor];
  A.copy(s.pn).addScaledVector(Ts[anchor], -s.pn.dot(Ts[anchor]));
  if (A.lengthSq() < 1e-6) A.crossVectors(Ts[anchor], _UP2);
  A.normalize();
  const last = s[mem] || (s[mem] = new THREE.Vector3().copy(A));
  if (last.dot(A) < 0) A.negate();       // a flat axis has no front or back: keep whichever sign matches the last frame, so nothing flips mid-fall
  last.copy(A);
  for (let i = anchor + 1; i < n; i++) {
    _q.setFromUnitVectors(Ts[i - 1], Ts[i]);
    Fs[i].copy(Fs[i - 1]).applyQuaternion(_q);
    Fs[i].addScaledVector(Ts[i], -Fs[i].dot(Ts[i])).normalize();
  }
  for (let i = anchor - 1; i >= 0; i--) {
    _q.setFromUnitVectors(Ts[i + 1], Ts[i]);
    Fs[i].copy(Fs[i + 1]).applyQuaternion(_q);
    Fs[i].addScaledVector(Ts[i], -Fs[i].dot(Ts[i])).normalize();
  }
  if (s.landed) {
    for (let i = 0; i < n; i++) {           // a landed sock lies on its flat face: lean toward world-up, except where the sock stands on end
      _U2.copy(_UP2).addScaledVector(Ts[i], -Ts[i].y);
      const w = Math.min(1, Math.max(0, (_U2.length() - 0.3) / 0.5));
      if (w <= 0) continue;
      _U2.normalize(); if (_U2.dot(Fs[i]) < 0) _U2.negate();
      Fs[i].multiplyScalar(1 - w).addScaledVector(_U2, w).normalize();
    }
  }
  // Final sign pass. The flat axis has no front or back, so pick the sign that agrees with the neighbour along the sock and,
  // at the heel, with the previous frame. Without this the axis can flip when a sock tilts through horizontal, which
  // mirrors its print and swaps its lit side.
  for (let i = anchor + 1; i < n; i++) if (Fs[i].dot(Fs[i - 1]) < 0) Fs[i].negate();
  for (let i = anchor - 1; i >= 0; i--) if (Fs[i].dot(Fs[i + 1]) < 0) Fs[i].negate();
  const post = s[mem + "Post"] || (s[mem + "Post"] = Fs[anchor].clone());
  if (post.dot(Fs[anchor]) < 0) for (let i = 0; i < n; i++) Fs[i].negate();
  post.copy(Fs[anchor]);
}

// Each point is a flat disc shaped like the sock around it: wide across the sock, thin through it, short along it.
// Collisions use these discs, so socks that look separate really are, whichever way they are lying.
const FRM = new Float32Array(MAXP * 9);   // per point: along (3), across (3), thin direction (3)
const RW = new Float32Array(MAXP);        // per point: half-width
const PT = Array.from({ length: SEG }, () => new THREE.Vector3()), PF = Array.from({ length: SEG }, () => new THREE.Vector3()), _S = new THREE.Vector3();
function updateFrames(s) {
  for (let i = 0; i < SEG; i++) {
    const lo = (s.p0 + Math.max(0, i - 1)) * 3, hi = (s.p0 + Math.min(SEG - 1, i + 1)) * 3;
    PT[i].set(pos[hi] - pos[lo], pos[hi + 1] - pos[lo + 1], pos[hi + 2] - pos[lo + 2]).normalize();
  }
  transportFlats(PT, PF, SEG, s, s.shape.hi, "memP");
  for (let i = 0; i < SEG; i++) {
    _S.crossVectors(PF[i], PT[i]);
    const o = (s.p0 + i) * 9;
    FRM[o] = PT[i].x; FRM[o + 1] = PT[i].y; FRM[o + 2] = PT[i].z;
    FRM[o + 3] = _S.x; FRM[o + 4] = _S.y; FRM[o + 5] = _S.z;
    FRM[o + 6] = PF[i].x; FRM[o + 7] = PF[i].y; FRM[o + 8] = PF[i].z;
  }
}
// how far the disc around point p reaches in the unit direction (ux, uy, uz)
function reachOf(p, ux, uy, uz) {
  const o = p * 9, w = RW[p], t = Math.max(w * THICK_RATIO, 0.02);
  const al = ux * FRM[o] + uy * FRM[o + 1] + uz * FRM[o + 2];
  const ac = ux * FRM[o + 3] + uy * FRM[o + 4] + uz * FRM[o + 5];
  const th = ux * FRM[o + 6] + uy * FRM[o + 7] + uz * FRM[o + 8];
  return 1 / Math.sqrt((ac / w) * (ac / w) + (th / t) * (th / t) + (al / ALONG) * (al / ALONG));
}
const widest = p => Math.max(RW[p], ALONG);

const CONTACT_FRICTION = 0.4;     // share of sliding speed kept at each contact
// Pushes point p along (nx, ny, nz) by `amount`. The push is a position correction only (it adds no speed),
// speed pointing into the contact is cancelled, and sliding speed is reduced by friction.
function contact(p, nx, ny, nz, amount) {
  const o = p * 3;
  let vx = pos[o] - prev[o], vy = pos[o + 1] - prev[o + 1], vz = pos[o + 2] - prev[o + 2];
  pos[o] += nx * amount; pos[o + 1] += ny * amount; pos[o + 2] += nz * amount;
  const vn = vx * nx + vy * ny + vz * nz;
  if (vn < 0) { vx -= vn * nx; vy -= vn * ny; vz -= vn * nz; }
  prev[o] = pos[o] - vx * CONTACT_FRICTION; prev[o + 1] = pos[o + 1] - vy * CONTACT_FRICTION; prev[o + 2] = pos[o + 2] - vz * CONTACT_FRICTION;
}

function collide(s) {
  for (let i = 0; i < SEG; i++) {
    const a = s.p0 + i, ax = a * 3;
    const cx = gx(pos[ax]), cy = gy(pos[ax + 1]), cz = gz(pos[ax + 2]);
    for (let oz = Math.max(0, cz - 1); oz <= Math.min(GZ - 1, cz + 1); oz++)
      for (let oy = Math.max(0, cy - 1); oy <= Math.min(GY - 1, cy + 1); oy++)
        for (let ox = Math.max(0, cx - 1); ox <= Math.min(GX - 1, cx + 1); ox++) {
          for (let b = cellHead[(oz * GY + oy) * GX + ox]; b !== -1; b = nextIn[b]) {
            if (b === a) continue;
            const ob = Math.floor(b / SEG), sameSock = ob === (s.p0 / SEG);
            if (sameSock && Math.abs(b - a) <= 3) continue;
            const bx = b * 3, dx = pos[ax] - pos[bx], dy = pos[ax + 1] - pos[bx + 1], dz = pos[ax + 2] - pos[bx + 2];
            const far = widest(a) + widest(b), d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= far * far || d2 < 1e-10) continue;
            const d = Math.sqrt(d2), ux = dx / d, uy = dy / d, uz = dz / d;
            const overlap = reachOf(a, ux, uy, uz) + reachOf(b, ux, uy, uz) - d;
            if (overlap <= 0) continue;
            const other = socks[ob];
            if (!sameSock && !other.asleep && ob < s.i) continue;      // two awake socks are resolved once, by the lower-numbered one
            const share = other.asleep ? 1 : 0.5;                       // sleeping socks are solid ground
            contact(a, ux, uy, uz, overlap * share);
            if (!sameSock) {                                           // 'landed' means resting on the floor or on the pile, not bumping a sock that is also falling
              if (other.asleep || other.landed) s.landed = true;
              if (s.landed) other.landed = true;
            }
            if (!other.asleep) contact(b, -ux, -uy, -uz, overlap * 0.5);
          }
        }
    const fy = RM.Y0 + reachOf(a, 0, 1, 0);                              // room bounds, with floor friction
    if (pos[ax + 1] < fy) { contact(a, 0, 1, 0, fy - pos[ax + 1]); s.landed = true; }
    pos[ax] = Math.min(RM.X1 - 0.1, Math.max(RM.X0 + 0.1, pos[ax]));
    pos[ax + 2] = Math.min(-0.35, Math.max(RM.Z0 + 0.1, pos[ax + 2]));
  }
}
function step(h, iters) {
  for (const s of socks) {
    if (s.asleep) continue;
    planeNormal(s);
    let mx = 0, my = 0, mz = 0;
    for (let i = 0; i < SEG; i++) { const k = (s.p0 + i) * 3; mx += pos[k] - prev[k]; my += pos[k + 1] - prev[k + 1]; mz += pos[k + 2] - prev[k + 2]; }
    mx /= SEG; my /= SEG; mz /= SEG;
    const nx = s.pn.x, ny = s.pn.y, nz = s.pn.z;
    for (let i = 0; i < SEG; i++) {
      const k = (s.p0 + i) * 3;
      const id = s.landed ? 1 : INTERNAL;
      let vx = (pos[k] - prev[k] - mx) * id + mx, vy = (pos[k + 1] - prev[k + 1] - my) * id + my, vz = (pos[k + 2] - prev[k + 2] - mz) * id + mz;
      const dn = (vx * nx + vy * ny + vz * nz) * FLUTTER;
      const dmp = s.landed ? LANDED_DAMP : DAMP;
      vx = (vx - nx * dn) * dmp; vy = (vy - ny * dn) * dmp; vz = (vz - nz * dn) * dmp;
      prev[k] = pos[k]; prev[k + 1] = pos[k + 1]; prev[k + 2] = pos[k + 2];
      let px = 0, pz = 0;
      if (s.landed) { const dx = pos[k] - HEAP.x, dz = pos[k + 2] - HEAP.z; if (dx * dx + dz * dz < HEAP.reach * HEAP.reach) { px = -dx * HEAP.pull * h * h; pz = -dz * HEAP.pull * h * h; } }
      pos[k] += vx + px; pos[k + 1] += vy + GRAV * (s.landed ? LANDED_G : 1) * h * h; pos[k + 2] += vz + pz;
    }
  }
  buildHash();
  for (const s of socks) if (!s.asleep) updateFrames(s);
  for (let it = 0; it < iters; it++) for (const s of socks) {
    if (s.asleep) continue;
    const bk = s.landed ? BEND_LANDED : BEND_AIR;
    for (let i = 0; i < SEG - 1; i++) satisfy(s.p0 + i, s.p0 + i + 1, s.rest[i], 1);
    for (let i = 0; i < SEG - 2; i++) satisfy(s.p0 + i, s.p0 + i + 2, s.bend[i], bk);
    collide(s);
  }
}
// A sock that has stopped moving for a moment goes to sleep and becomes part of the solid pile.
function settle(dt) {
  for (const s of socks) {
    if (s.asleep) continue;
    let m = 0, lo = 1e9, hi = -1e9;
    for (let i = 0; i < SEG; i++) {
      const k = (s.p0 + i) * 3;
      m = Math.max(m, Math.abs(pos[k] - prev[k]) + Math.abs(pos[k + 1] - prev[k + 1]) + Math.abs(pos[k + 2] - prev[k + 2]));
      lo = Math.min(lo, pos[k + 1]); hi = Math.max(hi, pos[k + 1]);
    }
    s.speed = m;
    s.since = s.landed && m < 0.012 ? (s.since || 0) + dt : 0;    // time spent landed and almost still
    s.still = s.landed && m < 0.004 ? s.still + dt : 0;
    // lock once nearly still and lying down; a sock that has been down for a while locks regardless, so nothing buzzes forever
    if ((s.still > 0.25 && hi - lo < 0.34) || s.still > 1 || s.since > 2.2) sleep(s);
  }
}
function sleep(s) {
  updateFrames(s);
  s.asleep = true;
  for (let i = 0; i < SEG; i++) { const k = (s.p0 + i) * 3; prev[k] = pos[k]; prev[k + 1] = pos[k + 1]; prev[k + 2] = pos[k + 2]; }
  if (s.mesh) rebuild(s);
}
function simulate(dt, sub = SUB, iters = ITER) { const h = dt / sub; for (let i = 0; i < sub; i++) step(h, iters); settle(dt); }

// ----- mesh -----
const spine = Array.from({ length: SEG }, () => new THREE.Vector3());
const tmpC = new THREE.CatmullRomCurve3(spine);
const pts = Array.from({ length: SAMPLES + 1 }, () => new THREE.Vector3());
const T = new THREE.Vector3(), side = new THREE.Vector3(), flatN = new THREE.Vector3(), tmpU = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0);

const TT = Array.from({ length: SAMPLES + 1 }, () => new THREE.Vector3()), FL = Array.from({ length: SAMPLES + 1 }, () => new THREE.Vector3());
// frame at sample i: T along the sock, flatN across its thin direction, side across its width
function frameAt(i) {
  T.copy(TT[i]); flatN.copy(FL[i]);
  side.crossVectors(flatN, T);
}
function rebuild(s) {
  for (let i = 0; i < SEG; i++) { const k = (s.p0 + i) * 3; spine[i].set(pos[k], pos[k + 1], pos[k + 2]); }
  for (let i = 0; i <= SAMPLES; i++) tmpC.getPoint(i / SAMPLES, pts[i]);
  for (let i = 0; i <= SAMPLES; i++) TT[i].subVectors(pts[Math.min(SAMPLES, i + 1)], pts[Math.max(0, i - 1)]).normalize();
  const anchorI = Math.round(s.shape.hs * SAMPLES);
  transportFlats(TT, FL, SAMPLES + 1, s, anchorI, "memM");
  const hi = s.shape.hi;
  const ox = spine[hi].x - (spine[0].x + spine[SEG - 1].x) / 2, oy = spine[hi].y - (spine[0].y + spine[SEG - 1].y) / 2, oz = spine[hi].z - (spine[0].z + spine[SEG - 1].z) / 2;
  const ol = Math.hypot(ox, oy, oz);
  if (ol > 0.02) s.out.set(ox / ol, oy / ol, oz / ol);
  frameAt(Math.round(s.shape.hs * SAMPLES));                      // put the heel cup on the outer edge of the bend
  // The heel sits on the outside of the bend. Decide that side once, as soon as the bend is clear, then keep it: a sock
  // never turns inside out, and re-deciding every frame made the heel jump between edges whenever the bend wobbled.
  if (!s.sgnSet) { const dir = side.dot(s.out); if (Math.abs(dir) > 0.2) { s.sgn = dir > 0 ? 1 : -1; s.sgnSet = true; } }
  if (s.lastFlat && s.lastFlat.dot(FL[anchorI]) < 0) s.flatFlips = (s.flatFlips || 0) + 1;
  (s.lastFlat || (s.lastFlat = new THREE.Vector3())).copy(FL[anchorI]);

  const arr = s.geo.attributes.position.array; let w = 0;
  const ring = (i, scale) => {
    frameAt(i);
    const tt = s.shape.tt(i / SAMPLES);
    const prof = 1 - 0.2 * Math.exp(-(((tt - 0.47) / 0.1) ** 2)) + 0.08 * Math.exp(-(((tt - 0.6) / 0.06) ** 2));  // narrower ankle, fuller heel
    const toe = tt > 0.86 ? Math.sqrt(Math.max(0, 1 - ((tt - 0.86) / 0.14) ** 2)) : 1;                            // round toe cap
    const a = RAD * s.k * prof * toe * scale * (1 + 0.03 * Math.sin(tt * 9 + s.ph * 2));
    const thick = 0.26 + 0.05 * Math.exp(-((tt / 0.06) ** 2)) + 0.05 * Math.exp(-(((tt - 0.6) / 0.07) ** 2));   // thin and flat, like cloth      // collapsed flat, open at the cuff, bulky heel
    for (let j = 0; j <= RING; j++) {
      const ang = (j / RING) * Math.PI * 2, c = Math.cos(ang), wr = 1 + 0.14 * Math.sin(tt * 13 + s.ph + 1.6 * c);   // wrinkles
      const cs = c * a * s.sgn, sn = Math.sin(ang) * a * thick * wr;
      arr[w++] = pts[i].x + side.x * cs + flatN.x * sn;
      arr[w++] = pts[i].y + side.y * cs + flatN.y * sn;
      arr[w++] = pts[i].z + side.z * cs + flatN.z * sn;
    }
  };
  ring(Math.round(INNER_DEPTH * SAMPLES), LIP);   // inner wall, a little way down the leg
  ring(0, LIP);                                   // lip of the cuff
  for (let i = 0; i <= SAMPLES; i++) ring(i, 1);  // outside of the sock
  if (s.mesh) {                                   // socks merged into the static pile have no mesh of their own
    s.mesh.castShadow = pos[(s.p0 + hi) * 3 + 1] < SHADOW_MAX_Y;
    s.mesh.receiveShadow = s.landed;
  }
  s.geo.attributes.position.needsUpdate = true;
  s.geo.computeVertexNormals();
  s.geo.computeBoundingSphere();
}
function newGeometry(s) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(RINGS * (RING + 1) * 3), 3));
  geo.setAttribute("uv", s.shape.uv); geo.setIndex(sharedIndex);
  return geo;
}
// Socks that are already at rest never change again, so they are drawn as one merged mesh per print instead of hundreds of meshes.
function attachStatic(list, room) {
  const groups = new Map();
  for (const s of list) {
    s.geo = newGeometry(s); rebuild(s);
    if (!groups.has(s.styleIdx)) groups.set(s.styleIdx, []);
    groups.get(s.styleIdx).push(s.geo);
    s.geo = null;
  }
  for (const [style, geos] of groups) {
    const merged = mergeBufferGeometries(geos, false);
    geos.forEach(g => g.dispose());
    const mesh = new THREE.Mesh(merged, getMats()[style]);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.pile = true;
    room.g.add(mesh);
  }
}
function attach(s) {
  const geo = newGeometry(s);
  s.geo = geo; s.mesh = new THREE.Mesh(geo, getMats()[s.styleIdx]);
  s.mesh.castShadow = true; s.mesh.receiveShadow = s.landed;
  pile.room.g.add(s.mesh); rebuild(s);
}

// ----- public -----
export const PILE_N = 16;   // kept for the room state shape

// Restores a pile that was simulated and saved earlier (see bakePile): every sock already at rest.
export function loadPile(data) {
  for (const r of data) {
    const shape = SHAPES[r.sh], p0 = socks.length * SEG;
    for (let i = 0; i < SEG * 3; i++) { pos[p0 * 3 + i] = r.p[i]; prev[p0 * 3 + i] = r.p[i]; }
    setRadii(p0, shape, r.k);
    const s = { p0, i: socks.length, rest: [], bend: [], shape, shapeIdx: r.sh, styleIdx: r.st, k: r.k, ph: r.ph, asleep: true, still: 0, landed: true, speed: 0,
      pn: new THREE.Vector3(...r.pn), out: new THREE.Vector3(...r.out), sgn: r.sgn, mesh: null, geo: null };
    socks.push(s); updateFrames(s);
  }
  settlePile();
  pile.warm = true;
}

// The pile was simulated with fat, round collision shapes, but the socks are drawn as thin cloth, so they ride on each other with
// gaps under them and edge socks hover above the floor. Settle every point down onto what is actually beneath it, lowest sock first:
// onto the floor, or onto the cloth of a sock below. Points with nothing under them sag, so socks drape over their neighbours.
function settlePile() {
  const thick = p => Math.max(RW[p] * THICK_RATIO, 0.02);
  const hi = k => { let y = 0; for (let i = 0; i < SEG; i++) y += pos[(k.p0 + i) * 3 + 1]; return y / SEG; };
  const order = socks.map((k, i) => i).sort((a, b) => hi(socks[a]) - hi(socks[b]));
  const done = [];
  for (const a of order) {
    const k = socks[a], drop = [];
    for (let i = 0; i < SEG; i++) {
      const p = k.p0 + i, o = p * 3, ti = thick(p);
      let rest = RM.Y0 + ti + 0.004;
      for (const q of done) {
        for (let j = 0; j < SEG; j++) {
          const r = q.p0 + j, ro = r * 3, dx = pos[ro] - pos[o], dz = pos[ro + 2] - pos[o + 2], reach = Math.max(RW[p], RW[r]) * 0.9;
          if (dx * dx + dz * dz < reach * reach) rest = Math.max(rest, pos[ro + 1] + thick(r) + ti + 0.004);
        }
      }
      drop.push(Math.min(pos[o + 1], rest));
    }
    for (let i = 0; i < SEG; i++) {                         // cloth does not fold sharply: neighbouring points stay within a step of each other
      const o = (k.p0 + i) * 3 + 1;
      pos[o] = drop[i]; prev[o] = drop[i];
    }
    updateFrames(k); done.push(k);
  }
}

// Dev-only, in pieces so no single call runs for long: bakeStep adds socks and simulates, bakePolish settles at high quality.
export function bakeStep(steps, total) {
  for (let k = 0; k < steps; k++) {
    if (socks.length < total && k % 5 === 0) for (let j = 0; j < 4 && socks.length < total; j++) spawn(true);
    simulate(1 / 30, 2, 3);
  }
  return { socks: socks.length, awake: socks.filter(q => !q.asleep).length };
}
export function bakePolish(steps) {
  for (let n = 0; n < steps; n++) simulate(1 / 60, 3, 6);
  return { socks: socks.length, awake: socks.filter(q => !q.asleep).length };
}
export function bakeExport() {
  socks.forEach(k => { if (!k.asleep) sleep(k); });
  const r = v => Math.round(v * 10000) / 10000;
  return socks.map(k => ({ sh: k.shapeIdx, st: k.styleIdx, k: r(k.k), ph: r(k.ph), pn: k.pn.toArray().map(r), out: k.out.toArray().map(r), sgn: k.sgn,
    p: Array.from(pos.subarray(k.p0 * 3, (k.p0 + SEG) * 3), r) }));
}

// Dev-only: settles the pile at high quality, then returns it in the format loadPile reads.
export function bakePile() {
  for (let n = 0; n < 900 && socks.some(k => !k.asleep); n++) simulate(1 / 60, 3, 6);
  socks.forEach(k => { if (!k.asleep) sleep(k); });
  const r = v => Math.round(v * 10000) / 10000;
  return socks.map(k => ({ sh: k.shapeIdx, st: k.styleIdx, k: r(k.k), ph: r(k.ph), pn: k.pn.toArray().map(r), out: k.out.toArray().map(r), sgn: k.sgn,
    p: Array.from(pos.subarray(k.p0 * 3, (k.p0 + SEG) * 3), r) }));
}

export function warmPile() {
  let made = 0, steps = 0;
  const chunk = () => {
    for (let i = 0; i < 3 && made < PRE_PILE; i++, made++) spawn(true);
    for (let k = 0; k < 10; k++, steps++) simulate(1 / 30, 2, 3);
    const busy = made < PRE_PILE || socks.some(s => !s.asleep);
    if (busy && steps < 2200) setTimeout(chunk, 0);
    else { socks.forEach(k => { if (!k.asleep && (k.speed || 0) < 0.004) sleep(k); }); pile.warm = true; }   // the rest keep settling once the window is open
  };
  chunk();
}

// Starts a short fall of `n` socks onto the pile (called each time the sock room opens).
export function startRain(n) { pile.toDrop = n; pile.timer = 0.5; }

export function updateSocks(room, dt, spawning) {
  if (!room.socks || !pile.warm) return;                    // the pile is still settling in the background: show nothing rather than frozen socks
  if (pile.room !== room) {
    pile.room = room;
    attachStatic(socks.filter(k => k.asleep), room);
    socks.filter(k => !k.asleep).forEach(attach);
  }
  pile.timer -= dt;
  if (spawning && pile.toDrop > 0 && pile.timer <= 0) { spawn(false); pile.toDrop--; pile.timer = 0.6 + Math.random() * 0.5; }
  simulate(Math.min(dt, 1 / 30), 2, 4);
  for (const s of socks) if (!s.asleep && s.mesh) rebuild(s);
}

// Dev-only: lets the console check how many socks exist and how many have settled.
export const debugFlips = () => socks.filter(k => k.flatFlips).map(k => ({ i: k.i, asleep: k.asleep, sgn: 0, flat: k.flatFlips || 0 }));
export const debugSocks = () => ({ total: socks.length, asleep: socks.filter(k => k.asleep).length, warm: pile.warm,
  heapTop: (() => { let t = -9; for (const k of socks) if (k.asleep) for (let i = 0; i < SEG; i++) t = Math.max(t, pos[(k.p0 + i) * 3 + 1]); return Math.round((t - RM.Y0) * 100) / 100; })(),
  fallSpeeds: socks.filter(k => !k.asleep && !k.landed).map(k => Math.round((k.speed || 0) * 180 * 10) / 10) });

// Dev-only: counts pairs of points from different socks whose discs still overlap, and by how much.
export const debugOverlap = () => {
  const n = socks.length * SEG; let pairs = 0, bad = 0, worst = 0;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    if (Math.floor(a / SEG) === Math.floor(b / SEG)) continue;
    const dx = pos[a * 3] - pos[b * 3], dy = pos[a * 3 + 1] - pos[b * 3 + 1], dz = pos[a * 3 + 2] - pos[b * 3 + 2];
    const far = widest(a) + widest(b), d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= far * far || d2 < 1e-10) continue;
    const d = Math.sqrt(d2), ov = reachOf(a, dx / d, dy / d, dz / d) + reachOf(b, dx / d, dy / d, dz / d) - d;
    pairs++; if (ov > 0.02) bad++; worst = Math.max(worst, ov);
  }
  return { socks: socks.length, nearPairs: pairs, overlapping: bad, worst: Math.round(worst * 1000) / 1000 };
};

// Dev-only: how many landed socks are still moving, and how fast.
export const debugRest = () => {
  const L = socks.filter(k => !k.asleep && k.landed);
  const sp = L.map(k => (k.speed || 0) * 180);   // approx units per second
  return { awakeLanded: L.length, meanSpeed: Math.round(sp.reduce((a, b) => a + b, 0) / (sp.length || 1) * 100) / 100, over0_3: sp.filter(v => v > 0.3).length, stillTimers: L.slice(0, 8).map(k => Math.round(k.still * 100) / 100) };
};

// Dev-only: position of one point of a sock, to watch a single sock frame by frame.
export const debugPoint = (i, p = 6) => { const k = socks[i]; if (!k) return null; const o = (k.p0 + p) * 3; return { x: pos[o], y: pos[o + 1], z: pos[o + 2], asleep: k.asleep, landed: k.landed }; };
export const debugPickLanding = () => { const k = socks.find(q => !q.asleep && q.landed && q.i >= 190); return k ? k.i : -1; };

export const debugLandedIds = () => socks.filter(q => !q.asleep && q.landed).map(q => q.i);

// Dev-only: socks that are frozen (or heavily damped) high above the pile, i.e. stopped in mid-air.
export const debugFloating = (minHeight = 1.5) => {
  const out = [];
  for (const k of socks) {
    let lo = 1e9; for (let i = 0; i < SEG; i++) lo = Math.min(lo, pos[(k.p0 + i) * 3 + 1]);
    if (lo - RM.Y0 > minHeight && (k.asleep || k.landed)) out.push({ i: k.i, asleep: k.asleep, landed: k.landed, height: Math.round((lo - RM.Y0) * 100) / 100 });
  }
  return out;
};
