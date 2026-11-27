// The comeback reader: a chat thread. What they said, what you said (nothing useful), and, days later, what you meant to say. Click, Esc or the button puts it away.
let root = null, card = null, typer = 0, onClose = null, isOpen = false;

const style = document.createElement("style");
style.textContent = `.retort{position:fixed;inset:0;z-index:6;display:grid;place-items:center;padding:16px;background:rgba(243,240,234,.0);backdrop-filter:blur(0);transition:background .5s ease,backdrop-filter .5s ease;cursor:pointer;font:400 15px/1.45 "Aspekta",system-ui,sans-serif;color:#1b1109}
.retort.on{background:rgba(243,240,234,.7);backdrop-filter:blur(6px)}.retort[hidden]{display:none}
.retort-card{width:min(100%,520px);display:flex;flex-direction:column;gap:6px;padding:26px 24px 22px;background:#fff;border-radius:22px;box-shadow:0 18px 60px rgba(0,0,0,.2);opacity:0;transform:translateY(14px) scale(.98);transition:opacity .5s ease,transform .5s ease;cursor:default}
.retort.on .retort-card{opacity:1;transform:none}
.retort-time{align-self:center;margin:8px 0 2px;color:#8a8a86;font-size:12px;letter-spacing:.04em;text-transform:uppercase}
.retort-b{max-width:82%;padding:10px 15px;border-radius:20px;font-size:16px;opacity:0;transform:translateY(8px);transition:opacity .5s ease,transform .5s ease}
.retort-b.in{opacity:1;transform:none}
.retort-b.them{align-self:flex-start;background:#e9e9eb;border-bottom-left-radius:6px}
.retort-b.me{align-self:flex-end;background:#e9e9eb;color:#8a8a86;border-bottom-right-radius:6px}
.retort-b.late{align-self:flex-end;background:#2f7cf6;color:#fff;border-bottom-right-radius:6px;min-height:1.45em}
.retort-late{align-self:flex-end;margin-top:6px;padding:4px 10px;border:2px solid #c23b3b;border-radius:6px;color:#c23b3b;font-weight:600;font-size:12px;letter-spacing:.08em;text-transform:uppercase;transform:rotate(-3deg) scale(1.4);opacity:0;transition:opacity .25s ease,transform .25s cubic-bezier(.3,1.6,.5,1)}
.retort-late.in{opacity:.9;transform:rotate(-3deg)}
.retort-x{position:absolute;top:18px;right:18px;width:46px;height:46px;border-radius:50%;border:1px solid #1b1109;background:rgba(255,255,255,.7);font:300 26px/1 system-ui,sans-serif;color:#1b1109;cursor:pointer}
@media (prefers-reduced-motion:reduce){.retort,.retort-card,.retort-b,.retort-late{transition-duration:.01s}}`;
document.head.appendChild(style);

const el = (cls, text) => { const d = document.createElement("div"); d.className = cls; if (text) d.textContent = text; return d; };
const later = (fn, ms) => setTimeout(() => isOpen && fn(), ms);

function build() {
  root = el("retort"); root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "A comeback, three days late");
  card = el("retort-card"); const x = document.createElement("button"); x.className = "retort-x"; x.setAttribute("aria-label", "Put it away"); x.textContent = "×";
  root.append(card, x); document.body.appendChild(root);
  root.addEventListener("pointerdown", e => { if (!card.contains(e.target)) hideRetort(); }); x.addEventListener("click", e => { e.stopPropagation(); hideRetort(); });
}

export function showRetort(r, done) {
  if (!root) build(); clearInterval(typer); onClose = done; isOpen = true;
  const t1 = el("retort-time", r.theyWhen), b1 = el("retort-b them", r.they), b2 = el("retort-b me", "…"), t2 = el("retort-time", r.tone ? `${r.backWhen} \u00B7 ${r.tone}` : r.backWhen), b3 = el("retort-b late"), stamp = el("retort-late", r.lateText || `${r.late} days late`);
  card.replaceChildren(t1, b1, b2, t2, b3, stamp); root.hidden = false; requestAnimationFrame(() => root.classList.add("on"));
  later(() => b1.classList.add("in"), 350); later(() => b2.classList.add("in"), 1300);
  later(() => { b3.classList.add("in"); let i = 0; typer = setInterval(() => { b3.textContent = r.back.slice(0, ++i); if (i >= r.back.length) { clearInterval(typer); later(() => stamp.classList.add("in"), 500); } }, 38); }, 2600);
  later(() => t2.classList.add("in"), 2300);
  t2.style.opacity = 0; t2.style.transition = "opacity .5s"; later(() => { t2.style.opacity = 1; }, 2300);
}
export function hideRetort() {
  if (!root || root.hidden) return; isOpen = false; clearInterval(typer); root.classList.remove("on");
  const f = onClose; onClose = null; setTimeout(() => { if (!isOpen) root.hidden = true; }, 500); if (f) f();
}
export const isRetortOpen = () => isOpen;
