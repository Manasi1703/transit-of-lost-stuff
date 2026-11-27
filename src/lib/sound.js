// One switch for every sound on the site. Each AudioContext any module creates is registered here; turning sound off suspends them all,
// and anything that tries to resume one while it is off is ignored. The choice is remembered. Import this before any module that makes sound.
const KEY = "scroll-fx:sound";
const read = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
const state = { on: read() }, ctxs = new Set(), subs = new Set(), Native = window.AudioContext || window.webkitAudioContext;

if (Native) {
  const Wrapped = function (...args) {
    const c = new Native(...args), resume = c.resume.bind(c); ctxs.add(c); c.__resume = resume;
    c.resume = () => (state.on ? resume() : Promise.resolve());   // browsers' autoplay unlocking must not turn a muted site back on
    if (!state.on) c.suspend();
    return c;
  };
  Wrapped.prototype = Native.prototype; window.AudioContext = Wrapped; window.webkitAudioContext = Wrapped;
}
export const soundOn = () => state.on;
export const onSoundChange = f => { subs.add(f); return () => subs.delete(f); };
export function setSound(on) {
  state.on = on; try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* not remembered */ }
  for (const c of ctxs) { try { if (on) c.__resume(); else c.suspend(); } catch { /* closed context */ } }
  subs.forEach(f => f(on));
}
