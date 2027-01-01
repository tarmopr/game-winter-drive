import * as THREE from 'three';
import { color, v3 } from './houseParts.js';

const steel = color(0x40444a);
const birch = color(0xb48a55);
const red = color(0xa2342a);

// Where somebody might hold on, or sit, if he had claws.
export const KICKSLED_BAR = new THREE.Vector3(0, 0.967, -0.08);

export function modelKicksled(kit) {
  for (const s of [-1, 1]) {
    kit.box('metal', s * 0.19, 0.03, 0.2, 0.012, 0.03, 1.9, steel, { skipBottom: false });
    kit.cylinder('metal', v3(s * 0.19, 0.03, 1.15), v3(s * 0.17, 0.26, 1.33), 0.01, 0.01, 5, steel);
    kit.cylinder('paint', v3(s * 0.19, 0.04, 0.12), v3(s * 0.21, 0.95, -0.08), 0.017, 0.017, 6, birch);
    kit.cylinder('paint', v3(s * 0.19, 0.04, 0.80), v3(s * 0.17, 0.42, 0.72), 0.015, 0.015, 6, birch);
  }
  kit.cylinder('paint', v3(-0.28, 0.95, -0.08), v3(0.28, 0.95, -0.08), 0.017, 0.017, 6, birch);
  for (let i = 0; i < 4; i++) kit.box('paint', 0, 0.42, 0.30 + i * 0.12, 0.40, 0.02, 0.085, red, { skipBottom: false });
  for (const h of [0.55, 0.70]) kit.box('paint', 0, h, 0.02, 0.38, 0.06, 0.018, red, { skipBottom: false });
}
