// The magnifying glass once picked up: a round lens that follows the pointer (its magnified picture is painted by the room), its handle, and a one-line hint.
const SIZE = 340, DPR = Math.min(devicePixelRatio || 1, 2);
let root, cv, g, hint, held = false;

const SVG = `<svg viewBox="0 0 40 170" width="40" height="170" aria-hidden="true">
  <rect x="13" y="0" width="14" height="26" rx="3" fill="#b8893d"/><path d="M14 24 H26 L28 38 H12 Z" fill="#b8893d"/>
  <rect x="9" y="36" width="22" height="120" rx="11" fill="#2b2e35"/><rect x="13" y="44" width="4" height="96" rx="2" fill="rgba(255,255,255,.14)"/></svg>`;

function mount() {
  if (root) return;
  root = document.createElement("div"); root.className = "scope"; root.hidden = true;
  cv = document.createElement("canvas"); cv.width = cv.height = SIZE * DPR; cv.style.width = cv.style.height = SIZE + "px"; g = cv.getContext("2d");
  const tool = document.createElement("div"); tool.className = "scope-tool"; tool.innerHTML = SVG;
  root.append(tool, cv); document.body.append(root);
  hint = document.createElement("div"); hint.className = "hint"; hint.hidden = true; document.body.append(hint);
}

export const isScopeHeld = () => held;
export function setHint(text) { mount(); hint.textContent = text || ""; hint.hidden = !text; }
export function showScope(x, y) { mount(); held = true; root.hidden = false; moveScope(x, y); }
export function hideScope() { held = false; if (root) root.hidden = true; }
export function moveScope(x, y) { if (root) root.style.transform = `translate(${x}px, ${y}px)`; }

/** `paint(ctx, size)` fills the square lens; the glass look (round clip, vignette, rim) is added here. */
export function drawScope(paint) {
  if (!root) return;
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, SIZE, SIZE);
  g.save(); g.beginPath(); g.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 4, 0, 7); g.clip(); paint(g, SIZE);
  const v = g.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.3, SIZE / 2, SIZE / 2, SIZE / 2);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.28)"); g.fillStyle = v; g.fillRect(0, 0, SIZE, SIZE);
  g.restore(); g.lineWidth = 6; g.strokeStyle = "#2b2e35"; g.beginPath(); g.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 3, 0, 7); g.stroke();
  g.lineWidth = 1.5; g.strokeStyle = "rgba(184,137,61,.9)"; g.beginPath(); g.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 7, 0, 7); g.stroke();
}
