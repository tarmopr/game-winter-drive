import * as THREE from 'three';
import { Figure, v3, mix3, step01, taperedCapsule } from './sculpt.js';
import { valueNoise } from './util.js';

const WOOD = [0.30, 0.19, 0.10];
const [BIRCH_TWIGS, TWIG_TIPS] = [[0.16, 0.092, 0.052], [0.34, 0.235, 0.145]];
const BINDING = [0.40, 0.33, 0.20];

// Birch twigs on a stick. It hangs down from the middle of the stick.
export function broom() {
  const bundle = taperedCapsule(v3(0, -0.66, 0), v3(0, -0.98, 0), 0.026, 0.085);
  const strand = (p) => valueNoise(p.x * 110 + 30, p.y * 9 + p.z * 110 + 30);
  const twigs = (p) => Math.max(bundle(p), -1.08 - p.y + 0.03 * strand(p)) - strand(p) * 0.020;
  const colour = (p) => (Math.abs(p.y + 0.70) < 0.018 ? BINDING : mix3(BIRCH_TWIGS, TWIG_TIPS, 0.75 * strand(p) + 0.35 * step01(-0.90, -1.06, p.y)));
  return new Figure()
    .add(new THREE.CapsuleGeometry(0.0155, 1.24, 4, 10).translate(0, -0.08, 0), WOOD)
    .sculpt(v3(0, -0.86, 0), twigs, colour, { across: 56, down: 34, reach: 0.5 });
}
