import { lerp } from './util.js';
import { v3 } from './partMesh.js';
import { TRACTOR_STANCE } from './stance.js';

const [FRONT_AXLE, REAR_AXLE] = TRACTOR_STANCE.axles;

// Everything is measured as if the belly hung 17 cm over the road, like every other car.
export const HOOD = { rear: 0.08, face: 1.30, front: 1.42, halfWidth: 0.205, sill: 0.57, chin: 0.47, top: 1.07, falls: 0.035, squareness: 3.4 };
export const FENDER = { y: 0.38, z: REAR_AXLE, radius: 0.68, inner: 0.56, outer: 0.84, from: 0.16, to: 2.86 };
export const CAB = { front: 0.14, rear: -1.02, half: 0.55, floor: 0.39, roof: 1.77, eaves: { half: 0.65, front: 0.34, rear: -1.12 } };
export const PANE = { low: 1.13, height: 0.52, z: 0.155, half: 0.49, bar: -0.18, barHalf: 0.02, vent: 0.37 };
export const BOX = { front: -1.34, rear: -2.24, half: 0.66, floor: 0.47, rim: 0.79, bench: 0.85, benchAt: -1.79 };
export const PIPE = { x: -0.28, z: 0.72, foot: 0.80, top: 1.84 };

const STRING_POINTS = 41;
const glsl = (value) => value.toFixed(4);

// Points at an even pace along a line with corners.
function paced(corners, count) {
  const lengths = corners.slice(1).map((corner, i) => corner.distanceTo(corners[i]));
  const whole = lengths.reduce((sum, length) => sum + length, 0);
  return Array.from({ length: count }, (_, k) => {
    let left = (k / (count - 1)) * whole;
    const i = Math.min(lengths.length - 1, lengths.findIndex((length, at) => left <= length + 1e-6 || at === lengths.length - 1 || ((left -= length), false)));
    return corners[i].clone().lerp(corners[i + 1], Math.min(1, left / lengths[i]));
  });
}

// A narrow bonnet, a cab of planks, two big fenders and a box behind: nothing is wider than it has to be.
export class TractorShape {
  nose = HOOD.front;
  tail = BOX.rear - 0.02;
  goodsAt = -1.45;
  plan = { halfWidth: FENDER.outer };
  deck = { rounding: 0 };
  cabin = { front: CAB.front, rear: CAB.rear, roof: CAB.roof + 0.03, halfWidths: [CAB.eaves.half, CAB.eaves.half] };
  bonnet = { from: 0.20, to: 1.26 };
  teaAt = { z: 0.73, snow: 0.012 };
  handOut = v3(0.74, 1.32, -0.30);
  eyes = { x: 0, height: 1.43, front: -0.40, rear: -2.36 };
  screen = {
    pivots: [0.42, -0.04], reach: 0.44,
    glass: {
      point: (across, up) => v3(across, PANE.low + up, PANE.z), height: PANE.height,
      panes: [() => [-PANE.half, PANE.bar - PANE.barHalf], () => [PANE.bar + PANE.barHalf, PANE.half]],
    },
  };

  hoodTop(z) {
    return HOOD.top - HOOD.falls * Math.max(0, (z - HOOD.rear) / (HOOD.front - HOOD.rear));
  }

  // One half of the bonnet cut across, from its lower edge at 0 to the middle of its top at 1.
  hoodSection(z, share, low = HOOD.sill) {
    const top = this.hoodTop(z);
    const curve = 0.24;
    if (share < 0.45) return v3(HOOD.halfWidth, lerp(low, top - curve, share / 0.45), z);
    const angle = ((share - 0.45) / 0.55) * (Math.PI / 2);
    const power = 2 / HOOD.squareness;
    return v3(HOOD.halfWidth * Math.cos(angle) ** power, top - curve + curve * Math.sin(angle) ** power, z);
  }

  isOver({ front, rear, half }, x, z) {
    return z <= front && z >= rear && Math.abs(x) <= half;
  }

  sideX(z) {
    if (z > CAB.eaves.front) return HOOD.halfWidth;
    if (z > BOX.front) return FENDER.outer;
    return BOX.half;
  }

  heightOver(x, z) {
    if (this.isOver(CAB.eaves, x, z)) return this.cabin.roof;
    if (Math.abs(z - FENDER.z) < FENDER.radius) return FENDER.y + Math.sqrt(FENDER.radius ** 2 - (z - FENDER.z) ** 2);
    if (z < 0) return BOX.bench;
    return this.hoodSection(z, 0.45 + (0.55 * Math.acos(Math.min(1, Math.abs(x) / HOOD.halfWidth) ** (HOOD.squareness / 2))) / (Math.PI / 2)).y;
  }

  deckPoint(z, k) {
    const angle = Math.acos(Math.min(1, Math.abs(k)));
    const { x, y } = this.hoodSection(z, 0.45 + (0.55 * angle) / (Math.PI / 2));
    return v3(Math.sign(k) * x, y, z);
  }

  deckHeight(z) {
    return this.heightOver(0, z);
  }

  // What is loaded stands on the floor of the box, in front of the bench.
  topAt(z) {
    if (z < CAB.rear) return z > BOX.benchAt + 0.21 ? BOX.floor : BOX.rim;
    return this.heightOver(0, z);
  }

  get garlands() {
    const { half, front, rear } = CAB.eaves;
    const eaves = [v3(0, CAB.roof, front), v3(half, CAB.roof, front), v3(half, CAB.roof, rear), v3(0, CAB.roof, rear)];
    const side = HOOD.halfWidth + 0.01;
    const round = [
      v3(0, 0.80, HOOD.front), v3(side, 0.80, HOOD.face), v3(side, 0.80, CAB.front), v3(FENDER.outer, 0.62, 0.0), v3(FENDER.outer, 1.07, FENDER.z),
      v3(BOX.half + 0.01, 0.78, BOX.front), v3(BOX.half + 0.01, 0.78, BOX.rear), v3(0, 0.78, BOX.rear - 0.02),
    ];
    return [eaves, round].map((corners) => paced(corners, STRING_POINTS));
  }

  get flagBands() {
    return [0.70, 0.93];
  }

  get saltGlsl() {
    return /* glsl */ `
salt = max(salt, smoothstep(0.95, 0.40, bodyAt.y + (film - 0.5) * 0.4) * (0.24 + 0.34 * speckle));
salt += smoothstep(0.62, 0.30, length(bodyAt.zy - vec2(${glsl(FRONT_AXLE)}, 0.10)) - 0.2) * 0.12;
`;
  }
}
