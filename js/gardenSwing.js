import * as THREE from 'three';
import { breakable, solidBox } from './colliders.js';
import { houses, groundHeight } from './layout.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const SNOW = new THREE.Color(0xffffff);
const FRAME = new THREE.Color(0x7d6a4c);
const SEAT = new THREE.Color(0x9c3b2c);
const CHAIN = new THREE.Color(0x6a6c70);

const WIDE = 2.3;
const HIGH = 1.95;
const SPREAD = 0.68;
const BENCH = { wide: 1.35, seat: 0.5, hangsAt: 0.55, leansBack: 0.24 };

// Whose children it is for, and where it stands, seen from the front door of the house: to the right and out.
const SWING = { house: houses.find(({ id }) => id === 'kivi'), right: 4.2, out: 9 };

function hangBench(kit) {
  const { wide, hangsAt, leansBack } = BENCH;
  kit.asOneBit(() => {
    for (const z of [-0.17, 0, 0.17]) kit.box('paint', 0, hangsAt, z, wide, 0.035, 0.145, SEAT, { skipBottom: false });
    for (const [y, z] of [[0.24, 0.27], [0.42, 0.32]]) kit.box('paint', 0, hangsAt + y, -z, wide, 0.13, 0.03, SEAT, { tilt: new THREE.Euler(-leansBack, 0, 0), skipBottom: false });
    for (const side of [-1, 1]) {
      const x = side * (wide / 2 - 0.12);
      kit.box('paint', x, hangsAt - 0.04, 0, 0.06, 0.05, 0.52, FRAME, { skipBottom: false });
      kit.box('paint', x, hangsAt + 0.24, -0.30, 0.06, 0.56, 0.04, FRAME, { tilt: new THREE.Euler(-leansBack, 0, 0), skipBottom: false });
      kit.box('paint', side * (wide / 2), hangsAt + 0.24, 0, 0.06, 0.04, 0.5, FRAME, { skipBottom: false });
      kit.box('paint', side * (wide / 2), hangsAt + 0.11, 0.2, 0.05, 0.26, 0.05, FRAME, { skipBottom: false });
    }
    kit.grid('snow', 14, 6, (u, v) => {
      const edge = Math.min(1, Math.min(u, 1 - u) * 9) * Math.min(1, Math.min(v, 1 - v) * 5);
      return v3((u - 0.5) * wide, hangsAt + 0.02 + 0.13 * Math.sqrt(edge), 0.25 - v * 0.48);
    }, SNOW);
  });
  for (const side of [-1, 1]) {
    for (const z of [-0.24, 0.22]) kit.cylinder('metal', v3(side * wide / 2, hangsAt + 0.24, z), v3(side * wide / 2, HIGH - 0.03, z * 0.3), 0.011, 0.011, 5, CHAIN);
  }
}

function buildFrame(kit) {
  for (const side of [-1, 1]) {
    const x = side * WIDE / 2;
    for (const z of [-1, 1]) kit.cylinder('paint', v3(x + side * 0.1, -0.15, z * SPREAD), v3(x, HIGH + 0.06, z * 0.03), 0.052, 0.045, 7, FRAME);
    kit.cylinder('paint', v3(x + side * 0.06, 0.72, -0.47), v3(x + side * 0.06, 0.72, 0.47), 0.034, 0.034, 6, FRAME);
  }
  kit.cylinder('paint', v3(-WIDE / 2 - 0.16, HIGH, 0), v3(WIDE / 2 + 0.16, HIGH, 0), 0.056, 0.056, 8, FRAME);
  kit.asOneBit(() => kit.snowRidge(v3(-WIDE / 2 - 0.17, HIGH + 0.035, 0), v3(WIDE / 2 + 0.17, HIGH + 0.035, 0), 0.12, 0.10));
}

export function buildGardenSwing(kit) {
  const { house, right, out } = SWING;
  const x = house.x + house.right.x * right + house.front.x * out;
  const z = house.z + house.right.z * right + house.front.z * out;
  kit.setFrame(x, groundHeight(x, z), z, house.yaw - 0.5);
  for (const side of [-1, 1]) for (const along of [-1, 1]) kit.mound(side * (WIDE / 2 + 0.1), along * SPREAD, 0.3, 0.1);
  breakable(kit, { kind: 'swing', house }, () => {
    solidBox(kit, 0, 0, WIDE / 2 + 0.14, SPREAD + 0.05, 'fence');
    buildFrame(kit);
    hangBench(kit);
  });
}
