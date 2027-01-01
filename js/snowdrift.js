import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { SNOW } from './houseParts.js';
import { Kit } from './kit.js';
import { DRIFT } from './lostBus.js';
import { v3 } from './sculpt.js';
import { lerp, smoothstep, valueNoise } from './util.js';

const TOP = 3.25;
const REACHES_BELOW = 0.35;
const UNDER_GROUND = 0.08;
const SOFT_BRIM = 0.4;
const CELLS = { across: 76, along: 150 };
// The wind comes over the field, so the crest lies on that side of the bus.
const CREST = -0.3;
// The wind has blown the snow away from a headlight and from a tail light.
const HOLLOWS = [
  { x: 1.2, z: 4.6, across: 1.85, along: 2.0, left: 0.04 },
  { x: 1.45, z: -4.55, across: 1.85, along: 2.1, left: 0.02 },
];
const CABIN = { halfWidth: 1.0, halfLength: 3.2, corner: 0.5, roof: 2.55 };
const LUMPS = 0.6;
const SPREADS = 0.55;
const NOWHERE = [0, 0, 0];

// The lesser of two heights, with a rounded brim where they meet.
function softLeast(a, b, brim = SOFT_BRIM) {
  const near = Math.max(0, brim - Math.abs(a - b)) / brim;
  return Math.min(a, b) - (near * near * brim) / 4;
}

// A heap with a round top that runs out flat: 1 in the middle, 0 at the edge.
const heaped = (part, fullness) => (1 - Math.min(1, Math.abs(part)) ** fullness) ** 2;

function cover(x, z) {
  const crest = CREST + 0.22 * Math.sin(z * 0.7 + 1);
  const across = x > crest ? (x - crest) / (DRIFT.left - crest) : (crest - x) / (DRIFT.right + crest);
  const waves = 0.09 * valueNoise(x * 0.45 + 20, z * 0.38 + 20);
  const heap = heaped(across, 2.9) * heaped(z / DRIFT.halfLength, 4.5) * (0.97 + waves);
  return Math.max(0, HOLLOWS.reduce((least, hollow) => {
    const away = Math.hypot((x - hollow.x) / hollow.across, (z - hollow.z) / hollow.along);
    return softLeast(least, lerp(hollow.left, 1.4, smoothstep(0.35, 1.9, away)));
  }, heap));
}

function isIndoors({ x, z }) {
  const { halfWidth, halfLength, corner } = CABIN;
  return Math.hypot(Math.max(0, Math.abs(x) - halfWidth + corner), Math.max(0, Math.abs(z) - halfLength + corner)) < corner;
}

// Where snow from beside the bus ends up: it slides away from the metal.
function pushedOut({ x, y, z }) {
  const { halfWidth, halfLength } = CABIN;
  const push = (at, wall) => Math.sign(at) * SPREADS * smoothstep(wall, wall + 0.7, Math.abs(at));
  return v3(x + push(x, halfWidth), y, z + push(z, halfLength));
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
    const onBus = matrixWorld.clone().invert();
    const beside = (x, z) => {
      const at = v3(x, 0, z).add(position).applyMatrix4(onBus);
      const away = pushedOut(at).applyMatrix4(matrixWorld).sub(position);
      return { indoors: isIndoors(at), away: { x: away.x, z: away.z, bottom: bottomAt(away.x, away.z) } };
    };
    this.root.traverse(({ geometry }) => { if (geometry) this.surfaces.push(this.asPiledUp(geometry, bottomAt, beside)); });
  }

  asPiledUp(geometry, bottomAt, beside) {
    const { position } = geometry.attributes;
    const places = Array.from({ length: position.count }, (_, i) => {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const bottom = bottomAt(x, z);
      const lump = 0.75 * valueNoise(x * 0.62 + 3, z * 0.62) + 0.25 * valueNoise(x * 2.3, z * 2.3);
      const { indoors, away } = beside(x, z);
      return { x, z, bottom, away, height: y - bottom, lump, least: indoors ? CABIN.roof + REACHES_BELOW - bottom : 0 };
    });
    return { geometry, places, faces: geometry.index.array.slice() };
  }

  // left: 1 while nobody has touched it, 0 when all of it has slid off.
  settle(left) {
    this.root.visible = left > 0.02;
    if (left === this.left || !this.root.visible) return;
    this.left = left;
    const gone = 1 - left;
    const brim = lerp(0.01, 0.5, 4 * left * gone);
    for (const { geometry, places, faces } of this.surfaces) {
      const { position } = geometry.attributes;
      const isHidden = places.map(({ x, z, bottom, away, height, lump, least }, i) => {
        const crumbled = TOP * 1.4 * left * (1 + LUMPS * lump * Math.min(1, 2 * gone));
        const lies = softLeast(height * left ** 0.35, crumbled, brim);
        position.setXYZ(i, lerp(x, away.x, gone), lerp(bottom, away.bottom, gone) + lies, lerp(z, away.z, gone));
        return lies < least;
      });
      for (let i = 0; i < faces.length; i += 3) {
        const face = faces.subarray(i, i + 3);
        geometry.index.array.set(face.some((corner) => isHidden[corner]) ? NOWHERE : face, i);
      }
      position.needsUpdate = geometry.index.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  }
}
