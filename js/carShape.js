import { clamp, lerp, smoothstep } from './util.js';
import { v3 } from './partMesh.js';
import { CAR_STANCE } from './stance.js';

const ORDINARY_ARCH = { radius: 0.352, y: 0.30 };
// Where the back seat ends, how far out the seats reach, and how high the doors go.
const ORDINARY_INSIDE = { bench: -0.83, halfWidth: 0.63 };
const DOORS_UP_TO = 0.80;
const GOODS_AT = -1.45;
export const SILL = 0.215;
// Every coach and every wheel is drawn at this size, and then fitted to the figures of its car.
export const DRAWN = { clearance: 0.17, radius: 0.292, width: 0.166 };
// How far out the middle of a tyre is. Its outer face stays flush with the body, whatever the width.
export const tyreMiddle = (dynamics, place) => place.x + (Math.sign(place.x) * (DRAWN.width - dynamics.tyreOf(place).width)) / 2;
const BESIDE_ARCH = 1e-4;
const LONGEST_COLUMN = 0.07;
const FLARE_ENDS_AT = [0.24, 0.40];
const STEEP = 0.4;

const DRIVERS_EYES = { upTheGlass: 0.65, behindGlass: 0.40, behindCabin: 0.03 };
const WIPERS = { pivots: [0.36, -0.10], reach: 0.47 };
const COVER = { beforeCabin: 0.04, behindNose: 0.145 };
const glslFloat = (value) => value.toFixed(4);
const soften = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return lerp(b, a, h) - k * h * (1 - h);
};

// The sheet metal of one car. Most of them stand on the same axles, under arches of the same size; the car's clearance only decides how tall it stands on them.
export class CarShape {
  constructor({ nose, tail, plan, sides, deck, cabin, panes, paneHeights, windscreen, rearScreen, doors, lids, doorsUpTo = DOORS_UP_TO, goodsAt = GOODS_AT, toolsAt = { z: goodsAt }, inside = ORDINARY_INSIDE, stance = CAR_STANCE, arch = ORDINARY_ARCH }) {
    Object.assign(this, { nose, tail, plan, sides, deck, cabin, panes, paneHeights, windscreen, rearScreen, doors, lids, doorsUpTo, goodsAt, toolsAt, inside, stance, arch });
  }

  // Where the driver looks out, and what is seen when looking back.
  get eyes() {
    const { upTheGlass, behindGlass, behindCabin } = DRIVERS_EYES;
    const { front, frontRun, rear, foot, roof } = this.cabin;
    return { x: 0, height: foot + (roof - foot) * upTheGlass, front: front - frontRun * upTheGlass - behindGlass, rear: rear - behindCabin };
  }

  get screen() {
    const [from, to, share] = this.windscreen;
    const flatAt = (z) => this.cabinSection(z, 2).x;
    const height = this.cabinSection(from, 3).distanceTo(this.cabinSection(to, 3));
    const point = (across, up) => {
      const z = lerp(from, to, up / height);
      const p = this.cabinSection(z, 3 - Math.abs(across) / flatAt(z));
      return p.setX(across);
    };
    const widthAt = (up) => [-1, 1].map((side) => side * share * flatAt(lerp(from, to, up)));
    return { ...WIPERS, glass: { point, height, panes: [widthAt] } };
  }

  get bonnet() {
    return { from: this.cabin.front + COVER.beforeCabin, to: this.nose - COVER.behindNose };
  }

  get teaAt() {
    const { from, to } = this.bonnet;
    return { z: (from + to) / 2, snow: 0.012 };
  }

  // How high the metal reaches over a spot seen from above.
  heightOver(x, z) {
    const { front, rear } = this.cabin;
    const deck = this.deckHeight(z);
    if (z > front || z < rear) return deck;
    const top = this.roofLine(z);
    return Math.abs(x) < this.cabinX(z, top) ? Math.max(deck, top) : deck;
  }

  planWidth(z) {
    const { halfWidth, taper, power, cornersFrom, cornerCut } = this.plan;
    const t = z > 0 ? z / this.nose : z / this.tail;
    const corner = clamp((Math.abs(t) - cornersFrom) / (1 - cornersFrom), 0, 1);
    return halfWidth * (1 - taper * t ** power) - cornerCut * (1 - Math.sqrt(Math.max(0, 1 - corner * corner)));
  }

  deckHeight(z) {
    const { hood, cowl, boot, bootFrom, noseDrop, noseRun, rearDrop, rearRun } = this.deck;
    const front = lerp(hood[0], hood[1], smoothstep(this.nose, cowl, z));
    const back = lerp(boot[0], boot[1], smoothstep(this.tail, bootFrom, z));
    const overNose = clamp((z - this.nose + noseRun) / noseRun, 0, 1);
    const overTail = clamp((this.tail + rearRun - z) / rearRun, 0, 1);
    return (z > 0 ? front : back) - noseDrop * (1 - Math.sqrt(1 - overNose * overNose)) - rearDrop * (1 - Math.sqrt(1 - overTail * overTail));
  }

  sideX(z, y) {
    const { arch, sides: { waist, tumble, flare } } = this;
    const belt = (y - waist) / 0.36;
    let x = this.planWidth(z) * (1 - tumble * belt * belt);
    const flared = flare * smoothstep(...FLARE_ENDS_AT, y);
    for (const axle of this.stance.arched) {
      const d = Math.hypot(z - axle, y - arch.y);
      x += flared * Math.exp(-(((d - arch.radius) / 0.055) ** 2));
    }
    return x;
  }

  deckPoint(z, k) {
    const { rounding, crown } = this.deck;
    const edge = this.sideX(z, this.deckHeight(z) - rounding * 0.85) - rounding;
    const crease = 0.010 * smoothstep(0.62, 0.52, k) * (z > 0.6 ? 1 : 0.3);
    return v3(edge * k, this.deckHeight(z) + crown * (1 - k * k) + crease, z);
  }

  // Up the side for u from 0 to 1, over the shoulder up to 2, and across the lid to the middle at 3.
  bodySection(z, u, low = SILL) {
    const r = this.deck.rounding;
    const shoulder = this.deckHeight(z) - r * 0.85;
    if (u <= 1) {
      const y = lerp(low, shoulder, u);
      return v3(this.sideX(z, y), y, z);
    }
    if (u > 2) return this.deckPoint(z, 3 - u);
    const edge = this.sideX(z, shoulder);
    const a = ((u - 1) * Math.PI) / 2;
    return v3(edge - r + r * Math.cos(a), shoulder + r * 0.85 * Math.sin(a), z);
  }

  roofLine(z) {
    const { front, rear, frontRun, rearRun, foot, roof, crown, corners } = this.cabin;
    const middle = (front - frontRun + rear + rearRun) / 2;
    const screen = lerp(foot + 0.02, roof, clamp((front - z) / frontRun, 0, 1));
    const back = lerp(foot + 0.03, roof, clamp((z - rear) / rearRun, 0, 1));
    const top = roof + crown * Math.max(0, 1 - ((z - middle) / ((front - frontRun - rear - rearRun) / 2 + 0.02)) ** 2);
    return soften(soften(screen, back, corners[0]), top, corners[1]);
  }

  cabinX(z, y) {
    const { front, rear, foot, roof, halfWidths } = this.cabin;
    const lean = clamp((y - foot - 0.015) / (roof - foot), 0, 1.1);
    const middle = (front + rear) / 2;
    return lerp(...halfWidths, lean) * (1 - 0.05 * ((z - middle) / (front - middle + 0.01)) ** 2);
  }

  cabinSection(z, u) {
    const { foot, rounding } = this.cabin;
    const top = this.roofLine(z);
    const r = Math.min(rounding, Math.max(0.012, (top - foot) * 0.45));
    const shoulder = top - r;
    if (u <= 1) {
      const y = lerp(foot, shoulder, u);
      return v3(this.cabinX(z, y), y, z);
    }
    const edge = this.cabinX(z, shoulder);
    if (u <= 2) {
      const a = ((u - 1) * Math.PI) / 2;
      return v3(edge - r + r * Math.cos(a), shoulder + r * Math.sin(a), z);
    }
    const k = 3 - u;
    return v3((edge - r) * k, top + 0.022 * (1 - k * k), z);
  }

  // Most of the bends are in the two screens, so most of the columns are there too.
  cabinColumn(a) {
    const { front, rear, frontRun, rearRun } = this.cabin;
    const bends = [rear, rear + rearRun * 1.15, front - frontRun * 1.1, front];
    const shares = [0, 0.36, 0.6, 1];
    const i = a < shares[1] ? 0 : a < shares[2] ? 1 : 2;
    return lerp(bends[i], bends[i + 1], (a - shares[i]) / (shares[i + 1] - shares[i]));
  }

  // Along a steep screen a small step in z climbs far, so the frames around it have to be measured smaller.
  frameScale(run) {
    return Math.min(1, run / (this.cabin.roof - this.cabin.foot) / STEEP);
  }

  paneEdges({ rear, rearLean = 0, front, frontLean = 0 }, y) {
    const [low, high] = this.paneHeights;
    const lean = (y - low) / (high - low);
    return [rear + lean * rearLean, front + lean * frontLean];
  }

  // The highest metal over the middle of the car: a lid, a sloping back or the roof.
  topAt(z) {
    const { front, rear } = this.cabin;
    const lid = this.deckPoint(z, 0).y;
    return z > rear && z < front ? Math.max(lid, this.cabinSection(z, 3).y) : lid;
  }

  valanceEdge(z) {
    return SILL + 0.155 * smoothstep(this.stance.axles[1] - 0.23, this.stance.axles[1] - 0.47, z) + 0.035 * smoothstep(this.nose - 0.27, this.nose - 0.05, z);
  }

  // Where the white of a flag ends and the blue begins: under the belt, and at the edge of the lids.
  get flagBands() {
    const shoulder = Math.min(...this.deck.hood, ...this.deck.boot) - this.deck.rounding * 0.85;
    return [shoulder - 0.20, shoulder - 0.015];
  }

  // Where a string of lights hangs, from the middle of the front to the middle of the back: under the roof and along the shoulders.
  get garlands() {
    const { front, rear, frontRun, rearRun } = this.cabin;
    const [over, behind] = [front - frontRun * 0.93, rear + rearRun * 0.93];
    const steps = (count, at) => Array.from({ length: count + 1 }, (_, i) => at(i / count));
    const eaves = [
      ...steps(6, (k) => this.cabinSection(over, 3 - 1.7 * k)),
      ...steps(10, (k) => this.cabinSection(lerp(over, behind, k), 1.3)).slice(1, -1),
      ...steps(6, (k) => this.cabinSection(behind, 1.3 + 1.7 * k)),
    ];
    return [eaves, steps(20, (k) => this.bodySection(lerp(this.nose - 0.05, this.tail + 0.05, k), 1.15))];
  }

  // How far something may reach back from the nose, or forward from the tail, before it is in a wheel arch.
  overhang(sign) {
    const { arch: { radius }, stance: { arched } } = this;
    return sign > 0 ? this.nose - arched[0] - radius : arched.at(-1) - radius - this.tail;
  }

  archLow(z) {
    const { radius, y } = this.arch;
    let low = this.valanceEdge(z);
    for (const axle of this.stance.arched) {
      const d = z - axle;
      if (Math.abs(d) < radius) low = Math.max(low, y + Math.sqrt(radius ** 2 - d * d));
    }
    return low;
  }

  bodyColumns() {
    const { arch: { radius }, stance: { arched } } = this;
    const columns = [];
    const push = (from, to, count) => {
      for (let i = 0; i < count; i++) columns.push(lerp(from, to, i / count));
    };
    const arc = (centre) => {
      for (let i = 0; i <= 26; i++) columns.push(centre - Math.cos((i / 26) * Math.PI) * (radius - 1e-5));
    };
    push(this.tail, this.tail + 0.17, 11);
    let from = this.tail + 0.17;
    for (const [i, axle] of [...arched].reverse().entries()) {
      push(from, axle - radius - BESIDE_ARCH, i ? 24 : 6);
      columns.push(axle - radius - BESIDE_ARCH);
      arc(axle);
      from = axle + radius + BESIDE_ARCH;
    }
    push(from, this.nose - 0.17, Math.max(5, Math.round((this.nose - 0.17 - from) / LONGEST_COLUMN)));
    push(this.nose - 0.17, this.nose, 11);
    columns.push(this.nose);
    return columns.filter((z, i) => i === 0 || z > columns[i - 1]);
  }

  // Salt from the road, gathered low on the sides and at the back.
  get saltGlsl() {
    return `salt += smoothstep(${glslFloat(this.tail + 0.10)}, ${glslFloat(this.tail - 0.02)}, bodyAt.z) * smoothstep(0.92, 0.40, bodyAt.y) * (0.16 + 0.24 * speckle);`;
  }

  // Black gaps between the panels, and nothing but shadow where the lid runs on under the cabin.
  get shutLinesGlsl() {
    const [front, ...others] = this.doors;
    const top = glslFloat(this.doorsUpTo);
    const overWheel = this.stance.axles[1] + this.arch.radius;
    const last = others.at(-1);
    const upright = [`shutLine(at.z - (${glslFloat(front)}), at.y, 0.30, ${top})`, ...others.map((z, i) => `shutLine(at.z - (${glslFloat(z)}), at.y, ${i === others.length - 1 && z < overWheel + 0.03 ? '0.62' : '0.30'}, ${top})`)];
    const sill = `shutLine(at.y - 0.30, at.z, ${glslFloat(last)}, ${glslFloat(front)})`;
    const lids = this.lids.flatMap(({ halfWidth, from, to, hinge }) => [`shutLine(at.x - ${glslFloat(halfWidth)}, at.z, ${glslFloat(from)}, ${glslFloat(to)})`, `shutLine(at.z - (${glslFloat(hinge)}), at.x, -1.0, ${glslFloat(halfWidth)})`]);
    const darkest = (list) => list.reduce((all, one) => `max(${all}, ${one})`);
    const { front: cabinFront, rear: cabinRear, foot, halfWidths } = this.cabin;
    return /* glsl */ `
{
  vec3 at = vec3(abs(bodyAt.x), bodyAt.yz);
  float side = step(0.62, at.x) * step(at.y, ${top});
  float lid = step(${glslFloat(this.deck.lidsAbove)}, at.y) * step(at.x, 0.70);
  float gap = max(${darkest([...upright, sill])} * side, ${lids.length ? darkest(lids) : '0.0'} * lid);
  bool underCabin = at.y > ${glslFloat(foot - 0.015)} && at.x < ${glslFloat(halfWidths[0] - 0.035)} && at.z > ${glslFloat(cabinRear + 0.04)} && at.z < ${glslFloat(cabinFront - 0.035)};
  if (underCabin) { gap = 1.0; }
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004), gap);
  salt = max(salt, gap);
}
`;
  }

  get windowsGlsl() {
    const [low, high] = this.paneHeights;
    const sides = this.panes.map(({ rear, rearLean = 0, front, frontLean = 0 }) => `(bodyAt.z > ${glslFloat(rear - 0.005)} + lean * (${glslFloat(rearLean)}) && bodyAt.z < ${glslFloat(front + 0.005)} + lean * (${glslFloat(frontLean)}))`);
    const screens = [[this.windscreen, this.cabin.frontRun], [this.rearScreen, this.cabin.rearRun]].map(([[from, to, across], run]) => `(bodyAt.z > ${glslFloat(Math.min(from, to) - 0.004 * this.frameScale(run))} && bodyAt.z < ${glslFloat(Math.max(from, to) + 0.004 * this.frameScale(run))} && across < ${glslFloat(across + 0.008)})`);
    return /* glsl */ `
float sectionU = vPart.y * 3.0;
float lean = (bodyAt.y - ${glslFloat(low)}) / ${glslFloat(high - low)};
bool sidePane = sectionU < 1.0 && bodyAt.y > ${glslFloat(low - 0.005)} && bodyAt.y < ${glslFloat(high + 0.005)} && (${sides.join(' || ')});
float across = 3.0 - sectionU;
bool screenPane = sectionU > 2.0 && (${screens.join(' || ')});
if (sidePane || screenPane) discard;
`;
  }

  // The same openings from inside: soft at the edge, with a rubber seal all round. Distances into an opening are in metres.
  get liningGlsl() {
    const [low, high] = this.paneHeights;
    const sides = this.panes.map(({ rear, rearLean = 0, front, frontLean = 0 }) => `min(bodyAt.z - ${glslFloat(rear - 0.005)} - lean * (${glslFloat(rearLean)}), ${glslFloat(front + 0.005)} + lean * (${glslFloat(frontLean)}) - bodyAt.z)`);
    const screens = [[this.windscreen, this.cabin.frontRun], [this.rearScreen, this.cabin.rearRun]].map(([[from, to, across], run]) => {
      const scale = this.frameScale(run);
      return `min(min(bodyAt.z - ${glslFloat(Math.min(from, to) - 0.004 * scale)}, ${glslFloat(Math.max(from, to) + 0.004 * scale)} - bodyAt.z) * ${glslFloat(1 / scale)}, (${glslFloat(across + 0.008)} - across) * ${glslFloat(this.cabin.halfWidths[1])})`;
    });
    const most = (distances) => distances.reduce((all, one) => `max(${all}, ${one})`);
    return /* glsl */ `
float sectionU = vPart.y * 3.0;
float lean = (bodyAt.y - ${glslFloat(low)}) / ${glslFloat(high - low)};
float across = 3.0 - sectionU;
float opening = sectionU < 1.5
  ? min(min(bodyAt.y - ${glslFloat(low - 0.005)}, ${glslFloat(high + 0.005)} - bodyAt.y), ${most(sides)})
  : ${most(screens)};
diffuseColor.a = clamp(0.5 - opening / max(fwidth(opening), 1e-5), 0.0, 1.0);
if (diffuseColor.a < 0.02) discard;
float seal = smoothstep(-0.017, -0.014, opening);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.086, 0.090) * (0.6 + 0.8 * smoothstep(-0.015, -0.007, opening) * smoothstep(0.0, -0.006, opening)), seal);
`;
  }
}
