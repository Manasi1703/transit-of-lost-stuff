// The shower running, built from filtered noise: a hiss, a low rumble and tiny drips on tile. It is only heard while the Echo Chamber's window is open,
// and only after a click (browsers insist). The site-wide sound switch (lib/sound.js) silences it along with everything else.

function create() {
  let ctx = null, master = null, swell = null, noise = null, on = true, active = false, drip = 0;
  const LEVEL = 0.5;
  function layer(type, freq, q, gain) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = noise; src.loop = true; src.loopStart = Math.random() * 2;
    f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain; src.connect(f); f.connect(g); g.connect(swell); src.start(); return g;
  }
  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0; const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.3; d[i] = b + (Math.random() * 2 - 1) * 0.25; }   // a little pink, a little white
    swell = ctx.createGain(); swell.gain.value = 1; swell.connect(master);   // the swelling is applied here, so a closed master is truly silent
    layer("bandpass", 2600, 0.35, 0.34); layer("highpass", 5200, 0.7, 0.1); layer("lowpass", 420, 0.7, 0.3);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.27; lg.gain.value = 0.1; lfo.connect(lg); lg.connect(swell.gain); lfo.start();   // the water swells and eases
    drip = setInterval(() => { if (!active || !on || ctx.state !== "running") return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = "bandpass"; f.frequency.value = rand(2200, 4800); f.Q.value = 6; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(rand(0.04, 0.1), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); s.connect(f); f.connect(g); g.connect(swell); s.start(t, Math.random() * 3); s.stop(t + 0.1); }, 260);
    apply(); return ctx;
  }
  const rand = (a, b) => a + Math.random() * (b - a);
  let sleep = 0;
  function apply() {
    if (!ctx) return; const loud = on && active; master.gain.setTargetAtTime(loud ? LEVEL : 0, ctx.currentTime, loud ? 0.7 : 0.25);
    clearTimeout(sleep); if (loud) { if (ctx.state === "suspended") ctx.resume(); } else sleep = setTimeout(() => { if (!(on && active) && ctx.state === "running") ctx.suspend(); }, 1500);   // nothing is processed while it is shut
  }
  return {
    unlock() { const c = ensure(); if (c && c.state === "suspended") c.resume(); },
    setActive(v) { active = v; apply(); },

  };
}
export const showerAudio = create();
