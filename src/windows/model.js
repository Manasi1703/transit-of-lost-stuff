import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeBufferGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The sliding aluminium window from window.glb. The model is rotated 60 degrees in its file, so it is straightened here,
// scaled to WIDTH world units, centred on the middle of its frame, and merged into a few meshes per part (frame / two sashes).
export const WIDTH = 1.9;
const ANGLE = Math.PI / 3;                 // the window plane runs at 60 degrees to the file's x axis
const SASHES = { group_4: "a", group_22: "b" };

// the model's own colours (white aluminium, grey hardware) are kept; only the glass is replaced with a clear pane
const metals = new Map();
const metalFor = m => {
  if (!metals.has(m.name)) metals.set(m.name, new THREE.MeshStandardMaterial({ color: m.color.clone().multiplyScalar(0.86), roughness: 0.5, metalness: 0.1, emissive: m.color.clone().multiplyScalar(0.86), emissiveIntensity: 0.16 }));
  return metals.get(m.name);
};
const glass = new THREE.MeshStandardMaterial({ color: 0xdfeceb, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.08, depthWrite: false });

const partOf = o => { for (let p = o; p; p = p.parent) if (SASHES[p.name]) return SASHES[p.name]; return "frame"; };

export function loadWindowModel(url = "/window.glb") {
  return new GLTFLoader().loadAsync(url).then(gltf => {
    const root = gltf.scene; root.updateMatrixWorld(true);
    const rot = new THREE.Matrix4().makeRotationY(ANGLE);
    const parts = { frame: [], a: [], b: [] };
    const frameBox = new THREE.Box3();
    root.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(rot, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
      const flat = g.index ? g.toNonIndexed() : g;
      const part = partOf(o);
      parts[part].push({ geo: flat, mat: o.material.name === "Glass_Crystal" ? glass : metalFor(o.material) });
      if (part === "frame") { flat.computeBoundingBox(); frameBox.union(flat.boundingBox); }
    });
    const size = frameBox.getSize(new THREE.Vector3()), ctr = frameBox.getCenter(new THREE.Vector3());
    const s = WIDTH / size.x;
    const norm = new THREE.Matrix4().makeScale(s, s, s * 0.6).multiply(new THREE.Matrix4().makeTranslation(-ctr.x, -ctr.y, -ctr.z));
    const built = {};
    for (const [name, list] of Object.entries(parts)) {
      const byMat = new Map(); list.forEach(({ geo, mat }) => byMat.set(mat, [...(byMat.get(mat) || []), geo]));
      built[name] = [...byMat].map(([mat, geos]) => { const geo = mergeBufferGeometries(geos, false).applyMatrix4(norm); geo.computeBoundingBox(); return { geo, mat }; });
    }
    const centre = part => { const b = new THREE.Box3(); built[part].forEach(m => b.union(m.geo.boundingBox)); return b.getCenter(new THREE.Vector3()); };
    const ca = centre("a"), cb = centre("b");
    const front = ca.z >= cb.z ? "a" : "b", back = front === "a" ? "b" : "a";
    const travel = centre(back).x - centre(front).x;        // the front sash slides until it covers the back one
    const height = size.y * s, depth = size.z * s * 0.6;

    return {
      width: WIDTH, height, depth,
      make() {
        const group = new THREE.Group(), sash = {};
        for (const [name, list] of Object.entries(built)) {
          const holder = new THREE.Group();
          list.forEach(({ geo, mat }) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; if (mat !== glass) m.renderOrder = 10;   // after every portal mask (1, 3, 5) and room (2, 4, 6), so the frame and bars are never painted over by a room seen through the glass
          holder.add(m); });
          group.add(holder); sash[name] = holder;
        }
        return { group, slide: t => { sash[front].position.x = travel * t; } };
      }
    };
  });
}
