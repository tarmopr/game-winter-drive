import * as THREE from 'three';
import { glowing, glowMesh } from './coachwork.js';
import { PartMesh, v3 } from './partMesh.js';

// up: from the bottom to the flame. light: what it gives to things nearby.
export const FLAME = { up: 0.105, color: new THREE.Color(3.4, 1.9, 0.75), light: new THREE.Color(2.6, 1.7, 0.9) };

export const flickerOf = (clock) => 0.92 + 0.05 * Math.sin(clock * 9.1) + 0.03 * Math.sin(clock * 23);

// A storm lantern, with its origin under the middle of its foot. The handle ends 0.25 above that.
export function stormLantern(metalwork) {
  const root = new THREE.Group();
  const metal = new PartMesh();
  const across = (radius, top, height, y) => metal.add(new THREE.CylinderGeometry(top, radius, height, 18).translate(0, y, 0), new THREE.Matrix4());
  across(0.062, 0.056, 0.045, 0.022);
  across(0.030, 0.036, 0.018, 0.053);
  across(0.044, 0.026, 0.030, 0.172);
  for (const side of [-1, 1]) metal.add(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 6).translate(side * 0.060, 0.115, 0), new THREE.Matrix4());
  metal.add(new THREE.TorusGeometry(0.060, 0.0035, 6, 20, Math.PI).translate(0, 0.19, 0), new THREE.Matrix4());
  const flame = glowMesh(new THREE.SphereGeometry(0.034, 14, 12).scale(1, 1.25, 1), glowing(FLAME.color), v3(0, FLAME.up, 0));
  root.add(metal.build(metalwork), flame);
  return root;
}
