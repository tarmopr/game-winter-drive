import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { SNOW } from './buildings.js';
import { Kit } from './kit.js';
import { DRIFT } from './lostBus.js';
import { v3 } from './sculpt.js';
import { lerp, smoothstep, valueNoise } from './util.js';

const TOP = 3.25;
const REACHES_BELOW = 0.35;
// The wind has blown the snow away from a headlight and from a tail light.
const HOLLOWS = [
  { x: 1.1, z: 4.75, across: 2.0, along: 2.1, left: 0.06 },
  { x: 1.3, z: -4.7, across: 1.7, along: 2.0, left: 0.08 },
];

function cover(x, z) {
  const drifts = 0.26 * (valueNoise(x * 0.55 + 20, z * 0.42 + 20) - 0.25) + 0.05 * valueNoise(x * 2.1 + 7, z * 1.7 + 7);
  const reach = (x > 0 ? DRIFT.left : DRIFT.right) * (0.93 + 0.07 * Math.sin(z * 1.1));
  const sides = 1 - Math.min(1, Math.abs(x) / reach) ** 2.3;
  const ends = 1 - Math.min(1, Math.abs(z) / DRIFT.halfLength) ** 4.5;
  const heap = (sides * ends) ** 0.92 * (0.97 + drifts);
  return HOLLOWS.reduce((least, hollow) => {
    const away = Math.hypot((x - hollow.x) / hollow.across, (z - hollow.z) / hollow.along);
    return Math.min(least, lerp(hollow.left, 1.2, smoothstep(0.45, 1.3, away)) + 0.10 * drifts);
  }, heap);
}

// What thirty winters have put on top of a bus.
export class Snowdrift {
  constructor(scene, materials, { position, matrixWorld }) {
    const kit = new Kit();
    kit.setFrame(0, 0, 0, 0);
    const floor = position.y - REACHES_BELOW;
    const point = (u, v) => {
      const x = lerp(DRIFT.left, -DRIFT.right, u);
      const z = (v - 0.5) * 2 * DRIFT.halfLength;
      const at = v3(x, 0, z).applyMatrix4(matrixWorld);
      const ground = groundHeight(at.x, at.z) - 0.08;
      return v3(at.x - position.x, lerp(ground, position.y + TOP, cover(x, z)) - floor, at.z - position.z);
    };
    kit.grid('snow', 56, 100, point, SNOW);
    this.root = kit.finish(scene, materials);
    this.root.position.set(position.x, floor, position.z);
  }

  // left: 1 while nobody has touched it, 0 when all of it has slid off.
  settle(left) {
    this.root.visible = left > 0.02;
    this.root.scale.y = Math.max(left, 0.02);
  }
}
