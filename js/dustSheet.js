import * as THREE from 'three';
import { lerp, smoothstep, valueNoise } from './util.js';

const [ALONG, ACROSS] = [84, 44];
const SETTLES = 90;
const STIFFNESS = 0.985;
const HEM = 0.05;
const CORNER = 0.42;

// How high the car reaches at one spot seen from above.
function heightOf(shape, x, z) {
  if (z > shape.nose || z < shape.tail || Math.abs(x - (shape.plan.offCentre ?? 0)) > shape.sideX(z, shape.deckHeight(z) - shape.deck.rounding)) return 0;
  return shape.heightOver(x, z);
}

function withRoundCorners(x, z, halfWidth, halfLength) {
  const [overX, overZ] = [Math.abs(x) - halfWidth + CORNER, Math.abs(z) - halfLength + CORNER];
  const out = Math.hypot(overX, overZ);
  if (overX <= 0 || overZ <= 0 || out <= CORNER) return [x, z];
  const kept = CORNER / out;
  return [x - Math.sign(x) * overX * (1 - kept), z - Math.sign(z) * overZ * (1 - kept)];
}

// A linen sheet thrown over a car: it hangs from whatever sticks out, and gives away no more than that.
// beyond: how far it reaches past the car. props: whatever else holds it up. lift: how much higher than usual the car stands.
export function drapeSheet(shape, { beyond, props, lift }, material) {
  const { offCentre = 0 } = shape.plan;
  const halfWidth = shape.plan.halfWidth + beyond;
  const middle = (shape.tail + shape.nose) / 2;
  const halfLength = (shape.nose - shape.tail) / 2 + beyond;
  const at = (i, j) => {
    const [x, z] = withRoundCorners(lerp(-halfWidth, halfWidth, i / ACROSS), lerp(-halfLength, halfLength, j / ALONG), halfWidth, halfLength);
    return [x + offCentre, z + middle];
  };
  const index = (i, j) => j * (ACROSS + 1) + i;
  const holds = new Float32Array((ACROSS + 1) * (ALONG + 1));
  for (let j = 0; j <= ALONG; j++) for (let i = 0; i <= ACROSS; i++) {
    const height = heightOf(shape, ...at(i, j));
    holds[index(i, j)] = height && height + lift;
  }
  for (const [x, y, z] of props) {
    const i = Math.round(((x - offCentre + halfWidth) / (2 * halfWidth)) * ACROSS);
    const j = Math.round(((z - middle + halfLength) / (2 * halfLength)) * ALONG);
    holds[index(i, j)] = y + lift;
  }
  let height = holds.slice();
  for (let round = 0; round < SETTLES; round++) {
    const next = height.slice();
    for (let j = 1; j < ALONG; j++) {
      for (let i = 1; i < ACROSS; i++) {
        const around = (height[index(i - 1, j)] + height[index(i + 1, j)] + height[index(i, j - 1)] + height[index(i, j + 1)]) / 4;
        next[index(i, j)] = Math.max(holds[index(i, j)] + 0.02, around * STIFFNESS);
      }
    }
    height = next;
  }
  const geometry = new THREE.PlaneGeometry(1, 1, ACROSS, ALONG);
  const position = geometry.attributes.position;
  for (let j = 0; j <= ALONG; j++) {
    for (let i = 0; i <= ACROSS; i++) {
      const [x, z] = at(i, j);
      const y = height[index(i, j)];
      const isLoose = smoothstep(0.75, 0.15, y);
      const fold = (valueNoise(x * 7 + z * 7, z * 2.4 - x * 2.4) - 0.5) * 0.16 * isLoose;
      position.setXYZ(index(i, j), x * (1 + fold), Math.max(HEM * 0.3, y - HEM * isLoose), z + Math.sign(z) * Math.min(1, Math.abs(z)) * fold * 0.6);
    }
  }
  geometry.computeVertexNormals();
  const sheet = new THREE.Mesh(geometry, material);
  sheet.castShadow = sheet.receiveShadow = true;
  return sheet;
}
