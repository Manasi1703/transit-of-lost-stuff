import * as THREE from "three";
import { SEEDS, toReader, lateSentence } from "./comebacks.js";
import { createCondensation } from "./condensation.js";
import { showerAudio } from "../echo/showerAudio.js";
import { WIN } from "../windows/windowArt.js";

export const ECHO_SCENE = 5;   // index into windows/scenes.js

const SLOTS = [[0.37, 0.2], [0.63, 0.4], [0.37, 0.6], [0.63, 0.8]], MAX_W = 300, FONT = '"Bradley Hand", "Chalkboard SE", "Segoe Print", "Ink Free", "Comic Sans MS", cursive', SHOW = 0.2;

/**
 * The glass of a shower, fogged, exactly the size of the window. Words were written in an older fog with a finger, but a newer fog covers them;
 * hovering over the glass clears the new fog so the words show, dark against the pale old fog, and the fog creeps back. Same interface as the email pit
 * (update / overPit / ruffle / pick / hold / release), plus wipe() for the pointer.
 */
export function createEcho(parent, RM, win) {
  const group = new THREE.Group(); parent.add(group);
  // the glass is the middle of the window's textured quad (x 118..906 of 1024, y 172..932 of 1104); the pane is exactly that rectangle, a hair over so the frame hides its edge
  const W = win.len * ((WIN.gx1 - WIN.gx0) / WIN.W), H = win.size * 0.94 * ((WIN.gBottom - WIN.spring) / WIN.H), cond = createCondensation(H / W), DW = cond.width, DH = cond.height, ds = cond.ds;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.07, H * 1.07), cond.material); plane.position.set(0, 0, -0.05); group.add(plane);

  const used = () => new Set(slots.map(s => s.entry && s.entry.id));
  const fresh = () => { const u = used(), free = SEEDS.filter(e => !u.has(e.id)); return free[Math.floor(Math.random() * free.length)]; };
  const slots = SLOTS.map(([cx, cy], i) => ({ i, cx, cy, rot: (Math.random() - 0.5) * 0.14, entry: null, age: 0, cl: 0, seen: false, box: [0, 0, 0, 0] }));
  slots.forEach(s => { s.entry = fresh(); });

  /** Write every comeback on the tile, in a hand. Each remembers the rectangle it covers, so we know how much of it has been uncovered. */
  function writeInk() {
    const c = cond.ink, g = c.getContext("2d"); g.clearRect(0, 0, DW, DH); g.textBaseline = "middle"; g.textAlign = "center"; g.fillStyle = "#fff"; g.strokeStyle = "#fff"; g.lineWidth = 2.6 * ds; g.lineJoin = g.lineCap = "round";   // written with a finger: thick, round, even strokes (only the alpha is used: it marks where the glass is clear)
    for (const s of slots) {
      g.font = `700 ${25 * ds}px ${FONT}`; const lines = [], words = s.entry.back.split(" "); let line = "";
      for (const w of words) { const t = line ? line + " " + w : w; if (line && g.measureText(t).width > MAX_W * ds) { lines.push(line); line = w; } else line = t; }
      lines.push(line); const lh = 36 * ds, w = Math.min(MAX_W * ds, Math.max(...lines.map(l => g.measureText(l).width))) + 30 * ds, h = lines.length * lh;
      g.save(); g.translate(s.cx * DW, s.cy * DH); g.rotate(s.rot); lines.forEach((l, i) => { const y = (i - (lines.length - 1) / 2) * lh, x = (i % 2 ? 6 : -4) * ds; g.strokeText(l, x, y); g.fillText(l, x, y); }); g.restore();
      s.box = [s.cx - w / 2 / DW, s.cy - h / 2 / DH - 0.02, s.cx + w / 2 / DW, s.cy + h / 2 / DH + 0.02];
    }
    cond.inkChanged();
  }
  writeInk(); if (document.fonts && document.fonts.load) document.fonts.load('700 50px "Bradley Hand"').then(writeInk);

  const cap = document.createElement("div"); cap.className = "echo-cap"; cap.hidden = true; document.body.appendChild(cap);
  let time = 0, pollIn = 0.5, last = null, active = false;

  return {
    hint: "Move over the glass to clear the fog",
    onOpen() { active = true; showerAudio.setActive(true); },
    onClose() { active = false; showerAudio.setActive(false); cap.hidden = true; last = null; },
    update(dt) {
      dt = Math.min(dt, 1 / 30); time += dt; cond.update(dt);
      pollIn -= dt; if (pollIn > 0) return; pollIn = 0.5;
      let best = null;
      for (const s of slots) {
        s.age += 0.5; s.cl = cond.cleared(...s.box);
        if (s.cl > 0.25) s.seen = true;
        if (s.seen && s.cl < 0.1) { s.entry = fresh(); s.seen = false; s.age = 0; s.rot = (Math.random() - 0.5) * 0.14; writeInk(); s.cl = 0; }   // once a comeback has been read and the fog has covered it again, something else is written there
        if (s.cl > SHOW && (!best || s.cl > best.cl)) best = s;
      }
      if (best && active) { cap.textContent = `${lateSentence(best.entry)}. Click to read.`; cap.hidden = false; } else cap.hidden = true;
    },
    /** True if the screen point is over the room: the glass fills it, so a stray click never closes the window. */
    overPit() { return true; },
    ruffle() {},
    /** The pointer's ray: clears the fog from where it last was. Returns true while it is over the glass. */
    wipe(ray) {
      const hit = ray.intersectObject(plane, false)[0]; if (!hit || !hit.uv) { last = null; return false; }
      const u = hit.uv; if (last) cond.wipe(last.x, last.y, u.x, u.y); else cond.wipe(u.x, u.y, u.x, u.y);
      last = { x: u.x, y: u.y }; return true;
    },
    wipeEnd() { last = null; },
    /** A comeback that has been uncovered, under the ray, as { retort, bubble }, or null. */
    pick(ray) {
      const hit = ray.intersectObject(plane, false)[0]; if (!hit || !hit.uv) return null; const x = hit.uv.x, y = 1 - hit.uv.y;
      const s = slots.find(o => x >= o.box[0] && x <= o.box[2] && y >= o.box[1] && y <= o.box[3] && (o.cl >= SHOW || cond.cleared(x - 0.05, y - 0.05, x + 0.05, y + 0.05) > 0.35));   // uncovered enough: over all, or right where the click is
      return s ? { bubble: s.i, retort: toReader(s.entry) } : null;
    },
    hold() {}, release() {}
  };
}
