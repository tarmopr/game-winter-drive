import * as THREE from 'three';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const LEAF_GREENS = [0x3d4f1c, 0x52652a, 0x2f4018, 0x6a6a30, 0x465a22].map((hex) => new THREE.Color(hex));
const TWIG = new THREE.Color(0x6d5138);
const STRING = new THREE.Color(0xd8c9a4);
const HANDLE = 0.17;
const LENGTH = 0.56;

// A sauna whisk of birch twigs, hanging down from its handle.
export function bindWhisk(kit, random, { x, y, z }, leaves) {
  const twigs = 14;
  for (let i = 0; i < twigs; i++) {
    const turn = i * 2.4;
    const spread = 0.012 + 0.010 * ((i % 4) / 3);
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const tie = v3(x + cos * spread, y - HANDLE, z + sin * spread);
    kit.cylinder('log', v3(x + cos * spread, y, z + sin * spread), tie, 0.0055, 0.0055, 6, TWIG);
    kit.cylinder('log', tie, v3(x + cos * spread * 5, y - LENGTH * 0.86, z + sin * spread * 3), 0.004, 0.0015, 5, TWIG);
  }
  for (const down of [0.05, 0.13]) kit.cylinder('cloth', v3(x, y - down, z), v3(x, y - down - 0.016, z), 0.026, 0.026, 14, STRING, { caps: false });
  for (let i = 0; i < leaves; i++) {
    const down = 0.17 + (LENGTH - 0.17) * Math.sqrt(random());
    const fullness = Math.sin(Math.min(1, (down - 0.13) / 0.34) * Math.PI * 0.62);
    const [turn, out] = [i * 2.4, 0.115 * fullness * Math.sqrt(0.25 + 0.75 * random())];
    const at = v3(x + Math.cos(turn) * out, y - down, z + Math.sin(turn) * out * 0.62);
    const tip = v3(Math.cos(turn) * 0.45 + random.range(-0.5, 0.5), -1, Math.sin(turn) * 0.45 + random.range(-0.5, 0.5)).normalize();
    const across = v3(random.range(-1, 1), random.range(-0.3, 0.3), random.range(-1, 1)).cross(tip).normalize();
    leaf(kit, at, tip, across, random.range(0.020, 0.029), LEAF_GREENS[i % LEAF_GREENS.length]);
  }
}

// Birch leaves are pointed at the tip and widest near the stalk. Folded along the middle, they catch the light on one half.
function leaf(kit, at, tip, across, size, color) {
  const fold = tip.clone().cross(across).multiplyScalar(size * 0.35);
  const stalk = at.clone();
  const point = at.clone().addScaledVector(tip, size * 2.3);
  for (const side of [-1, 1]) {
    const edge = at.clone().addScaledVector(tip, size * 0.75).addScaledVector(across, side * size * 0.85).add(fold);
    const corners = [stalk, edge, point];
    kit.triangle('cloth', ...corners, color);
    kit.triangle('cloth', ...corners.reverse(), color);
  }
}
