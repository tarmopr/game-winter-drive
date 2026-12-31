import * as THREE from 'three';
import { Kit } from './kit.js';

const EYES = { apart: 0.0285, up: 0.007, out: 0.099 };
const LENS = { radius: 0.0185, rim: 0.0014 };

// Reading glasses with a string of beads, worn low, so that everybody can be looked at over them.
export function readingGlasses() {
  const horn = new THREE.MeshStandardMaterial({ color: 0x6a1f1a, roughness: 0.25 });
  const group = new THREE.Group();
  const low = EYES.up - 0.012;
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(LENS.radius, LENS.rim, 8, 32).scale(1.12, 0.82, 1), horn);
    rim.position.set(s * (EYES.apart + 0.001), low, EYES.out);
    rim.rotation.y = s * 0.22;
    const temple = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.0495, low + 0.004, EYES.out - 0.005], [0.074, low + 0.008, 0.050], [0.084, 0.010, 0.006]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z))), 16, 0.0013, 6), horn);
    group.add(rim, temple);
  }
  const bridge = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.0095, low + 0.003, 0.1015], [0, low + 0.007, 0.104], [0.0095, low + 0.003, 0.1015]].map((at) => new THREE.Vector3(...at))), 8, 0.0015, 6), horn);
  return group.add(bridge);
}

// One key opens the hall. Nobody dares to ask about the others.
export function keyRing(materials) {
  const [brass, steel] = [0xb9913e, 0x9aa0a4].map((hex) => new THREE.Color(hex));
  const kit = new Kit().setFrame(0, 0, 0, 0);
  const ringOf = (at, radius, thick, tint) => {
    const corners = Array.from({ length: 13 }, (_, i) => at.clone().add(new THREE.Vector3(Math.cos((i * Math.PI) / 6) * radius, Math.sin((i * Math.PI) / 6) * radius, 0)));
    corners.slice(1).forEach((corner, i) => kit.cylinder('metal', corners[i], corner, thick, thick, 6, tint));
  };
  ringOf(new THREE.Vector3(), 0.034, 0.0026, steel);
  for (let i = 0; i < 7; i++) {
    const length = 0.055 + 0.022 * ((i * 5) % 3) / 2;
    const metal = i % 3 ? steel : brass;
    const turn = -0.75 + i * 0.25;
    const hangs = new THREE.Vector3(Math.sin(turn) * 0.034, -Math.cos(turn) * 0.034 + 0.004, 0.004 * (i - 3));
    const along = new THREE.Vector3(Math.sin(turn * 0.35), -Math.cos(turn * 0.35), 0);
    const at = (down) => hangs.clone().addScaledVector(along, down);
    ringOf(at(0.010), 0.010, 0.0024, metal);
    kit.cylinder('metal', at(0.020), at(0.020 + length), 0.0026, 0.0026, 8, metal);
    const bit = at(0.014 + length);
    kit.box('metal', bit.x + 0.007, bit.y, bit.z, 0.012, 0.012, 0.0024, metal, { skipBottom: false });
  }
  const ring = new THREE.Group();
  kit.finish(ring, materials);
  return ring;
}
