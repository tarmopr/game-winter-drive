import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { SNOW } from './buildings.js';
import { Kit } from './kit.js';
import { DRIFT } from './lostBus.js';
import { v3 } from './sculpt.js';
import { lerp, smoothstep, valueNoise } from './util.js';

const TOP = 3.25;
const REACHES_BELOW = 0.35;
const UNDER_GROUND = 0.08;
const SOFT_BRIM = 0.22;
const FOOT = 0.18;
const CELLS = { across: 76, along: 150 };
// The wind has blown the snow away from a headlight and from a tail light.
const HOLLOWS = [
  { x: 1.1, z: 4.35, across: 2.0, along: 2.1, left: 0.06 },
  { x: 1.3, z: -4.3, across: 1.7, along: 2.0, left: 0.08 },
];

// The lesser of two heights, with a rounded brim where they meet.
function softLeast(a, b) {
  const near = Math.max(0, SOFT_BRIM - Math.abs(a - b)) / SOFT_BRIM;
  return Math.min(a, b) - (near * near * SOFT_BRIM) / 4;
}

// Runs out into the field instead of ending in a wall.
const tapered = (height) => ((1 + FOOT) * height * height) / (height + FOOT);

function cover(x, z) {
  const drifts = 0.26 * (valueNoise(x * 0.55 + 20, z * 0.42 + 20) - 0.25) + 0.05 * valueNoise(x * 2.1 + 7, z * 1.7 + 7) + 0.035 * valueNoise(x * 5.3 + 3, z * 4.7 + 3);
  const reach = (x > 0 ? DRIFT.left : DRIFT.right) * (0.93 + 0.07 * Math.sin(z * 1.1));
  const sides = 1 - Math.min(1, Math.abs(x) / reach) ** 2.3;
  const ends = 1 - Math.min(1, Math.abs(z) / DRIFT.halfLength) ** 4.5;
  const heap = tapered(sides * ends) * (0.97 + drifts);
  return HOLLOWS.reduce((least, hollow) => {
    const away = Math.hypot((x - hollow.x) / hollow.across, (z - hollow.z) / hollow.along);
    return softLeast(least, lerp(hollow.left, 1.2, smoothstep(0.40, 1.5, away)) + 0.10 * drifts);
  }, heap);
}

// What thirty winters have put on top of a bus.
export class Snowdrift {
  constructor(scene, materials, { position, matrixWorld }) {
    const kit = new Kit();
    kit.setFrame(0, 0, 0, 0);
    const floor = position.y - REACHES_BELOW;
    const bottomAt = (x, z) => groundHeight(x + position.x, z + position.z) - UNDER_GROUND - floor;
    const point = (u, v) => {
      const x = lerp(DRIFT.left, -DRIFT.right, u);
      const z = (v - 0.5) * 2 * DRIFT.halfLength;
      const at = v3(x, 0, z).applyMatrix4(matrixWorld).sub(position);
      return v3(at.x, lerp(bottomAt(at.x, at.z), REACHES_BELOW + TOP, cover(x, z)), at.z);
    };
    kit.grid('snow', CELLS.across, CELLS.along, point, SNOW);
    this.root = kit.finish(scene, materials);
    this.root.position.set(position.x, floor, position.z);
    this.surfaces = [];
    this.root.traverse(({ geometry }) => { if (geometry) this.surfaces.push(this.asPiledUp(geometry, bottomAt)); });
    this.left = 1;
  }

  asPiledUp({ attributes: { position, normal } }, bottomAt) {
    const bottoms = Float32Array.from({ length: position.count }, (_, i) => bottomAt(position.getX(i), position.getZ(i)));
    return { position, normal, bottoms, heights: position.array.slice(), slopes: Float32Array.from({ length: normal.count * 3 }, (_, i) => normal.getComponent(Math.floor(i / 3), i % 3)) };
  }

  // left: 1 while nobody has touched it, 0 when all of it has slid off.
  settle(left) {
    this.root.visible = left > 0.02;
    if (left === this.left || !this.root.visible) return;
    this.left = left;
    for (const { position, normal, bottoms, heights, slopes } of this.surfaces) {
      for (let i = 0; i < position.count; i++) {
        position.setY(i, lerp(bottoms[i], heights[i * 3 + 1], left));
        const [x, y, z] = [slopes[i * 3] * left, slopes[i * 3 + 1], slopes[i * 3 + 2] * left];
        const length = Math.hypot(x, y, z) || 1;
        normal.setXYZ(i, x / length, y / length, z / length);
      }
      position.needsUpdate = normal.needsUpdate = true;
    }
  }
}
