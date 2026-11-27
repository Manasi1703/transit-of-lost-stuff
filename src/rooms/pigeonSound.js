// The flock's sound: audios/pigeons.wav ("pigeon walking and cooing") looped as two out-of-step, slightly detuned layers panned left and right.
// One shared voice for the whole hallway: setLevel() follows how close the camera is, hush() cuts it for the "everyone stares" moment.
import { audioUrl } from "../audio.js";
export function createChorus(url = audioUrl("pigeons", "pigeon")) {
  let ctx = null, master = null, buf = null, started = false, level = 0, hushed = false, muted = false, bytes = null;
  if (url) fetch(url).then(r => r.arrayBuffer()).then(b => { bytes = b; tryStart(); }).catch(() => {});   // no file in audios/ means no sound

  function apply(fast) {
    if (!master) return;
    const t = ctx.currentTime, to = hushed || muted ? 0 : level;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(to, t + (fast ? 0.05 : 0.35));
  }
  function tryStart() {
    if (started || !ctx || ctx.state !== "running" || !bytes) return;
    started = true;
    ctx.decodeAudioData(bytes.slice(0)).then(b => {
      buf = b;
      [[-0.55, 1.0], [0.55, 0.965]].forEach(([pan, rate], i) => {
        const s = ctx.createBufferSource(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
        s.buffer = buf; s.loop = true; s.playbackRate.value = rate; if (p.pan) p.pan.value = pan;
        s.connect(p); p.connect(master); s.start(0, (buf.duration * (0.13 + i * 0.5 + Math.random() * 0.2)) % buf.duration);
      });
    }).catch(() => { started = false; });
  }
  return {
    // Browsers only allow sound after a click or key press; call this from one.
    unlock() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        ctx = new AC(); master = ctx.createGain(); master.gain.value = 0;
        const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume().then(tryStart); else tryStart();
    },
    setLevel(v) { if (Math.abs(v - level) < 0.01) return; level = v; apply(false); },
    hush() { if (!hushed) { hushed = true; apply(true); } },     // every voice stops at once
    unhush() { if (hushed) { hushed = false; apply(false); } },
    mute() { muted = true; apply(true); },       // window closed: silent until it is opened again
    unmute() { muted = false; apply(false); }
  };
}
