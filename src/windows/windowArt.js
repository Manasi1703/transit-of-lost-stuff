import * as THREE from "three";
import { scenes } from "./scenes.js";

// The window itself is the 3D model in model.js. This texture only carries what sits behind its glass: the painting of the
// room (while shut) and the label. Authored in a 1024 x 1104 logical space (about 420 units per world unit) and scaled to the canvas.
const ART = {
  W: 1024, H: 1104, cx: 512,
  gx0: 118, gx1: 906,           // glass left / right: just inside the model's frame, whose thickness covers the seam
  spring: 172, gBottom: 932,    // glass top / bottom
  glassR: 0,                    // no arch: the glass is a plain rectangle
  frame: 8                      // seam allowance
};
export const WIN = { W: ART.W, H: ART.H, cx: ART.cx, spring: ART.spring, glassR: 0, gx0: ART.gx0, gx1: ART.gx1, gBottom: ART.gBottom, frame: ART.frame };
const CANVAS_W = 768;           // pixel size of the window textures (height follows the aspect ratio)

export function windowCanvas() {
  const c = document.createElement("canvas");
  c.width = CANVAS_W; c.height = Math.round(CANVAS_W * WIN.H / WIN.W);
  return c;
}

/**
 * Draws what sits behind the glass into `g`.
 *   hollow true leaves the glass clear, so a real 3D room can show through the opening
 *   view   a painting of the room, drawn into the glass while the window is shut
 */
export function drawWindow(g, idx, open, hollow = false, view = null) {
  const { W, H, cx, spring, gx0, gx1, gBottom, frame } = ART;
  const k = g.canvas.width / W;
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H);
  if (!hollow) {
    g.save(); g.beginPath(); g.rect(gx0, spring, gx1 - gx0, gBottom - spring); g.clip();
    const glow = g.createLinearGradient(0, spring, 0, gBottom);
    glow.addColorStop(0, "#e2e2df"); glow.addColorStop(0.55, "#b9b8b4"); glow.addColorStop(1, "#6a6965");
    g.fillStyle = glow; g.fillRect(gx0, spring, gx1 - gx0, gBottom - spring);
    if (view) {
      const gw = gx1 - gx0, gh = gBottom - spring, sc = Math.max(gw / view.width, gh / view.height);
      g.drawImage(view, cx - view.width * sc / 2, spring + (gh - view.height * sc) / 2, view.width * sc, view.height * sc);
    }
    g.restore();
  }
}

/**
 * The plaque on the wall beside a window: its number and name, wrapped onto lines. Drawn at LABEL_PX pixels per world unit.
 */
export const LABEL_PX = 320;
const FONT = '"Aspekta", system-ui, sans-serif';
const fontsReady = Promise.all([500, 600].map(w => new FontFace("Aspekta", `url(/fonts/Aspekta-${w}.woff2)`, { weight: String(w) }).load().then(f => document.fonts.add(f)))).catch(() => {});
const labels = [];
function paintLabel(c, idx) {
  const g = c.getContext("2d"), pad = 18;
  g.clearRect(0, 0, c.width, c.height); g.textBaseline = "alphabetic";
  const lines = []; let cur = "";
  g.font = `600 38px ${FONT}`;
  for (const word of scenes[idx][0].toUpperCase().split(" ")) {
    if (cur && g.measureText(cur + " " + word).width > c.width - pad * 2) { lines.push(cur); cur = word; } else cur = cur ? cur + " " + word : word;
  }
  lines.push(cur);
  const lh = 46, total = 34 + lines.length * lh, y0 = (c.height - total) / 2 + 22;
  g.font = `500 22px ${FONT}`; g.fillStyle = "#070707";
  g.fillText(`NO.${String(idx + 1).padStart(3, "0")}`, pad, y0);
  g.font = `600 38px ${FONT}`; g.fillStyle = "#070707";
  lines.forEach((l, n) => g.fillText(l, pad, y0 + 40 + n * lh));
}
export function labelCanvas(idx, lenUnits, hgtUnits) {
  const c = document.createElement("canvas"); c.width = Math.round(lenUnits * LABEL_PX); c.height = Math.round(hgtUnits * LABEL_PX);
  paintLabel(c, idx);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  labels.push({ c, idx, t });
  return t;
}
// The labels are first painted in a fallback font; once Aspekta has loaded they are painted again.
fontsReady.then(() => labels.forEach(l => { paintLabel(l.c, l.idx); l.t.needsUpdate = true; }));
