import { clamp, lerp } from './util.js';
import { paced, v3 } from './partMesh.js';
import { RACER_STANCE } from './stance.js';

const [FRONT_AXLE, REAR_AXLE] = RACER_STANCE.axles;
const NOSE = 1.90;
export const BELLY = 0.17;
export const TUB = { front: NOSE, rear: -0.44, rounding: 0.045, crown: 0.012 };
// From the tip of the nose back to the engine: how wide the tub is and how high.
const HALF_WIDTHS = [[-0.44, 0.235], [-0.10, 0.262], [0.45, 0.262], [0.90, 0.215], [1.22, 0.200], [1.55, 0.255], [NOSE, 0.300]];
const HEIGHTS = [[-0.44, 0.700], [-0.26, 0.690], [0.10, 0.628], [0.40, 0.655], [0.56, 0.640], [0.90, 0.540], [1.22, 0.442], [1.55, 0.348], [NOSE, 0.268]];
export const COCKPIT = { middle: 0.110, half: 0.375, wide: 0.212, squareness: 2.8, above: 0.45 };
// The boxes on both sides with the radiators in them. Everybody but the driver sits there.
export const POD = { front: 0.245, rear: -0.780, out: 0.620, top: 0.545, bottom: 0.200, rounding: 0.035, slants: 0.085, tucksIn: 0.10 };
export const HOOP = { z: -0.285, half: 0.205, foot: 0.66, top: 1.060 };
export const LUGGAGE = { floor: 0.885, half: 0.44, back: -0.700 };
export const WING = { front: -1.500, rear: -1.790, half: 0.500, y: 0.905 };
export const SCREEN = { z: 0.535, half: 0.205, height: 0.170, leans: 0.55, bends: 1.25 };
const SLATS_ABOVE_ROOF = 0.127;
const GARLAND_POINTS = 41;
const glsl = (value) => value.toFixed(4);

// A smooth line through a handful of points.
function follow(points, z) {
  const i = clamp(points.findIndex(([at]) => at > z) - 1, 0, points.length - 2);
  const last = z >= points.at(-1)[0] ? points.length - 2 : i;
  const [[z0, v0], [z1, v1]] = [points[last], points[last + 1]];
  const slope = (k) => {
    const [before, after] = [points[Math.max(0, k - 1)], points[Math.min(points.length - 1, k + 1)]];
    return (after[1] - before[1]) / (after[0] - before[0]);
  };
  const t = clamp((z - z0) / (z1 - z0), 0, 1);
  const length = z1 - z0;
  return (2 * t ** 3 - 3 * t ** 2 + 1) * v0 + (t ** 3 - 2 * t ** 2 + t) * length * slope(last) + (3 * t ** 2 - 2 * t ** 3) * v1 + (t ** 3 - t ** 2) * length * slope(last + 1);
}

export const tubHalf = (z) => follow(HALF_WIDTHS, z);
export const tubTop = (z) => follow(HEIGHTS, z);

// How wide the hole for the driver is.
export function cockpitHalf(z) {
  const along = Math.abs(z - COCKPIT.middle) / COCKPIT.half;
  if (along >= 1) return 0;
  return COCKPIT.wide * (1 - along ** COCKPIT.squareness) ** (1 / COCKPIT.squareness);
}

// A wedge to sit in, four wheels that stand outside, and an engine that nobody bothered to cover.
export class RacerShape {
  nose = NOSE;
  tail = WING.rear - 0.01;
  goodsAt = -1.600;
  plan = { halfWidth: POD.out };
  deck = { rounding: TUB.rounding };
  cabin = { front: 0.50, rear: -0.26, roof: LUGGAGE.floor - SLATS_ABOVE_ROOF, halfWidths: [0.24, 0.24] };
  crown = { y: 0.955, z: HOOP.z, half: HOOP.half };
  redNoseAt = { y: 0.330, z: NOSE - 0.030 };
  wreathAt = { y: 0.425, z: 1.43, lean: -1.24 };
  luggageBack = LUGGAGE.back;
  bonnet = { from: 0.76, to: 1.62 };
  teaAt = { z: 0.90, snow: 0.004 };
  handOut = v3(0.52, 1.02, 0.12);
  eyes = { x: 0, height: 1.00, front: 0.30, rear: -1.86 };
  screen = {
    pivots: [0], reach: 0.14, frosts: 0.12,
    glass: { point: (across, up) => this.screenPoint(across, up), height: SCREEN.height, panes: [(share) => [-1, 1].map((side) => side * SCREEN.half * Math.sqrt(1 - 0.75 * share ** 3))] },
  };

  // Bent round the driver, and leaning back.
  screenPoint(across, up) {
    const z = SCREEN.z - SCREEN.bends * across * across;
    return v3(across, tubTop(SCREEN.z) - 0.006 + up * Math.cos(SCREEN.leans), z - up * Math.sin(SCREEN.leans));
  }

  // One half of the tub cut across, from its lower edge at 0 to the middle of its top at 1.
  tubSection(z, share) {
    const [half, top] = [tubHalf(z), tubTop(z)];
    const r = Math.min(TUB.rounding, (top - BELLY) * 0.45);
    if (share < 0.4) return v3(half, lerp(BELLY, top - r, share / 0.4), z);
    if (share < 0.6) {
      const angle = ((share - 0.4) / 0.2) * (Math.PI / 2);
      return v3(half - r + r * Math.cos(angle), top - r + r * Math.sin(angle), z);
    }
    const k = (share - 0.6) / 0.4;
    return v3((half - r) * (1 - k), top + TUB.crown * (1 - (1 - k) ** 2), z);
  }

  // The same for a pod, from under its outer edge over the top to where it meets the tub.
  podSection(z, share) {
    const { top, bottom, rounding: r } = POD;
    const out = this.podOut(z);
    const inner = tubHalf(z) - 0.02;
    if (share < 0.4) return v3(out - 0.012 * (1 - share / 0.4), lerp(bottom, top - r, share / 0.4), z);
    if (share < 0.6) {
      const angle = ((share - 0.4) / 0.2) * (Math.PI / 2);
      return v3(out - r + r * Math.cos(angle), top - r + r * Math.sin(angle), z);
    }
    return v3(lerp(out - r, inner, (share - 0.6) / 0.4), top, z);
  }

  // The tail of a pod draws in, so that the air finds its way round the wheel.
  podOut(z) {
    return POD.out - POD.tucksIn * clamp((POD.rear + 0.22 - z) / 0.22, 0, 1) ** 2;
  }

  isOverPod(z) {
    return z <= POD.front && z >= POD.rear;
  }

  sideX(z) {
    if (this.isOverPod(z)) return this.podOut(z);
    if (z > TUB.rear) return tubHalf(z);
    return z < WING.front ? WING.half : LUGGAGE.half;
  }

  // Where a wheel stands beside z, or how high it is there.
  wheelTop(x, z) {
    if (Math.abs(x) < 0.52) return 0;
    const [axle, radius] = z > 0 ? [FRONT_AXLE, 0.255] : [REAR_AXLE, 0.280];
    const away = Math.abs(z - axle);
    return away < radius ? 0.10 + radius + Math.sqrt(radius ** 2 - away ** 2) : 0;
  }

  heightOver(x, z) {
    const aside = Math.abs(x);
    if (Math.abs(z - HOOP.z) < 0.03 && aside < HOOP.half) return HOOP.top;
    if (z < TUB.rear) return aside < LUGGAGE.half ? (z < WING.front ? WING.y + 0.06 : LUGGAGE.floor) : this.wheelTop(x, z);
    if (aside < tubHalf(z)) return tubTop(z);
    return Math.max(this.isOverPod(z) && aside < POD.out ? POD.top : 0, this.wheelTop(x, z));
  }

  deckPoint(z, k) {
    const { x, y } = this.tubSection(z, 1 - 0.4 * Math.min(1, Math.abs(k)));
    return v3(Math.sign(k) * x, y, z);
  }

  deckHeight(z) {
    return this.heightOver(0, z);
  }

  topAt(z) {
    return z > TUB.rear ? tubTop(z) + TUB.crown : this.heightOver(0, z);
  }

  get garlands() {
    const side = (z, y) => v3(tubHalf(z) + 0.006, y, z);
    const low = [v3(0, 0.215, NOSE + 0.01), side(NOSE - 0.02, 0.215), side(1.45, 0.300), side(0.95, 0.420), side(0.45, 0.560), v3(POD.out + 0.01, 0.535, POD.front - 0.06), v3(POD.out + 0.01, 0.535, -0.55), v3(0.47, 0.60, -0.82), v3(0.44, 0.860, -1.42), v3(0, 0.860, -1.44)];
    const high = [v3(0, HOOP.top + 0.012, HOOP.z), v3(HOOP.half * 0.7, HOOP.top - 0.03, HOOP.z), v3(HOOP.half, 0.90, HOOP.z), v3(HOOP.half, 0.90, HOOP.z - 0.03), v3(HOOP.half * 0.7, HOOP.top - 0.03, HOOP.z - 0.03), v3(0, HOOP.top + 0.012, HOOP.z - 0.03)];
    return [low, high].map((corners) => paced(corners, GARLAND_POINTS));
  }

  get flagBands() {
    return [0.32, 0.44];
  }

  get saltGlsl() {
    return /* glsl */ `
salt = max(salt, smoothstep(0.50, 0.17, bodyAt.y + (film - 0.5) * 0.20) * (0.20 + 0.28 * speckle));
salt += smoothstep(0.42, 0.0, abs(bodyAt.z - ${glsl(FRONT_AXLE - 0.55)})) * smoothstep(0.60, 0.24, bodyAt.y) * 0.22;
`;
  }

  // The hole one climbs into.
  get openingsGlsl() {
    const { middle, half, wide, squareness, above } = COCKPIT;
    return /* glsl */ `
if (bodyAt.y > ${glsl(above)} && pow(abs(bodyAt.x) / ${glsl(wide)}, ${glsl(squareness)}) + pow(abs(bodyAt.z - ${glsl(middle)}) / ${glsl(half)}, ${glsl(squareness)}) < 1.0) discard;
`;
  }
}
