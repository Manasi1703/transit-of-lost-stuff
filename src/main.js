import "./lib/sound.js";
import * as THREE from "three";
import { gsap } from "gsap";
import "./style.css";
import { rnd, setSeed } from "./lib/random.js";
import { canvasOf } from "./lib/canvas.js";
import { scenes } from "./windows/scenes.js";
import { loadWindowModel } from "./windows/model.js";
import { exhibits } from "./windows/exhibits.js";
import { WIN, windowCanvas, drawWindow, labelCanvas } from "./windows/windowArt.js";
import { RM } from "./rooms/dimensions.js";
import { surfaceTexture } from "./rooms/surfaces.js";
import { PILE_N, updateSocks, warmPile, loadPile, startRain, bakePile, bakeStep, bakePolish, bakeExport, debugSocks, debugOverlap, debugFlips, debugRest, debugPoint, debugPickLanding, debugLandedIds, debugFloating } from "./rooms/socks.js";
import pileData from "./rooms/pile.json";
import { createPigeons, PIGEON_SCENE, loadPigeon, pigeonReady, pigeonChorus } from "./rooms/pigeons.js";
import { createEmails, EMAIL_SCENE, emailRustle } from "./rooms/emails.js";
import { createDandelions, DANDELION_SCENE, grassRustle } from "./rooms/dandelions.js";
import { createTerms, TERMS_SCENE } from "./rooms/terms.js";
import { isScopeHeld, setHint, showScope, hideScope, moveScope, drawScope } from "./windows/scopeView.js";
import { createEcho, ECHO_SCENE } from "./rooms/echo.js";
import { showRetort, hideRetort, isRetortOpen } from "./windows/retortView.js";
import { showerAudio } from "./echo/showerAudio.js";
import { mountSoundToggle } from "./windows/soundToggle.js";
import { mountEntry } from "./windows/entry.js";
import { showMail, hideMail, isMailOpen as isEmailOpen } from "./windows/mailView.js";
import { showWish, hideWish, isWishOpen } from "./windows/wishView.js";
const isMailOpen = () => isEmailOpen() || isWishOpen() || isRetortOpen();   // either reader is up: the room behind it stops reacting to the pointer
mountEntry();   // the entrance page, over the hallway until you go in
// A note at the foot of the hallway saying how it works, until the first window has been opened.
const hallHint = document.createElement("div"); hallHint.className = "hall-hint";
hallHint.innerHTML = `<span>Scroll to walk</span><i></i><span>Click a window to look inside</span>`;
document.body.append(hallHint);
mountSoundToggle();   // a speaker button, always on screen, that silences the whole site
loadPigeon();   // the flock's model loads in the background; its window stays plain glass until it is in
for (const ev of ["pointerdown", "keydown", "touchend"]) addEventListener(ev, () => { pigeonChorus.unlock(); emailRustle.unlock(); grassRustle.unlock(); showerAudio.unlock(); }, { passive: true });   // browsers only allow sound after a gesture

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// The paintings that hang in the back of each room (the window glass itself is drawn in windows/windowArt.js).
const roomCache = scenes.map(([, paint]) => canvasOf(212, 406, paint));
// The window layout below draws on the seeded random sequence, which the paintings above also use. Pinning the sequence here, at the value it had
// when the hallway was laid out the way it is now, keeps every window where it is no matter how the paintings change.
setSeed(1380254658);

// One texture per window; they start shut and are only redrawn while one is being opened.
const panes = scenes.map((_, i) => {
  const c = windowCanvas(), g = c.getContext("2d"); drawWindow(g, i, 0, false, i === 0 || i === PIGEON_SCENE || i === EMAIL_SCENE || i === DANDELION_SCENE ? null : roomCache[i]);   // the sock, pigeon and email rooms have no painting: its glass is plain until the live room is in range
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
  return { g, tex };
});
const textures = panes.map(p => p.tex);
const hung = [];   // { s, scene } for every window placed in the tunnel

// ---------- renderer ----------
const canvas = document.getElementById("gl");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.setClearColor(0xf3f0ea, 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf3f0ea, 12, 75);
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 300);

// ---------- path: closed loop that bends left/right and rises/falls ----------
const ctrl = [];
for (let k = 0; k < 14; k++) {
  const a = (k / 14) * Math.PI * 2;
  const r = 70 + Math.sin(k * 1.9) * 16;
  ctrl.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(k * 1.3) * 5, Math.sin(a) * r));
}
const curve = new THREE.CatmullRomCurve3(ctrl, true, "centripetal");
const L = curve.getLength();
const WORLD_UP = new THREE.Vector3(0, 1, 0);
function frameAt(t, out) {
  t = ((t % 1) + 1) % 1;
  out.p.copy(curve.getPointAt(t));
  out.t.copy(curve.getTangentAt(t));
  out.r.crossVectors(out.t, WORLD_UP).normalize();
  out.u.crossVectors(out.r, out.t).normalize();
  return out;
}
const mkFrame = () => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() });

// ---------- cross-section: rounded rectangle, sampled by arc length ----------
const W = 5.5, H = 5.2, R = 0.9;
const FLOOR_Y = -2.3, SPRING_Y = 0.5, ARCH_H = 2.4;   // wall height 2.8, arch rises 2.4
const section = (() => {
  const raw = [];
  const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 24; i++) { const a = a0 + (a1 - a0) * i / 24; raw.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); } };
  const hw = W / 2, hh = H / 2, P = Math.PI;
  // flat floor, straight walls, arched ceiling; counter-clockwise from floor centre
  raw.push([0, FLOOR_Y], [hw, FLOOR_Y], [hw, SPRING_Y]);
  for (let i = 1; i < 120; i++) { const a = (i / 120) * P; raw.push([Math.cos(a) * hw, SPRING_Y + Math.sin(a) * ARCH_H]); }
  raw.push([-hw, SPRING_Y], [-hw, FLOOR_Y], [0, FLOOR_Y]);
  const cum = [0];
  for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const perim = cum[cum.length - 1];
  const at = u => {
    const d = (((u % 1) + 1) % 1) * perim;
    let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
    const f = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    return [raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * f, raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * f];
  };
  return { at, perim };
})();
const PERIM = section.perim;
// grid cells: each wall is exactly one cell tall, the arch is 3 cells, the floor 2
const WALL = SPRING_Y - FLOOR_Y, ARCH = PERIM - W - 2 * WALL;
const SEG = [[W / 2, 1], [WALL, 1], [ARCH, 3], [WALL, 1], [W / 2, 1]];
const cellOf = u => { let d = (((u % 1) + 1) % 1) * PERIM, c = 0; for (const [len, n] of SEG) { if (d <= len) return c + d / len * n; d -= len; c += n; } return c; };
const uOfCell = cell => { let d = 0, c = 0; for (const [len, n] of SEG) { if (cell <= c + n) return (d + (cell - c) / n * len) / PERIM; d += len; c += n; } return 0; };

let gridMat;
// ---------- tunnel grid ----------
const RINGS = 1400, AROUND = 180;
const CELL_S = L / Math.round(L / 2.6);      // rib spacing that tiles the loop exactly
const CELL_U = 1;                             // uv.x is already in cells
{
  const pos = new Float32Array((RINGS + 1) * (AROUND + 1) * 3);
  const uv = new Float32Array((RINGS + 1) * (AROUND + 1) * 2);
  const sec = []; for (let j = 0; j <= AROUND; j++) sec.push(section.at(j / AROUND));
  const f = mkFrame(); let pi = 0, ui = 0;
  for (let i = 0; i <= RINGS; i++) {
    frameAt(i / RINGS, f);
    for (let j = 0; j <= AROUND; j++) {
      const [x, y] = sec[j];
      pos[pi++] = f.p.x + f.r.x * x + f.u.x * y;
      pos[pi++] = f.p.y + f.r.y * x + f.u.y * y;
      pos[pi++] = f.p.z + f.r.z * x + f.u.z * y;
      uv[ui++] = j === AROUND ? 7 : cellOf(j / AROUND);   // close the seam at 7, not wrap to 0
      uv[ui++] = (i / RINGS) * L;
    }
  }
  const idx = [];
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < AROUND; j++) {
    const a = i * (AROUND + 1) + j, b = a + AROUND + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uCell: { value: new THREE.Vector2(CELL_U, CELL_S) }, uHole: { value: new THREE.Vector4(0, 0, 0, 0) }, uOpen: { value: 0 }, uLen: { value: CELL_S * 0.94 } },
    vertexShader: `
      varying vec2 vUv; varying float vDist;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform vec2 uCell; uniform float uOpen; uniform vec4 uHole; uniform float uLen; varying vec2 vUv; varying float vDist;
      void main(){
        if (uHole.w > 0.5) {                       // cut the open window's arched opening out of the wall
          float lx = (vUv.y - uHole.x) / uLen + 0.5;
          float lu = (vUv.x - uHole.y) * uHole.z / 0.94 + 0.5;
          vec2 px = vec2(lx * ${WIN.W.toFixed(2)}, (1.0 - lu) * ${WIN.H.toFixed(2)});
          bool inRect = px.x > ${WIN.gx0.toFixed(2)} && px.x < ${WIN.gx1.toFixed(2)} && px.y > ${WIN.spring.toFixed(2)} && px.y < ${WIN.gBottom.toFixed(2)};
          bool inArch = px.y <= ${WIN.spring.toFixed(2)} && distance(px, vec2(${WIN.cx.toFixed(2)}, ${WIN.spring.toFixed(2)})) < ${WIN.glassR.toFixed(2)};
          if (inRect || inArch) discard;
        }
        vec2 g = vUv / uCell;
        vec2 w = fwidth(g);
        vec2 f = abs(fract(g - 0.5) - 0.5) / max(w * 1.1, 1e-4);
        float k = floor(g.x + 0.5);                          // nearest lengthwise line: 0/7 floor centre, 1 and 6 the floor corners, 2 and 5 the springs, 3-4 ceiling
        float keep = (k < 1.5 || (k > 2.5 && k < 4.5) || k > 5.5) ? 1.0 : 0.0;
        float line = max((1.0 - min(f.x, 1.0)) * keep, 1.0 - min(f.y, 1.0));
        float fade = exp(-vDist * 0.03);
        gl_FragColor = vec4(mix(vec3(0.953, 0.941, 0.918), vec3(0.66), line * fade * (1.0 - uOpen)), 1.0);
      }`
  });
  gridMat = mat; scene.add(new THREE.Mesh(geo, mat));
}

// ---------- images glued to the walls, floor and ceiling ----------
const findU = (tx, ty) => { let best = 0, bd = 1e9; for (let i = 0; i < 600; i++) { const [x, y] = section.at(i / 600); const d = (x - tx) ** 2 + (y - ty) ** 2; if (d < bd) { bd = d; best = i / 600; } } return best; };
const sides = [
  { u: findU(-W / 2, (FLOOR_Y + SPRING_Y) / 2), span: SPRING_Y - FLOOR_Y, flipX: false, flipY: true },  // left wall
  { u: findU(W / 2, (FLOOR_Y + SPRING_Y) / 2),  span: SPRING_Y - FLOOR_Y, flipX: true,  flipY: false }  // right wall
];
const f2 = mkFrame();
function patch(s0, u0, len, hgt, side, tex, material) {
  const SX = 24, SY = 8, inset = 0.985;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= SX; i++) {
    frameAt((s0 + (i / SX - 0.5) * len) / L, f2);
    for (let j = 0; j <= SY; j++) {
      const [x, y] = section.at(u0 + (j / SY - 0.5) * hgt / PERIM);
      pos.push(f2.p.x + (f2.r.x * x + f2.u.x * y) * inset, f2.p.y + (f2.r.y * x + f2.u.y * y) * inset, f2.p.z + (f2.r.z * x + f2.u.z * y) * inset);
      uv.push(side.flipX ? 1 - i / SX : i / SX, side.flipY ? 1 - j / SY : j / SY);
    }
  }
  for (let i = 0; i < SX; i++) for (let j = 0; j < SY; j++) { const a = i * (SY + 1) + j, b = a + SY + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, material || new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  scene.add(m); return m;
}
const wallPt = (s, cell) => { const f = frameAt(s / L, mkFrame()), [x, y] = section.at(uOfCell(cell)); return f.p.clone().addScaledVector(f.r, x).addScaledVector(f.u, y); };
// How much the wall's surface is stretched (or squeezed) along the tunnel at ring s: 1 on a straight stretch, more on the outside of a bend. A window's glass follows the wall, but its frame is a rigid model, so they only fit where this is close to 1.
const wallStretch = (s, cell) => wallPt(s + 0.05, cell).distanceTo(wallPt(s - 0.05, cell)) / 0.1;
const wallOff = (sMid, cell) => Math.max(...[-1, 0, 1].map(k => Math.abs(wallStretch(sMid + k * CELL_S * 0.47, cell) - 1)));
const LIFT = 0.5 / WALL;   // raise wall windows 0.5 units off the sill toward eye level (camera sits ~0.15 above the path)
{
  // sparse: roughly one window every few cells, never two in the same ring
  const slots = [
    { side: sides[1], cell: 1.5 + LIFT, size: WALL, w: 0.5 },
    { side: sides[0], cell: 5.5 - LIFT, size: WALL, w: 0.5 }
  ];
  const FIRST = [3, 5, 7, 9, 11, 13];   // rings of the four live rooms (socks, pigeons, emails, dandelions): every ring up to 10 has a true wall and the tunnel bends sharply after ring 12, so they sit close together before it, two rings apart
  const rings = Math.round(L / CELL_S), cands = []; let gap = 0;
  for (let k = 3; k < rings && cands.length < scenes.length; k++) {   // one window per room, then the hallway ends   // start a few rings in, so the first window is ahead of the camera on load instead of beside it
    if (cands.length < FIRST.length ? k < FIRST[cands.length] : (gap-- > 0 || rnd() > 0.45)) continue;   // the first four windows go on fixed rings; the rest are scattered
    let r = rnd(), sl = slots[0]; for (const x of slots) { if (r < x.w) { sl = x; break; } r -= x.w; }
    const sMid = (k + 0.5) * CELL_S, sc = cands.length % scenes.length;   // sc: the room this window will show (rooms go in order: 1 socks, 2 pigeons, 3 emails, 4 dandelions, then the painted ones)
    if (sc === DANDELION_SCENE) sl = slots[1];   // the dandelion window is always on the left wall
    if (sc === TERMS_SCENE) sl = slots[0];   // and the terms window on the opposite one
    // The four live rooms need a spot where the wall is true: a window's glass follows the wall but its frame is a rigid model, so on the outside of a bend the glass stretches past the frame. Such spots are skipped.
    if (sc <= ECHO_SCENE && wallOff(sMid, sl.cell) > (sc >= DANDELION_SCENE ? 0.1 : 0.14)) continue;
    cands.push({ k, sMid, sl });
    gap = 1 + Math.floor(rnd() * 2);   // leave 1-2 empty cells after each window
  }
  cands.forEach(({ k, sMid, sl }, i) => {
    // The wall is a little stretched or squeezed here, but the window frame is a rigid model: shorten (or lengthen) the glass, in tunnel units, by the same amount so it is exactly as long as the frame.
    const scene = i % scenes.length, len = CELL_S * 0.94 / wallStretch(sMid, sl.cell), mesh = patch(sMid, uOfCell(sl.cell), len, sl.size * 0.94, sl.side, textures[scene]);
    hung.push({ s: sMid, scene, mesh, cell: sl.cell, size: sl.size, k, len });
    // the name goes on the wall in the cell before the alcove, so a person walking forward reads it first and then reaches the window
    const crowded = i > 0 && k - cands[i - 1].k < 2 && cands[i - 1].sl.cell === sl.cell;   // the window before is right next door: its own window would sit under this name, so the name goes after the alcove instead
    patch(crowded ? sMid + CELL_S : sMid - CELL_S, uOfCell(sl.cell), CELL_S * 0.8, 1.0, sl.side, labelCanvas(scene, CELL_S * 0.8, 1.0));
  });
}

// ---------- the end of the hallway, for now: a wall across the tunnel after the last room ----------
const END_S = hung[hung.length - 1].s + CELL_S * 2.2;
{
  const pts = []; for (let i = 0; i < 240; i++) { const [x, y] = section.at(i / 240); pts.push(new THREE.Vector2(x, y)); }
  const geo = new THREE.ShapeGeometry(new THREE.Shape(pts), 1), top = SPRING_Y + ARCH_H, f = frameAt(END_S / L, mkFrame()), pos = geo.attributes.position, uv = [];
  for (let i = 0; i < pos.count; i++) {   // the tunnel's own cross-section, stood up at END_S
    const x = pos.getX(i), y = pos.getY(i), p = f.p.clone().addScaledVector(f.r, x).addScaledVector(f.u, y);
    uv.push((x + W / 2) / W, (y - FLOOR_Y) / (top - FLOOR_Y)); pos.setXYZ(i, p.x, p.y, p.z);
  }
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeBoundingSphere();
  const c = document.createElement("canvas"); c.width = 1100; c.height = 1040;
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
  const draw = () => {
    const g = c.getContext("2d"), eye = (1 - (0.15 - FLOOR_Y) / (top - FLOOR_Y)) * c.height;   // the camera's eye level on the wall
    g.fillStyle = "#f3f0ea"; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = "#a8a8a8"; g.lineWidth = 3; g.beginPath();
    for (let i = 0; i <= 240; i++) { const [x, y] = section.at(i / 240), px = (x + W / 2) / W * c.width, py = (1 - (y - FLOOR_Y) / (top - FLOOR_Y)) * c.height; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke();
    g.fillStyle = "#1b1109"; g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.font = '600 22px "Aspekta", system-ui, sans-serif'; g.fillText("NO.007", c.width / 2, eye - 78);
    g.font = '600 54px "Aspekta", system-ui, sans-serif'; g.fillText("MORE ROOMS", c.width / 2, eye - 16); g.fillText("COMING SOON", c.width / 2, eye + 46);
    g.fillStyle = "#6f6f6b"; g.font = '500 20px "Aspekta", system-ui, sans-serif'; g.fillText("The hallway continues when they are finished.", c.width / 2, eye + 96);
    tex.needsUpdate = true;
  };
  draw(); if (document.fonts) document.fonts.ready.then(draw);
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
}

// ---------- click a window: camera turns to face it, sashes open, a recessed room appears behind ----------
const active = (() => {
  const c = windowCanvas();
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
  return { g: c.getContext("2d"), tex };
})();
const F = { t: 0, open: 0, win: null, room: null, busy: false, posB: new THREE.Vector3() };
const rooms = new Map();
const aimer = new THREE.PerspectiveCamera();

function quad(a, b, c, d, mat) {            // a,b on the front edge; d,c on the back edge
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
// ---------- rooms behind the windows: a real 3D white room, seen only through the arched opening ----------
function surfaceMat(wU, hU, opts) {
  return new THREE.MeshLambertMaterial({ map: surfaceTexture(wU, hU, opts), side: THREE.DoubleSide });
}

function buildRoom(h) {
  const g = new THREE.Group(), { X0, X1, Y0, Y1, Z0 } = RM, Z1 = 0;
  // Surfaces carry baked shading: brighter toward the window, darker toward the back, with soft creases at every corner.
  const rw = X1 - X0, rh = Y1 - Y0, rd = -Z0;
  const wall = (mesh) => { if (h.scene === ECHO_SCENE) return; mesh.receiveShadow = true; g.add(mesh); };   // the echo room is only its pane of glass: the white box behind it would show past the window's frame
  wall(quad([X0, Y0, Z1], [X1, Y0, Z1], [X1, Y0, Z0], [X0, Y0, Z0],
    surfaceMat(rw, rd, { c0: "#fcfbf8", c1: "#eae7df", dir: "v", edges: [0.34, 0.34, 0, 0.3] })));                  // floor
  wall(quad([X0, Y0, Z0], [X1, Y0, Z0], [X1, Y1, Z0], [X0, Y1, Z0],
    surfaceMat(rw, rh, { c0: "#eeece6", c1: "#fcfcfa", dir: "v", edges: [0.2, 0.2, 0.42, 0] })));                    // back
  wall(quad([X0, Y0, Z1], [X0, Y0, Z0], [X0, Y1, Z0], [X0, Y1, Z1],
    surfaceMat(rd, rh, { c0: "#fcfbf9", c1: "#e8e5de", dir: "u", edges: [0, 0.22, 0.4, 0] })));                       // left
  wall(quad([X1, Y0, Z0], [X1, Y0, Z1], [X1, Y1, Z1], [X1, Y1, Z0],
    surfaceMat(rd, rh, { c0: "#e6e3dc", c1: "#fbfaf8", dir: "u", edges: [0.22, 0, 0.4, 0] })));                       // right
  wall(quad([X0, Y1, Z0], [X1, Y1, Z0], [X1, Y1, Z1], [X0, Y1, Z1],
    surfaceMat(rw, rd, { c0: "#eeede9", c1: "#f7f6f3", dir: "v", edges: [0.2, 0.2, 0.2, 0.1] })));                    // ceiling
  const hemi = new THREE.HemisphereLight(0xffffff, 0xe6e2d8, 0.25); g.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 0.5); sun.position.set(-0.7, 8, 1.6);   // nearly overhead, so a shadow always lands right under its sock
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 22 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 4;
  const key = new THREE.DirectionalLight(0xfff4e6, 0.55); key.position.set(2.5, 2.5, 3); g.add(key);   // low side light from the window, so folds and bulges pick up shading
  const aim = new THREE.Object3D(); aim.position.set(0.1, Y0, -2.2); g.add(aim); sun.target = aim; g.add(sun);

  let socks = null, pigeons = null, emails = null, terms = null;
  if (h.scene === 0) socks = { list: [], timer: 0, height: new Float32Array(PILE_N * PILE_N) };
  else if (h.scene === PIGEON_SCENE) pigeons = createPigeons(g, RM);
  else if (h.scene === EMAIL_SCENE) emails = createEmails(g, RM);   // envelopes flutter in and pile up   // live 3D flock instead of a painting
  else if (h.scene === DANDELION_SCENE) emails = createDandelions(g, RM);   // same hover / pick / update interface as the email pit, so the pointer code is shared
  else if (h.scene === ECHO_SCENE) emails = createEcho(g, RM, h);
  else if (h.scene === TERMS_SCENE) terms = createTerms(g, RM);   // endless paper, and a magnifying glass to read it with
  else {
    const art = roomCache[h.scene], aw = 2.2, ah = aw * art.height / art.width;
    const t = new THREE.CanvasTexture(art); t.encoding = THREE.sRGBEncoding;
    g.add(quad([-aw / 2, Y0 + 0.1, Z0 + 0.01], [aw / 2, Y0 + 0.1, Z0 + 0.01], [aw / 2, Y0 + 0.1 + ah, Z0 + 0.01], [-aw / 2, Y0 + 0.1 + ah, Z0 + 0.01],
      new THREE.MeshBasicMaterial({ map: t })));
  }

  const f = frameAt(h.s / L, mkFrame());
  const [x, y] = section.at(uOfCell(h.cell));
  const Pw = f.p.clone().addScaledVector(f.r, x).addScaledVector(f.u, y);
  const sgn = Math.sign(x), n = f.r.clone().multiplyScalar(-sgn), xa = f.t.clone().multiplyScalar(-sgn);
  g.matrixAutoUpdate = false;
  g.matrix.makeBasis(xa, f.u, n).setPosition(Pw.clone().addScaledVector(n, -0.08));   // a hair behind the wall, so the room's front edges can't poke through it as white slivers
  g.matrixWorldNeedsUpdate = true;
  g.visible = false; scene.add(g);
  return { g, P: Pw, n, up: f.u.clone(), xa, focus: Pw.clone().addScaledVector(n, -3).addScaledVector(f.u, -0.1), socks, pigeons, emails, terms, lights: [[hemi, 0.25], [sun, 0.35], [key, 0.3]] };
}

// ---------- the sliding window model, hung on every wall window ----------
scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c6, 0.3));
const sunHall = new THREE.DirectionalLight(0xfff6ea, 0.5); sunHall.position.set(-2, 3, 2); scene.add(sunHall);
loadWindowModel().then(proto => {
  for (const h of hung) {
    const f = frameAt(h.s / L, mkFrame()), [x, y] = section.at(uOfCell(h.cell));
    const Pw = f.p.clone().addScaledVector(f.r, x).addScaledVector(f.u, y), sgn = Math.sign(x);
    const n = f.r.clone().multiplyScalar(-sgn), xa = f.t.clone().multiplyScalar(-sgn);
    const w = proto.make(); w.group.matrixAutoUpdate = false;
    w.group.matrix.makeBasis(xa, f.u, n).setPosition(Pw.addScaledVector(n, proto.depth / 2 - 0.02));
    if (h.scene === ECHO_SCENE) w.group.traverse(o => { o.renderOrder = 20; });   // drawn after the fogged pane behind it, so the sash bars stay in front of the glass
    scene.add(w.group); h.win = w;
  }
});

const clickables = hung;
const meshToWin = new Map(clickables.map(h => [h.mesh, h]));
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pickAt(px, py) {
  ndc.set(px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(clickables.map(h => h.mesh), false)[0];
  return hit && hit.distance < 30 ? meshToWin.get(hit.object) : null;
}

const closeBtn = document.getElementById("close");
const infoPanels = [document.getElementById("info"), document.getElementById("info-r")];
const esc = t => t.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
function showInfo(scene) {
  const x = exhibits[scene]; if (!x) return;
  document.getElementById("info-no").textContent = x.no;
  document.getElementById("info-title").textContent = x.title;
  document.getElementById("info-body").innerHTML = x.about.map(t => `<p>${esc(t)}</p>`).join("");
  document.getElementById("info-facts").innerHTML = x.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");
  document.getElementById("info-credit").innerHTML = `<span>${esc(x.credit[0])}</span>${esc(x.credit[1])}`;
  scopePick.hidden = scene !== TERMS_SCENE; scopePick.style.visibility = "";
  infoPanels.forEach(p => p.classList.add("on"));
}
const hideInfo = () => { infoPanels.forEach(p => p.classList.remove("on")); scopePick.hidden = true; };
let lastOpen = -1;
function openWindow(h) {
  if (F.busy || F.win) return;
  if (h.scene === PIGEON_SCENE && !pigeonReady()) return;
  if (!rooms.has(h)) rooms.set(h, buildRoom(h));
  const room = rooms.get(h);
  F.win = h; F.room = room; F.busy = true; lastOpen = -1;
  hallHint.classList.add("gone");   // they have found out how it works
  canvas.classList.remove("pointing");   // the hand cursor from hovering the window would otherwise stay on while the room is open
  showInfo(h.scene);
  if (room.terms) setHint("Pick up the magnifying glass from the panel on the right");
  if (room.emails && room.emails.hint) setHint(room.emails.hint);
  if (room.emails && room.emails.onOpen) room.emails.onOpen();
  if (room.emails && room.emails.onOpen) room.emails.onOpen();
  if (room.pigeons) room.pigeons.wake();   // they hear the window, stop hooting and stare
  if (room.socks) startRain(4 + Math.floor(Math.random() * 2));   // a few socks fall each time the window opens
  room.g.children.filter(o => o.userData.clone).forEach(o => room.g.remove(o));   // the live pile attaches itself once the window is opened
  room.g.visible = true;
  gridMat.uniforms.uHole.value.set(h.s, h.cell, h.cell < 3 ? 1 : -1, 1); gridMat.uniforms.uLen.value = h.len;   // the opening in the wall is the same length as the glass
  h.mesh.material.map = active.tex; h.mesh.material.needsUpdate = true;
  gsap.timeline({ onComplete: () => { F.busy = false; closeBtn.hidden = false; } })
    .to(F, { t: 1, duration: 1.4, ease: "power2.inOut" }, 0)
    .to(F, { open: 1, duration: 1.0, ease: "power2.out" }, 0.6);
}
function closeWindow() {
  if (F.busy || !F.win) return;
  F.busy = true; closeBtn.hidden = true; hideInfo(); putScopeDown(); setHint(""); if (F.room.emails && F.room.emails.onClose) F.room.emails.onClose();
  gsap.timeline({ onComplete: () => {
      const h = F.win; h.mesh.material.map = textures[h.scene]; h.mesh.material.needsUpdate = true;
      F.room.g.visible = false; gridMat.uniforms.uHole.value.set(0, 0, 0, 0);
      if (F.room.pigeons) F.room.pigeons.calm();
      F.win = null; F.room = null; F.busy = false; px(0); py(0);
    } })
    .to(F, { open: 0, duration: 0.7, ease: "power2.in" }, 0)
    .to(F, { t: 0, duration: 1.2, ease: "power2.inOut" }, 0.4);
}
function drawActive() {
  if (!F.win || F.open === lastOpen) return;
  lastOpen = F.open; drawWindow(active.g, F.win.scene, F.open, true); active.tex.needsUpdate = true;
}
closeBtn.addEventListener("click", closeWindow);

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();
if (pileData.length) loadPile(pileData); else if (!location.search.includes("bake")) warmPile();   // a saved, settled pile loads instantly; without one it is simulated in the background

// ---------- scroll → travel ----------
// The artifact frame can't scroll its own page, so wheel / touch / keys drive travel directly.
const S = { travel: 0 };
let velTarget = 0, goal = 0;
const glide = gsap.quickTo(S, "travel", { duration: 1.2, ease: "power3.out" });
const push = dist => {
  lx(0); ly(0);   // walking on recentres the view
  goal = Math.min(END_S - 4, Math.max(0, goal + dist));   // the hallway starts at the entrance and stops just short of the wall at its end
  glide(goal);
  velTarget = Math.max(velTarget, Math.min(Math.abs(dist) / 4, 1.3));
};
addEventListener("wheel", e => {
  e.preventDefault();
  if (isMailOpen()) return;
  if (F.win) {   // looking into a room: a two-finger drag or the wheel turns the view; the X button, Esc or a click on the window leaves
    return;
  }
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
  push(e.deltaY * unit * 0.012);
}, { passive: false });
let touchY = null;
addEventListener("touchstart", e => { touchY = e.touches[0].clientY; }, { passive: true });
addEventListener("touchmove", e => {
  if (touchY === null) return;
  e.preventDefault();
  if (F.win) return;   // a finger drag on an open window is handled by the pointer drag below
  const y = e.touches[0].clientY;
  push((touchY - y) * 0.04);
  touchY = y;
}, { passive: false });
addEventListener("touchend", () => { touchY = null; });
addEventListener("keydown", e => {
  if (isMailOpen()) { if (e.key === "Escape") { e.preventDefault(); hideMail(); hideWish(); hideRetort(); } return; }
  if (e.key === "Escape" && isScopeHeld()) { e.preventDefault(); putScopeDown(); return; }
  if (F.win) { if (["Escape", "ArrowUp", "ArrowDown", "PageUp", "PageDown", " "].includes(e.key)) { e.preventDefault(); closeWindow(); } return; }
  const step = { ArrowDown: 3, PageDown: 12, " ": 12, ArrowUp: -3, PageUp: -12 }[e.key];
  if (step) { e.preventDefault(); push(step); }
});

// ---------- drag to look ----------
const look = { x: 0, y: 0 };
const lx = gsap.quickTo(look, "x", { duration: 1, ease: "power3" });
const ly = gsap.quickTo(look, "y", { duration: 1, ease: "power3" });
const par = { x: 0, y: 0 };
const view = { dist: 1.9, lift: 0, fov: 62 };   // camera used while looking into a room
const px = gsap.quickTo(par, "x", { duration: 1.2, ease: "power3" }), py = gsap.quickTo(par, "y", { duration: 1.2, ease: "power3" });
const scopePick = document.getElementById("scope-pick");   // the magnifying glass waits in the right-hand panel, above the facts
scopePick.addEventListener("click", e => { if (F.win && F.room && F.room.terms && !F.busy && !isScopeHeld()) pickScopeUp(e.clientX, e.clientY); });
let scopeAt = null, scopeKey = "";   // pointer position while the magnifying glass is held, and what the lens last showed
function pickScopeUp(x, y) {
  scopeAt = { x, y }; scopeKey = ""; showScope(x, y); scopePick.style.visibility = "hidden"; canvas.classList.add("holding");
  setHint("Hold it over a scroll to read it. Click to put it back");
}
function putScopeDown() {
  if (!isScopeHeld()) return;
  hideScope(); canvas.classList.remove("holding"); scopeAt = null; const r = F.room || [...rooms.values()].find(o => o.terms); if (r && r.terms) r.terms.setReading(false); scopePick.style.visibility = "";
  if (F.win) setHint("Pick up the magnifying glass from the panel on the right");
}
function scopeFrame() {   // each frame while held: find the paper under the lens, pause the scrolls over it, and repaint the magnified text
  if (!isScopeHeld() || !scopeAt) return;
  camera.updateMatrixWorld();   // the ticker has just re-aimed the camera (lookAt left the world matrix at the hallway pose)
  ndc.set(scopeAt.x / innerWidth * 2 - 1, -(scopeAt.y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const s = F.room.terms.sample(ray); F.room.terms.setReading(!!s);
  const key = s ? `${s.r.c}|${s.cx | 0}|${s.cy | 0}` : "none"; if (key === scopeKey) return; scopeKey = key;
  drawScope((g, size) => F.room.terms.drawLens(g, size, s));
}
let lastHover = null;   // where the pointer was on its previous move, to ruffle the envelopes by how far it travelled
let drag = null, down = null, base = { x: 0, y: 0 }, hoverAt = 0;
canvas.addEventListener("pointerdown", e => {
  down = { x: e.clientX, y: e.clientY };
  if (e.pointerType !== "mouse" && !F.win) return;
  if (isScopeHeld() || F.win) return;   // an open room's view is fixed: dragging does not swing it
  drag = { x: e.clientX, y: e.clientY }; base = { x: look.x, y: look.y, px: par.x, py: par.y }; canvas.classList.add("dragging");
});
addEventListener("pointerup", e => {
  const wasClick = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6;
  drag = null; down = null; canvas.classList.remove("dragging");
  if (wasClick && isScopeHeld() && !e.target.closest("#close")) { putScopeDown(); return; }
  if (wasClick && e.target === canvas && F.win && F.room.emails && !F.busy) {   // in the email, dandelion, echo rooms a click on a fluttering envelope, a seed or an uncovered comeback opens it
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    const caught = F.room.emails.pick(ray);
    if (caught) { const em = F.room.emails, done = () => em.release(caught); em.hold(caught); if (caught.retort) showRetort(caught.retort, done); else if (caught.note) showWish(caught.note, done); else showMail(caught.mail, done); return; }
    if (F.room.emails.overPit(camera, ndc.x, ndc.y)) return;   // a click that lands between them does nothing, so the window is not closed by accident
  }
  if (wasClick && e.target === canvas) { const h = pickAt(e.clientX, e.clientY); if (!F.win) { if (h) openWindow(h); } else if (h === F.win) closeWindow(); }   // a click (not a drag) opens a window, and another click on it closes it again
});
addEventListener("pointermove", e => {
  if (F.win && F.room && F.room.emails && F.room.emails.wipe && !F.busy && !isMailOpen()) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); F.room.emails.wipe(ray); }   // hovering over the fogged glass clears it
  if (F.win && F.room.terms && !F.busy) {
    if (isScopeHeld()) { scopeAt = { x: e.clientX, y: e.clientY }; moveScope(e.clientX, e.clientY); }
  }
  if (F.win && F.room.emails && !F.busy && !drag && !isMailOpen() && e.pointerType === "mouse") {   // hovering over the sea of envelopes ruffles through it
    const nx = e.clientX / innerWidth * 2 - 1, ny = -(e.clientY / innerHeight) * 2 + 1, em = F.room.emails;
    if (lastHover && em.overPit(camera, nx, ny)) { const sp = Math.hypot((nx - lastHover.x) * camera.aspect, ny - lastHover.y); if (sp > 0.003) em.ruffle(camera, nx, ny, sp); }
    lastHover = { x: nx, y: ny };
  } else lastHover = null;
  if (drag && F.win) {   // looking into a room: dragging swings the camera around in front of the window
    px(gsap.utils.clamp(-5, 5, base.px - (e.clientX - drag.x) * 0.03));
    py(gsap.utils.clamp(-5, 5, base.py + (e.clientY - drag.y) * 0.03));
    return;
  }
  if (drag) {
    lx(gsap.utils.clamp(-6, 6, base.x - (e.clientX - drag.x) * 0.02));
    ly(gsap.utils.clamp(-4, 4, base.y + (e.clientY - drag.y) * 0.02));
    return;
  }
  if (F.win) return;   // the opened window stays put while the pointer moves (it used to drift with the mouse)
  if (e.pointerType !== "mouse" || performance.now() - hoverAt < 60) return;
  hoverAt = performance.now();
  canvas.classList.toggle("pointing", !F.win && !!pickAt(e.clientX, e.clientY));
});

// ---------- live rooms, seen through their closed windows ----------
// A stencil portal: the glass shape is stamped into the stencil buffer (and its depth pushed to the far plane, so the wall
// behind it no longer hides anything), then the real 3D room is drawn only where that stamp is. Each kind of room (socks, pigeons)
// has its own portal and stencil value, so the nearest window of each kind is live at the same time.
const portalTex = (() => {
  const c = windowCanvas(); drawWindow(c.getContext("2d"), 0, 0, true);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
})();
const pileRoom = () => [...rooms.values()].find(r => r.g.children.some(o => o.userData.pile && !o.userData.clone));
function makePortal(wins, ref, ready, range = 20) {
  if (!wins.length) return { tick() {}, cur: () => null };
  const mask = new THREE.Mesh(wins[0].mesh.geometry, new THREE.ShaderMaterial({
    uniforms: { map: { value: portalTex } }, side: THREE.DoubleSide, colorWrite: false, depthFunc: THREE.AlwaysDepth,
    stencilWrite: true, stencilRef: ref, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv;
      void main(){
        vec2 px = vec2(vUv.x * ${WIN.W.toFixed(2)}, (1.0 - vUv.y) * ${WIN.H.toFixed(2)});
        bool inRect = px.x > ${WIN.gx0.toFixed(2)} && px.x < ${WIN.gx1.toFixed(2)} && px.y > ${WIN.spring.toFixed(2)} && px.y < ${WIN.gBottom.toFixed(2)};
        if (!inRect || texture2D(map, vUv).a > 0.5) discard;
        gl_FragColor = vec4(0.0);
      }`
  }));
  mask.renderOrder = ref * 2 - 1; mask.frustumCulled = false; mask.visible = false; scene.add(mask);
  let cur = null, kids = -1;
  function stencilRoom(room, on) {   // draw the room only where the glass stamped the stencil; it can gain meshes later, so this re-runs when the count changes
    kids = room.g.children.length;
    room.g.traverse(o => {
      if (!o.isMesh) return;
      o.renderOrder = on ? ref * 2 : 0;
      for (const m of [].concat(o.material)) { m.stencilWrite = on; m.stencilRef = ref; m.stencilFunc = THREE.EqualStencilFunc; }
    });
  }
  function set(h) {
    if (h === cur) return;
    if (cur) {
      const old = rooms.get(cur), opening = F.win === cur;
      if (!opening) { cur.mesh.material.map = textures[cur.scene]; cur.mesh.material.needsUpdate = true; old.g.visible = false; }
      stencilRoom(old, false);
    }
    cur = h; mask.visible = !!h;
    if (!h) return;
    const room = rooms.get(h), src = pileRoom();
    if (src && room.socks && src !== room && !room.g.children.some(o => o.userData.pile)) {   // other sock rooms get cheap clones of the settled pile's meshes
      src.g.children.filter(o => o.userData.pile).forEach(m => { const c = m.clone(); c.userData = { pile: true, clone: true }; room.g.add(c); });
    }
    mask.geometry = h.mesh.geometry;
    h.mesh.material.map = portalTex; h.mesh.material.needsUpdate = true; room.g.visible = true;
    stencilRoom(room, true);
    for (const [light, base] of room.lights) light.intensity = base;
  }
  return {
    cur: () => cur,
    tick(dt) {
      let best = null, bd = range;
      if (!F.win && ready()) for (const h of wins) { const d = Math.abs((((S.travel + drift - h.s + L / 2) % L) + L) % L - L / 2); if (d < bd) { bd = d; best = h; } }
      if (best && !rooms.has(best)) rooms.set(best, buildRoom(best));
      set(best);
      if (cur && !F.room) {
        const room = rooms.get(cur), src = pileRoom(), d1 = Math.min(dt / 1000, 0.05);
        if (room.socks && (!src || src === room)) updateSocks(room, d1, false);
        if (room.pigeons) room.pigeons.update(d1, 0, camera.position);
        if (room.emails) room.emails.update(d1);
        if (room.terms) room.terms.update(d1);
        if (room.g.children.length !== kids) stencilRoom(room, true);
      }
    }
  };
}
const portals = [makePortal(hung.filter(h => h.scene === 0), 1, () => true), makePortal(hung.filter(h => h.scene === PIGEON_SCENE), 2, pigeonReady), makePortal(hung.filter(h => h.scene === EMAIL_SCENE), 3, () => true), makePortal(hung.filter(h => h.scene === DANDELION_SCENE), 4, () => true), makePortal(hung.filter(h => h.scene === TERMS_SCENE), 5, () => true, 9), makePortal(hung.filter(h => h.scene === ECHO_SCENE), 6, () => true)];   // the fogged pane sits right behind the glass, so it reads well from the hallway too: show it live

// ---------- render ----------
const fc = mkFrame(), fl = mkFrame(), target = new THREE.Vector3(), camRight = new THREE.Vector3(), tmpN = new THREE.Vector3();
let vel = 0, drift = 0;
gsap.ticker.add((time, dt) => {
  vel += (velTarget - vel) * 0.1; velTarget *= 0.92;
  const s = S.travel + drift;

  frameAt(s / L, fc);
  frameAt((s + 8) / L, fl);
  camera.position.copy(fc.p).addScaledVector(fc.u, 0.15);
  target.copy(fl.p).addScaledVector(fl.r, look.x).addScaledVector(fl.u, look.y + 0.1);
  camera.up.copy(fc.u);
  camera.lookAt(target);
  if (F.t > 0 && F.room) {
    const r = F.room;
    F.posB.copy(r.P).addScaledVector(r.n, view.dist).addScaledVector(r.up, view.lift).addScaledVector(camRight.crossVectors(tmpN.copy(r.n).negate(), r.up), par.x * 0.2).addScaledVector(r.up, par.y * 0.12);
    aimer.position.copy(F.posB); aimer.up.copy(r.up); aimer.lookAt(r.focus);
    camera.position.lerp(F.posB, F.t); camera.quaternion.slerp(aimer.quaternion, F.t);
  }
  camera.updateMatrixWorld();   // the view was just re-aimed (lookAt, then the slide into the room): anything that projects through the camera this frame needs the new matrices
  gridMat.uniforms.uOpen.value = F.t;   // the wall grid fades out while looking into a room, so its cell outline doesn't frame the window
  if (F.room) {
    for (const [light, base] of F.room.lights) light.intensity = base;   // full light from the first frame: easing it in made the room go dark before opening and again before closing
    updateSocks(F.room, Math.min(dt / 1000, 0.05), F.open > 0.5);
    if (F.room.pigeons) F.room.pigeons.update(Math.min(dt / 1000, 0.05), F.open, camera.position);
    if (F.room.emails) F.room.emails.update(Math.min(dt / 1000, 0.05));
    if (F.room.terms) { F.room.terms.update(Math.min(dt / 1000, 0.05)); scopeFrame(); }
  }

  for (const p of portals) p.tick(dt);
  pigeonChorus.setLevel(F.room && F.room.pigeons ? 1 : 0);   // the flock is only heard while its window is open
  const fov = (72 + (reduced ? 0 : vel * 30)) * (1 - F.t) + view.fov * F.t;    // speed punch stretches the walls
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (F.win && F.win.win) F.win.win.slide(F.open * F.open * (3 - 2 * F.open));   // the front sash slides over the back one
  drawActive();
  renderer.render(scene, camera);
});

// Dev-only handle for poking at the scene from the console.
if (import.meta.env.DEV) window.__hall = { wallOff, bakeStep, bakePolish, bakeExport, debugFloating, debugLandedIds, debugPoint, debugPickLanding, debugRest, debugFlips, bakePile, debugOverlap, scene, camera, view, debugSocks, hung, openWindow, go: v => { goal = v; glide(v); } };
