import * as THREE from 'three';

// Where the work is done. Both the room and whoever works in it need to know.
export const HEARTH = { x: 0.45, z: -2.25, width: 1.75, depth: 1.05, top: 0.84 };
export const COALS = new THREE.Vector3(HEARTH.x, HEARTH.top + 0.10, HEARTH.z + 0.14);
export const ANVIL = new THREE.Vector3(0.55, 0.86, -0.42);
