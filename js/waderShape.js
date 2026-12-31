import { clamp, lerp, smoothLine } from './util.js';
import { paced, v3 } from './partMesh.js';
import { WADER_STANCE } from './stance.js';

const [FRONT_AXLE, REAR_AXLE] = WADER_STANCE.axles;
const [BOW, STERN] = [1.93, -1.72];
export const BOAT = { bow: BOW, stern: STERN };
// From the stern to the bow: how wide the boat is at its upper edge and at its floor, and how high both of them are.
const EDGE_HALF = [[STERN, 0.415], [-1.20, 0.505], [-0.60, 0.545], [0, 0.550], [0.45, 0.520], [0.90, 0.425], [1.30, 0.285], [1.65, 0.130], [BOW, 0.014]];
const FLOOR_HALF = [[STERN, 0.300], [-1.00, 0.385], [0, 0.400], [0.50, 0.345], [0.95, 0.225], [1.35, 0.095], [1.62, 0.014], [BOW, 0.010]];
const EDGE = [[STERN, 0.775], [-0.90, 0.725], [0, 0.715], [0.80, 0.755], [1.40, 0.835], [BOW, 0.930]];
const FLOOR = [[STERN, 0.250], [-1.20, 0.205], [0.55, 0.205], [1.05, 0.245], [1.42, 0.355], [1.70, 0.560], [1.86, 0.780], [BOW, 0.905]];
export const edgeHalf = (z) => smoothLine(EDGE_HALF, z);
export const edgeAt = (z) => smoothLine(EDGE, z);
export const floorAt = (z) => smoothLine(FLOOR, z);

export const FOREDECK = { from: 0.80, to: 1.80, crown: 0.028 };
export const BENCH = { top: 0.618, front: -0.115, back: -0.740, wide: 0.250 };
export const ENGINE = { front: -1.040, rear: -1.600, half: 0.290, top: 0.790 };
export const RACK = { half: 0.430, front: -0.965, rear: -1.725, top: 0.985 };
// The planks over the rear wheels keep the slush off. They are also the best seats.
export const GUARD = { inner: 0.625, outer: 0.985, front: -0.520, rear: -1.330, top: 0.945 };
export const FLOAT = { inner: 0.475, outer: 0.715, low: 0.335, high: 0.555, front: 0.330, rear: -0.260 };
export const SCREEN = { z: 0.735, foot: 0.800, half: 0.420, height: 0.440, leans: 0.10 };
export const OAR = { x: 0.475, z: -1.700, foot: 0.300, top: 2.080, leans: 0.055 };
export const PIPE = { x: -0.365, z: -1.560, top: 1.200 };
const SLATS_ABOVE_ROOF = 0.127;
const GARLAND_POINTS = 41;
const WHEELS_FROM = 0.55;
const glsl = (value) => value.toFixed(4);

// An old rowing boat that has climbed out on four balloons.
export class WaderShape {
  nose = BOW + 0.03;
  tail = STERN - 0.055;
  goodsAt = 1.330;
  plan = { halfWidth: WADER_STANCE.halfTrack + 0.08 };
  deck = { rounding: 0 };
  cabin = { front: SCREEN.z, rear: RACK.front, roof: RACK.top - SLATS_ABOVE_ROOF, halfWidths: [0.50, 0.50] };
  crown = { y: SCREEN.foot + SCREEN.height + 0.020, z: SCREEN.z - 0.05, half: SCREEN.half };
  redNoseAt = { y: 0.900, z: BOW + 0.030 };
  wreathAt = { y: 0.640, z: 1.900, lean: 0.10 };
  luggageBack = (RACK.front + RACK.rear) / 2 + 0.24;
  bonnet = { from: 0.84, to: 1.62 };
  teaAt = { z: 0.985, snow: 0.004 };
  handOut = v3(0.66, 1.24, 0.06);
  eyes = { x: 0, height: 1.24, front: 0.62, rear: STERN - 0.12 };
  screen = {
    pivots: [0.13], reach: 0.40, frosts: 0.2,
    glass: { point: (across, up) => v3(across, SCREEN.foot + up * Math.cos(SCREEN.leans), SCREEN.z - up * Math.sin(SCREEN.leans)), height: SCREEN.height, panes: [() => [-SCREEN.half, SCREEN.half]] },
  };

  // One side of the boat, from the corner of its floor at 0 to its upper edge at 1.
  sideAt(z, share, out = 0) {
    const [low, high] = [smoothLine(FLOOR_HALF, z), edgeHalf(z)];
    const [foot, top] = [floorAt(z), edgeAt(z)];
    const angle = share * (Math.PI / 2);
    const [x, y] = [lerp(low, high, Math.sin(angle)), lerp(foot, top, share)];
    const [dx, dy] = [(high - low) * Math.cos(angle) * (Math.PI / 2), top - foot];
    const length = Math.hypot(dx, dy) || 1;
    return v3(x + (out * dy) / length, y - (out * dx) / length, z);
  }

  // Where the wheel beside z ends at the top, or 0.
  wheelTop(x, z) {
    if (Math.abs(x) < WHEELS_FROM) return 0;
    const [axle, radius] = z > 0 ? [FRONT_AXLE, 0.56] : [REAR_AXLE, 0.60];
    const away = Math.abs(z - axle);
    return away < radius ? radius - 0.33 + Math.sqrt(radius ** 2 - away ** 2) : 0;
  }

  isOverGuard(x, z) {
    return z <= GUARD.front && z >= GUARD.rear && Math.abs(x) >= GUARD.inner && Math.abs(x) <= GUARD.outer;
  }

  sideX(z) {
    return this.wheelTop(1, z) || z < FRONT_AXLE ? this.plan.halfWidth : edgeHalf(z);
  }

  heightOver(x, z) {
    const aside = Math.abs(x);
    if (this.isOverGuard(x, z)) return GUARD.top;
    if (aside > edgeHalf(z)) return Math.max(this.wheelTop(x, z), aside < FLOAT.outer && z < FLOAT.front && z > FLOAT.rear ? FLOAT.high : 0);
    if (z < RACK.front) return RACK.top;
    if (Math.abs(z - SCREEN.z) < 0.03 && aside < SCREEN.half) return SCREEN.foot + SCREEN.height;
    if (z > FOREDECK.from) return this.deckPoint(z, aside / edgeHalf(z)).y;
    return edgeAt(z);
  }

  // Planks across the bow, highest in the middle, so that water finds its way out.
  deckPoint(z, k) {
    const aside = Math.min(1, Math.abs(k));
    const half = edgeHalf(z);
    return v3(Math.sign(k) * aside * half, edgeAt(z) + FOREDECK.crown * (1 - aside ** 2) * clamp(half / 0.3, 0, 1), z);
  }

  deckHeight(z) {
    return this.heightOver(0, z);
  }

  topAt(z) {
    return this.heightOver(0, z);
  }

  get garlands() {
    const side = (z) => {
      const p = this.sideAt(z, 0.93, 0.03);
      return v3(p.x, p.y, z);
    };
    const round = [v3(0, 0.880, BOW + 0.03), side(1.60), side(1.20), side(0.70), side(0.20), side(-0.40), side(-1.0), side(-1.60), v3(0, 0.735, STERN - 0.03)];
    const frame = [v3(0, RACK.top + 0.01, RACK.rear - 0.02), v3(RACK.half + 0.02, RACK.top + 0.01, RACK.rear - 0.02), v3(RACK.half + 0.02, RACK.top + 0.01, RACK.front), v3(SCREEN.half + 0.02, SCREEN.foot + SCREEN.height, SCREEN.z - 0.06), v3(0, SCREEN.foot + SCREEN.height + 0.02, SCREEN.z - 0.06)];
    return [round, frame].map((corners) => paced(corners, GARLAND_POINTS));
  }

  get flagBands() {
    return [0.50, 0.66];
  }

  get saltGlsl() {
    return /* glsl */ `
salt = max(salt, smoothstep(0.62, 0.24, bodyAt.y + (film - 0.5) * 0.24) * (0.18 + 0.26 * speckle));
salt *= 0.6 + 0.4 * smoothstep(${glsl(REAR_AXLE - 0.8)}, ${glsl(FRONT_AXLE)}, bodyAt.z);
`;
  }
}
