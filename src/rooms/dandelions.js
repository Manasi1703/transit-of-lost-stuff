import * as THREE from "three";
import { mergeBufferGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createRustle } from "./emailSound.js";
import { audioUrl } from "../audio.js";
import { makeWishNote } from "./wishes.js";

// Grass under the pointer: if audios/ has a file named grass or swish it is used, otherwise the synthesised rustle.
export const grassRustle = createRustle(audioUrl("grass", "swish"));

export const DANDELION_SCENE = 3;   // index into windows/scenes.js

const TAU = Math.PI * 2, BLADES = 110000, TRAIL = 16;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- grass: one instanced blade, bent, lit and pressed down entirely on the GPU ----------
const GRASS_VS = `
attribute vec3 aOff; attribute vec4 aShape; attribute float aCol;
uniform float uTime; uniform vec4 uTrail[${TRAIL}]; uniform vec4 uBox;   // uBox: the room's walls (x0, x1, z0, z1)
varying vec3 vN; varying vec3 vPos; varying float vT; varying float vCol; varying float vDry;
void main() {
  float t = position.y, side = position.x, h = aShape.x, w = aShape.y, bend = aShape.z, yaw = aShape.w;
  vec2 dir = vec2(cos(yaw), sin(yaw)), per = vec2(-dir.y, dir.x), bp = aOff.xy;
  // wind: slow broad gusts rolling across the lawn, plus a quicker flutter that differs blade to blade
  float ph = bp.x * 1.3 + bp.y * 0.9;
  float gust = sin(uTime * 0.9 + ph) * 0.55 + sin(uTime * 2.1 + ph * 2.3) * 0.22 + sin(uTime * 0.37 + bp.x * 0.5 - bp.y * 0.3) * 0.5;
  vec2 wind = vec2(0.82, 0.57) * gust * 0.11 + vec2(sin(uTime * 3.3 + aOff.z * 40.0), cos(uTime * 2.9 + aOff.z * 33.0)) * 0.012;
  // the pointer's trail: blades near any point of it are pushed away and flattened, and spring back as it fades
  vec2 press = vec2(0.0); float squash = 0.0;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec4 p = uTrail[i]; vec2 d = bp - p.xy; float dist = length(d), k = smoothstep(0.55, 0.0, dist) * p.z;
    press += d / (dist + 0.03) * k; squash = max(squash, k);
  }
  float pl = length(press); if (pl > 1.3) press *= 1.3 / pl;
  float tt = t * t;
  vec2 lean = dir * bend * tt * h + (wind + press * 0.5) * tt * h * 1.4;
  float len = length(lean), y = h * t * (1.0 - 0.45 * squash * t);
  y -= min(len, y * 0.9) * 0.5;
  vec3 widthV = vec3(per.x, 0.0, per.y);
  vec3 pos = vec3(bp.x, 0.0, bp.y) + vec3(lean.x, y, lean.y) + widthV * side * w * (1.0 - 0.7 * t);
  pos.x = clamp(pos.x, uBox.x, uBox.y); pos.z = clamp(pos.z, uBox.z, uBox.w);   // pressed or windblown blades stop at the walls instead of poking through them
  vec3 tang = normalize(vec3(dir.x * bend * 2.0 * t * h + (wind.x + press.x * 0.5) * 2.8 * t * h, h * (1.0 - 0.5 * squash), dir.y * bend * 2.0 * t * h + (wind.y + press.y * 0.5) * 2.8 * t * h));
  vec3 n = normalize(cross(widthV, tang)) + widthV * side * 0.45;   // a blade is folded along its length: the two halves face slightly apart
  vN = normalize(n); vPos = pos; vT = t; vCol = aCol; vDry = fract(aCol * 7.31);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}`;
const GRASS_FS = `
uniform vec3 uCam; varying vec3 vN; varying vec3 vPos; varying float vT; varying float vCol; varying float vDry;
void main() {
  vec3 N = normalize(vN), V = normalize(uCam - vPos), L = normalize(vec3(-0.35, 1.0, 0.45));
  if (dot(N, V) < 0.0) N = -N;
  vec3 root = vec3(0.07, 0.13, 0.04), mid = vec3(0.24, 0.45, 0.10), tip = vec3(0.55, 0.70, 0.22);
  vec3 dry = vec3(0.60, 0.55, 0.22);
  vec3 alb = mix(root, mid, smoothstep(0.0, 0.4, vT)); alb = mix(alb, tip, smoothstep(0.45, 1.0, vT));
  alb = mix(alb, alb * vec3(0.78, 0.92, 0.70), vCol);   // some blades a deeper green
  alb = mix(alb, dry, smoothstep(0.82, 1.0, vDry) * smoothstep(0.2, 1.0, vT) * 0.7);   // a few are yellowing at the tip
  float front = max(dot(N, L), 0.0), back = max(dot(-N, L), 0.0);
  vec3 col = alb * (0.30 + 0.70 * front) + alb * vec3(1.0, 1.05, 0.35) * back * 0.6;   // sunlight shining through the back of a blade
  float ao = mix(0.16, 1.0, smoothstep(0.0, 0.55, vT));   // the lawn is dark and dense down at the roots
  col *= ao;
  vec3 H = normalize(L + V); col += pow(max(dot(N, H), 0.0), 28.0) * 0.10 * vT;   // a faint sheen
  gl_FragColor = vec4(col, 1.0);
}`;

function bladeGeometry(area) {
  const SEG = 5, pos = [], idx = [];
  for (let i = 0; i < SEG; i++) pos.push(-1, i / SEG, 0, 1, i / SEG, 0);
  pos.push(0, 1, 0);
  for (let i = 0; i < SEG - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  idx.push((SEG - 1) * 2, (SEG - 1) * 2 + 1, SEG * 2);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const off = new Float32Array(BLADES * 3), shape = new Float32Array(BLADES * 4), col = new Float32Array(BLADES);
  const W = area.x1 - area.x0, D = area.z1 - area.z0, nx = Math.round(Math.sqrt(BLADES * W / D)), nz = Math.ceil(BLADES / nx);
  for (let n = 0; n < BLADES; n++) {   // jittered grid: even cover without bald patches or clumps of overlap
    const i = n % nx, k = Math.floor(n / nx), x = area.x0 + (i + Math.random()) / nx * W, z = area.z0 + (k + Math.random()) / nz * D;
    const patch = 0.78 + 0.22 * Math.sin(x * 1.7 + z * 1.1) + 0.16 * Math.sin(x * 4.3 - z * 3.1);   // low rolling variation in how tall the lawn is
    off[n * 3] = x; off[n * 3 + 1] = z; off[n * 3 + 2] = Math.random();
    shape[n * 4] = (0.14 + 0.36 * Math.pow(Math.random(), 1.4)) * clamp(patch, 0.55, 1.15);
    shape[n * 4 + 1] = rand(0.009, 0.016); shape[n * 4 + 2] = rand(0.1, 0.75); shape[n * 4 + 3] = Math.random() * TAU;
    col[n] = Math.random();
  }
  g.setAttribute("aOff", new THREE.InstancedBufferAttribute(off, 3)); g.setAttribute("aShape", new THREE.InstancedBufferAttribute(shape, 4)); g.setAttribute("aCol", new THREE.InstancedBufferAttribute(col, 1));
  g.instanceCount = BLADES; return g;
}
function soilTexture() {   // what is just visible between the roots: dark, mottled earth and old leaf
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#1c2a10"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${20 + Math.random() * 40},${30 + Math.random() * 40},${8 + Math.random() * 14},0.5)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 2 + Math.random() * 5); }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---------- seeds: a thin stalk topped with a fan of fine filaments ----------
function seedMaps() {
  // Two canvases: colour (opaque everywhere) and alpha (the shape). A single transparent canvas has black in its empty texels, which bleeds into the edges as dark outlines.
  const draw = alpha => {
    const c = document.createElement("canvas"); c.width = 192; c.height = 224; const g = c.getContext("2d"); g.lineCap = "round";
    g.fillStyle = alpha ? "#000" : "#ecead9"; g.fillRect(0, 0, 192, 224);
    const cx = 96, top = 92, fil = alpha ? "rgba(255,255,255,0.92)" : "#f4f2e6";
    for (let i = 0; i < 44; i++) {   // a full, round fan of filaments, each with a slight bow and fine side bristles
      const a = -1.75 + (i / 43) * 3.5 + rand(-0.03, 0.03), len = 70 + rand(-8, 8), ex = cx + Math.sin(a) * len, ey = top - Math.cos(a) * len * 0.9;
      g.strokeStyle = fil; g.lineWidth = 0.95; g.beginPath(); g.moveTo(cx, top); g.quadraticCurveTo(cx + Math.sin(a) * len * 0.55, top - Math.cos(a) * len * 0.55 - 4, ex, ey); g.stroke();
      g.lineWidth = 0.5; for (let k = 0; k < 7; k++) { const f = 0.45 + k * 0.08, bx = cx + (ex - cx) * f, by = top + (ey - top) * f, nx = Math.cos(a) * 7, ny = Math.sin(a) * 7; g.beginPath(); g.moveTo(bx - nx, by - ny); g.lineTo(bx + nx, by + ny); g.stroke(); }
    }
    g.strokeStyle = alpha ? "#fff" : "#cdbf9b"; g.lineWidth = 1.3; g.beginPath(); g.moveTo(cx, top); g.lineTo(cx, 184); g.stroke();   // the stalk
    g.fillStyle = alpha ? "#fff" : "#9a7e55"; g.beginPath(); g.ellipse(cx, 190, 2.2, 7, 0, 0, TAU); g.fill();                        // the seed itself
    g.fillStyle = alpha ? "#fff" : "#eeeadb"; g.beginPath(); g.arc(cx, top, 3.4, 0, TAU); g.fill();                                  // the tuft where the filaments meet
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (!alpha) t.encoding = THREE.sRGBEncoding; return t;
  };
  return { map: draw(false), alphaMap: draw(true) };
}
function seedGeometry(s) {   // two crossed planes, so a seed never turns edge-on to look like nothing
  const a = new THREE.PlaneGeometry(s * 0.8, s), b = a.clone().rotateY(Math.PI / 2);
  return mergeBufferGeometries([a, b]);
}

/**
 * The room: a lawn of ~110,000 real blades, with dandelion puffballs standing in it. Seeds leave the puffballs, drift across the room and settle in the grass.
 * Moving the pointer over the lawn combs the grass flat, which springs back, and lifts seeds from the blades. Click a seed to read the wish it carries.
 * Same interface as the email pit (update / overPit / ruffle / pick / hold / release), so the room's pointer handling is shared.
 */
export function createDandelions(parent, RM) {
  const group = new THREE.Group(); parent.add(group);
  const floorY = RM.Y0 + 0.01, A = { x0: RM.X0 + 0.05, x1: RM.X1 - 0.05, z0: RM.Z0 + 0.05, z1: -0.1 };
  const uniforms = { uBox: { value: new THREE.Vector4(RM.X0 + 0.02, RM.X1 - 0.02, RM.Z0 + 0.02, -0.03) }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3(0, 1, 2) }, uTrail: { value: Array.from({ length: TRAIL }, () => new THREE.Vector4(0, 0, 0, 0)) } };
  const trail = uniforms.uTrail.value;

  // ---- ground and lawn
  const soilT = soilTexture(); soilT.repeat.set(6, 6);
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(A.x1 - A.x0 + 0.2, A.z1 - A.z0 + 0.2), new THREE.MeshBasicMaterial({ map: soilT }));
  soil.rotation.x = -Math.PI / 2; soil.position.set((A.x0 + A.x1) / 2, floorY, (A.z0 + A.z1) / 2); group.add(soil);
  const grass = new THREE.Mesh(bladeGeometry(A), new THREE.ShaderMaterial({ vertexShader: GRASS_VS, fragmentShader: GRASS_FS, uniforms, side: THREE.DoubleSide }));
  grass.position.y = floorY; grass.frustumCulled = false;
  grass.onBeforeRender = (r, s, cam) => { uniforms.uCam.value.copy(cam.position); group.worldToLocal(uniforms.uCam.value); uniforms.uCam.value.y -= floorY; };
  group.add(grass);
  const grassTop = (x, z) => floorY + 0.15 + 0.07 * (0.5 + 0.5 * Math.sin(x * 3.1 + z * 2.3));   // about where the blades end, for a seed to settle on

  // ---- puffballs and flowers standing in the lawn
  const NB = 9, NP = 44, balls = [], stemMat = new THREE.MeshLambertMaterial({ color: "#5b7a2e" });
  const spot = () => [rand(A.x0 + 0.4, A.x1 - 0.4), rand(A.z0 + 0.5, -1.4)];
  const stem = (x, z, hy, bow) => {
    const pts = [new THREE.Vector3(x, floorY, z), new THREE.Vector3(x + bow * 0.4, floorY + hy * 0.5, z + bow * 0.2), new THREE.Vector3(x + bow, floorY + hy, z + bow * 0.3)];
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.0075, 5), stemMat); m.castShadow = false; group.add(m); return pts[2];
  };
  for (let b = 0; b < NB; b++) { const [x, z] = spot(), top = stem(x, z, rand(0.75, 1.15), rand(-0.12, 0.12)); balls.push(top); }
  const flowerMat = new THREE.MeshLambertMaterial({ color: "#f2c01e", emissive: "#6a4a00", emissiveIntensity: 0.25 });
  for (let f = 0; f < 6; f++) { const [x, z] = spot(), top = stem(x, z, rand(0.5, 0.9), rand(-0.1, 0.1)); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), flowerMat); m.scale.y = 0.55; m.position.copy(top); group.add(m); }
  for (const c of balls) { const core = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshLambertMaterial({ color: "#8d8a62" })); core.position.copy(c); group.add(core); }

  // ---- the seeds (instances): attached to a puffball, floating, or resting in the grass
  const FREE = 380, NS = NB * NP + FREE, SZ = 0.14;
  const seeds = new THREE.InstancedMesh(seedGeometry(SZ), new THREE.MeshBasicMaterial({ ...seedMaps(), side: THREE.DoubleSide, alphaTest: 0.02, alphaToCoverage: true }), NS);
  seeds.frustumCulled = false; seeds.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(seeds);
  const ST = new Uint8Array(NS), HELD = new Uint8Array(NS), HOME = new Int16Array(NS).fill(-1), P = new Float32Array(NS * 3), V = new Float32Array(NS * 3), YAW = new Float32Array(NS), PH = new Float32Array(NS), AGE = new Float32Array(NS), GROW = new Float32Array(NS).fill(1), QH = new Float32Array(NS * 4), TA = new Float32Array(NS), TB = new Float32Array(NS);
  const mails = new Array(NS).fill(null), dummy = new THREE.Object3D(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), nv = new THREE.Vector3();
  dummy.rotation.order = "YXZ";
  let time = 0;
  function attach(i, grow) {   // put seed i back on its puffball (grow: it sprouts there instead of popping in)
    const b = HOME[i];
    const k = i % NP, y = 1 - 2 * (k + 0.5) / NP, r = Math.sqrt(1 - y * y), a = k * 2.399963;   // an even spread of directions over a sphere (golden angle)
    nv.set(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
    const c = balls[b]; P[i * 3] = c.x + nv.x * 0.055; P[i * 3 + 1] = c.y + nv.y * 0.055; P[i * 3 + 2] = c.z + nv.z * 0.055;
    qa.setFromUnitVectors(up, nv); qb.setFromAxisAngle(nv, rand(0, TAU)); qa.premultiply(qb); qa.toArray(QH, i * 4);
    ST[i] = 1; V[i * 3] = V[i * 3 + 1] = V[i * 3 + 2] = 0; GROW[i] = grow ? 0 : 1; HELD[i] = 0; mails[i] = null;
  }
  function float(i, x, y, z, vx, vy, vz) { ST[i] = 2; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; V[i * 3] = vx; V[i * 3 + 1] = vy; V[i * 3 + 2] = vz; GROW[i] = 1; }
  function rest(i) { ST[i] = 3; AGE[i] = 0; V[i * 3] = V[i * 3 + 1] = V[i * 3 + 2] = 0; P[i * 3 + 1] = grassTop(P[i * 3], P[i * 3 + 2]) + rand(0, 0.03); TA[i] = rand(-0.35, 0.35); TB[i] = rand(-0.5, 0.5); }
  for (let i = 0; i < NS; i++) {
    PH[i] = rand(0, TAU); YAW[i] = rand(0, TAU);
    if (i < NB * NP) { HOME[i] = Math.floor(i / NP); attach(i, false); }
    else if (i % 2) float(i, rand(A.x0, A.x1), rand(floorY + 0.4, floorY + 3.0), rand(A.z0 + 0.3, A.z1 - 0.3), 0, 0, 0);
    else { P[i * 3] = rand(A.x0 + 0.1, A.x1 - 0.1); P[i * 3 + 2] = rand(A.z0 + 0.1, A.z1 - 0.2); rest(i); AGE[i] = rand(0, 30); }
  }
  const put = i => {
    dummy.position.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    if (ST[i] === 1) dummy.quaternion.fromArray(QH, i * 4);
    else if (ST[i] === 2) dummy.rotation.set(Math.sin(time * 1.3 + PH[i]) * 0.4, YAW[i] + time * 0.4, Math.cos(time * 1.7 + PH[i]) * 0.4);
    else dummy.rotation.set(-1.25 + TA[i], YAW[i], TB[i]);
    dummy.scale.setScalar(Math.max(GROW[i], 0.001)); dummy.updateMatrix(); seeds.setMatrixAt(i, dummy.matrix);
  };
  for (let i = 0; i < NS; i++) put(i);
  seeds.instanceMatrix.needsUpdate = true;

  // ---- the pointer
  const M = new THREE.Matrix4(), v = new THREE.Vector3();
  const bboxNdc = cam => {   // the lawn's outline on the screen
    cam.updateMatrixWorld(); group.updateWorldMatrix(true, false); M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(group.matrixWorld);
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const x of [A.x0, A.x1]) for (const y of [0, 0.5]) for (const z of [A.z0, A.z1]) { const p = v.set(x, floorY + y, z).applyMatrix4(M); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    return [x0, x1, y0, y1];
  };
  const ptr = { cam: null, nx: 0, ny: 0, speed: 0, at: 0 }, rc = new THREE.Raycaster(), ndcP = new THREE.Vector2(), inv = new THREE.Matrix4(), ro = new THREE.Vector3(), rd = new THREE.Vector3(), hit = new THREE.Vector3(), lastRing = new THREE.Vector3(1e9, 0, 1e9);
  let ring = 1, lastSound = 0, gustT = 1;
  function pointer(dt) {
    const live = ptr.cam && performance.now() - ptr.at < 150; let on = false;
    if (live) {
      ptr.cam.updateMatrixWorld(); ndcP.set(ptr.nx, ptr.ny); rc.setFromCamera(ndcP, ptr.cam); group.updateWorldMatrix(true, true);
      inv.copy(group.matrixWorld).invert(); ro.copy(rc.ray.origin).applyMatrix4(inv); rd.copy(rc.ray.direction).transformDirection(inv);
      const t = (floorY + 0.1 - ro.y) / (rd.y || -1e-6);   // where the pointer's ray meets the lawn
      if (t > 0) { hit.copy(rd).multiplyScalar(t).add(ro); on = hit.x > A.x0 - 0.3 && hit.x < A.x1 + 0.3 && hit.z > A.z0 - 0.3 && hit.z < A.z1 + 0.3; }
    }
    const f = Math.exp(-0.75 * dt);
    for (let i = 1; i < TRAIL; i++) { trail[i].z *= f; if (trail[i].z < 0.02) trail[i].z = 0; }   // the flattened track slowly springs back
    if (on) {
      trail[0].set(hit.x, hit.z, Math.min(1, trail[0].z + dt * 8), 0);
      if (Math.hypot(hit.x - lastRing.x, hit.z - lastRing.z) > 0.13) { trail[ring].set(hit.x, hit.z, 0.95, 0); ring = ring % (TRAIL - 1) + 1; lastRing.copy(hit); }
    } else trail[0].z *= Math.exp(-2 * dt);
    if (on && ptr.speed > 0.15) {   // seeds near the pointer's line of sight are blown loose
      const chance = Math.min(1, dt * 10 * clamp(ptr.speed * 2, 0.3, 1.5));
      for (let i = 0; i < NS; i++) {
        if ((ST[i] !== 1 && ST[i] !== 3) || HELD[i] || Math.random() > chance) continue;
        const px = P[i * 3] - ro.x, py = P[i * 3 + 1] - ro.y, pz = P[i * 3 + 2] - ro.z, along = px * rd.x + py * rd.y + pz * rd.z;
        const qx = px - rd.x * along, qy = py - rd.y * along, qz = pz - rd.z * along;
        if (along > 0 && qx * qx + qy * qy + qz * qz < 0.05) { float(i, P[i * 3], P[i * 3 + 1] + 0.05, P[i * 3 + 2], qx * 2 + rand(-0.2, 0.2), 0.35 + rand(0, 0.5), qz * 2 + rand(-0.2, 0.2)); }
      }
    }
    if (on && ptr.speed > 0.2 && performance.now() - lastSound > 70) { lastSound = performance.now(); grassRustle.play(clamp(ptr.speed / 3, 0.15, 0.7), clamp(ptr.nx * 0.6, -0.8, 0.8)); }
  }

  // ---- seeds drifting, settling and being replaced
  function seedsStep(dt) {
    time += dt; uniforms.uTime.value = time;
    gustT -= dt;
    if (gustT <= 0) {   // now and then a puffball lets go of a few seeds in a breath of wind
      gustT = rand(0.8, 2.2);
      for (let n = rand(1, 4) | 0; n > 0; n--) { const i = Math.floor(Math.random() * NB * NP); if (ST[i] === 1 && GROW[i] >= 1 && !HELD[i]) float(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], rand(0.1, 0.4), rand(0.05, 0.3), rand(-0.1, 0.1)); }
    }
    for (let i = 0; i < NS; i++) {
      if (HELD[i]) continue;
      const o = i * 3;
      if (ST[i] === 1) { if (GROW[i] < 1) { GROW[i] = Math.min(1, GROW[i] + dt * 0.8); put(i); } continue; }
      if (ST[i] === 2) {
        const ph = PH[i], x = P[o], z = P[o + 2];
        V[o] += (0.17 + 0.12 * Math.sin(time * 0.37 + z * 0.9 + ph) - V[o]) * dt * 0.9;
        V[o + 2] += (0.07 * Math.sin(time * 0.53 + x * 1.1 + ph) - V[o + 2]) * dt * 0.9;
        V[o + 1] += (-0.06 + 0.09 * Math.sin(time * 1.4 + ph) - V[o + 1]) * dt * 1.1;   // it bobs, and sinks a little more than it rises
        P[o] += V[o] * dt; P[o + 1] += V[o + 1] * dt; P[o + 2] += V[o + 2] * dt;
        if (P[o] > A.x1 - 0.1) { P[o] = A.x1 - 0.1; V[o] = -Math.abs(V[o]) * 0.5; } else if (P[o] < A.x0 + 0.1) { P[o] = A.x0 + 0.1; V[o] = Math.abs(V[o]) * 0.5; }
        if (P[o + 2] > A.z1 - 0.15) { P[o + 2] = A.z1 - 0.15; V[o + 2] = -Math.abs(V[o + 2]) * 0.5; } else if (P[o + 2] < A.z0 + 0.1) { P[o + 2] = A.z0 + 0.1; V[o + 2] = Math.abs(V[o + 2]) * 0.5; }
        if (P[o + 1] > floorY + 3.4) V[o + 1] = -Math.abs(V[o + 1]);
        if (P[o + 1] <= grassTop(P[o], P[o + 2])) rest(i);
      } else if (ST[i] === 3) {
        AGE[i] += dt;
        if (AGE[i] > 45) {   // a seed that has lain a long while is replaced: a puffball seed regrows at home, a stray one drifts in from the edge
          if (HOME[i] >= 0) attach(i, true);
          else { float(i, A.x0 + 0.1, rand(floorY + 1.5, floorY + 3.0), rand(A.z0 + 0.3, A.z1 - 0.3), rand(0.15, 0.3), 0, 0); mails[i] = null; }
        }
      }
      put(i);
    }
    seeds.instanceMatrix.needsUpdate = true;
  }

  const tmp = new THREE.Vector3(), q = new THREE.Vector3();
  return {
    update(dt) { dt = Math.min(dt, 1 / 30); pointer(dt); seedsStep(dt); },
    /** True if the screen point (ndc) is over the lawn. */
    overPit(cam, nx, ny) { const [x0, x1, y0, y1] = bboxNdc(cam); return nx >= x0 && nx <= x1 && ny >= y0 && ny <= y1; },
    /** Comb through the grass at the pointer. speed is how far the pointer moved (ndc units). */
    ruffle(cam, nx, ny, speed) { ptr.cam = cam; ptr.nx = nx; ptr.ny = ny; ptr.speed = speed; ptr.at = performance.now(); },
    /** The seed under the ray (the one nearest the camera), as { mail, ... }, or null. */
    pick(ray) {
      let best = -1, bd = 1e9;
      for (let i = 0; i < NS; i++) {
        if (!ST[i] || GROW[i] < 0.6) continue; tmp.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); group.localToWorld(tmp);
        const r = ST[i] === 1 ? 0.07 : 0.1; if (ray.ray.distanceSqToPoint(tmp) > r * r) continue;
        ray.ray.closestPointToPoint(tmp, q); const d = q.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = i; }
      }
      if (best < 0) return null;
      return { seed: best, note: mails[best] || (mails[best] = makeWishNote()) };   // each seed keeps its wish once it has been read
    },
    hold(c) { HELD[c.seed] = 1; },
    release(c) { HELD[c.seed] = 0; }
  };
}
