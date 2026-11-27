// The wish reader: a soft cloud fades in over the room and the wish appears on it, written by hand in dark ink. Click anywhere, press Esc or the button to put it away.
let root = null, cloud = null, ctx = null, text = null, raf = 0, onClose = null, t0 = 0, puffs = [], hideTimer = 0;
const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a);

const style = document.createElement("style");
style.textContent = `@font-face{font-family:"Playwrite IE";src:url(/fonts/PlaywriteIE.woff2) format("woff2");font-weight:100 400;font-display:swap}
.wish{position:fixed;inset:0;z-index:6;display:grid;place-items:center;cursor:pointer;background:rgba(150,178,205,0);backdrop-filter:blur(0);transition:background .8s ease,backdrop-filter .8s ease}
.wish.on{background:rgba(150,178,205,.42);backdrop-filter:blur(4px)}
.wish[hidden]{display:none}
.wish-cloud{position:absolute;inset:0;width:100%;height:100%;opacity:0;transform:scale(.9);transition:opacity 1.4s ease,transform 2.2s cubic-bezier(.2,.7,.2,1)}
.wish.on .wish-cloud{opacity:1;transform:scale(1)}
.wish-text{position:relative;max-width:min(54vw,620px);padding:0 12px;text-align:center;color:#1d1a16;font:400 clamp(22px,3.6vw,46px)/1.55 "Playwrite IE","Segoe Script","Bradley Hand",cursive}
.wish-text span{display:inline-block;opacity:0;filter:blur(7px);transform:translateY(6px);transition:opacity 1.1s ease,filter 1.1s ease,transform 1.1s ease}
.wish.on .wish-text span{opacity:1;filter:blur(0);transform:none}
.wish.leaving{background:rgba(150,178,205,0);backdrop-filter:blur(0);transition:background .7s ease,backdrop-filter .7s ease;pointer-events:none}
.wish.leaving .wish-cloud{opacity:0;transform:scale(1.05) translateY(-10px);transition:opacity .7s ease .1s,transform .9s ease}
.wish.leaving .wish-text span{opacity:0;filter:blur(6px);transform:translateY(-4px);transition:opacity .4s ease,filter .4s ease,transform .4s ease;transition-delay:0s!important}
.wish.leaving .wish-x{opacity:0;transition:opacity .3s}
.wish-x{position:absolute;top:18px;right:18px;width:46px;height:46px;border-radius:50%;border:1px solid #1b1109;background:rgba(255,255,255,.7);font:300 26px/1 system-ui,sans-serif;color:#1b1109;cursor:pointer;z-index:1}
@media (max-width:640px){.wish-text{max-width:74vw}}
@media (prefers-reduced-motion:reduce){.wish,.wish-cloud,.wish-text span{transition-duration:.01s}}`;
document.head.appendChild(style);

function build() {
  root = document.createElement("div"); root.className = "wish"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "A wish");
  cloud = document.createElement("canvas"); cloud.className = "wish-cloud"; ctx = cloud.getContext("2d");
  text = document.createElement("p"); text.className = "wish-text";
  const x = document.createElement("button"); x.className = "wish-x"; x.setAttribute("aria-label", "Put the wish away"); x.textContent = "×";
  root.append(cloud, text, x); document.body.appendChild(root);
  root.addEventListener("pointerdown", () => hideWish()); x.addEventListener("click", e => { e.stopPropagation(); hideWish(); });
  addEventListener("resize", () => root && !root.hidden && fit());
}
function layoutPuffs() {   // one lumpy cloud: puffs round an ellipse make the outline, a few more fill the middle so it is solid
  puffs = [];
  const w = innerWidth, h = innerHeight, cw = Math.min(w * 0.9, 1100), ch = Math.min(h * 0.58, cw * 0.56), cx = w / 2, cy = h / 2, n = 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(-0.08, 0.08), big = i % 2 ? 1 : 1.25;
    puffs.push({ x: cx + Math.cos(a) * cw * 0.36, y: cy + Math.sin(a) * ch * 0.3, r: ch * 0.2 * big * rand(0.9, 1.1), ph: rand(0, TAU), sp: rand(0.35, 0.7) });
  }
  for (let i = 0; i < 9; i++) puffs.push({ x: cx + rand(-0.3, 0.3) * cw, y: cy + rand(-0.12, 0.14) * ch, r: ch * rand(0.26, 0.34), ph: rand(0, TAU), sp: rand(0.35, 0.7) });
}
function fit() {
  const dpr = Math.min(devicePixelRatio, 2); cloud.width = Math.round(innerWidth * dpr); cloud.height = Math.round(innerHeight * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); layoutPuffs();
}
function draw(now) {
  raf = requestAnimationFrame(draw);
  const t = (now - t0) / 1000; ctx.clearRect(0, 0, innerWidth, innerHeight);
  const pass = (dy, rgb, a0, a1) => { for (const p of puffs) {   // every puff is a soft disc; where they overlap they merge into one cloud
    const r = p.r * (1 + 0.035 * Math.sin(t * p.sp + p.ph)), x = p.x + Math.sin(t * 0.25 + p.ph) * 5, y = p.y + dy * r + Math.cos(t * 0.3 + p.ph) * 3;
    const g = ctx.createRadialGradient(x, y - r * 0.15, r * 0.1, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a1})`); g.addColorStop(0.55, `rgba(${rgb},${a1})`); g.addColorStop(1, `rgba(${rgb},${a0})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  } };
  pass(0.2, "150,172,198", 0, 0.55);   // the cloud's shaded underside
  pass(0, "255,255,255", 0, 1);        // the white body
  for (const p of puffs) {             // a little warmth along the tops
    const r = p.r * 0.7, g = ctx.createRadialGradient(p.x, p.y - p.r * 0.35, 0, p.x, p.y - p.r * 0.35, r);
    g.addColorStop(0, "rgba(255,252,244,0.55)"); g.addColorStop(1, "rgba(255,252,244,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y - p.r * 0.35, r, 0, TAU); ctx.fill();
  }
}

export const isWishOpen = () => !!root && !root.hidden;
export function hideWish() {
  if (!root || root.hidden || root.classList.contains("leaving")) return;
  root.classList.add("leaving"); root.classList.remove("on");
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { root.hidden = true; root.classList.remove("leaving"); cancelAnimationFrame(raf); const f = onClose; onClose = null; if (f) f(); }, 900);
}
/** Opens a note { text }: a cloud fades in and the wish appears on it, word by word. closed() is called when it is put away. */
export function showWish(note, closed) {
  if (!root) build();
  clearTimeout(hideTimer); root.classList.remove("leaving", "on");
  onClose = closed || null;
  text.textContent = "";
  note.text.split(" ").forEach((word, i) => { const s = document.createElement("span"); s.textContent = word; s.style.transitionDelay = `${1.0 + i * 0.22}s`; text.append(s, " "); });
  root.hidden = false; fit(); t0 = performance.now();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(draw);
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("on")));
}
