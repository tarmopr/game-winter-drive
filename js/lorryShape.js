import { clamp, lerp, smoothstep } from './util.js';
import { paced, v3 } from './partMesh.js';
import { LORRY_STANCE } from './stance.js';
import { holesGlsl } from './skinPanes.js';

const [FRONT_AXLE, REAR_AXLE] = LORRY_STANCE.axles;

// Everything is measured as if the belly hung 17 cm over the road, like every other car.
export const HOOD = { rear: 1.36, face: 2.56, front: 2.64, halves: [0.47, 0.335], tops: [1.375, 1.275], sill: 0.70, chin: 0.60, curve: 0.26, squareness: 2.9 };
export const CAB = { front: 1.42, rear: 0.28, half: 0.76, sill: 0.56, belt: 1.34, shoulder: 1.83, crown: 0.19, corners: { front: 0.13, rear: 0.17 } };
export const WING = { inner: 0.44, outer: 1.0, folds: 0.085 };
export const STEP = { y: 0.545, front: 1.30, rear: 0.20, inner: 0.70, outer: 1.0 };
export const BED = { front: 0.16, rear: -2.84, half: 1.05, floor: 1.125, rim: 1.67, board: 1.90 };
export const BUMPER = { y: 0.52, z: 2.80, half: 0.94 };
export const BENCHES = { y: 1.50, deep: 0.28, at: [0.00, -1.02] };
export const LOAD = { front: -1.20 };
export const PANES = {
  windscreens: [1, -1].map((side) => ({ from: 0.022, to: 0.615, low: 1.425, high: 1.775, side, radius: 0.05 })),
  doors: { front: 1.16, rear: 0.58, low: 1.385, high: 1.765 },
  back: { from: -0.33, to: 0.33, low: 1.43, high: 1.72, side: 0, radius: 0.05 },
};

// How the top of a front mudguard runs, from the bumper over the wheel and down to the step: along, and how high.
const WING_RUNS = [[2.685, 0.50], [2.700, 0.66], [2.655, 0.83], [2.53, 0.97], [2.33, 1.045], [2.08, 1.060], [1.84, 1.015], [1.64, 0.90], [1.51, 0.755], [1.40, 0.635], [1.29, 0.572], [1.16, 0.560]];

const STRING_POINTS = 41;
// Half the length of the roof that is level from front to back.
const SPINE = 0.16;
const glsl = (value) => value.toFixed(4);

// The way round one half of the cab: half the front, a corner, the side, a corner, half the back.
const { front: FRONT_CORNER, rear: REAR_CORNER } = CAB.corners;
const WAY = [CAB.half - FRONT_CORNER, (FRONT_CORNER * Math.PI) / 2, CAB.front - CAB.rear - FRONT_CORNER - REAR_CORNER, (REAR_CORNER * Math.PI) / 2, CAB.half - REAR_CORNER];
const PASSED = WAY.map((_, i) => WAY.slice(0, i).reduce((sum, length) => sum + length, 0));
export const HALF_ROUND = WAY.reduce((sum, length) => sum + length, 0);
// How far round the cab a spot on its side is.
export const roundTo = (z) => PASSED[2] + CAB.front - FRONT_CORNER - z;

const aboveBelt = (y) => clamp((y - CAB.belt) / (CAB.shoulder - CAB.belt), 0, 1);
const halfWidthAt = (y) => CAB.half - 0.055 * aboveBelt(y) - 0.03 * clamp((0.95 - y) / 0.4, 0, 1) ** 2;
const noseAt = (y) => CAB.front - 0.075 * aboveBelt(y);
const tailAt = (y) => CAB.rear + 0.025 * aboveBelt(y);

export const doorPane = (side) => ({ from: roundTo(PANES.doors.front), to: roundTo(PANES.doors.rear), low: PANES.doors.low, high: PANES.doors.high, side, radius: 0.055 });
export const LORRY_PANES = [...PANES.windscreens, doorPane(1), doorPane(-1), PANES.back];

// A long nose, a cab for two, and behind it a bed that is longer than both.
export class LorryShape {
  nose = BUMPER.z + 0.05;
  tail = BED.rear - 0.03;
  goodsAt = BENCHES.at[0];
  plan = { halfWidth: BED.half };
  deck = { rounding: 0 };
  cabin = { front: CAB.front, rear: CAB.rear, roof: CAB.shoulder + CAB.crown, halfWidths: [CAB.half, CAB.half - 0.10] };
  carriesAt = BED.floor - 0.125;
  luggageBack = (BENCHES.at[0] + BENCHES.at[1]) / 2 + 0.24;
  bonnet = { from: 1.50, to: 2.50 };
  teaAt = { z: 2.05, snow: 0.012 };
  handOut = v3(1.02, 1.52, 1.02);
  eyes = { x: 0.34, height: 1.66, front: 0.93, rear: BED.rear - 0.03 };
  halfRound = HALF_ROUND;

  get screen() {
    const [{ from, to, low, high }] = PANES.windscreens;
    // The wipers hang from above, so this glass is measured from its upper edge down.
    const point = (across, down) => this.skin(Math.abs(across), high - down, across > 0 ? -1 : 1);
    return { pivots: [0.38, -0.24], reach: 0.34, glass: { point, height: high - low, panes: [() => [-to, -from], () => [from, to]] } };
  }

  // A spot in the middle of the cab, from which the skin faces away.
  within({ y }) {
    return v3(0, clamp(y, 0.9, 1.6), (CAB.front + CAB.rear) / 2);
  }

  wall(along, y) {
    const [half, nose, tail] = [halfWidthAt(y), noseAt(y), tailAt(y)];
    const i = PASSED.findLastIndex((start) => along >= start);
    const share = clamp((along - PASSED[i]) / WAY[i], 0, 1);
    const angle = (share * Math.PI) / 2;
    if (i === 0) return v3((half - FRONT_CORNER) * share, y, nose);
    if (i === 1) return v3(half - FRONT_CORNER * (1 - Math.sin(angle)), y, nose - FRONT_CORNER * (1 - Math.cos(angle)));
    if (i === 2) return v3(half, y, lerp(nose - FRONT_CORNER, tail + REAR_CORNER, share));
    if (i === 3) return v3(half - REAR_CORNER * (1 - Math.cos(angle)), y, tail + REAR_CORNER * (1 - Math.sin(angle)));
    return v3((half - REAR_CORNER) * (1 - share), y, tail);
  }

  // share: 1 where the roof meets the wall, 0 in the middle of it.
  roof(along, share) {
    const foot = this.wall(along, CAB.shoulder);
    const middle = (CAB.front + CAB.rear) / 2;
    const spine = clamp(foot.z, middle - SPINE, middle + SPINE);
    return v3(foot.x * share, CAB.shoulder + CAB.crown * (1 - share ** 3.0) ** (1 / 2.0), lerp(spine, foot.z, share));
  }

  skin(along, y, side = 1) {
    const point = this.wall(along, Math.min(y, CAB.shoulder));
    point.x *= side;
    return point;
  }

  // From the sill at 0 over the shoulder at 1 to the middle of the roof at 2.
  section(along, v) {
    if (v <= 1) return this.wall(along, lerp(CAB.sill, CAB.shoulder, v));
    return this.roof(along, Math.cos(((v - 1) * Math.PI) / 2) ** (2 / 3));
  }

  roofOver(x, z) {
    const middle = (CAB.front + CAB.rear) / 2;
    const end = z > middle ? noseAt(CAB.shoulder) - middle : middle - tailAt(CAB.shoulder);
    const beyond = Math.max(0, Math.abs(z - middle) - SPINE) / (end - SPINE);
    const share = Math.min(1, ((Math.abs(x) / halfWidthAt(CAB.shoulder)) ** 7 + beyond ** 7) ** (1 / 7));
    return CAB.shoulder + CAB.crown * (1 - share ** 3.0) ** (1 / 2.0);
  }

  alongHood(z) {
    return clamp((z - HOOD.rear) / (HOOD.face - HOOD.rear), 0, 1);
  }

  hoodHalf(z) {
    return lerp(...HOOD.halves, this.alongHood(z) ** 1.15);
  }

  hoodTop(z) {
    return lerp(...HOOD.tops, this.alongHood(z) ** 1.5);
  }

  // One half of the bonnet cut across, from its lower edge at 0 to the middle of its top at 1.
  hoodSection(z, share, low = HOOD.sill) {
    const [half, top] = [this.hoodHalf(z), this.hoodTop(z)];
    if (share < 0.45) return v3(half, lerp(low, top - HOOD.curve, share / 0.45), z);
    const angle = ((share - 0.45) / 0.55) * (Math.PI / 2);
    const power = 2 / HOOD.squareness;
    return v3(half * Math.cos(angle) ** power, top - HOOD.curve + HOOD.curve * Math.sin(angle) ** power, z);
  }

  hoodOver(x, z) {
    const out = Math.min(1, Math.abs(x) / this.hoodHalf(z));
    return this.hoodTop(z) - HOOD.curve * (1 - (1 - out ** HOOD.squareness) ** (1 / HOOD.squareness));
  }

  // The line along the top of a mudguard, from its front at 0 to the step at 1.
  wingLine(share) {
    const at = clamp(share, 0, 1) * (WING_RUNS.length - 1);
    const i = Math.min(WING_RUNS.length - 2, Math.floor(at));
    const t = at - i;
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((k) => WING_RUNS[clamp(k, 0, WING_RUNS.length - 1)]);
    return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t ** 2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3));
  }

  // across: 0 beside the bonnet, 1 at the rolled outer edge.
  wing(share, across, side = 1) {
    const [z, y] = this.wingLine(share);
    const [before, after] = [this.wingLine(Math.min(0.98, share - 0.01)), this.wingLine(Math.max(0.02, share + 0.01))];
    const [dz, dy] = [after[0] - before[0], after[1] - before[1]];
    const length = Math.hypot(dz, dy);
    const sinks = WING.folds * (1 - smoothstep(0.80, 1, share)) * (clamp((across - 0.55) / 0.45, 0, 1) ** 2.4) + 0.012 * (1 - Math.sin(Math.PI * clamp(across / 0.9, 0, 1)));
    return v3(side * lerp(WING.inner, WING.outer, across), y + (dz / length) * sinks, z - (dy / length) * sinks);
  }

  wingOver(z) {
    for (let i = 0; i < 60; i++) {
      const [at, y] = this.wingLine(0.2 + i / 75);
      if (at <= z) return y;
    }
    return STEP.y;
  }

  sideX(z) {
    if (z > BED.front) return WING.outer;
    return BED.half;
  }

  heightOver(x, z) {
    if (z < BED.front) return z > BED.front - 0.05 ? BED.board : BED.floor;
    if (z <= CAB.front) return Math.abs(x) < CAB.half ? this.roofOver(x, z) : STEP.y;
    return Math.abs(x) < this.hoodHalf(z) ? this.hoodOver(x, z) : this.wingOver(z);
  }

  deckPoint(z, k) {
    const x = k * this.hoodHalf(z);
    return v3(x, this.hoodOver(x, z), z);
  }

  deckHeight(z) {
    return this.heightOver(0, z);
  }

  // What is carried stands on the front bench, or on the boards behind the rear one.
  topAt(z) {
    if (z >= BED.front) return this.heightOver(0, z);
    return z > BENCHES.at[0] - 0.3 ? BENCHES.y : BED.floor;
  }

  get garlands() {
    const eaves = Array.from({ length: STRING_POINTS }, (_, i) => this.wall((i / (STRING_POINTS - 1)) * HALF_ROUND, CAB.shoulder - 0.005));
    const side = BED.half + 0.03;
    const round = [v3(0, 1.20, HOOD.front + 0.02), v3(0.34, 1.20, HOOD.face), v3(0.49, 1.20, CAB.front), v3(CAB.half + 0.02, 1.25, CAB.front - 0.12), v3(CAB.half + 0.02, 1.25, CAB.rear + 0.06), v3(side, 1.63, BED.front), v3(side, 1.63, BED.rear - 0.03), v3(0, 1.63, BED.rear - 0.04)];
    return [eaves, paced(round, STRING_POINTS)];
  }

  get flagBands() {
    return [0.86, 1.20];
  }

  get saltGlsl() {
    return /* glsl */ `
salt = max(salt, smoothstep(1.00, 0.45, bodyAt.y + (film - 0.5) * 0.4) * (0.26 + 0.34 * speckle));
salt += max(smoothstep(0.45, 0.0, abs(bodyAt.z - ${glsl(FRONT_AXLE - 0.72)})), smoothstep(0.50, 0.0, abs(bodyAt.z - ${glsl(REAR_AXLE - 0.80)}))) * smoothstep(1.15, 0.5, bodyAt.y) * 0.22;
`;
  }

  get openingsGlsl() {
    return holesGlsl(this, LORRY_PANES);
  }
}
