// Condensation on a pane of shower glass: a fog that can be wiped away and slowly comes back, hundreds of beaded droplets that bend the view behind them,
// and a few heavy drops that crawl down the glass, stopping and starting, leaving clear trails. All of it is drawn to canvases and combined in one shader.
import * as THREE from "three";

const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const canvasOf = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
/** Every layer here is data or already in display colours, so none of them is colour-converted on the way in. */
const tex = c => { const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
/** The droplet layer is shrunk on screen, so it gets mipmaps: without them the small beads shimmer and look pixelated. */
const texMip = c => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };

/** What is behind the glass: warm grey tiles, a dark stain, a bright lamp above and warm light below. */
function backdrop(DW, DH) {
  const c = canvasOf(DW, DH), g = c.getContext("2d");
  const v = g.createLinearGradient(0, 0, 0, DH); v.addColorStop(0, "#8c8878"); v.addColorStop(0.55, "#6b685d"); v.addColorStop(1, "#b9ab94"); g.fillStyle = v; g.fillRect(0, 0, DW, DH);
  for (let y = 0; y < DH; y += 256) for (let x = 0; x < DW; x += 256) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "255,250,235" : "20,18,14"},${rand(0.02, 0.09)})`; g.fillRect(x, y, 256, 256); }
  g.strokeStyle = "rgba(25,23,19,.5)"; g.lineWidth = 7; for (let p = 0; p <= DW; p += 256) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, DH); g.stroke(); } for (let p = 0; p <= DH; p += 256) { g.beginPath(); g.moveTo(0, p); g.lineTo(DW, p); g.stroke(); }
  const stain = g.createRadialGradient(DW * 0.13, DH * 0.46, 20, DW * 0.13, DH * 0.46, DW * 0.4); stain.addColorStop(0, "rgba(14,12,9,.7)"); stain.addColorStop(1, "rgba(14,12,9,0)"); g.fillStyle = stain; g.fillRect(0, 0, DW, DH);
  const lamp = g.createRadialGradient(DW * 0.49, DH * 0.23, 4, DW * 0.49, DH * 0.23, DW * 0.22); lamp.addColorStop(0, "rgba(255,255,255,1)"); lamp.addColorStop(0.18, "rgba(255,250,235,.9)"); lamp.addColorStop(1, "rgba(255,245,220,0)"); g.fillStyle = lamp; g.fillRect(0, 0, DW, DH);
  const floor = g.createLinearGradient(0, DH * 0.72, 0, DH); floor.addColorStop(0, "rgba(255,240,210,0)"); floor.addColorStop(1, "rgba(255,244,222,.55)"); g.fillStyle = floor; g.fillRect(0, 0, DW, DH);
  return c;
}
/** Draw one lens-like droplet into an RGBA buffer: R is shading (0.5 neutral), GB the surface slope, A the coverage. */
function addDrop(buf, SW, SH, cx, cy, r, sy = 1) {
  const x0 = Math.max(0, Math.floor(cx - r - 1)), x1 = Math.min(SW - 1, Math.ceil(cx + r + 1)), y0 = Math.max(0, Math.floor(cy - r * sy - 1)), y1 = Math.min(SH - 1, Math.ceil(cy + r * sy + 1));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = (x - cx) / r, dy = (y - cy) / (r * sy), d2 = dx * dx + dy * dy; if (d2 >= 1) continue;
    const cov = clamp((1 - Math.sqrt(d2)) / 0.14, 0, 1), i = (y * SW + x) * 4; if (buf[i + 3] >= cov * 255) continue;
    const z = Math.sqrt(1 - d2), nx = dx, ny = -dy, l = Math.hypot(nx, ny, z * 0.9), spec = Math.pow(Math.max(0, (-0.45 * nx + 0.65 * ny + 0.62 * z * 0.9) / l), 26), rim = Math.pow(1 - z, 1.5);
    const shade = 0.5 + spec * 0.5 + rim * (-nx * 0.5 + ny * 0.5) * 0.5 - rim * 0.16;
    buf[i] = clamp(shade, 0, 1) * 255; buf[i + 1] = (nx * 0.5 + 0.5) * 255; buf[i + 2] = (ny * 0.5 + 0.5) * 255; buf[i + 3] = cov * 255;
  }
}

const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const FS = `
uniform sampler2D uBack, uBlur, uInk, uFog, uDrops, uDyn; uniform float uAsp; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  vec2 uv = vUv, q = vec2(uv.x, uv.y * uAsp);
  float top = texture2D(uFog, uv).r;                          // the fog on the outside of the pane: wiped by the pointer, comes back
  float rough = noise(q * 34.0) * 0.6 + noise(q * 90.0) * 0.4;
  float topE = smoothstep(0.38, 0.62, top + (rough - 0.5) * 0.42);   // frosted, ragged edge where it has been cleared
  float gate = smoothstep(0.25, 0.75, top);
  vec4 ds = texture2D(uDrops, uv), dy = texture2D(uDyn, uv); float sa = ds.a * gate;
  vec4 d = dy.a > sa ? dy : ds; float dropA = max(sa, dy.a);
  vec2 slope = (d.gb - 0.5) * 2.0; float shade = (d.r - 0.5) * 2.0;
  vec2 off = -slope * 0.05 * dropA;                           // a droplet turns the view behind it upside down
  vec3 sharp = texture2D(uBack, uv + off).rgb;
  // under the top fog is an older, thinner fog with the words written in it by a finger: where the finger passed, the glass is clear
  float ink = smoothstep(0.35, 0.65, texture2D(uInk, uv).a + (noise(q * 120.0) - 0.5) * 0.4);
  float under = 0.72 * (1.0 - ink);
  float fogEff = max(topE, under);
  vec3 blur = texture2D(uBlur, uv).rgb;
  float mott = noise(q * 6.0) * 0.5 + noise(q * 21.0) * 0.28;
  float amt = clamp(fogEff * (0.84 + 0.18 * mott), 0.0, 1.0);
  vec3 fogCol = mix(blur * 0.8 + vec3(0.15, 0.145, 0.135), vec3(0.85, 0.83, 0.77), 0.55);
  fogCol *= 0.93 + 0.14 * noise(q * 70.0);                    // frost
  fogCol += (hash(uv * vec2(1100.0, 1300.0)) - 0.5) * 0.055;  // the fine grain of the fog
  vec3 col = mix(sharp, fogCol, amt * 0.96);
  col = mix(col, sharp * 0.92 + vec3(0.07), dropA * 0.85);    // inside a drop the glass is clear
  col += shade * 0.24 * dropA;
  col *= 1.0 - 0.3 * ink * (1.0 - topE);                    // the cleared strokes read dark, like looking through to the tile
  gl_FragColor = vec4(col, 1.0);
}`;

/** The whole effect. `material` goes on a plane; call update() each frame, wipe() as the cloth moves, setInk() with the writing hidden in the glass. */
export function createCondensation(aspect = 1) {
  const DW = 2048, DH = Math.round(2048 * aspect), FW = 768, FH = Math.round(768 * aspect), ds = DW / 1024, fs = FW / 512, kx = DW / FW;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const back = backdrop(1024, Math.round(1024 * aspect)), small = canvasOf(256, Math.round(256 * aspect)); small.getContext("2d").drawImage(back, 0, 0, small.width, small.height);
  const tiny = canvasOf(40, Math.round(40 * aspect)); tiny.getContext("2d").drawImage(small, 0, 0, tiny.width, tiny.height);
  const ink = canvasOf(DW, DH), inkTex = tex(ink);

  // the fog: white = fogged, black = clear. Mottled, with a few trails already run down it
  const fogC = canvasOf(FW, FH), fg = fogC.getContext("2d"); fg.fillStyle = "#fff"; fg.fillRect(0, 0, FW, FH);
  for (let i = 0; i < 70; i++) { const x = rand(0, FW), y = rand(0, FH), r = rand(30, 120) * fs, gr = fg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(215,215,215,${rand(0.15, 0.45)})`); gr.addColorStop(1, "rgba(215,215,215,0)"); fg.fillStyle = gr; fg.fillRect(x - r, y - r, r * 2, r * 2); }
  const trails = [];
  for (let i = 0; i < 15; i++) { let x = rand(10, FW - 10), y = rand(0, FH * 0.5); const len = rand(90, 300) * fs, w = rand(1.4, 3.6) * fs; trails.push([x, y, len, w]); fg.strokeStyle = "rgba(0,0,0,.8)"; fg.lineWidth = w; fg.lineCap = "round"; fg.beginPath(); fg.moveTo(x, y); for (let k = 0; k < len; k += 8 * fs) { x += rand(-0.9, 0.9) * fs; fg.lineTo(x, y + k); } fg.stroke(); }
  const fogTex = tex(fogC);

  // beads of water: many small, some larger, denser toward the bottom and the left, a heavier one at the end of each trail
  const drops = new Uint8ClampedArray(DW * DH * 4);
  for (let n = 0, tries = 0; n < Math.round(3400 * aspect) && tries < 40000; tries++) {
    const x = rand(0, DW), y = rand(0, DH); if (Math.random() > 0.22 + 0.5 * (y / DH) + 0.2 * (1 - x / DW)) continue;
    addDrop(drops, DW, DH, x, y, clamp(0.9 + Math.pow(-Math.log(Math.random() + 1e-4), 1.5) * 0.9, 0.9, 5) * ds, rand(0.95, 1.2)); n++;
  }
  for (let i = 0; i < 16; i++) addDrop(drops, DW, DH, rand(0, DW), rand(DH * 0.15, DH), rand(5, 8.5) * ds, rand(1, 1.3));
  trails.forEach(([x, y, len]) => addDrop(drops, DW, DH, x * kx, (y + len) * kx, rand(5, 8) * ds, 1.3));
  const dropC = canvasOf(DW, DH); dropC.getContext("2d").putImageData(new ImageData(drops, DW, DH), 0, 0);

  // heavy drops that run: they stick, then slide, leaving a clear line behind
  const dynC = canvasOf(FW, FH), dg = dynC.getContext("2d"), dyn = new Uint8ClampedArray(FW * FH * 4), dynTex = tex(dynC);
  const runner = () => ({ x: rand(20, FW - 20), y: rand(-20, FH * 0.6), r: rand(3.2, 5.5) * fs, v: rand(30, 110) * fs, go: Math.random() < 0.6, t: rand(0.3, 2.2) });
  const runners = still ? [] : Array.from({ length: 9 }, runner);

  const material = new THREE.ShaderMaterial({ uniforms: { uBack: { value: tex(back) }, uBlur: { value: tex(tiny) }, uInk: { value: inkTex }, uFog: { value: fogTex }, uDrops: { value: texMip(dropC) }, uDyn: { value: dynTex }, uAsp: { value: aspect } }, vertexShader: VS, fragmentShader: FS });
  const probe = canvasOf(64, 64), pg = probe.getContext("2d", { willReadFrequently: true });
  let refogIn = 0.9;

  return {
    material, ink, width: DW, height: DH, ds,
    /** Repaint the writing hidden behind the glass (the caller draws on `ink`, then calls this). */
    inkChanged() { inkTex.needsUpdate = true; },
    /** A cloth moving over the glass, from (u0,v0) to (u1,v1) in plane coordinates (0..1, v up). */
    wipe(u0, v0, u1, v1) {
      const x0 = u0 * FW, y0 = (1 - v0) * FH, x1 = u1 * FW, y1 = (1 - v1) * FH, len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / (7 * fs)));
      for (let i = 0; i <= n; i++) {
        const x = x0 + (x1 - x0) * (i / n), y = y0 + (y1 - y0) * (i / n), r = 27 * fs, gr = fg.createRadialGradient(x, y, r * 0.3, x, y, r);
        gr.addColorStop(0, "rgba(0,0,0,.95)"); gr.addColorStop(1, "rgba(0,0,0,0)"); fg.fillStyle = gr; fg.fillRect(x - r, y - r, r * 2, r * 2);
      }
      fg.strokeStyle = "rgba(0,0,0,.18)"; fg.lineWidth = 2 * fs; for (let k = -1; k <= 1; k += 2) { fg.beginPath(); fg.moveTo(x0 + k * 22 * fs, y0 + rand(-3, 3)); fg.lineTo(x1 + k * 22 * fs, y1 + rand(-3, 3)); fg.stroke(); }   // faint streaks the cloth leaves
      fogTex.needsUpdate = true;
    },
    update(dt) {
      refogIn -= dt; if (refogIn <= 0) { refogIn = 0.9; fg.fillStyle = "rgba(255,255,255,.04)"; fg.fillRect(0, 0, FW, FH); fogTex.needsUpdate = true; }   // the fog slowly comes back
      if (!runners.length) return;
      dyn.fill(0);
      for (const d of runners) {
        d.t -= dt; if (d.t <= 0) { d.go = !d.go; d.t = d.go ? rand(0.4, 1.8) : rand(0.5, 2.6); d.v = rand(30, 120) * fs; }
        if (d.go) { const py = d.y; d.y += d.v * dt; d.x += rand(-4, 4) * fs * dt; d.r = Math.min(7.5 * fs, d.r + dt * 0.2 * fs); fg.strokeStyle = "rgba(0,0,0,.55)"; fg.lineWidth = d.r * 1.15; fg.lineCap = "round"; fg.beginPath(); fg.moveTo(d.x, py); fg.lineTo(d.x, d.y); fg.stroke(); fogTex.needsUpdate = true; }
        if (d.y > FH + 20) Object.assign(d, runner(), { y: rand(-30, 0) });
        addDrop(dyn, FW, FH, d.x, d.y, d.r, 1.4);
      }
      dg.putImageData(new ImageData(dyn, FW, FH), 0, 0); dynTex.needsUpdate = true;
    },
    /** How much of a rectangle (canvas fractions, y down) has been wiped clear: 0 (all fog) to 1. */
    cleared(x0, y0, x1, y1) {
      pg.drawImage(fogC, 0, 0, 64, 64); const d = pg.getImageData(0, 0, 64, 64).data; let sum = 0, n = 0;
      for (let y = Math.floor(y0 * 64); y < Math.ceil(y1 * 64); y++) for (let x = Math.floor(x0 * 64); x < Math.ceil(x1 * 64); x++) { sum += d[(clamp(y, 0, 63) * 64 + clamp(x, 0, 63)) * 4]; n++; }
      return n ? 1 - sum / (n * 255) : 0;
    }
  };
}
