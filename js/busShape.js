import { clamp, lerp } from './util.js';
import { v3 } from './partMesh.js';
import { BUS_STANCE } from './stance.js';

const HALF_WIDTH = 1.12;
const SILL = 0.44;
const SHOULDER = 2.10;
const DOME = { height: 0.64, power: 2.5, front: 0.95, rear: 1.05 };
const BELT = 1.28;
const FRONT = { end: 3.40, corner: 0.42, bow: 0.10 };
const REAR = { end: -3.40, corner: 0.50, bow: 0.13 };
const ARCH = { y: 0.40, radius: 0.555 };
// The way round one half of the bus at the belt: half the front, a corner, the side, a corner, half the back.
const WAY = [HALF_WIDTH - FRONT.corner, (FRONT.corner * Math.PI) / 2, 0, (REAR.corner * Math.PI) / 2, HALF_WIDTH - REAR.corner];
WAY[2] = FRONT.end - FRONT.corner - FRONT.bow - (REAR.end + REAR.corner + REAR.bow);
const PASSED = WAY.map((_, i) => WAY.slice(0, i).reduce((sum, length) => sum + length, 0));
export const HALF_ROUND = WAY.reduce((sum, length) => sum + length, 0);

const above = (y, over, power) => Math.max(0, (y - BELT) / (SHOULDER - BELT)) ** power * over;
const below = (y, over) => Math.max(0, (BELT - y) / (BELT - SILL)) ** 2 * over;
const halfWidthAt = (y) => HALF_WIDTH - above(y, 0.055, 1.7) - below(y, 0.030);
const noseAt = (y) => FRONT.end - above(y, 0.17, 1.2) - below(y, 0.035);
const tailAt = (y) => REAR.end + above(y, 0.20, 1.6) + below(y, 0.060);
const glsl = (value) => value.toFixed(4);

// How far round the bus a spot on its side is.
export const roundTo = (z) => PASSED[2] + FRONT.end - FRONT.corner - FRONT.bow - z;

const onSide = (z, width, side, low = 1.36, high = 1.99) => ({ from: roundTo(z + width / 2), to: roundTo(z - width / 2), low, high, side, radius: 0.075 });
const LEFT_WINDOWS = [1.42, 0.50, -0.42, -1.34, -2.26];
const ROOF_LIGHTS = [1.42, 0.50, -0.42, -1.34, -2.26];

export const DOOR = { from: 1.27, to: 0.51, low: 0.52, high: 2.05 };
export const WINDSCREENS = [1, -1].map((side) => ({ from: 0.040, to: 1.17, low: 1.40, high: 2.075, side, radius: 0.10 }));
export const DOG_WINDOW = onSide(2.40, 0.68, -1);
export const REAR_DOOR = onSide(-2.44, 0.44, -1, 0.92);
// side: 1 for the left, -1 for the right, 0 for a pane across the middle of the back.
export const PANES = [
  ...WINDSCREENS,
  onSide(2.40, 0.68, 1),
  ...LEFT_WINDOWS.map((z) => onSide(z, 0.84, 1)),
  onSide(1.68, 0.58, -1),
  onSide(-0.02, 0.84, -1),
  onSide(-0.94, 0.84, -1),
  onSide(-1.735, 0.59, -1),
  REAR_DOOR,
  ...[1, -1].flatMap((side) => ROOF_LIGHTS.map((z) => ({ ...onSide(z, 0.78, side, 2.27, 2.50), radius: 0.05 }))),
  ...[1, -1].map((side) => ({ from: HALF_ROUND - 1.42, to: HALF_ROUND - 0.80, low: 1.42, high: 1.97, side, radius: 0.09 })),
  { from: -0.70, to: 0.70, low: 1.42, high: 1.99, side: 0, radius: 0.16 },
];

// Where on the skin a pane has its spot (a, b), counted from one corner to the opposite one.
export const placeOn = ({ from, to, low, high, side }, a, b) => {
  const along = lerp(from, to, a);
  return side ? [along, lerp(low, high, b), side] : [HALF_ROUND - Math.abs(along), lerp(low, high, b), Math.sign(along) || 1];
};

// A country bus: one skin all the way round, closed by a roof like the lid of a butter dish.
export class BusShape {
  nose = FRONT.end;
  tail = REAR.end;
  plan = { halfWidth: HALF_WIDTH };
  deck = { rounding: 0 };
  cabin = { front: 0, rear: 0, roof: SHOULDER + DOME.height, halfWidths: [HALF_WIDTH, 0.56] };
  // Where a knitted cover lies when there is no bonnet.
  bonnet = { from: 1.55, to: 2.60 };
  // Where a hand is that reaches out of the driver's window.
  handOut = v3(1.42, 1.62, 2.38);
  eyes = { x: 0.50, height: 1.86, front: 2.76, rear: -3.62 };

  get screen() {
    const [{ from, to, low, high }] = WINDSCREENS;
    const point = (across, up) => this.skin(Math.abs(across), low + up, Math.sign(across) || 1);
    return { pivots: [0.90, -0.26], reach: 0.62, glass: { point, height: high - low, panes: [() => [-to, -from], () => [from, to]] } };
  }

  wall(along, y) {
    const [half, nose, tail] = [halfWidthAt(y), noseAt(y), tailAt(y)];
    const i = PASSED.findLastIndex((start) => along >= start);
    const share = clamp((along - PASSED[i]) / WAY[i], 0, 1);
    const bowed = (x, end, { bow }) => end - Math.sign(end) * bow * (x / half) ** 2;
    if (i === 0) return v3((half - FRONT.corner) * share, y, bowed((half - FRONT.corner) * share, nose, FRONT));
    if (i === 4) return v3((half - REAR.corner) * (1 - share), y, bowed((half - REAR.corner) * (1 - share), tail, REAR));
    if (i === 2) return v3(half, y, lerp(nose - FRONT.corner - FRONT.bow, tail + REAR.corner + REAR.bow, share));
    const angle = (share * Math.PI) / 2;
    if (i === 1) {
      const x = half - FRONT.corner + FRONT.corner * Math.sin(angle);
      return v3(x, y, bowed(x, nose, FRONT) - FRONT.corner * (1 - Math.cos(angle)));
    }
    const x = half - REAR.corner + REAR.corner * Math.cos(angle);
    return v3(x, y, bowed(x, tail, REAR) + REAR.corner * (1 - Math.sin(angle)));
  }

  // share: 1 where the roof meets the wall, 0 along the middle of it.
  roof(along, share) {
    const foot = this.wall(along, SHOULDER);
    const spine = clamp(foot.z, REAR.end + DOME.rear, FRONT.end - DOME.front);
    return v3(foot.x * share, SHOULDER + DOME.height * (1 - share ** DOME.power) ** (1 / DOME.power), lerp(spine, foot.z, share));
  }

  skin(along, y, side = 1) {
    const point = y <= SHOULDER ? this.wall(along, y) : this.roof(along, (1 - ((y - SHOULDER) / DOME.height) ** DOME.power) ** (1 / DOME.power));
    point.x *= side;
    return point;
  }

  // From the sill at 0 over the shoulder at 1 to the middle of the roof at 2.
  section(along, v) {
    if (v <= 1) return this.wall(along, lerp(SILL, SHOULDER, v));
    return this.roof(along, Math.cos(((v - 1) * Math.PI) / 2) ** (2 / DOME.power));
  }

  sideX(z, y) {
    const ahead = z - (noseAt(y) - FRONT.corner - FRONT.bow);
    const behind = tailAt(y) + REAR.corner + REAR.bow - z;
    const cut = (over, { corner, bow }) => (over <= 0 ? 0 : corner * (1 - Math.sqrt(Math.max(0, 1 - (over / (corner + bow)) ** 2))));
    return halfWidthAt(y) - cut(ahead, FRONT) - cut(behind, REAR);
  }

  // How high the roof is over a spot seen from above.
  heightOver(x, z) {
    const [toFront, toRear] = [FRONT.end - DOME.front, REAR.end + DOME.rear];
    const beyond = z > toFront ? (z - toFront) / DOME.front : z < toRear ? (toRear - z) / DOME.rear : 0;
    const share = Math.min(1, Math.hypot(x / halfWidthAt(SHOULDER), beyond));
    return SHOULDER + DOME.height * (1 - share ** DOME.power) ** (1 / DOME.power);
  }

  deckPoint(z, k) {
    const x = k * 0.78;
    return v3(x, this.heightOver(x, z), z);
  }

  deckHeight(z) {
    return this.heightOver(0, z);
  }

  topAt(z) {
    return this.heightOver(0, z);
  }

  // Where a string of lights hangs, from the middle of the front to the middle of the back.
  get garlands() {
    return [SHOULDER + 0.06, BELT].map((y) => Array.from({ length: 41 }, (_, i) => this.skin((i / 40) * HALF_ROUND, y)));
  }

  // Where the white of a flag ends and the blue begins.
  get flagBands() {
    return [1.02, 1.78];
  }

  get arches() {
    return BUS_STANCE.axles.map((z) => ({ z, ...ARCH }));
  }

  get saltGlsl() {
    const [front, rear] = BUS_STANCE.axles;
    return /* glsl */ `
salt = max(salt, smoothstep(1.02, 0.44, bodyAt.y + (film - 0.5) * 0.35) * (0.34 + 0.34 * speckle));
salt += max(smoothstep(0.42, 0.0, abs(bodyAt.z - ${glsl(front - 0.75)})), smoothstep(0.50, 0.0, abs(bodyAt.z - ${glsl(rear - 0.80)}))) * smoothstep(1.05, 0.44, bodyAt.y) * 0.24;
salt += smoothstep(-3.05, -3.35, bodyAt.z) * smoothstep(1.55, 0.6, bodyAt.y) * (0.20 + 0.22 * speckle);
`;
  }

  // Cuts out the panes, the wheel arches and the front door.
  get openingsGlsl() {
    const holes = [...PANES, DOG_WINDOW].map(({ from, to, low, high, side, radius }) => {
      const along = side ? 'vPart.x' : 'behind';
      const which = side ? `bodyAt.x * ${glsl(side)} > 0.0 && ` : '';
      return `if (${which}roundedBox(vec2(${along} - ${glsl((from + to) / 2)}, bodyAt.y - ${glsl((low + high) / 2)}), vec2(${glsl((to - from) / 2)}, ${glsl((high - low) / 2)}), ${glsl(radius)}) < 0.0) discard;`;
    });
    const arches = this.arches.map(({ z, y, radius }) => `if (length(bodyAt.zy - vec2(${glsl(z)}, ${glsl(y)})) < ${glsl(radius)} && abs(bodyAt.x) > 0.6) discard;`);
    return /* glsl */ `
float behind = (${glsl(HALF_ROUND)} - vPart.x) * sign(bodyAt.x);
${holes.join('\n')}
${arches.join('\n')}
if (bodyAt.x < -0.9 && bodyAt.z < ${glsl(DOOR.from)} && bodyAt.z > ${glsl(DOOR.to)} && bodyAt.y > ${glsl(DOOR.low)} && bodyAt.y < ${glsl(DOOR.high)}) discard;
`;
  }
}

export const roundedBoxGlsl = /* glsl */ `
float roundedBox(vec2 p, vec2 half_, float radius) {
  vec2 q = abs(p) - half_ + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}
`;
export { SILL as BUS_SILL, SHOULDER as BUS_SHOULDER, BELT as BUS_BELT };
