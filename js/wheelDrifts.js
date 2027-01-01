import * as THREE from 'three';
import { SNOW } from './houseParts.js';
import { Kit } from './kit.js';
import { v3 } from './sculpt.js';

// What the wind has laid against a wheel that has not turned since it snowed.
function drift(kit, { x, z, wide, long, high }) {
  kit.grid('snow', 30, 9, (u, v) => {
    const turn = u * Math.PI * 2;
    const lobed = 1 + 0.13 * Math.sin(turn * 2 + z * 5) + 0.08 * Math.sin(turn * 3 + x * 7);
    return v3(x + Math.cos(turn) * wide * lobed * v, high * (1 - v * v) ** 2 - 0.03 * v, z + Math.sin(turn) * long * lobed * v);
  }, SNOW);
}

export function drifted(heaps, materials) {
  const kit = new Kit().setFrame(0, 0, 0, 0);
  for (const heap of heaps) drift(kit, heap);
  return kit.finish(new THREE.Group(), materials);
}
