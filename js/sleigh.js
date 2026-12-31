import * as THREE from 'three';
import { canvasOf, textureOf } from './coachwork.js';
import { furMaterials, growCoat } from './fur.js';
import { Figure, v3, ellipsoid, blend, mix3, step01 } from './sculpt.js';
import { ContactShadows } from './contactShadows.js';
import { FLAME, stormLantern } from './stormLantern.js';
import { clamp, lerp, smoothstep, valueNoise } from './util.js';

const GREEN = [0.022, 0.078, 0.050];
const OCHRE = [0.52, 0.30, 0.055];
const BARE_WOOD = [0.23, 0.135, 0.066];
const ASH_WOOD = [0.30, 0.185, 0.090];
const IRON = [0.060, 0.062, 0.068];
const HAY = [0.40, 0.29, 0.11];
const FLEECE = [0.55, 0.49, 0.39];
const REFLECTOR = [0.50, 0.012, 0.010];
const RUG = [[0.070, 0.018, 0.022], [0.42, 0.045, 0.035], [0.55, 0.36, 0.075], [0.035, 0.085, 0.060], [0.50, 0.46, 0.37]];
const RUG_STRIPES = [0, 0, 1, 1, 2, 1, 3, 3, 4, 3, 0, 1, 0, 0, 2, 3, 1, 1, 4, 1];

// The tub, seen from the driver: how far its rim is out to the side and along, and how high it stands there.
const TUB = { floor: 0.335, x: [0.310, 0.430], front: [0.66, 0.86], back: [-0.78, -1.02], boxy: 0.52, thick: 0.020 };
const RIM = [[-1.02, 1.130], [-0.72, 1.090], [-0.30, 0.830], [0.10, 0.720], [0.45, 0.735], [0.86, 0.905]];
const RUNNERS = { x: 0.315, from: -1.06, to: 0.80, curl: 0.42 };
// Where the shafts are hung in, at the tips of the runners.
export const DRAWN_BY = [1, -1].map((side) => v3(side * (RUNNERS.x + 0.055), 0.455, 1.105));
export const SEAT = v3(0, 0.655, -0.500);
const SHADES = [...[1, -1].map((side) => ({ width: 0.26, length: 2.35, x: side * RUNNERS.x, z: -0.08 })), { width: 1.35, length: 2.60, x: 0, z: -0.12 }];
const LANTERN_AT = v3(0.452, 0.640, 0.560);

const rimAt = (z) => {
  const i = Math.max(1, RIM.findIndex(([at]) => at >= z));
  const [[z0, y0], [z1, y1]] = [RIM[i - 1], RIM[i]];
  return lerp(y0, y1, smoothstep(0, 1, clamp((z - z0) / (z1 - z0), 0, 1)));
};
const boxy = (value) => Math.sign(value) * Math.abs(value) ** TUB.boxy;

// A point of the tub. turn: from the front, round to the left. up: 0 at the floor, 1 at the rim.
function onTub(turn, up, inwards = 0) {
  const [sin, cos] = [boxy(Math.sin(turn)), boxy(Math.cos(turn))];
  const belly = up ** 0.8;
  const [front, back] = [lerp(...TUB.front, up ** 1.5), lerp(...TUB.back, up)];
  const z = (cos > 0 ? front : -back) * cos;
  const rimZ = (cos > 0 ? TUB.front[1] : -TUB.back[1]) * cos;
  return v3(sin * (lerp(...TUB.x, belly) - inwards), lerp(TUB.floor, rimAt(rimZ), up), z - cos * inwards);
}

function shellOf(inwards, isInside) {
  const [around, high] = [56, 9];
  const [position, index] = [[], []];
  for (let i = 0; i <= around; i++) for (let j = 0; j <= high; j++) position.push(...onTub((i / around) * Math.PI * 2, j / high, inwards).toArray());
  for (let i = 0; i < around; i++) for (let j = 0; j < high; j++) {
    const a = i * (high + 1) + j;
    const [b, c, d] = [a + high + 1, a + 1, a + high + 2];
    index.push(...(isInside ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shell.setIndex(index);
  shell.computeVertexNormals();
  return shell;
}

const tubeAlong = (points, radius, { isClosed = false, pieces = 40, sides = 8 } = {}) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, isClosed), pieces, radius, sides, isClosed);
const lineRound = (up, out) => Array.from({ length: 72 }, (_, i) => onTub((i / 72) * Math.PI * 2, up, -out));

// Eight-pointed, as on mittens, and against evil spirits as well.
function star(figure, place, size, color) {
  for (let i = 0; i < 8; i++) {
    const turn = (i * Math.PI) / 4;
    const at = (radius, angle) => [Math.sin(angle) * radius * size, Math.cos(angle) * radius * size];
    const shape = new THREE.Shape([at(0.10, turn), at(0.62, turn - 0.36), at(1, turn - 0.10), at(0.72, turn + 0.10)].map(([x, y]) => new THREE.Vector2(x, y)));
    const petal = new THREE.ShapeGeometry(shape);
    petal.setIndex(petal.index ?? [...Array(petal.attributes.position.count).keys()]);
    figure.add(petal, color, place);
  }
}

function runners(figure) {
  const box = (w, h, d, x, y, z, color, tilt = 0) => figure.add(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), color);
  const { x, from, to, curl } = RUNNERS;
  for (const side of [1, -1]) {
    box(0.040, 0.016, to - from, side * x, 0.010, (from + to) / 2, IRON);
    box(0.046, 0.062, to - from, side * x, 0.048, (from + to) / 2, ASH_WOOD);
    const steps = 11;
    for (let i = 0; i < steps; i++) {
      const turn = ((i + 0.5) / steps) * 2.05;
      const length = (curl * 2.05) / steps + 0.014;
      const [y, z] = [curl * (1 - Math.cos(turn)), to + curl * Math.sin(turn)];
      box(0.044, 0.050, length, side * x, y + 0.048 * Math.cos(turn), z - 0.048 * Math.sin(turn), ASH_WOOD, -turn);
      if (i < 8) box(0.040, 0.014, length, side * x, y + 0.017 * Math.cos(turn), to + (curl - 0.017) * Math.sin(turn), IRON, -turn);
    }
    for (const z of [-0.78, -0.10, 0.58]) box(0.040, 0.250, 0.052, side * (x - 0.004), 0.195, z, ASH_WOOD);
    // Wings, so that it leans on them instead of tipping over.
    figure.add(tubeAlong([v3(side * 0.33, 0.300, 0.62), v3(side * 0.49, 0.235, 0.10), v3(side * 0.56, 0.180, -0.60), v3(side * 0.565, 0.175, -1.16)], 0.020), ASH_WOOD);
    for (const z of [0.10, -0.78]) box(0.250, 0.034, 0.040, side * 0.43, z > 0 ? 0.268 : 0.218, z, ASH_WOOD);
  }
  // Iron eyes, which the shafts are hung in.
  for (const { x: at, y, z } of DRAWN_BY) figure.add(new THREE.TorusGeometry(0.036, 0.009, 8, 18).rotateX(-0.35).translate(at, y, z), IRON);
  for (const z of [-0.78, -0.10, 0.58]) box(0.70, 0.044, 0.056, 0, 0.305, z, ASH_WOOD);
  box(0.66, 0.040, 0.040, 0, 0.640, to + curl * Math.sin(1.9), ASH_WOOD);
}

function tub(figure) {
  const boards = (p) => mix3(BARE_WOOD, [0.13, 0.072, 0.034], valueNoise(p.x * 9 + p.z * 3 + 40, p.y * 60 + 40));
  const lines = (up) => (Math.abs(up - 0.80) < 0.03 ? OCHRE : GREEN);
  const outside = shellOf(0, false);
  figure.add(outside, GREEN);
  figure.add(shellOf(TUB.thick, true), boards);
  figure.add(new THREE.BoxGeometry(0.60, 0.024, 1.42).translate(0, TUB.floor + 0.006, -0.06), boards);
  figure.add(tubeAlong(lineRound(1, -TUB.thick / 2), 0.0185, { isClosed: true, pieces: 64 }), ASH_WOOD);
  for (const [up, color] of [[0.84, OCHRE], [0.12, OCHRE]]) figure.add(tubeAlong(lineRound(up, -0.001), 0.0052, { isClosed: true, pieces: 64, sides: 5 }), lines(up) === OCHRE ? OCHRE : color);
}

const hayAt = (p) => 0.05 * (valueNoise(p.x * 16 + 40, p.z * 16 + 40) + 0.8 * valueNoise(p.x * 46 + p.y * 30 + 40, p.z * 46 + 40) - 0.9);

// Hay to sit on, and a striped rug from the lap to the toes.
function comforts(figure) {
  const hay = blend(0.10, ellipsoid(0, 0.46, -0.44, 0.300, 0.150, 0.270), ellipsoid(0, 0.42, 0.24, 0.265, 0.10, 0.34), ellipsoid(0.04, 0.60, -0.66, 0.25, 0.12, 0.09));
  figure.sculpt(v3(0, 0.46, -0.25), (p) => hay(p) - hayAt(p), (p) => mix3(HAY, [0.19, 0.125, 0.040], valueNoise(p.x * 60 + 40, p.z * 22 + p.y * 40 + 40)), { across: 52, down: 34, reach: 0.8 });
  const legs = blend(0.13, ellipsoid(0.11, 0.735, -0.24, 0.150, 0.105, 0.300), ellipsoid(-0.11, 0.735, -0.24, 0.150, 0.105, 0.300), ellipsoid(0.12, 0.600, 0.16, 0.135, 0.190, 0.150), ellipsoid(-0.12, 0.600, 0.16, 0.135, 0.190, 0.150), ellipsoid(0, 0.420, 0.40, 0.270, 0.080, 0.260), ellipsoid(0, 0.560, -0.14, 0.310, 0.120, 0.330));
  const wrinkles = (p) => 0.008 * Math.sin(p.x * 26 + 3 * Math.sin(p.z * 9)) * step01(0.10, 0.25, Math.abs(p.x));
  const stripes = (p) => RUG[RUG_STRIPES[Math.floor(Math.abs((p.z * 0.75 - p.y * 0.6) / 0.026) + 400) % RUG_STRIPES.length]];
  figure.sculpt(v3(0, 0.560, 0.02), (p) => legs(p) - wrinkles(p), stripes, { across: 52, down: 90, reach: 0.9 });
}

// A sheepskin over the hay, up the back and over the rim.
function fleece() {
  const curls = (p) => 0.014 * valueNoise(p.x * 42 + 40, p.z * 42 + p.y * 42 + 40);
  const seat = ellipsoid(0, 0.625, -0.520, 0.275, 0.050, 0.210);
  const back = blend(0.05, ellipsoid(0, 0.840, -0.800, 0.255, 0.210, 0.060), ellipsoid(0, 1.075, -0.925, 0.250, 0.080, 0.110));
  return new Figure()
    .sculpt(v3(0, 0.625, -0.520), (p) => seat(p) - curls(p), FLEECE, { across: 26, down: 14, reach: 0.5, pile: 0.030, comb: v3(0, -0.3, 0.5) })
    .sculpt(v3(0, 0.960, -0.850), (p) => back(p) - curls(p), FLEECE, { across: 32, down: 26, reach: 0.6, pile: 0.032, comb: v3(0, -0.8, 0.2) })
    .build(furMaterials().undercoat);
}

const REFLECTORS = { turn: 0.42, up: 0.34 };
function reflector(side) {
  const [at, higher, further] = [[0, 0], [0, 0.02], [0.02, 0]].map(([turn, up]) => onTub(Math.PI + side * (REFLECTORS.turn + turn), REFLECTORS.up + up));
  const out = higher.sub(at).cross(further.sub(at)).normalize();
  if (out.z > 0) out.negate();
  return new THREE.CylinderGeometry(0.034, 0.034, 0.016, 20).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), out)).translate(...at.addScaledVector(out, 0.006).toArray());
}

function numberPlate() {
  const canvas = canvasOf(256, 96);
  const paint = canvas.getContext('2d');
  paint.fillStyle = '#cfc8b4';
  paint.fillRect(0, 0, 256, 96);
  paint.strokeStyle = paint.fillStyle = '#15140f';
  paint.lineWidth = 5;
  paint.strokeRect(7, 7, 242, 82);
  paint.font = '700 66px "Trebuchet MS", sans-serif';
  paint.textAlign = 'center';
  paint.textBaseline = 'middle';
  paint.fillText('1 HJ', 128, 51);
  return textureOf(canvas);
}

// A light farm sleigh for driving out, with its origin on the ground between the runners.
export class Sleigh {
  constructor({ paint, metal, painted }) {
    this.root = new THREE.Group();
    const figure = new Figure();
    runners(figure);
    tub(figure);
    comforts(figure);
    const onBack = (y, tilt = 0.16) => new THREE.Matrix4().makeTranslation(0, y, -1.0).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeRotationX(tilt));
    star(figure, onBack(0.780).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.012)), 0.125, OCHRE);
    for (const side of [1, -1]) figure.add(reflector(side), REFLECTOR);
    figure.add(tubeAlong([v3(0.418, 0.800, 0.560), v3(0.448, 0.905, 0.560), v3(0.452, 0.900, 0.560)], 0.007, { pieces: 10 }), IRON);
    this.root.add(figure.build(paint), growCoat(fleece()));
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.200, 0.075), painted(numberPlate()));
    plate.position.set(0, 0.560, -0.925);
    plate.rotation.set(0.16, Math.PI, 0, 'YXZ');
    this.root.add(plate, new ContactShadows(SHADES).mesh);
    this.lantern = stormLantern(metal);
    this.lantern.position.copy(LANTERN_AT);
    this.root.add(this.lantern);
    this.flame = v3(0, 0, 0);
  }

  get flameAt() {
    return this.root.localToWorld(this.flame.set(LANTERN_AT.x, LANTERN_AT.y + FLAME.up, LANTERN_AT.z));
  }
}
