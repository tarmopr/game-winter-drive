import * as THREE from 'three';
import { shared } from './lighting.js';
import { makeRandom } from './util.js';
import { Figure, v3, mix3 } from './sculpt.js';

const NEEDLES = [[0.022, 0.060, 0.030], [0.034, 0.085, 0.036], [0.050, 0.100, 0.040]];
const FROST = [0.56, 0.62, 0.68];
const TWIG = [0.10, 0.06, 0.035];
const BERRY = [0.56, 0.012, 0.014];
const RIBBON = [0.50, 0.014, 0.022];
const WREATH = { radius: 0.150, twigs: 150, berries: 11 };
const BENCH_GREEN = [0.040, 0.130, 0.075];
const BARE_WOOD = [0.27, 0.21, 0.15];
const IRON = [0.022, 0.023, 0.026];
const BENCH_HALF_WIDTH = 0.60;
const BENCH_AT = 0.27;
const BULBS_APART = 0.155;
const HANGS = 0.016;
// Brighter than white, so that they glow.
const BULB_COLOURS = [[7.5, 0.30, 0.16], [6.4, 3.3, 0.35], [0.30, 4.6, 0.75], [0.55, 1.35, 8.5]];
const DIM = 0.16;
const BLINKS = 0.62;

const placed = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
const woodwork = (bodywork) => bodywork.material({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }, { salt: 0.12, wrap: 0.25 });

export function spruceWreath(bodywork) {
  const random = makeRandom(57);
  const figure = new Figure().add(new THREE.TorusGeometry(WREATH.radius, 0.020, 7, 40), TWIG);
  for (let i = 0; i < WREATH.twigs; i++) {
    const round = (i / WREATH.twigs) * Math.PI * 2;
    const length = random.range(0.075, 0.120);
    const green = random.pick(NEEDLES);
    const tuft = new THREE.ConeGeometry(random.range(0.011, 0.018), length, 5, 3).translate(0, length * 0.45, 0);
    const splay = random.range(-0.95, 0.95);
    const lift = random.range(0.05, 0.75);
    const lies = placed(Math.cos(round) * WREATH.radius, Math.sin(round) * WREATH.radius, 0).multiply(placed(0, 0, 0, 0, 0, round + splay * 0.85)).multiply(placed(0, 0, 0.006, lift));
    figure.add(tuft, (p) => mix3(green, FROST, Math.max(0, p.z - 0.055) * 9 + (p.y > 0.10 ? 0.12 : 0)), lies);
  }
  for (let i = 0; i < WREATH.berries; i++) {
    const round = i * 2.4 + 0.5;
    const out = WREATH.radius + random.range(-0.022, 0.022);
    figure.add(new THREE.SphereGeometry(0.0105, 10, 8), BERRY, placed(Math.cos(round) * out, Math.sin(round) * out, 0.052));
  }
  const below = -WREATH.radius - 0.004;
  for (const s of [-1, 1]) {
    figure.add(new THREE.TorusGeometry(0.031, 0.010, 7, 20).scale(1.35, 0.85, 1.4), RIBBON, placed(s * 0.044, below + 0.006, 0.070, 0, 0, s * 0.30));
    figure.add(new THREE.BoxGeometry(0.022, 0.105, 0.004, 1, 4, 1), RIBBON, placed(s * 0.026, below - 0.055, 0.066, 0.10, 0, s * 0.34));
  }
  figure.add(new THREE.SphereGeometry(0.017, 12, 10), RIBBON, placed(0, below + 0.004, 0.078));
  return figure.build(woodwork(bodywork));
}

// It stood under an apple tree until Jaan read something about downforce.
export function gardenBench(bodywork) {
  const random = makeRandom(11);
  const figure = new Figure();
  const plank = (y, z, tilt, height = 0.026, depth = 0.074) => {
    const seed = random.range(0, 40);
    const worn = (p) => mix3(BENCH_GREEN, BARE_WOOD, Math.sin(p.x * 23 + seed) * Math.sin(p.x * 7.3 + seed * 2) > 0.52 || Math.abs(p.x) > BENCH_HALF_WIDTH + 0.045 ? 0.85 : 0.05 + 0.1 * Math.sin(p.x * 61));
    figure.add(new THREE.BoxGeometry(BENCH_HALF_WIDTH * 2 + 0.12, height, depth, 48, 1, 1), worn, placed(0, y, z, tilt));
  };
  for (let i = 0; i < 4; i++) plank(0.185 + i * -0.012, -0.135 + i * 0.088, 0.13);
  for (let i = 0; i < 2; i++) plank(0.285 + i * 0.105, -0.205 - i * 0.030, 1.29, 0.024, 0.080);
  for (const s of [-1, 1]) {
    const x = s * (BENCH_HALF_WIDTH - 0.06);
    const bar = (from, to) => {
      const along = to.clone().sub(from);
      const turned = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), along.clone().normalize());
      figure.add(new THREE.BoxGeometry(0.030, along.length(), 0.014), IRON, new THREE.Matrix4().makeRotationFromQuaternion(turned).setPosition(from.clone().add(to).multiplyScalar(0.5)));
    };
    bar(v3(x, -0.10, 0.135), v3(x, 0.135, 0.085));
    bar(v3(x, -0.10, -0.155), v3(x, 0.165, -0.115));
    bar(v3(x, 0.170, -0.160), v3(x, 0.445, -0.248));
    bar(v3(x, 0.166, -0.170), v3(x, 0.124, 0.165));
    figure.add(new THREE.TorusGeometry(0.052, 0.008, 6, 22, 5.2), IRON, placed(x, 0.075, -0.010, 0, Math.PI / 2));
  }
  return figure.build(woodwork(bodywork));
}

// On the lid, or on the roof of a car that has none.
export function benchPlace(shape) {
  if (shape.benchAt) return shape.benchAt;
  const z = shape.tail + BENCH_AT;
  return { y: Math.max(...[-0.14, 0, 0.14].map((aside) => shape.topAt(z + aside))) + 0.012, z, turn: 0 };
}

// From the middle of the front to the middle of the back, and home again on the other side.
const bothHalves = (half) => [...half, ...half.slice(1, -1).reverse().map(({ x, y, z }) => v3(-x, y, z))];

// One string under the roof and one along the shoulders. Every fourth bulb has the same colour and blinks together.
export class FairyLights {
  constructor() {
    this.model = new THREE.Group();
    this.wire = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.006, 0.010, 0.008) });
    this.bulb = new THREE.SphereGeometry(0.0145, 9, 7).scale(1, 1.45, 1);
    this.glasses = BULB_COLOURS.map((colour) => ({ colour, material: new THREE.MeshBasicMaterial() }));
    this.strings = new Map();
  }

  hangOn(shape) {
    this.shape = shape;
    if (this.model.visible) this.light(true);
  }

  // The strings for a car are untangled when they are first lit.
  light(isLit) {
    this.model.visible = isLit;
    this.model.clear();
    if (!isLit) return;
    const { shape, strings } = this;
    if (!strings.has(shape)) strings.set(shape, (shape.garlandLoops ?? shape.garlands.map(bothHalves)).map((loop) => this.string(loop)));
    this.model.add(...strings.get(shape));
  }

  string(loop) {
    const middle = loop.reduce((sum, p) => sum.add(p), v3(0, 0, 0)).divideScalar(loop.length);
    const outwards = (p) => p.clone().addScaledVector(p.clone().sub(middle).setY(0).normalize(), 0.014);
    const curve = new THREE.CatmullRomCurve3(loop.map(outwards), true, 'centripetal');
    const count = Math.round(curve.getLength() / BULBS_APART / BULB_COLOURS.length) * BULB_COLOURS.length;
    const string = new THREE.Group();
    const slack = Array.from({ length: count * 2 }, (_, i) => curve.getPointAt(i / (count * 2)).add(v3(0, i % 2 ? -HANGS : 0, 0)));
    const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(slack, true), count * 4, 0.0036, 4, true), this.wire);
    wire.onBeforeRender = () => this.blink();
    string.add(wire);
    this.glasses.forEach(({ material }, colour) => {
      const bulbs = new THREE.InstancedMesh(this.bulb, material, count / BULB_COLOURS.length);
      for (let i = 0; i < bulbs.count; i++) bulbs.setMatrixAt(i, new THREE.Matrix4().setPosition(slack[(i * BULB_COLOURS.length + colour) * 2].clone().add(v3(0, -0.014, 0))));
      bulbs.computeBoundingSphere();
      bulbs.layers.set(1);
      string.add(bulbs);
    });
    return string;
  }

  blink() {
    const time = shared.uTime.value;
    this.glasses.forEach(({ colour, material }, i) => {
      const level = 0.5 + 0.5 * Math.sin(time * BLINKS * Math.PI * 2 - (i * Math.PI) / 2);
      material.color.setRGB(...colour).multiplyScalar(DIM + (1 - DIM) * Math.min(1, level * 1.7));
    });
  }
}
