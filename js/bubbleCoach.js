import * as THREE from 'three';
import { clamp, lerp, valueNoise } from './util.js';
import { PartMesh, v3 } from './partMesh.js';
import { Parts } from './carBody.js';
import { lacquerOf, lampMaterials } from './carMaterials.js';
import { BUBBLE_SOLID } from './carVolume.js';
import { MULL_STANCE } from './stance.js';
import { Windscreen } from './windscreen.js';
import { FaceDoor } from './carDoor.js';
import { wheelOf } from './cockpits.js';
import { BELT, DOOR, HALF_ROUND, PANES, SIDE_WINDOWS, TRUNK, WINDSCREEN, roundTo } from './bubbleShape.js';
import { frame, glaze, outward, roundedBoxGlsl, skinSheet } from './skinPanes.js';

const [FRONT_AXLE, REAR_AXLE] = MULL_STANCE.axles;
const CREAM = 0xd9ceb0;
const INNER_WALL = 0.022;
const DOOR_STANDS = 0.004;
// The cloth of the door laps over the cloth around it, or one could look out between them.
const LAPS_OVER = 0.035;
export const POD = { x: 0.742, y: 0.690, z: 0.745, radius: 0.088, length: 0.190 };
export const TAIL_LAMP = { x: 0.505, y: 0.665 };
const BUMPER = { from: 0.300, to: 0.530, y: 0.292, stands: 0.052 };
const CANVAS = { front: 0.470, rear: -0.300, half: 0.300, thick: 0.012, bows: 4 };
const SNOW_ON_TRUNK = 0.042;
export const DASH = { y: 0.835, z: 0.945, dial: { x: 0.27, y: 0.905, z: 0.880 } };
const TARTAN = { base: [0.30, 0.035, 0.030], dark: [0.020, 0.045, 0.035], line: [0.62, 0.50, 0.16] };

const linear = (hex) => `vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(4)).join(', ')})`;
const rgb = (color) => `vec3(${color.map((v) => v.toFixed(3)).join(', ')})`;

// Two colours like a pram: its own below the chrome, cream above it.
const LIVERY = /* glsl */ `
{
  float soft = fwidth(bodyAt.y) + 0.0006;
  diffuseColor.rgb = mix(diffuseColor.rgb, ${linear(CREAM)}, smoothstep(${BELT.toFixed(3)} - soft, ${BELT.toFixed(3)} + soft, bodyAt.y));
}
`;

// A picnic blanket, sewn over the bench by whoever had some left.
const WOVEN = /* glsl */ `
{
  vec2 thread = vec2(bodyAt.x, bodyAt.y * 0.7 - bodyAt.z);
  vec2 band = abs(fract(thread / 0.130) - 0.5);
  vec2 stripe = abs(fract(thread / 0.130 + 0.22) - 0.5);
  float dark = 0.5 * (smoothstep(0.17, 0.15, band.x) + smoothstep(0.17, 0.15, band.y));
  float line = max(smoothstep(0.030, 0.018, stripe.x), smoothstep(0.030, 0.018, stripe.y));
  diffuseColor.rgb = mix(mix(${rgb(TARTAN.base)}, ${rgb(TARTAN.dark)}, dark), ${rgb(TARTAN.line)}, line * 0.55);
}
`;

// Cloth above the belt, and below it what boots may touch.
const LINED = /* glsl */ `
{
  float soft = fwidth(bodyAt.y) + 0.0006;
  float seam = abs(bodyAt.y - ${(BELT - 0.05).toFixed(3)});
  diffuseColor.rgb *= mix(vec3(0.52, 0.44, 0.38), vec3(1.0), smoothstep(${(BELT - 0.05).toFixed(3)} - soft, ${(BELT - 0.05).toFixed(3)} + soft, bodyAt.y));
  diffuseColor.rgb *= 0.35 + 0.65 * smoothstep(0.002, 0.006 + soft, seam);
}
`;

function bubbleSkin(car, environment, bodywork) {
  const { shape, paints } = car;
  const lacquer = lacquerOf(paints[0], environment);
  const { saltGlsl, openingsGlsl, doorOpeningsGlsl } = shape;
  const metal = (fragmentColor) => bodywork.painted(lacquer, { livery: LIVERY, saltGlsl, fragmentPars: roundedBoxGlsl, fragmentColor });
  const cloth = (fragmentColor) => bodywork.inside({ color: 0x8f8871, roughness: 0.95, side: THREE.BackSide }, { ambient: 0.35, fragmentPars: roundedBoxGlsl, fragmentColor });
  return {
    paint: metal(openingsGlsl),
    cabin: metal(doorOpeningsGlsl),
    paintedTrim: bodywork.painted({ ...lacquer, side: THREE.DoubleSide }, { saltGlsl }),
    enamel: bodywork.inside({ ...lacquerOf(CREAM, environment), envMapIntensity: 0.8 }, { ambient: 0.6 }),
    lining: cloth(openingsGlsl + LINED),
    doorLining: cloth(doorOpeningsGlsl + LINED),
    seal: bodywork.inside({ color: 0x14120f, roughness: 0.8, side: THREE.DoubleSide }, { ambient: 0.4 }),
    felt: bodywork.inside({ color: 0x8f8871, roughness: 0.95, side: THREE.DoubleSide }, { ambient: 0.35 }),
    plaid: bodywork.inside({ color: 0xffffff, roughness: 0.95 }, { ambient: 0.7, fragmentColor: WOVEN }),
    floor: bodywork.inside({ color: 0x2a2624, roughness: 0.95 }, { ambient: 0.4 }),
    canvas: bodywork.material({ color: 0x77694c, roughness: 0.95 }, { salt: 0.2 }),
    leather: bodywork.material({ color: 0x5b3218, roughness: 0.55, envMap: environment, envMapIntensity: 0.5 }, { salt: 0.5 }),
    strap: bodywork.material({ color: 0x1e120b, roughness: 0.6 }, { salt: 0.3 }),
    ...lampMaterials(car, bodywork),
  };
}

const placed = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);

const strip = (part, shape, { from, to, y, height, side = 1, offset }) => outward(shape, part, Math.max(6, Math.round((to - from) * 26)), 4, (a, b) => shape.skin(lerp(from, to, a), y + (b - 0.5) * height, side), { offset });

function buildShell(shape, materials, root, leaf) {
  const section = (along, share) => shape.section(along, share);
  root.add(...skinSheet(shape, section, { across: 110, up: 54, finerBy: 1 }, materials.paint));
  root.add(...skinSheet(shape, section, { across: 80, up: 34, offset: -INNER_WALL }, materials.lining));
  const face = (along, share) => shape.skin(along, lerp(DOOR.low, DOOR.high, share));
  const cloth = (along, share) => shape.skin(along, lerp(DOOR.low - LAPS_OVER, DOOR.high + LAPS_OVER, share));
  leaf.add(...skinSheet(shape, face, { from: 0, to: DOOR.to, across: 40, up: 44, offset: DOOR_STANDS, finerBy: 1 }, materials.cabin));
  leaf.add(...skinSheet(shape, cloth, { from: 0, to: DOOR.to + LAPS_OVER, across: 24, up: 24, offset: -INNER_WALL - 0.005 }, materials.doorLining));
}

function buildPanes(parts, onDoor, shape) {
  for (const pane of [...PANES, ...SIDE_WINDOWS]) {
    frame(parts.of('rubber'), shape, pane, -0.010, 0.016, 0.005);
    frame(parts.of('chrome'), shape, pane, 0.014, 0.021, 0.007);
  }
  for (const pane of PANES) glaze(parts.of('glass'), shape, pane);
  frame(parts.of('rubber'), shape, DOOR, -0.030, 0.011, -0.005);
  for (const pane of [...PANES, ...SIDE_WINDOWS]) frame(parts.of('seal'), shape, pane, -0.012, 0.014, -INNER_WALL - 0.004);
  frame(onDoor.of('seal'), shape, WINDSCREEN, -0.012, 0.014, -INNER_WALL - 0.009);
  frame(onDoor.of('seal'), shape, DOOR, LAPS_OVER - 0.012, LAPS_OVER, -INNER_WALL - 0.008);
  frame(onDoor.of('rubber'), shape, WINDSCREEN, -0.012, 0.020, DOOR_STANDS + 0.005);
  frame(onDoor.of('chrome'), shape, WINDSCREEN, 0.018, 0.025, DOOR_STANDS + 0.007);
  glaze(onDoor.of('glass'), shape, WINDSCREEN);
}

// The lamps sit outside like the ears of a mouse.
function buildLamps(parts, shape) {
  const [painted, chrome, lens, amber, tail, reverse] = ['paintedTrim', 'chrome', 'lens', 'amber', 'tail', 'reverse'].map((name) => parts.of(name));
  const { x, y, z, radius, length } = POD;
  const shell = new THREE.LatheGeometry([[0.0001, -length], [0.30, -length * 0.94], [0.58, -length * 0.74], [0.82, -length * 0.42], [0.97, -length * 0.10], [1.04, 0.012]].map(([r, along]) => new THREE.Vector2(r * radius, along)), 30).rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    painted.add(shell, placed(s * x, y, z));
    painted.tube([v3(s * (shape.halfWidthAt(z - 0.10, y - 0.05) - 0.02), y - 0.07, z - 0.10), v3(s * x, y - 0.03, z - 0.08)], 0.034, 12);
    chrome.add(new THREE.TorusGeometry(radius, 0.0105, 10, 36), placed(s * x, y, z + 0.014));
    lens.add(new THREE.SphereGeometry(radius, 26, 12, 0, Math.PI * 2, 0, 1.2).rotateX(Math.PI / 2), new THREE.Matrix4().makeScale(1, 1, 0.42).setPosition(s * x, y, z - 0.012));
    amber.add(new THREE.SphereGeometry(0.021, 16, 10).scale(1, 1, 1.5), placed(s * x, y + radius + 0.017, z - 0.055));
    chrome.add(new THREE.CylinderGeometry(0.014, 0.021, 0.014, 16), placed(s * x, y + radius + 0.004, z - 0.055));
    for (const [part, height, r] of [[tail, TAIL_LAMP.y, 0.036], [reverse, TAIL_LAMP.y - 0.095, 0.022]]) {
      const back = lampAt(shape, TAIL_LAMP.x, height);
      const looks = placed(s * back.x, height, back.z, 0, Math.PI - s * 0.35);
      chrome.add(new THREE.CylinderGeometry(r * 1.18, r * 1.35, 0.030, 24).rotateX(Math.PI / 2), looks);
      part.add(new THREE.SphereGeometry(r, 20, 12).scale(1, 1, 0.6).translate(0, 0, 0.014), looks);
    }
  }
}

// Where the back of the egg is so far from the middle.
function lampAt(shape, x, y) {
  let [low, high] = [-1.10, 0];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (shape.halfWidthAt(middle, y) < x) low = middle;
    else high = middle;
  }
  return v3(x, y, low);
}

function buildArches(parts, shape) {
  const { y: centre, radius, inside } = shape.arch;
  const lowest = Math.asin((0.215 - centre) / radius);
  const round = (reach, a) => {
    const angle = lerp(lowest, Math.PI - lowest, a);
    return [FRONT_AXLE - Math.cos(angle) * reach, centre + Math.sin(angle) * reach];
  };
  for (const side of [1, -1]) {
    outward(shape, parts.of('rubber'), 44, 4, (a, b) => {
      const [z, y] = round(radius + lerp(-0.004, 0.016, b), a);
      return v3(side * (shape.halfWidthAt(z, y) + 0.007 * Math.sin(Math.PI * b)), y, z);
    }, { offset: 0.002 });
    const liner = (a, b) => {
      const [z, y] = round(radius, a);
      return v3(side * lerp(Math.max(inside, shape.halfWidthAt(z, y)), inside - 0.02, b), y, z);
    };
    parts.of('underside').patch(34, 3, liner, { mirror: false }).patch(34, 3, liner, { mirror: false, flip: true });
    const back = (a, b) => {
      const [z, y] = round(radius * b, a);
      return v3(side * (inside - 0.02), y, z);
    };
    parts.of('underside').patch(26, 3, back, { mirror: false }).patch(26, 3, back, { mirror: false, flip: true });
  }
}

function buildUnderneath(parts) {
  const [dark, chrome, rubber] = ['dark', 'chrome', 'rubber'].map((name) => parts.of(name));
  dark.box(0, 0.290, 0.02, 0.86, 0.090, 1.30, 0.03).box(0, 0.255, FRONT_AXLE, 0.98, 0.045, 0.060, 0.012);
  dark.box(-0.05, 0.395, -0.66, 0.62, 0.230, 0.52, 0.05).box(0, 0.245, REAR_AXLE, 0.13, 0.130, 0.20, 0.03);
  for (const s of [1, -1]) dark.box(s * 0.115, 0.285, REAR_AXLE + 0.20, 0.030, 0.045, 0.42, 0.010);
  rubber.box(0, 0.420, -1.055, 0.66, 0.180, 0.014, 0.004);
  // Ends beside the engine, ahead of the wheel.
  chrome.tube([v3(-0.26, 0.285, -0.40), v3(-0.34, 0.250, -0.42), v3(-0.41, 0.225, -0.49)], 0.017, 9);
}

function buildFace(parts, onDoor, shape) {
  const chrome = onDoor.of('chrome');
  strip(chrome, shape, { from: DOOR.from + 0.006, to: DOOR.to - 0.006, y: BELT, height: 0.014, offset: DOOR_STANDS + 0.008 });
  for (const side of [1, -1]) strip(parts.of('chrome'), shape, { from: DOOR.to + 0.010, to: HALF_ROUND, y: BELT, height: 0.014, side, offset: 0.008 });

  const onFace = (along, y, out) => {
    const at = shape.skin(along, y);
    const away = at.clone().sub(shape.within(at)).setY(0).normalize();
    return at.addScaledVector(away, out);
  };
  const handle = -0.445;
  chrome.tube([onFace(handle, 0.700, 0.010), onFace(handle, 0.712, 0.040), onFace(handle, 0.755, 0.046), onFace(handle, 0.798, 0.040), onFace(handle, 0.810, 0.010)], 0.0095, 10);
  for (const y of [0.560, 1.000]) parts.of('chrome').tube([onFace(DOOR.to - 0.055, y, 0.016), onFace(DOOR.to + 0.010, y, 0.024), onFace(DOOR.to + 0.060, y, 0.012)], 0.0110, 9);
  // Three bubbles, going up.
  for (const [along, y, radius] of [[-0.030, 0.640, 0.034], [0.022, 0.690, 0.020], [-0.004, 0.728, 0.012]]) chrome.add(new THREE.TorusGeometry(radius, 0.0042, 8, 30), placed(...onFace(along, y, 0.010).toArray(), 0.05));

  const { from, to, y, stands } = BUMPER;
  for (const side of [1, -1]) {
    const hoop = Array.from({ length: 7 }, (_, i) => onFace(side * lerp(from, to, i / 6), y, stands * (i === 0 || i === 6 ? -0.1 : 1)));
    parts.of('chrome').tube(hoop, 0.017, 10);
  }
  const foot = shape.skin(roundTo(0.600), 0.930);
  parts.of('chrome').tube([foot, v3(0.700, 0.975, 0.610), v3(0.735, 1.015, 0.612)], 0.0065, 8).add(new THREE.SphereGeometry(0.052, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.55), placed(0.745, 1.045, 0.615));
  parts.of('mirror').add(new THREE.CircleGeometry(0.048, 26).rotateY(Math.PI), placed(0.745, 1.045, 0.6135));
}

// Rolled back in summer. In winter nobody remembers that it opens.
function buildCanvas(parts, shape) {
  const { front, rear, half, thick, bows } = CANVAS;
  const over = (grow) => (a, b) => {
    const z = lerp(front + grow, rear - grow, a);
    const x = lerp(half + grow, -half - grow, b);
    const inset = Math.min(1, Math.min(half + grow - Math.abs(x), front + grow - z, z - rear + grow) / 0.03);
    const bow = Math.abs(Math.sin(a * Math.PI * bows)) ** 0.4;
    return v3(x, shape.roofOver(x, z) + thick * Math.sqrt(clamp(inset, 0, 1)) * (0.55 + 0.75 * bow), z);
  };
  parts.of('canvas').patch(72, 24, over(0), { mirror: false, minUp: 0.2 });
  const edge = [[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]].flatMap(([sx, sz], i, corners) => (i === 4 ? [] : Array.from({ length: 8 }, (_, k) => {
    const [nx, nz] = corners[i + 1];
    const [x, z] = [lerp(sx, nx, k / 8) * half, lerp(front, rear, 0.5 - lerp(sz, nz, k / 8) / 2)];
    return v3(x, shape.roofOver(x, z) + 0.004, z);
  })));
  parts.of('chrome').tube([...edge, edge[0].clone()], 0.0065, 7);
}

// A suitcase on a chrome rack: that is the boot.
function buildTrunk(parts) {
  const { front, rear, halfWidth, low, high } = TRUNK;
  const [middle, length, height] = [(front + rear) / 2, front - rear, high - low];
  const [leather, strap, chrome, dark] = ['leather', 'strap', 'chrome', 'dark'].map((name) => parts.of(name));
  const lid = high - 0.085;
  leather.box(0, (low + lid) / 2, middle, halfWidth * 2, lid - low - 0.004, length, 0.022).box(0, (lid + high) / 2, middle, halfWidth * 2 + 0.012, high - lid, length + 0.012, 0.024);
  dark.box(0, lid, middle, halfWidth * 2 - 0.01, 0.010, length - 0.01, 0.003);
  for (const x of [-0.22, 0.22]) {
    strap.box(x, (low + high) / 2, middle, 0.036, height + 0.012, length + 0.024, 0.024);
    chrome.box(x, 0.665, rear - 0.016, 0.052, 0.040, 0.010, 0.006);
    dark.box(x, 0.665, rear - 0.020, 0.032, 0.022, 0.008, 0.003);
  }
  for (const sx of [-1, 1]) for (const [y, from] of [[low + 0.024, 0], [high - 0.022, 1]]) chrome.box(sx * (halfWidth - 0.012 + 0.006 * from), y, rear + 0.012 - 0.006 * from, 0.050, 0.050, 0.050, 0.014);
  strap.tube([v3(-0.065, 0.735, rear - 0.014), v3(-0.050, 0.758, rear - 0.040), v3(0.050, 0.758, rear - 0.040), v3(0.065, 0.735, rear - 0.014)], 0.0095, 8);
  for (const x of [-0.30, 0, 0.30]) chrome.tube([v3(x, 0.500, -0.900), v3(x, 0.484, -1.05), v3(x, 0.484, rear - 0.040), v3(x, 0.545, rear - 0.055)], 0.0105, 8);
  chrome.tube([v3(-0.30, 0.545, rear - 0.055), v3(0, 0.545, rear - 0.055), v3(0.30, 0.545, rear - 0.055)], 0.0105, 8);
  for (const s of [-1, 1]) chrome.tube([v3(s * 0.415, 0.560, -0.90), v3(s * 0.415, 0.560, rear), v3(s * 0.36, 0.560, rear - 0.045), v3(0, 0.560, rear - 0.055)], 0.0085, 8);
}

// What the front wheels take away from the room for the feet.
function coverArches(felt, shape) {
  const { y: centre, radius, inside } = shape.arch;
  const [reach, x] = [radius + 0.022, inside - 0.040];
  const at = (a, r) => [centre + Math.sin(a * Math.PI) * r, FRONT_AXLE - Math.cos(a * Math.PI) * r];
  felt.patch(26, 4, (a, b) => {
    const [y, z] = at(a, reach);
    return v3(lerp(x, Math.max(x, shape.halfWidthAt(z, y) - INNER_WALL), b), y, z);
  }).patch(26, 3, (a, b) => {
    const [y, z] = at(a, reach * b);
    return v3(x, y, z);
  });
}

function buildCabin(parts, shape) {
  const [plaid, floor, enamel, rubber] = ['plaid', 'floor', 'enamel', 'rubber'].map((name) => parts.of(name));
  coverArches(parts.of('felt'), shape);
  floor.box(0, 0.225, 0.22, 0.76, 0.030, 1.10, 0.008).box(0, 0.225, 0.86, 0.66, 0.030, 0.22, 0.008);
  floor.box(0, 0.345, 0.02, 1.02, 0.210, 0.40, 0.020);
  plaid.box(0, 0.490, 0.045, 1.10, 0.150, 0.470, 0.055).box(0, 0.735, -0.285, 1.10, 0.440, 0.095, 0.042, [-0.16, 0, 0]);
  floor.box(0, 0.640, -0.520, 1.06, 0.020, 0.340, 0.006).box(0, 0.640, -0.760, 0.66, 0.020, 0.160, 0.006);
  enamel.box(0, 0.955, -0.345, 1.10, 0.022, 0.022, 0.010);
  for (const s of [-1, 1]) rubber.box(s * 0.43, 0.38, 0.36, 0.05, 0.02, 0.05, 0.008);
}

// The feet of the rack stand on the shoulders of the egg.
function buildRackFeet(parts, shape) {
  const part = parts.of('chrome');
  const top = shape.cabin.roof + 0.127;
  // The hind pair stands closer together, clear of the window.
  for (const [z, foot] of [[-0.42, 0.31], [-0.16, 0.43], [0.14, 0.43]]) part.tube([-foot, -0.42, 0, 0.42, foot].map((x, i) => v3(x, i % 4 ? top : shape.roofOver(x, z) - 0.015, z)), 0.010, 7);
  for (const s of [-1, 1]) part.tube([v3(s * 0.42, top, -0.72), v3(s * 0.42, top, -0.24), v3(s * 0.42, top, 0.24)], 0.010, 7);
}

function buildSnow(shape, material) {
  const heap = (seed, { from, to, half, depth, height }) => new PartMesh().patch(44, 34, (a, b) => {
    const [z, x] = [lerp(from, to, a), lerp(-half, half, b)];
    const inset = Math.min(half - Math.abs(x), z - from, to - z);
    const wander = valueNoise(x * 6 + seed, z * 6 + 20) * 0.05 + valueNoise(x * 17 + seed, z * 17 + 60) * 0.014;
    const thick = clamp((inset - wander) / 0.09, 0, 1);
    return v3(x, height(x, z) + depth * Math.sqrt(1 - (1 - thick) ** 2) * (0.75 + 0.5 * valueNoise(x * 5 + seed, z * 5 + 40)) - 0.020 * (1 - thick), z);
  }, { mirror: false, minUp: 0.4, finerBy: 1 });
  const roof = heap(9, { from: -0.56, to: -0.31, half: 0.30, depth: 0.050, height: (x, z) => shape.roofOver(x, z) });
  roof.add(heap(31, { from: TRUNK.rear + 0.012, to: TRUNK.front - 0.012, half: TRUNK.halfWidth - 0.010, depth: SNOW_ON_TRUNK, height: () => TRUNK.high }).geometry());
  return roof.build(material);
}

// Just enough of a dashboard for whoever looks in from the street. It hangs on the door, and so does the steering wheel.
function buildDashboard(material, { seats: { lift, ahead }, ...car }) {
  const { x, tilt, radius, ...wheel } = wheelOf(car);
  const [y, z] = [wheel.y + lift, wheel.z + ahead];
  const dash = new PartMesh().box(0, DASH.y, DASH.z, 0.84, 0.075, 0.075, 0.030).add(new THREE.SphereGeometry(0.070, 20, 14).scale(1, 1, 0.8), placed(DASH.dial.x, DASH.dial.y, DASH.dial.z + 0.02));
  const wheelAt = placed(x, y, z, tilt);
  dash.add(new THREE.TorusGeometry(radius, 0.0105, 9, 40), wheelAt).add(new THREE.CylinderGeometry(0.034, 0.034, 0.03, 18).rotateX(Math.PI / 2), wheelAt);
  for (const turn of [Math.PI / 2, -Math.PI / 2]) dash.add(new THREE.BoxGeometry(0.014, radius, 0.010).translate(0, radius / 2, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(turn)), wheelAt);
  dash.tube([v3(x, y, z), v3(x, y - 0.13, z + 0.20), v3(x, y - 0.30, z + 0.42)], 0.017, 8);
  return dash.build(material);
}

function assembleBubble(car, materials, root, bodywork) {
  const { shape } = car;
  const hingeAt = shape.skin(DOOR.to, BELT).setY(0);
  const pivot = new THREE.Group();
  const leaf = new THREE.Group();
  pivot.position.copy(hingeAt);
  leaf.position.copy(hingeAt).negate();
  pivot.add(leaf);
  root.add(pivot);

  const parts = new Parts(bodywork);
  const onDoor = new Parts(bodywork);
  buildShell(shape, materials, root, leaf);
  buildPanes(parts, onDoor, shape);
  buildLamps(parts, shape);
  buildArches(parts, shape);
  buildUnderneath(parts);
  buildFace(parts, onDoor, shape);
  buildCanvas(parts, shape);
  buildTrunk(parts);
  buildCabin(parts, shape);
  onDoor.of('enamel').box(0, DASH.y - 0.045, DASH.z + 0.010, 0.86, 0.018, 0.060, 0.008);
  parts.build(materials, root);
  onDoor.build(materials, leaf);
  root.add(buildSnow(shape, materials.snow));

  const dashboard = buildDashboard(materials.dashboard, car);
  leaf.add(dashboard);
  const [driverWindow, passengerWindow] = SIDE_WINDOWS.map((pane) => {
    const glass = new PartMesh();
    glaze(glass, shape, pane);
    return glass.build(materials.glass);
  });
  root.add(driverWindow, passengerWindow);
  return {
    driverWindow, passengerWindow,
    coversInside: [],
    hasDome: true,
    seenFromStreet: [dashboard],
    windscreen: new Windscreen(shape.screen, bodywork, materials.dark, leaf),
    windsDown: v3(0.030, -0.33, 0),
    frontDoor: { pivot, leaf, grip: shape.skin(DOOR.from, BELT) },
    light() {},
  };
}

export const BUBBLE_COACHWORK = { solid: BUBBLE_SOLID, materials: bubbleSkin, assemble: assembleBubble, buildRackFeet, Door: FaceDoor };
