import * as THREE from "three";
import { makePigeon, loadPigeon, pigeonReady } from "./pigeonModel.js";
import { createChorus } from "./pigeonSound.js";

export const PIGEON_SCENE = 1;   // index into windows/scenes.js: the room right after the socks
export { loadPigeon, pigeonReady };
export const pigeonChorus = createChorus();

const TAU = Math.PI * 2, SC = 0.7, FWD = Math.PI / 2, SIT_DROP = 0.17;   // FWD turns the model so its beak points along +x
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (cur, to, k, dt) => lerp(cur, to, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const yawTo = (dx, dz) => Math.atan2(-dz, dx);   // root.rotation.y that points +x along (dx, dz)
const hump = t => Math.sin(Math.PI * clamp(t, 0, 1));
const STARE_SECONDS = 3;

const _p = new THREE.Quaternion(), _r = new THREE.Quaternion(), _a = new THREE.Vector3(), _rq = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(0, 0, 1), FWD_AXIS = new THREE.Vector3(1, 0, 0);
// Turn a bone by `ang` about an axis fixed to the bird's body (UP = turn the head, SIDE = pitch it), whatever the bone's own axes are.
// The mixer only rewrites a bone when the clip value changes, so a frozen clip would keep our last turn and stack another on top every frame:
// each bone remembers its clip pose (bq / bp), and Bird.update puts it back before the mixer runs.
function twist(root, bone, axis, ang) {
  if (!ang) return;
  if (!bone.userData.bq) bone.userData.bq = bone.quaternion.clone();
  root.getWorldQuaternion(_rq); _a.copy(axis).applyQuaternion(_rq);
  bone.parent.getWorldQuaternion(_p); _r.setFromAxisAngle(_a, ang);
  bone.quaternion.premultiply(_p.clone().invert().multiply(_r).multiply(_p));
  bone.updateMatrixWorld(true);
}

// One leg's walk cycle. Stance (60% of the cycle, the foot on the floor): the hip swings from forward to back at a steady rate, so the foot stays put on the floor.
// Swing (the other 40%): the leg comes forward again quickly with the knee flexed (positive on this rig) to lift the foot clear.
const SWING = 0.6, STANCE = 0.6, WALK_SPEED = 0.17, STEP = 0.1;   // STEP: body travel per half cycle. Measured stance sweep of the ankle at SWING 0.6 is about 0.12 world units = 1.2 x STEP, so the planted foot matches the body
function gait(p) {
  const s = (((p / (2 * Math.PI)) % 1) + 1) % 1;
  if (s < STANCE) return [SWING * (1 - 2 * s / STANCE), 0];
  const w = (s - STANCE) / (1 - STANCE), e = w * w * (3 - 2 * w);
  return [-SWING + 2 * SWING * e, 1.5 * Math.sin(Math.PI * w)];
}

// The idle clip has the bird look around. A walking bird must look where it is going, so find the moment in the clip when the beak points straight ahead.
let straightT = null;
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
function findStraightTime(m) {
  let best = 0, bs = 1e9;
  m.action.timeScale = 0;
  for (let i = 0; i < 60; i++) {
    const t = i / 60 * m.dur; m.action.time = t; m.mixer.update(0); m.root.updateMatrixWorld(true);
    m.root.worldToLocal(_v.setFromMatrixPosition(m.bones.tip.matrixWorld)); m.root.worldToLocal(_w.setFromMatrixPosition(m.bones.head.matrixWorld));
    const dx = _v.x - _w.x, dz = _v.z - _w.z, score = Math.abs(Math.atan2(dz, dx)) + (dx < 0 ? 5 : 0);   // angle off straight ahead
    if (score < bs) { bs = score; best = t; }
  }
  return best;
}

class Bird {
  constructor(mode, x, z, variant, group, floorY) {
    this.m = makePigeon(variant); this.mode = mode; this.x = x; this.z = z; this.floorY = floorY;
    this.yaw = this.tyaw = rand(0, TAU); this.ph = rand(0, TAU); this.ph2 = 0; this.walk = 0; this.sit = mode === "sit" ? 1 : 0;
    this.cooT = rand(0.5, 4); this.cooAge = -1; this.lookT = rand(1, 3); this.partner = null; this.headYaw = 0; this.headYawNow = 0;
    this.stareK = 0; this.peck = -1; this.peckT = rand(1, 3); this.pause = rand(0.2, 1); this.walkT = 7; this.tx = x; this.tz = z; this.speed = rand(0.85, 1.15);
    this.touched = [...this.m.bones.hip, ...this.m.bones.knee, ...this.m.bones.ankle, ...this.m.bones.neck, this.m.bones.root];
    this.m.holder.rotation.y = FWD;   // (the search below measures in the bird's own forward frame, so this must come first)
    if (straightT === null) straightT = findStraightTime(this.m);
    this.m.action.time = rand(0, this.m.dur); this.m.root.scale.setScalar(SC); group.add(this.m.root);
  }

  update(dt, env) {
    const { stare, cam, birds, ring } = env, m = this.m, B = m.bones, sitting = this.mode === "sit";
    let moving = false;
    if (stare) {                       // the body stays as it is; only the head will turn
      this.tyaw = this.yaw; this.peck = -1;
    } else if (this.mode === "talk") {
      this.lookT -= dt;
      if (this.lookT <= 0 || !this.partner) { const o = birds.filter(b => b.mode === "talk" && b !== this); this.partner = o[Math.floor(Math.random() * o.length)]; this.lookT = rand(2.5, 5.5); }
      if (this.partner) this.tyaw = yawTo(this.partner.x - this.x, this.partner.z - this.z);
    } else if (sitting) {
      this.lookT -= dt; if (this.lookT <= 0) { this.headYaw = rand(-0.9, 0.9); this.lookT = rand(2, 5); }
    } else if (this.pause > 0) {      // walk: stroll between spots, stopping to peck
      this.pause -= dt; this.peckT -= dt;
      if (this.peckT <= 0 && this.peck < 0) { this.peck = 0; this.peckT = rand(1.2, 3); }
      if (this.pause <= 0) {
        let best = null, bd = -1;
        for (let k = 0; k < 10; k++) {   // of ten random spots take the one furthest from every other bird
          const a = rand(0, TAU), r = rand(0.6, 1.7), x = ring.x + Math.cos(a) * r * 0.85, z = ring.z + Math.sin(a) * r * 0.75;
          const d = Math.min(...birds.filter(o => o !== this).map(o => Math.hypot(o.x - x, o.z - z)));
          if (d > bd && Math.hypot(x - this.x, z - this.z) > 0.5) { bd = d; best = [x, z]; }
        }
        [this.tx, this.tz] = best || [ring.x, ring.z]; this.walkT = 4;
      }
    } else {
      const dx = this.tx - this.x, dz = this.tz - this.z;
      this.tyaw = yawTo(dx, dz);
      this.walkT -= dt;
      if (Math.hypot(dx, dz) < 0.15 || this.walkT <= 0) this.pause = rand(0.6, 2); else if (Math.abs(angDiff(this.yaw, this.tyaw)) < 0.5) moving = true;
    }
    if (this.mode === "walk") for (const o of birds) {   // keep clear of every other bird
      if (o === this) continue;
      const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz);
      if (d < 0.45 && d > 1e-4) { const k = (0.45 - d) * 2 * dt; this.x += dx / d * k; this.z += dz / d * k; }
    }
    this.yaw += angDiff(this.yaw, this.tyaw) * (1 - Math.exp(-4 * dt));
    this.walk = ease(this.walk, moving ? 1 : 0, 6, dt);
    if (moving) {   // the gait phase advances with the distance walked, so a foot on the floor moves back exactly as fast as the body moves forward
      const d = WALK_SPEED * dt; this.x += Math.cos(this.yaw) * d; this.z -= Math.sin(this.yaw) * d; this.ph2 += Math.PI * d / STEP;
    }

    if (!stare) {                      // an occasional coo: neck bows and swells
      this.cooT -= dt;
      if (this.cooT <= 0 && this.cooAge < 0) { this.cooAge = 0; this.cooT = this.mode === "talk" ? rand(2.2, 5) : rand(6, 12); }
    } else this.cooAge = -1;
    let puff = 0;
    if (this.cooAge >= 0) { this.cooAge += dt; puff = hump(this.cooAge / 1.15) ** 0.6; if (this.cooAge > 1.15) this.cooAge = -1; }
    if (this.peck >= 0) { this.peck += dt * 1.9; if (this.peck > 1) this.peck = -1; }
    const pk = this.peck >= 0 ? hump(this.peck) : 0;

    this.ph += dt;
    this.sit = ease(this.sit, sitting ? 1 : 0, 5, dt);
    this.stareK = ease(this.stareK, stare ? 1 : 0, 10, dt);
    m.action.timeScale = (1 - this.stareK) * (stare ? 0 : 1) * this.speed;   // the idle loop freezes while they stare
    if (this.mode === "walk" && this.walk > 0.05) { m.action.time = straightT; m.action.timeScale = 0; }   // and a walking bird looks straight ahead
    for (const b of this.touched) { if (b.userData.bq) { b.quaternion.copy(b.userData.bq); b.userData.bq = null; } }
    if (B.root.userData.bp) { B.root.position.copy(B.root.userData.bp); B.root.userData.bp = null; }
    m.mixer.update(dt);

    // ---- body placement, then bone overlays on top of the clip
    m.root.position.set(this.x, this.floorY, this.z); m.root.rotation.y = this.yaw; m.root.updateMatrixWorld(true);
    // Pudgy, not smooth: the walk pose updates in coarse steps (stop-motion), with a heavy bounce, a side-to-side waddle and a head that snaps forward
    const pq = Math.round(this.ph2 / 0.26) * 0.26, s = Math.sin(pq), bob = this.walk;
    const sw = (((pq / Math.PI) % 1) + 1) % 1, thrust = sw < 0.3 ? sw / 0.3 : 1 - (sw - 0.3) / 0.7;
    if (bob > 0.02) { twist(m.root, B.root, FWD_AXIS, 0.14 * s * bob); twist(m.root, B.neck[0], FWD_AXIS, -0.1 * s * bob); }
    B.root.userData.bp = B.root.position.clone();
    B.root.position.y += -SIT_DROP * this.sit + Math.abs(s) * 0.03 * bob;
    B.hip.forEach((h, i) => {
      const p = pq + i * Math.PI, hs = 1 - this.sit * 0.999;
      h.scale.setScalar(hs);
      if (bob > 0.02) {
        const [g0, g1] = gait(p), hipA = g0 * bob, kneeA = g1 * bob;
        twist(m.root, h, SIDE, hipA); twist(m.root, B.knee[i], SIDE, kneeA); twist(m.root, B.ankle[i], SIDE, -(hipA + kneeA) * 0.8);
      }
    });
    B.root.updateMatrixWorld(true);
    // head: toward the camera when staring (turning as far as the neck allows, depending on where the camera is), otherwise a look around
    const toCam = angDiff(this.yaw, yawTo(cam.x - this.x, cam.z - this.z));
    const wobble = Math.sin(this.ph * 0.8 + this.x * 3) * 0.2;
    const want = stare ? clamp(toCam, -2.4, 2.4) : (sitting ? this.headYaw : wobble) * (1 - this.walk);
    this.headYawNow = ease(this.headYawNow, want, stare ? 9 : 3, dt);
    const lean = -0.28 * puff - 0.9 * pk - 0.3 * bob * thrust - 0.55 * this.sit, up = 0.16 * this.stareK;
    [[0.3, 0.25], [0.35, 0.4], [0.35, 0.35]].forEach(([wy, wp], i) => {
      const n = B.neck[i];
      twist(m.root, n, UP, this.headYawNow * wy);
      twist(m.root, n, SIDE, (lean + up) * wp + (i === 2 ? 0.35 * puff : 0));
    });
    B.chest.forEach(c => { c.scale.setScalar(1 + 0.08 * puff * (c === B.chest[1] ? 1 : 0.4) + 0.1 * this.sit); });   // a resting bird puffs up
    B.neck[0].scale.setScalar(1 - 0.3 * this.sit); B.neck[1].scale.setScalar(1 - 0.3 * this.sit);               // and pulls its head into its shoulders
  }
}

/** A flock of eight pigeons on the floor of `parent`'s room. Returns the controls the room loop needs. */
export function createPigeons(parent, RM) {
  const group = new THREE.Group(); group.position.x = 0.55; parent.add(group);   // the window's centre bar hides the middle of the room, so the flock sits a little right of it
  const floorY = RM.Y0, ring = { x: 0, z: -2.2 }, birds = [];
  for (let i = 0; i < 6; i++) {   // the meeting: six around the plate
    const a = Math.PI / 6 + i * Math.PI / 3, b = new Bird("talk", ring.x + Math.cos(a) * 1.0, ring.z + Math.sin(a) * 0.9, i, group, floorY);
    b.yaw = b.tyaw = yawTo(ring.x - b.x, ring.z - b.z); birds.push(b);
  }
  birds.push(new Bird("sit", -1.5, -1.5, 1, group, floorY), new Bird("sit", 1.3, -3.1, 2, group, floorY), new Bird("sit", -1.45, -3.3, 0, group, floorY), new Bird("sit", 1.35, -1.5, 1, group, floorY));
  birds.push(new Bird("walk", -1.6, -2.4, 0, group, floorY), new Bird("walk", 1.35, -2.3, 2, group, floorY), new Bird("walk", 0.2, -3.5, 1, group, floorY));
  birds.forEach(b => { b.tx = b.x; b.tz = b.z; });

  let staring = false, timer = null;
  const cam = new THREE.Vector3();
  return {
    // The window was opened: they all go quiet and turn their heads. The 3 seconds start once the glass is mostly clear.
    wake() { staring = true; timer = null; pigeonChorus.hush(); pigeonChorus.unmute(); },
    calm() { staring = false; timer = null; pigeonChorus.unhush(); pigeonChorus.mute(); },   // window closed again: the birds carry on, the sound stops
    update(dt, open, camWorld) {
      if (staring && timer === null && open > 0.5) timer = STARE_SECONDS;
      if (timer !== null) { timer -= dt; if (timer <= 0) { staring = false; timer = null; pigeonChorus.unhush(); birds.forEach(b => { b.cooT = rand(0.3, 3); }); } }
      cam.copy(camWorld); parent.worldToLocal(cam); cam.x -= group.position.x;
      const env = { stare: staring, cam, birds, ring };
      for (const b of birds) b.update(dt, env);
    }
  };
}
