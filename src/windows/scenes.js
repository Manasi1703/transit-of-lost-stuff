import { rnd, pick } from "../lib/random.js";
import { lin } from "../lib/canvas.js";

// ---------- windows: each one looks into a small, very specific room ----------
const circle = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const sky = (g, w, h, top, bot) => { g.fillStyle = lin(g, 0, 0, 0, h, [[0, top], [1, bot]]); g.fillRect(0, 0, w, h); };
const floor = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, h * 0.72, w, h * 0.28); };
const room = (g, w, h, wall, fl) => { g.fillStyle = wall; g.fillRect(0, 0, w, h); floor(g, w, h, fl); };

/** The window's sash, painted over a closed pane like the live windows have: a six-pane sash on the left half, the right half open. The part of the canvas that shows is its middle, about 205 px of 406. */
function paintSash(g, w, h) {
  const vh = w * 760 / 788, y0 = (h - vh) / 2, bar = (x, y, bw, bh) => { g.fillStyle = "#d4d4d1"; g.fillRect(x, y, bw, bh); g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(x, y, bw, Math.min(2, bh)); };
  bar(0, y0, w * 0.57, 8); bar(0, y0 + vh - 8, w * 0.57, 8); bar(w * 0.54, y0, 10, vh); bar(0, y0, 8, vh); bar(w * 0.27, y0, 6, vh); bar(0, y0 + vh / 3 - 3, w * 0.57, 6); bar(0, y0 + vh * 2 / 3 - 3, w * 0.57, 6);
}

export const scenes = [
  ["Where Lost Socks Go", () => {}],   // drawn live as a 3D room (socks.js); no painting
  ["Where Pigeons Hold Meetings", () => {}],   // drawn live as a 3D room (pigeons.js); no painting
  ["Unanswered Emails", () => {}],
  ["Dandelion Wishes", () => {}],   // drawn live as a 3D room (dandelions.js); no painting
   // drawn live as a 3D room (emails.js); no painting
  ["The Archive of Terms & Conditions", (g, w, h) => {   // painted while the window is far away; the live 3D room (terms.js) takes over when it is close
    room(g, w, h, "#eceae4", "#f7f6f2");
    const cols = [["#8fd68a", "#16351a"], ["#c8c2da", "#26223a"], ["#ff5a7e", "#fff"], ["#3aa0f0", "#fff"], ["#1f4fe0", "#fff"], ["#ffe81a", "#3a3200"], ["#e91e8c", "#fff"]], sw = w * 0.1, top = h * 0.72;
    cols.forEach(([c, ink], i) => { const x = w * 0.09 + i * w * 0.12; g.fillStyle = c; g.fillRect(x, 0, sw, top); g.fillStyle = ink; g.globalAlpha = 0.7;
      for (let y = 6; y < top - 4; y += 6) g.fillRect(x + 3, y, (sw - 6) * (0.45 + ((i * 7 + y * 3) % 10) / 20), 2); g.globalAlpha = 1; });
    cols.forEach(([c], i) => { g.fillStyle = c; g.beginPath(); g.ellipse(w * (0.15 + ((i * 37) % 70) / 100), h * (0.83 + (i % 3) * 0.05), w * 0.2, h * 0.025, 0, 0, 7); g.fill(); }); }],
  ["The Echo Chamber of L'esprit de l'escalier", (g, w, h) => {   // a fogged pane of shower glass
    // The hallway is laid out from a shared seeded random sequence, and the painted panes are drawn before it. Painting with that sequence would move windows to the other wall
    // every time a droplet is added here, so this pane uses its own random numbers and skips exactly the 816 values the first version of it used, keeping the layout as it was.
    const R = (a, b) => a + Math.random() * (b - a); for (let n = 0; n < 816; n++) rnd();
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, "#9a968a"); v.addColorStop(0.6, "#84817a"); v.addColorStop(1, "#c9bda9"); g.fillStyle = v; g.fillRect(0, 0, w, h);
    const lamp = g.createRadialGradient(w * 0.48, h * 0.2, 2, w * 0.48, h * 0.2, w * 0.4); lamp.addColorStop(0, "rgba(255,255,255,.95)"); lamp.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = lamp; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const x = R(8, w - 8), y = R(0, h * 0.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + R(-3, 3), y + R(50, h * 0.55)); g.stroke(); }
    for (let i = 0; i < 420; i++) { const x = R(0, w), y = R(h * 0.2, h * 0.8), r = R(0.5, 1.6); g.fillStyle = "rgba(70,66,58,.35)"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.35, 0, 7); g.fill(); }
    paintSash(g, w, h); }]
];
