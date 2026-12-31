import { clamp, lerp, smoothstep } from './util.js';
import { v3 } from './partMesh.js';
import { MULL_STANCE } from './stance.js';
import { holesGlsl } from './skinPanes.js';

// An egg lying on its belly: widest a little ahead of the middle, blunt in front and drawn out behind.
const EGG = { halfWidth: 0.670, widestAt: 0.15, front: 0.97, rear: 1.25, blunt: 3.6, drawnOut: 2.1 };
const [BELLY, TOP] = [0.58, 1.375];
export const BELT = 0.850;
const SILL = { front: 0.245, rear: 0.370, rises: [1.95, 2.60] };
const TUCKED_IN = 0.10;
const DOMED = { across: 3.0, along: 2.4 };
const BELLY_SHARE = 0.30;
const SAMPLES = 480;
const GARLAND_POINTS = 41;
const HALF_HEIGHTS = 28;
const glsl = (value) => value.toFixed(4);

// The way round one half of the egg at its belly, as shares of its width and of its length ahead or behind.
const ROUND = (() => {
  const point = (i) => {
    const angle = (i / SAMPLES) * Math.PI;
    const isAhead = angle <= Math.PI / 2;
    const power = 2 / (isAhead ? EGG.blunt : EGG.drawnOut);
    return { u: Math.sin(angle) ** power, v: Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** power };
  };
  const points = Array.from({ length: SAMPLES + 1 }, (_, i) => point(i));
  points[SAMPLES].u = 0;
  let along = 0;
  return points.map((here, i) => {
    const before = points[Math.max(0, i - 1)];
    const metres = ({ u, v }) => [u * EGG.halfWidth, v * (v > 0 ? EGG.front : EGG.rear)];
    const [[x0, z0], [x1, z1]] = [metres(before), metres(here)];
    along += Math.hypot(x1 - x0, z1 - z0);
    return { ...here, along, z: EGG.widestAt + z1 };
  });
})();
export const HALF_ROUND = ROUND[SAMPLES].along;

function onRound(along) {
  let [low, high] = [0, SAMPLES];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (ROUND[middle].along <= along) low = middle;
    else high = middle;
  }
  const [before, after] = [ROUND[low], ROUND[high]];
  const share = clamp((along - before.along) / (after.along - before.along), 0, 1);
  return { u: lerp(before.u, after.u, share), v: lerp(before.v, after.v, share) };
}

// How far round the car a spot on its side is, measured at the belly.
export const roundTo = (z) => ROUND.find((spot) => spot.z <= z).along;

// How much of the belly is left at a height: across and along.
function slimmedAt(y) {
  if (y <= BELLY) {
    const kept = 1 - TUCKED_IN * ((BELLY - y) / (BELLY - SILL.front)) ** 2;
    return [kept, kept];
  }
  const up = Math.min(1, (y - BELLY) / (TOP - BELLY));
  return [DOMED.across, DOMED.along].map((power) => (1 - up ** power) ** (1 / power));
}

const sillAt = (along) => lerp(SILL.front, SILL.rear, smoothstep(...SILL.rises, along));

// The whole face is the door, windscreen and all.
export const DOOR = { from: -0.560, to: 0.560, low: 0.345, high: 1.285, side: 1, radius: 0.150 };
const DOOR_GAP = 0.008;
export const WINDSCREEN = { from: -0.475, to: 0.475, low: 0.905, high: 1.235, side: 1, radius: 0.085 };
export const SIDE_WINDOWS = [1, -1].map((side) => ({ from: roundTo(0.640), to: roundTo(-0.270), low: 0.905, high: 1.215, side, radius: 0.090 }));
const QUARTER_LIGHTS = [1, -1].map((side) => ({ from: 0.640, to: roundTo(0.640) - 0.055, low: 0.905, high: 1.205, side, radius: 0.050 }));
export const REAR_WINDOW = { from: -0.980, to: 0.980, low: 0.905, high: 1.180, side: 0, radius: 0.120 };
export const PANES = [...QUARTER_LIGHTS, REAR_WINDOW];
const ARCH = { y: 0.270, radius: 0.275, inside: 0.40 };
export const TRUNK = { front: -1.090, rear: -1.490, halfWidth: 0.390, low: 0.500, high: 0.780 };

export class BubbleShape {
  nose = EGG.widestAt + EGG.front;
  tail = TRUNK.rear;
  goodsAt = (TRUNK.front + TRUNK.rear) / 2;
  teaAt = { z: this.goodsAt, snow: 0.040 };
  plan = { halfWidth: EGG.halfWidth };
  deck = { rounding: 0 };
  cabin = { front: 0.85, rear: -0.95, roof: TOP, halfWidths: [0.63, 0.36] };
  bonnet = { from: -0.28, to: 0.52 };
  handOut = v3(0.80, 1.02, 0.24);
  eyes = { x: 0.27, height: 1.16, front: 0.62, rear: -1.62 };
  halfRound = HALF_ROUND;
  arch = ARCH;

  get screen() {
    const { from, to, low, high } = WINDSCREEN;
    return { pivots: [0.075], reach: 0.40, glass: { point: (across, up) => this.skin(across, low + up), height: high - low, panes: [() => [from, to]] } };
  }

  within({ y, z }) {
    return v3(0, clamp(y, 0.55, 0.90), clamp(z, -0.65, 0.65));
  }

  // Before the middle of the front it goes on round the other side.
  skin(along, y, side = 1) {
    const { u, v } = onRound(Math.abs(along));
    const [across, lengthwise] = slimmedAt(y);
    return v3(side * (Math.sign(along) || 1) * u * EGG.halfWidth * across, y, EGG.widestAt + v * (v > 0 ? EGG.front : EGG.rear) * lengthwise);
  }

  // From the sill at 0 to the middle of the roof at 1.
  section(along, share) {
    if (share <= BELLY_SHARE) return this.skin(along, lerp(sillAt(along), BELLY, share / BELLY_SHARE));
    const angle = ((share - BELLY_SHARE) / (1 - BELLY_SHARE)) * (Math.PI / 2);
    return this.skin(along, lerp(BELLY, TOP, Math.sin(angle) ** (2 / DOMED.across)));
  }

  halfWidthAt(z, y) {
    const [across, lengthwise] = slimmedAt(y);
    const ahead = z > EGG.widestAt;
    const v = Math.abs(z - EGG.widestAt) / ((ahead ? EGG.front : EGG.rear) * lengthwise || 1e-6);
    const power = ahead ? EGG.blunt : EGG.drawnOut;
    return v >= 1 ? 0 : (1 - v ** power) ** (1 / power) * EGG.halfWidth * across;
  }

  sideX(z, y) {
    return Math.max(this.halfWidthAt(z, y), z < TRUNK.front && z > TRUNK.rear && y < TRUNK.high ? TRUNK.halfWidth : 0);
  }

  // Where somebody leans on the door.
  get paneHeights() {
    return [WINDSCREEN.low, WINDSCREEN.high];
  }

  cabinX(z, y) {
    return this.halfWidthAt(z, y);
  }

  roofOver(x, z) {
    let [low, high] = [BELLY, TOP];
    for (let i = 0; i < HALF_HEIGHTS; i++) {
      const middle = (low + high) / 2;
      if (this.halfWidthAt(z, middle) > Math.abs(x)) low = middle;
      else high = middle;
    }
    return low;
  }

  heightOver(x, z) {
    const isOverTrunk = z < TRUNK.front && Math.abs(x) <= TRUNK.halfWidth;
    return Math.max(isOverTrunk ? TRUNK.high : 0, this.roofOver(x, z));
  }

  deckPoint(z, k) {
    const x = k * 0.42;
    return v3(x, this.roofOver(x, z), z);
  }

  deckHeight(z) {
    return this.heightOver(0, z);
  }

  topAt(z) {
    return z < TRUNK.front ? TRUNK.high : this.roofOver(0, z);
  }

  get garlands() {
    return [1.255, BELT + 0.012].map((y) => Array.from({ length: GARLAND_POINTS }, (_, i) => this.skin((i / (GARLAND_POINTS - 1)) * HALF_ROUND, y)));
  }

  get flagBands() {
    return [0.62, 0.98];
  }

  get saltGlsl() {
    const [front] = MULL_STANCE.axles;
    return /* glsl */ `
salt = max(salt, smoothstep(0.62, 0.24, bodyAt.y + (film - 0.5) * 0.24) * (0.26 + 0.30 * speckle));
salt += smoothstep(0.30, 0.0, abs(bodyAt.z - ${glsl(front - 0.42)})) * smoothstep(0.62, 0.26, bodyAt.y) * 0.20;
salt += smoothstep(-0.80, -1.05, bodyAt.z) * smoothstep(0.86, 0.45, bodyAt.y) * (0.14 + 0.20 * speckle);
`;
  }

  // Cuts out the panes, the front wheels and the door.
  get openingsGlsl() {
    const [front] = MULL_STANCE.axles;
    return /* glsl */ `
${holesGlsl(this, [...PANES, ...SIDE_WINDOWS, { ...DOOR, from: DOOR.from - DOOR_GAP, to: DOOR.to + DOOR_GAP, low: DOOR.low - DOOR_GAP, high: DOOR.high + DOOR_GAP }])}
if (length(bodyAt.zy - vec2(${glsl(front)}, ${glsl(ARCH.y)})) < ${glsl(ARCH.radius)} && abs(bodyAt.x) > ${glsl(ARCH.inside)}) discard;
`;
  }

  get doorOpeningsGlsl() {
    return holesGlsl(this, [WINDSCREEN]);
  }
}
