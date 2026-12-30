import * as THREE from 'three';
import { clamp, lerp, valueNoise } from './util.js';
import { PartMesh, v3 } from './partMesh.js';
import { Parts } from './carBody.js';
import { BUS_STANCE } from './stance.js';
import { BUS_SOLID } from './carVolume.js';
import { DRAWN } from './carShape.js';
import { BUS_BELT, BUS_SILL, DOG_WINDOW, DOOR, HALF_ROUND, PANES, REAR_DOOR, WINDSCREENS, placeOn, roundTo } from './busShape.js';
import { Windscreen } from './windscreen.js';
import { apology, busSkin, destination, litSign, routeAlongSide } from './busSkin.js';

const FLOOR = 0.80;
const CUSHION = 1.18;
const HIPS = 0.895;
const BENCH_WIDTH = 0.80;
const BENCH_AT = 0.66;
const INNER_WALL = 0.035;
const RAIL_HEIGHT = 2.16;
const CEILING_AT_POLES = 2.50;
const DOOR_SWINGS = 1.42;
const DOOR_FRAME = { half: 0.017, stands: 0.008 };
const MIRROR_AT = { along: 1.27, y: 2.085 };
export const CAB = { driver: 0.62, conductor: -0.74, cushion: 1.24, wheel: { x: 0.62, y: 1.574, z: 2.582, radius: 0.175 } };
const FACE = { grille: { from: 0.42, to: 0.98, low: 0.82, high: 1.17, radius: 0.09 }, slots: [0.90, 1.08] };
const SNOW_LIES = { halfWidth: 0.90, front: 3.02, rear: -3.12, rounding: 0.8 };
const GRILLE_CORE = 0.06;
const LAMP_GLOW = new THREE.Color(1, 0.84, 0.60);
const CABIN_GLOW = new THREE.Color(1, 0.86, 0.66);
const CABIN_BRIGHTNESS = 0.9;
const MARKER_GLOW = new THREE.Color(1, 0.5, 0.1);

// Each bench: which side of the aisle it is on, and where along the bus.
export const BENCHES = [
  { side: 1, z: 1.18 }, { side: 1, z: 0.36 }, { side: 1, z: -0.46 }, { side: 1, z: -1.28 }, { side: 1, z: -2.10 },
  { side: -1, z: -0.12 }, { side: -1, z: -0.94 }, { side: -1, z: -1.76 },
];

// Where somebody of a certain size sits: beside the window (0) or beside the aisle (1).
export const placeOnBench = ({ side, z }, seat, size) => [side * (BENCH_AT + (seat ? -0.20 : 0.17)), CUSHION - HIPS * size, z + 0.02];

const axisOf = ({ y, z }) => v3(0, clamp(y, 0.9, 1.8), clamp(z, -2.3, 2.3));

// A patch of anything that lies on the skin, facing away from the inside of the bus.
function outward(part, nu, nv, point, { offset = 0, inwards = false } = {}) {
  const [a, b, c] = [point(0.5, 0.5), point(0.502, 0.5), point(0.5, 0.502)];
  const normal = b.sub(a).cross(c.sub(a));
  const looksIn = normal.dot(a.clone().sub(axisOf(a))) < 0;
  return part.patch(nu, nv, point, { mirror: false, offset, flip: looksIn !== inwards });
}

function framePoint({ from, to, low, high, radius }, grow, turn) {
  const [halfWidth, halfHeight, r] = [(to - from) / 2 + grow, (high - low) / 2 + grow, Math.max(0.002, radius + grow)];
  const quarter = Math.floor((turn % 1) * 4);
  const share = ((turn % 1) * 4) % 1;
  const [sx, sy] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][quarter];
  const arc = 0.6;
  const next = [[-1, 1], [-1, -1], [1, -1], [1, 1]][quarter];
  const corner = [sx * (halfWidth - r), sy * (halfHeight - r)];
  const end = [next[0] * (halfWidth - r), next[1] * (halfHeight - r)];
  if (share < arc) {
    const angle = (quarter + share / arc) * (Math.PI / 2);
    return [corner[0] + r * Math.cos(angle), corner[1] + r * Math.sin(angle)];
  }
  const along = (share - arc) / (1 - arc);
  const angle = (quarter + 1) * (Math.PI / 2);
  return [lerp(corner[0], end[0], along) + r * Math.cos(angle), lerp(corner[1], end[1], along) + r * Math.sin(angle)];
}

export function frame(part, shape, pane, from, to, offset) {
  const middle = [(pane.from + pane.to) / 2, (pane.low + pane.high) / 2];
  outward(part, 72, 1, (a, b) => {
    const [along, up] = framePoint(pane, lerp(from, to, b), a);
    return onPane(shape, pane, middle[0] + along, middle[1] + up);
  }, { offset });
}

const onPane = (shape, { side }, along, y) => (side ? shape.skin(along, y, side) : shape.skin(HALF_ROUND - Math.abs(along), y, Math.sign(along) || 1));

function glaze(part, shape, pane, offset = -0.012) {
  const wide = pane.to - pane.from;
  outward(part, Math.max(6, Math.round(wide * 22)), 8, (a, b) => shape.skin(...placeOn(pane, a, b)), { offset });
}

function buildSkin(shape, offset, across, up, materials, material, root) {
  for (const side of [1, -1]) {
    const part = new PartMesh();
    outward(part, across, up, (a, b) => {
      const point = shape.section(a * HALF_ROUND, b * 2);
      point.x *= side;
      return point;
    }, { offset });
    for (let i = 0; i < part.uv.length; i += 2) part.uv[i] *= HALF_ROUND;
    root.add(part.build(materials[material]));
  }
}

function buildArches(parts, shape) {
  for (const { z: axle, y: centre, radius } of shape.arches) {
    const lowest = Math.asin((BUS_SILL - centre) / radius);
    const round = (reach, a) => {
      const angle = lerp(lowest, Math.PI - lowest, a);
      return [axle - Math.cos(angle) * reach, centre + Math.sin(angle) * reach];
    };
    for (const side of [1, -1]) {
      const lip = (a, b) => {
        const [z, y] = round(radius + lerp(-0.004, 0.030, b), a);
        return v3(side * (shape.sideX(z, y) + 0.018 * Math.sin(Math.PI * b)), y, z);
      };
      outward(parts.of('rubber'), 40, 3, lip, { offset: 0.004 });
      const liner = (a, b) => {
        const [z, y] = round(radius, a);
        return v3(side * lerp(shape.sideX(z, y), 0.42, b), y, z);
      };
      parts.of('underside').patch(30, 4, liner, { mirror: false, flip: side > 0 }).patch(30, 4, liner, { mirror: false, flip: side < 0 });
      parts.of('underside').box(side * 0.42, 0.74, axle, 0.02, 0.66, 1.16, 0.004);
    }
  }
}

// One band from corner to corner, standing clear of the skin.
function bumper(part, shape, { from, to, low, high, depth }) {
  for (const side of [1, -1]) {
    outward(part, 46, 10, (a, b) => {
      const point = shape.skin(lerp(from, to, a), lerp(low, high, b), side);
      const fades = Math.min(1, (1 - a) / 0.05);
      const out = depth * Math.sin(Math.PI * clamp(b, 0.001, 0.999)) ** 0.35 * (0.35 + 0.65 * fades);
      const away = v3(point.x, 0, point.z - clamp(point.z, -2.9, 2.9)).normalize();
      return point.addScaledVector(away, out - 0.01);
    });
  }
}

function buildFace(parts, shape, { lamps }) {
  const { grille, slots } = FACE;
  const [dark, chrome, lens, amber] = ['dark', 'chrome', 'lens', 'amber'].map((name) => parts.of(name));
  for (const side of [1, -1]) {
    const pane = { ...grille, side };
    frame(dark, shape, pane, -grille.radius, 0, 0.004);
    glaze(dark, shape, { side, from: grille.from + GRILLE_CORE, to: grille.to - GRILLE_CORE, low: grille.low + GRILLE_CORE, high: grille.high - GRILLE_CORE }, 0.004);
    frame(parts.of('cream'), shape, pane, -0.012, 0.026, 0.016);
    for (let i = 1; i < 9; i++) {
      const y = lerp(grille.low, grille.high, i / 9);
      const inset = i === 1 || i === 8 ? 0.045 : 0.015;
      outward(chrome, 14, 2, (a, b) => shape.skin(lerp(grille.from + inset, grille.to - inset, a), y + (b - 0.5) * 0.010, side), { offset: 0.012 });
    }
    for (const [x, radius] of [[lamps.x + lamps.apart, 0.088], [lamps.x - lamps.apart, 0.088]]) {
      const z = faceAt(shape, x, lamps.y);
      const at = (depth, squash = 1) => new THREE.Matrix4().makeScale(1, 1, squash).setPosition(side * x, lamps.y, z + depth);
      chrome.add(new THREE.TorusGeometry(radius, 0.013, 10, 36), at(0.034)).add(new THREE.CylinderGeometry(radius * 1.04, radius * 1.16, 0.09, 32, 1, true).rotateX(Math.PI / 2), at(-0.005));
      lens.add(new THREE.SphereGeometry(radius * 1.02, 24, 12, 0, Math.PI * 2, 0, 1.15).rotateX(Math.PI / 2), at(0.012, 0.42));
    }
    outward(amber, 6, 3, (a, b) => shape.skin(lerp(1.13, 1.27, a), lerp(0.60, 0.70, b), side), { offset: 0.014 });
  }
  for (const y of slots) {
    dark.box(0, y, shape.nose - 0.004, 0.52, 0.090, 0.03, 0.03);
    for (const lift of [-0.022, 0.022]) chrome.box(0, y + lift, shape.nose + 0.012, 0.47, 0.009, 0.012, 0.003);
  }
  chrome.box(0, 1.225, shape.nose - 0.002, 0.34, 0.018, 0.022, 0.006);
}

const faceAt = (shape, x, y) => {
  let [from, to] = [0, 1.36];
  for (let i = 0; i < 24; i++) {
    const middle = (from + to) / 2;
    if (shape.skin(middle, y).x < x) from = middle;
    else to = middle;
  }
  return shape.skin(from, y).z;
};

function buildTrim(parts, shape) {
  const [chrome, dark, mirror, tail, amber, reverse, marker] = ['chrome', 'dark', 'mirror', 'tail', 'amber', 'reverse', 'marker'].map((name) => parts.of(name));
  const strip = (part, from, to, y, height, side, offset = 0.008) => outward(part, Math.max(4, Math.round((to - from) * 14)), 3, (a, b) => shape.skin(lerp(from, to, a), y + (b - 0.5) * height, side), { offset });
  const door = [roundTo(DOOR.from + 0.03), roundTo(DOOR.to - 0.03)];
  strip(chrome, 0, HALF_ROUND, BUS_BELT, 0.016, 1);
  for (const [from, to] of [[0, door[0]], [door[1], REAR_DOOR.from - 0.03], [REAR_DOOR.to + 0.03, HALF_ROUND]]) strip(chrome, from, to, BUS_BELT, 0.016, -1);
  for (const side of [1, -1]) {
    strip(dark, 0, HALF_ROUND, 2.155, 0.018, side, 0.010);
    const bracket = shape.skin(MIRROR_AT.along, MIRROR_AT.y, side);
    dark.box(bracket.x, bracket.y, bracket.z, 0.055, 0.085, 0.055, 0.016);
    chrome.tube([bracket, v3(side * 1.21, 2.06, 3.24), v3(side * 1.31, 1.99, 3.30), v3(side * 1.31, 1.91, 3.295)], 0.017, 8);
    dark.box(side * 1.31, 1.76, 3.29, 0.185, 0.330, 0.050, 0.022);
    mirror.box(side * 1.31, 1.76, 3.262, 0.160, 0.300, 0.006, 0.002);
    const back = HALF_ROUND - 0.99;
    outward(chrome, 6, 10, (a, b) => shape.skin(back + (a - 0.5) * 0.150, lerp(0.76, 1.19, b), side), { offset: 0.010 });
    for (const [part, low, high] of [[amber, 1.075, 1.175], [tail, 0.900, 1.065], [reverse, 0.775, 0.890]]) outward(part, 5, 5, (a, b) => shape.skin(back + (a - 0.5) * 0.118, lerp(low, high, b), side), { offset: 0.026 });
    marker.box(side * 0.74, 2.50, 2.99, 0.075, 0.040, 0.050, 0.014);
    marker.box(side * 0.70, 2.52, -2.92, 0.075, 0.040, 0.050, 0.014);
  }
  bumper(parts.of('cream'), shape, { from: 0, to: 1.62, low: 0.40, high: 0.575, depth: 0.095 });
  bumper(parts.of('cream'), shape, { from: HALF_ROUND, to: HALF_ROUND - 1.66, low: 0.42, high: 0.575, depth: 0.075 });
  dark.box(0, 0.40, -0.05, 1.50, 0.22, 5.9, 0.03);
  for (const axle of BUS_STANCE.axles) dark.box(0, DRAWN.clearance + 0.075, axle, 0.44, 0.15, 0.34, 0.06);
  for (const side of [1, -1]) for (const axle of BUS_STANCE.axles) parts.of('rubber').box(side * 0.90, 0.40, axle - 0.63, 0.34, 0.32, 0.014, 0.004);
  chrome.tube([v3(0.70, 0.35, -2.4), v3(0.70, 0.34, -3.0), v3(0.70, 0.33, -3.34)], 0.032, 9);
}

function buildSaloon(parts, shape) {
  const { roof } = shape.cabin;
  const [laminate, vinyl, floor, rail, tube] = ['laminate', 'vinyl', 'floor', 'rail', 'tube'].map((name) => parts.of(name));
  const well = [DOOR.to - 0.04, DOOR.from + 0.04];
  const board = (x, width, from, to) => floor.box(x, FLOOR - 0.03, (from + to) / 2, width, 0.06, to - from, 0.01);
  const [frontArch, rearArch] = shape.arches.map(({ z, radius }) => [z - radius, z + radius]);
  board(0, 0.82, -3.05, 2.95);
  for (const side of [1, -1]) {
    board(side * 0.72, 0.62, -3.05, rearArch[0]);
    board(side * 0.72, 0.62, frontArch[1], 2.95);
  }
  board(0.72, 0.62, rearArch[1], frontArch[0]);
  board(-0.72, 0.62, rearArch[1], well[0]);
  board(-0.72, 0.62, well[1], frontArch[0]);
  for (const [i, y] of [0.53, 0.66].entries()) floor.box(-0.92 + i * 0.22, y - 0.02, (well[0] + well[1]) / 2, 0.24, 0.05, well[1] - well[0], 0.008);
  for (const [x, low, high] of [[-0.81, 0.53, 0.66], [-0.585, 0.66, FLOOR]]) floor.box(x, (low + high) / 2 - 0.02, (well[0] + well[1]) / 2, 0.02, high - low + 0.04, well[1] - well[0], 0.004);
  for (const z of well) floor.box(-0.81, 0.62, z, 0.46, 0.36, 0.02, 0.004);
  for (const { side, z } of BENCHES) {
    const x = side * BENCH_AT;
    vinyl.box(x, CUSHION - 0.06, z, BENCH_WIDTH, 0.13, 0.44, 0.05).box(x, CUSHION + 0.27, z - 0.27, BENCH_WIDTH, 0.60, 0.085, 0.04, [-0.13, 0, 0]);
    laminate.box(x, CUSHION - 0.20, z, BENCH_WIDTH - 0.14, 0.32, 0.30, 0.02);
    rail.tube([v3(x - 0.34, CUSHION + 0.50, z - 0.32), v3(x - 0.30, CUSHION + 0.62, z - 0.33), v3(x + 0.30, CUSHION + 0.62, z - 0.33), v3(x + 0.34, CUSHION + 0.50, z - 0.32)], 0.014, 7);
  }
  vinyl.box(0, CUSHION - 0.06, -2.78, 1.90, 0.13, 0.46, 0.05).box(0, CUSHION + 0.25, -3.03, 1.80, 0.56, 0.085, 0.04, [-0.13, 0, 0]);
  laminate.box(0, CUSHION - 0.26, -2.78, 1.80, 0.28, 0.40, 0.02);
  for (const side of [1, -1]) {
    rail.tube([v3(side * 0.40, RAIL_HEIGHT, 1.55), v3(side * 0.40, RAIL_HEIGHT, 0), v3(side * 0.40, RAIL_HEIGHT, -2.6)], 0.015, 7);
    tube.box(side * 0.42, roof - 0.135, 0.65, 0.09, 0.03, 1.15, 0.012).box(side * 0.42, roof - 0.135, -1.35, 0.09, 0.03, 1.15, 0.012);
  }
  for (const z of [DOOR.from + 0.10, DOOR.to - 0.10]) rail.tube([v3(-0.52, FLOOR, z), v3(-0.52, 1.5, z), v3(-0.52, CEILING_AT_POLES, z)], 0.017, 8);
  laminate.box(0.72, 1.32, 1.66, 0.74, 1.05, 0.03, 0.010).box(-0.80, 1.25, DOOR.from + 0.10, 0.52, 0.90, 0.03, 0.010);
  buildCab({ laminate, vinyl, rail });
}

// The engine sits between the driver and the conductor, under a quilt.
function buildCab({ laminate, vinyl, rail }) {
  vinyl.box(-0.02, 1.02, 2.62, 0.52, 0.48, 0.86, 0.12);
  for (const x of [CAB.driver, CAB.conductor]) {
    vinyl.box(x, CAB.cushion - 0.06, 2.30, 0.48, 0.12, 0.46, 0.05).box(x, CAB.cushion + 0.26, 2.13, 0.46, 0.62, 0.09, 0.045, [-0.12, 0, 0]);
    laminate.box(x, 0.98, 2.28, 0.34, 0.36, 0.34, 0.03);
  }
  rail.tube([v3(0.20, 1.24, 2.50), v3(0.23, 1.42, 2.46), v3(0.26, 1.50, 2.44)], 0.012, 7);
}

// Just enough of a dashboard for whoever looks in from the street.
function buildDashboard(material) {
  const dash = new PartMesh().box(0, 1.24, 3.02, 1.86, 0.20, 0.24, 0.07).box(0.62, 1.30, 2.90, 0.52, 0.10, 0.16, 0.04, [0.35, 0, 0]);
  const { x, y, z } = CAB.wheel;
  const wheelAt = new THREE.Matrix4().makeRotationX(1).setPosition(x, y, z);
  dash.add(new THREE.TorusGeometry(CAB.wheel.radius, 0.013, 9, 44), wheelAt).add(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 20).rotateX(Math.PI / 2), wheelAt);
  for (const turn of [0, 2.1, 4.2]) dash.add(new THREE.BoxGeometry(0.018, 0.16, 0.012).translate(0, 0.085, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(turn)), wheelAt);
  dash.tube([v3(x, y, z), v3(x, y - 0.25, z + 0.17), v3(x, y - 0.55, z + 0.38)], 0.022, 8);
  return dash.build(material);
}

// The windows lean with the ends of the bus, but a door has to stand straight.
function frameDoor(rubber, shape) {
  const strip = (z0, z1, y0, y1) => outwardLeft(rubber, (a, b) => {
    const [z, y] = [lerp(z0, z1, a), lerp(y0, y1, b)];
    return v3(-shape.sideX(z, y) - DOOR_FRAME.stands, y, z);
  });
  const { half } = DOOR_FRAME;
  for (const z of [DOOR.from, DOOR.to]) strip(z - half, z + half, DOOR.low - half, DOOR.high + half);
  for (const y of [DOOR.low, DOOR.high]) strip(DOOR.from, DOOR.to, y - half, y + half);
}

// Two leaves that fold in and out of the way.
function buildDoor(shape, materials, root, bodywork) {
  const middle = (DOOR.from + DOOR.to) / 2;
  const halfDoor = (DOOR.from - DOOR.to) / 2;
  return [1, -1].map((end) => {
    const hinge = new THREE.Group();
    hinge.position.set(-shape.sideX(middle, 1.3) + 0.012, 0, middle + end * halfDoor);
    const parts = new Parts(bodywork);
    const at = (z, y) => v3(-shape.sideX(middle, y) - hinge.position.x + 0.010, y, z);
    const [inner, outer] = [-end * (halfDoor - 0.006), -end * 0.004];
    const pane = { low: 1.12, high: 1.95, from: -end * 0.062, to: -end * (halfDoor - 0.062) };
    const strip = (z0, z1, y0, y1) => outwardLeft(parts.of('paintedTrim'), (a, b) => at(lerp(z0, z1, a), lerp(y0, y1, b)));
    strip(outer, inner, DOOR.low, pane.low);
    strip(outer, inner, pane.high, DOOR.high);
    strip(outer, pane.from, pane.low, pane.high);
    strip(pane.to, inner, pane.low, pane.high);
    outwardLeft(parts.of('glass'), (a, b) => at(lerp(pane.from, pane.to, a), lerp(pane.low, pane.high, b)));
    const seal = (z0, z1, y0, y1) => outwardLeft(parts.of('rubber'), (a, b) => at(lerp(z0, z1, a), lerp(y0, y1, b)).add(v3(-0.005, 0, 0)));
    for (const z of [outer, inner]) seal(z - 0.008, z + 0.008, DOOR.low, DOOR.high);
    for (const z of [pane.from, pane.to]) seal(z - 0.012, z + 0.012, pane.low - 0.012, pane.high + 0.012);
    for (const y of [pane.low, pane.high]) seal(pane.from, pane.to, y - 0.012, y + 0.012);
    parts.of('rail').tube([v3(0.030, 0.98, pane.to), v3(0.050, 1.10, pane.to), v3(0.050, 1.55, pane.to), v3(0.030, 1.66, pane.to)], 0.010, 6);
    parts.build(materials, hinge);
    root.add(hinge);
    return { hinge, end };
  });
}

function outwardLeft(part, point) {
  const normal = point(0.6, 0.5).sub(point(0.5, 0.5)).cross(point(0.5, 0.6).sub(point(0.5, 0.5)));
  part.patch(6, 10, point, { mirror: false, flip: normal.x > 0 });
}

// Lies on the lid of the roof and stops short of the windows in it.
function buildSnow(shape, material) {
  const { halfWidth, front, rear, rounding } = SNOW_LIES;
  return new PartMesh().patch(90, 44, (a, b) => {
    const z = lerp(rear, front, 0.5 - 0.5 * Math.cos(Math.PI * a));
    const beyond = clamp(1 - Math.min(front - z, z - rear) / rounding, 0, 1);
    const reach = halfWidth * Math.sqrt(1 - beyond ** 2);
    const x = reach * Math.sin(Math.PI * (b - 0.5));
    const inset = Math.min(reach - Math.abs(x), front - z, z - rear);
    const wander = valueNoise(x * 3 + 5, z * 3 + 20) * 0.09 + valueNoise(x * 11 + 5, z * 11 + 60) * 0.02;
    const depth = clamp((inset - wander) / 0.13, 0, 1);
    const lumps = 0.75 + 0.5 * valueNoise(x * 2.6 + 9, z * 2.6 + 40);
    return v3(x, shape.heightOver(x, z) + 0.085 * Math.sqrt(1 - (1 - depth) ** 2) * lumps - 0.03 * (1 - depth), z);
  }, { mirror: false, minUp: 0.45 }).build(material);
}

// The rack for the parcels stands on the roof like on any other car.
function buildRackFeet(part, shape) {
  const top = shape.cabin.roof + 0.127;
  for (const z of [-0.60, -0.24, 0.12]) part.tube([-0.56, -0.50, 0, 0.50, 0.56].map((x, i) => v3(x, i % 4 ? top : shape.heightOver(x, z) - 0.02, z)), 0.011, 7);
  for (const s of [-1, 1]) part.tube([v3(s * 0.50, top, -0.72), v3(s * 0.50, top, -0.24), v3(s * 0.50, top, 0.24)], 0.011, 7);
}

function assembleBus(car, materials, root, bodywork) {
  const { shape } = car;
  buildSkin(shape, 0, 156, 46, materials, 'paint', root);
  buildSkin(shape, -INNER_WALL, 100, 34, materials, 'lining', root);

  const parts = new Parts(bodywork);
  for (const pane of PANES) {
    frame(parts.of('rubber'), shape, pane, -0.012, 0.030, 0.007);
    glaze(parts.of('glass'), shape, pane);
  }
  for (const pane of WINDSCREENS) frame(parts.of('chrome'), shape, pane, 0.028, 0.038, 0.009);
  frame(parts.of('rubber'), shape, DOG_WINDOW, -0.012, 0.030, 0.007);
  frameDoor(parts.of('rubber'), shape);
  buildArches(parts, shape);
  buildFace(parts, shape, car);
  buildTrim(parts, shape);
  buildSaloon(parts, shape);
  buildRackFeet(parts.of('chrome'), shape);
  parts.of('cream').box(0, 2.315, 3.10, 1.30, 0.29, 0.36, 0.075);
  parts.picture(routeAlongSide(), (a, b) => shape.skin(roundTo(lerp(1.02, -0.72, a)), lerp(0.86, 1.10, b), 1), { offset: 0.006 });
  parts.picture(routeAlongSide(), (a, b) => shape.skin(roundTo(lerp(-1.02, 0.34, a)), lerp(0.86, 1.047, b), -1), { offset: 0.006 });
  parts.picture(apology(), (a, b) => shape.skin(HALF_ROUND - Math.abs(lerp(-0.46, 0.46, a)), lerp(0.94, 1.145, b), Math.sign(lerp(0.46, -0.46, a)) || 1), { offset: 0.006 });
  parts.build(materials, root);
  const dashboard = buildDashboard(materials.dashboard);
  root.add(buildSnow(shape, materials.snow), dashboard);

  const sign = litSign(destination(), bodywork);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.215), sign);
  board.position.set(0, 2.315, 3.284);
  root.add(board);

  const dogWindow = new PartMesh();
  glaze(dogWindow, shape, DOG_WINDOW);
  const passengerWindow = dogWindow.build(materials.glass);
  root.add(passengerWindow);
  const leaves = buildDoor(shape, materials, root, bodywork);
  return {
    passengerWindow,
    seenFromStreet: [dashboard],
    windscreen: new Windscreen(shape.screen, bodywork, materials.dark, root),
    windsDown: v3(0.05, -0.56, 0),
    light(level) {
      bodywork.cabinLight.value.copy(CABIN_GLOW).multiplyScalar(CABIN_BRIGHTNESS * level);
      materials.tube.color.copy(LAMP_GLOW).multiplyScalar(0.10 + 2.6 * level);
      materials.marker.color.copy(MARKER_GLOW).multiplyScalar(0.06 + 2.6 * level);
      sign.emissiveIntensity = 1.5 * level;
    },
    openDoor(openness) {
      for (const { hinge, end } of leaves) hinge.rotation.y = -end * DOOR_SWINGS * openness;
    },
  };
}

export const BUS_COACHWORK = { solid: BUS_SOLID, materials: busSkin, assemble: assembleBus };
