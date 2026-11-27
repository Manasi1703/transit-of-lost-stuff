// The entry page: the museum's name over an endless set of arches drifting toward you, the rooms listed along the bottom, and a way in.
// Entering (the button, a scroll, Enter or Space, or a swipe) rushes the arches past and fades the page into the real hallway behind it.
import { scenes } from "./scenes.js";

const ARCHES = 16, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const arch = "M -0.5 0.5 L -0.5 -0.08 A 0.5 0.5 0 0 1 0.5 -0.08 L 0.5 0.5 Z";   // the tunnel's cross-section: straight walls, a round top

export function mountEntry() {
  const root = document.createElement("section"); root.className = "entry"; root.setAttribute("aria-label", "Entrance");
  const names = scenes.map(([n], i) => `<span><b>NO.${String(i + 1).padStart(3, "0")}</b> ${n}</span>`).join("");
  root.innerHTML = `
    <svg class="entry-arches" viewBox="-1 -1 2 2" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${Array.from({ length: ARCHES }, () => `<path d="${arch}"/>`).join("")}</svg>
    <div class="entry-veil" aria-hidden="true"></div>
    <div class="entry-top"><span>A museum of where small things go</span><span>Admission free · Open always</span></div>
    <div class="entry-mid">
      <h1 class="entry-title"><span>Wormhole</span><span>Transit</span></h1>
      <p class="entry-sub">Six rooms of lost socks, unread terms, unsent comebacks and other things that went somewhere.</p>
      <button class="entry-go" type="button">Enter <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <p class="entry-hint">or scroll</p>
    </div>
    <div class="entry-rooms" aria-label="The rooms"><div class="entry-track">${names}${names}</div></div>`;
  document.body.append(root); document.body.classList.add("entering");
  const paths = [...root.querySelectorAll(".entry-arches path")];
  let t = 0, speed = 1, last = performance.now(), raf = 0, leaving = false;
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt * speed * (still ? 0 : 0.09);
    paths.forEach((p, i) => {   // each arch sits at a depth; depth runs toward you and wraps, so the tunnel never ends
      const d = ((i / ARCHES - t) % 1 + 1) % 1, s = 0.06 * Math.pow(42, 1 - d) / 1.0;
      p.setAttribute("transform", `translate(0 ${0.05 + 0.02 * (1 - d)}) scale(${s})`); p.style.opacity = String(Math.min(1, d * 3) * Math.min(1, (1 - d) * 6) * 0.85);
    });
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  const enter = () => {
    if (leaving) return; leaving = true; root.classList.add("leaving"); speed = still ? 0 : 14;
    setTimeout(() => { cancelAnimationFrame(raf); root.remove(); document.body.classList.remove("entering"); window.removeEventListener("keydown", onKey, true); }, still ? 300 : 1300);
  };
  const onKey = e => { if (!root.isConnected) return; e.stopImmediatePropagation(); if (["Enter", " ", "ArrowDown", "PageDown"].includes(e.key)) { e.preventDefault(); enter(); } };
  root.querySelector(".entry-go").addEventListener("click", enter);
  root.addEventListener("wheel", e => { e.preventDefault(); e.stopPropagation(); if (e.deltaY > 4) enter(); }, { passive: false });   // the hallway behind does not move until you are in
  let ty = null; root.addEventListener("touchstart", e => { ty = e.touches[0].clientY; }, { passive: true });
  root.addEventListener("touchmove", e => { e.preventDefault(); e.stopPropagation(); if (ty !== null && ty - e.touches[0].clientY > 30) enter(); }, { passive: false });
  window.addEventListener("keydown", onKey, true);
}
