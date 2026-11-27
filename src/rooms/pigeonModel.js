import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

// The rigged pigeon from public/pigeon.glb, shaded like crayon on paper: a few flat tones, a chalky grain that skips here and there,
// and slanted strokes. The clip in the file is an idle loop (head movement and blinks); walking, cooing and looking are done on the bones.

let asset = null, loading = null;
export const pigeonReady = () => !!asset;
export function loadPigeon(url = "/pigeon.glb") {
  if (!loading) loading = new GLTFLoader().loadAsync(url).then(g => { asset = { scene: g.scene, clip: g.animations[0] }; return asset; });
  return loading;
}

// ---------- crayon shading ----------
function grainTexture() {
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N;
  const g = c.getContext("2d"), img = g.createImageData(N, N);
  const lat = (s) => Array.from({ length: s * s }, Math.random);
  const A = lat(32), B = lat(8);   // fine grain, soft patches
  const at = (L, s, x, y) => { x *= s / N; y *= s / N; const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, f = (i, j) => L[((j % s) * s) + (i % s)];
    return (f(x0, y0) * (1 - fx) + f(x0 + 1, y0) * fx) * (1 - fy) + (f(x0, y0 + 1) * (1 - fx) + f(x0 + 1, y0 + 1) * fx) * fy; };
  const streak = lat(N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    const r = 0.55 * Math.random() + 0.3 * at(A, 32, x, y) + 0.15 * at(B, 8, x, y);                      // paper tooth
    const s = 0.5 * streak[(y + Math.floor(x * 0.35)) % N] + 0.5 * at(A, 32, x * 0.3, y * 3 % N);          // direction of the strokes
    img.data[i] = r * 255; img.data[i + 1] = s * 255; img.data[i + 2] = at(B, 8, x, y) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
let grain = null, ramp = null;
const rampTexture = () => {   // four soft tones, none of them dark
  const d = new Uint8Array([96, 96, 96, 255, 150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
};
const tints = [0xffffff, 0xe6d6d2, 0xb9c0cc];   // a few different coats
function crayonMaterial(map, variant) {
  if (!grain) { grain = grainTexture(); ramp = rampTexture(); }
  const m = new THREE.MeshToonMaterial({ map, color: tints[variant % tints.length], gradientMap: ramp });
  m.onBeforeCompile = sh => {
    sh.uniforms.uGrain = { value: grain };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uGrain;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        float sat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
        vec3 blue = pow(mix(vec3(0.30, 0.41, 0.53), vec3(0.82, 0.89, 0.94), smoothstep(0.015, 0.5, lum)), vec3(2.2));   // plumage repainted in gouache blue-greys
        diffuseColor.rgb = mix(blue, diffuseColor.rgb * vec3(0.9, 1.05, 1.2), smoothstep(0.03, 0.14, sat));              // the green sheen, feet and eye keep their own colour`)
      .replace("#include <dithering_fragment>", `
        vec2 sp = gl_FragCoord.xy;
        vec3 gr = texture2D(uGrain, sp * 0.0024).rgb;
        float stroke = texture2D(uGrain, vec2(sp.x * 0.0011 + sp.y * 0.0034, sp.y * 0.0009)).g;
        vec3 c = gl_FragColor.rgb;
        float upN = dot(normalize(normal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
        c *= mix(0.74, 1.1, smoothstep(-0.8, 0.9, upN));                                  // belly and underside fall into shade, back and shoulders catch the light
        c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), 0.08);
        c *= mix(0.72, 1.14, gr.r) * mix(0.9, 1.06, stroke);                    // paper tooth and stroke direction
        c *= 1.0 - 0.14 * smoothstep(0.62, 0.8, stroke) * (1.0 - smoothstep(0.5, 0.9, dot(c, vec3(0.3, 0.59, 0.11))));   // hatching in the darker tones
        c = mix(c, vec3(0.95, 0.95, 0.93), smoothstep(0.6, 0.88, 1.0 - gr.r) * 0.22);    // where the crayon skips the paper
        c = mix(c, vec3(0.9, 0.92, 0.95), 0.1);                                           // chalky
        gl_FragColor.rgb = c;
        #include <dithering_fragment>`);
  };
  m.customProgramCacheKey = () => "crayon";
  return m;
}

// ---------- one bird ----------
export function makePigeon(variant = 0) {
  const root = new THREE.Group(), holder = new THREE.Group(); root.add(holder);
  const model = clone(asset.scene); holder.add(model);
  let sm = null;
  model.traverse(o => { if (o.isSkinnedMesh) { sm = o; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; o.material = crayonMaterial(o.material.map, variant); } });
  const all = sm.skeleton.bones, B = s => all.find(b => b.name.includes(s));
  const bones = {
    root: B("ROOTSHJnt"), chest: ["Chest_01_01", "Chest_01_02", "Chest_01_03"].map(B), neck: ["Neck_01_01", "Neck_01_02", "Neck_01_03"].map(B), head: B("Head_JawSHJnt_47"), tail: B("Tail_01_01"), tip: B("JawSHJnt_end_end"),
    hip: ["l_Leg_Hip", "r_Leg_Hip"].map(B), knee: ["l_Leg_Knee", "r_Leg_Knee"].map(B), ankle: ["l_Leg_Ankle", "r_Leg_Ankle"].map(B)
  };
  const mixer = new THREE.AnimationMixer(model), action = mixer.clipAction(asset.clip); action.play();
  return { root, holder, model, mixer, action, bones, dur: asset.clip.duration };
}
