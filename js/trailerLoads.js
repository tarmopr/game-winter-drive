import * as THREE from 'three';
import { makeRandom, valueNoise } from './util.js';
import { birchWhisk } from './bather.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const BURLAP = [0.30, 0.215, 0.115];
const BURLAP_LIGHT = [0.42, 0.32, 0.18];
const TWINE = [0.52, 0.44, 0.28];
const POTATO = [0.40, 0.27, 0.12];
const SOIL = [0.13, 0.085, 0.05];
const STRAW = [0.54, 0.40, 0.14];
const PIG = [0.62, 0.33, 0.27];
const PIG_BLUSH = [0.66, 0.25, 0.22];
const PIG_SPOT = [0.050, 0.040, 0.038];
const PIG_PATCHES = [[0.16, 0.66, -0.28, 0.17], [-0.19, 0.60, 0.05, 0.15], [0.20, 0.50, 0.20, 0.09], [-0.16, 0.52, -0.44, 0.11], [0.02, 0.76, 0.16, 0.10]];
const BLACK = [0.008, 0.007, 0.007];
const BIRCH = [0.42, 0.25, 0.11];
const BIRCH_DARK = [0.20, 0.10, 0.04];
const FLAX = [0.60, 0.50, 0.32];
const RIBBON = [0.45, 0.02, 0.03];
const WICKER = [0.28, 0.17, 0.08];
const YARNS = [[0.44, 0.03, 0.04], [0.62, 0.56, 0.44], [0.06, 0.13, 0.33], [0.07, 0.22, 0.10]];
const SPRUCE_BOARD = [0.44, 0.27, 0.13];
const IRON = [0.030, 0.031, 0.034];
const SNOW = [0.74, 0.79, 0.86];
const WINDOW_LIGHT = new THREE.Color(4.6, 1.9, 0.42);
const BARREL = { radius: 0.70, length: 1.74, y: 1.20, staves: 26 };
const STOVE_PIPE = { z: 0.56, top: 2.52 };
const WHEEL_AT = v3(0, 0.62, -0.26);
const WHEEL_RADIUS = 0.295;
const TWO_PI = Math.PI * 2;

const placed = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
const grained = (colour, seed = 0) => (p) => colour.map((c) => c * (0.80 + 0.32 * valueNoise(p.x * 60 + p.y * 9 + seed, p.z * 60 + p.y * 9 + seed)));

function between(from, to, r0, r1, sides = 9) {
  const along = to.clone().sub(from);
  const turned = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), along.clone().normalize());
  const lies = new THREE.Matrix4().makeRotationFromQuaternion(turned).setPosition(from.clone().add(to).multiplyScalar(0.5));
  return [new THREE.CylinderGeometry(r1, r0, along.length(), sides), lies];
}

function strawBed(figure, floor, count, random) {
  for (let i = 0; i < count; i++) {
    const shade = random.range(0.65, 1.2);
    figure.add(new THREE.BoxGeometry(0.007, 0.004, random.range(0.12, 0.26)), STRAW.map((c) => c * shade), placed(random.range(-0.52, 0.52), floor + random.range(0.01, 0.075), random.range(-0.80, 0.78), random.range(-0.3, 0.3), random.range(0, 3.1), 0));
  }
}

const potato = (random) => [new THREE.SphereGeometry(random.range(0.034, 0.050), 10, 8).scale(1, 0.82, random.range(1.15, 1.5)), (p) => mix3(POTATO, SOIL, step01(0.1, 0.9, valueNoise(p.x * 45, p.z * 45 + p.y * 30)))];

// The gathered cloth above the string.
function frill(size, seed) {
  const cloth = new THREE.CylinderGeometry(0.098 * size, 0.030 * size, 0.135 * size, 42, 5, true).translate(0, 0.0675 * size, 0);
  const { position } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const angle = Math.atan2(x, z);
    const loose = y / (0.135 * size);
    const fold = 1 + loose * (0.26 * Math.sin(angle * 6 + seed) + 0.14 * Math.sin(angle * 11 + seed * 3));
    position.setXYZ(i, x * fold, y * (1 + 0.16 * Math.sin(angle * 3 + seed)), z * fold);
  }
  cloth.computeVertexNormals();
  return cloth;
}

function sack(figure, x, z, lean, turn, size, isOpen) {
  const [width, height] = [0.205 * size, 0.62 * size];
  const at = placed(x, 0, z, lean, turn, 0);
  const back = at.clone().invert();
  const body = blend(0.09,
    ellipsoid(0, 0.15, 0, width * 1.06, 0.17, width * 0.90),
    ellipsoid(0, height * 0.60, 0.012, width * 0.95, 0.20, width * 0.80),
    ...(isOpen ? [] : [taperedCapsule(v3(0, height * 0.84, 0), v3(0.01, height * 0.99, 0.01), 0.070, 0.026)]));
  const folds = (p) => valueNoise(p.x * 13 + turn * 7, p.y * 7 + p.z * 13) * 0.013;
  const inSack = v3(0, 0, 0);
  const shape = (p) => {
    inSack.copy(p).applyMatrix4(back);
    const cloth = Math.max(body(inSack) - folds(inSack), -inSack.y);
    return isOpen ? Math.max(cloth, inSack.y - height * 0.80) : cloth;
  };
  const weave = (p) => {
    inSack.copy(p).applyMatrix4(back);
    if (isOpen && inSack.y > height * 0.795) return SOIL;
    const thread = 0.5 + 0.5 * Math.sin(inSack.y * 420) * Math.sin(Math.atan2(inSack.x, inSack.z) * 70);
    return mix3(BURLAP, BURLAP_LIGHT, 0.35 * thread + 0.4 * valueNoise(p.x * 9 + 4, p.y * 9 + p.z * 9));
  };
  figure.sculpt(v3(0, height * 0.42, 0).applyMatrix4(at), shape, weave, { across: 44, down: 40, reach: 0.55 });
  if (isOpen) return at;
  for (const y of [0.975, 1.0]) figure.add(new THREE.TorusGeometry(0.036 * size, 0.0085, 6, 18), TWINE, at.clone().multiply(placed(0.008, height * y, 0.008, Math.PI / 2)));
  figure.add(frill(size, turn), BURLAP_LIGHT, at.clone().multiply(placed(0.01, height * 0.985, 0.01, 0.12, turn, 0.10)));
  return at;
}

// Everything here stands on the floor of the trailer, with the drawbar ahead.
function potatoes(material) {
  const random = makeRandom(33);
  const figure = new Figure();
  for (const [x, z, lean, turn, size] of [[-0.34, 0.56, 0.05, 0.3, 1], [0.02, 0.58, 0.06, 1.9, 0.95], [0.37, 0.54, 0.04, 2.7, 1.02], [-0.35, 0.12, 0.10, 1.1, 0.96], [0.36, 0.08, 0.08, 4.0, 1]]) sack(figure, x, z, lean, turn, size, false);
  const open = sack(figure, 0.0, 0.10, -0.10, 0.6, 1.08, true);
  for (let i = 0; i < 34; i++) {
    const [out, turn] = [0.16 * Math.sqrt(random()), random.range(0, TWO_PI)];
    figure.add(...potato(random), open.clone().multiply(placed(Math.cos(turn) * out, 0.535 + 0.055 * (1 - (out / 0.16) ** 2) + random.range(-0.01, 0.01), Math.sin(turn) * out, random() * 3, random() * 3)));
  }
  for (let i = 0; i < 64; i++) figure.add(...potato(random), placed(random.range(-0.50, 0.50), 0.035 + (i % 3) * 0.035, random.range(-0.82, -0.22), random() * 3, random() * 3));
  return { root: figure.build(material) };
}

function pigHead(material) {
  const skin = (p) => mix3(PIG, PIG_BLUSH, step01(0.20, 0.36, p.z) + 0.3 * valueNoise(p.x * 14, p.y * 14));
  const skull = blend(0.06, ellipsoid(0, 0.02, 0.08, 0.128, 0.130, 0.150), taperedCapsule(v3(0, -0.015, 0.14), v3(0, -0.045, 0.31), 0.095, 0.062), ellipsoid(0.055, -0.075, 0.12, 0.060, 0.050, 0.090), ellipsoid(-0.055, -0.075, 0.12, 0.060, 0.050, 0.090), taperedCapsule(v3(0, -0.02, -0.12), v3(0, 0.01, 0.04), 0.150, 0.125));
  const figure = new Figure()
    .sculpt(v3(0, 0, 0.06), skull, skin, { across: 56, down: 48, reach: 0.55 })
    .add(new THREE.CylinderGeometry(0.066, 0.064, 0.030, 24), PIG_BLUSH, placed(0, -0.047, 0.372, Math.PI / 2 - 0.08));
  for (const s of [-1, 1]) {
    figure.sculpt(v3(s * 0.024, -0.047, 0.386), ellipsoid(s * 0.024, -0.047, 0.386, 0.010, 0.016, 0.006), [0.20, 0.05, 0.05], { across: 12, down: 8 });
    figure.sculpt(v3(s * 0.083, 0.054, 0.186), ellipsoid(s * 0.083, 0.054, 0.186, 0.019, 0.020, 0.018), BLACK, { across: 14, down: 10 });
    figure.sculpt(v3(s * 0.095, 0.063, 0.199), ellipsoid(s * 0.095, 0.063, 0.199, 0.006, 0.006, 0.006), [0.9, 0.9, 0.9], { across: 8, down: 6 });
  }
  return figure.build(material);
}

// Big enough to fall forward over the eyes.
function pigEar(material, side) {
  const ear = new THREE.SphereGeometry(1, 26, 18);
  const { position } = ear.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const along = (z + 1) / 2;
    const width = 0.072 * Math.sin(Math.PI * Math.min(1, along * 0.62 + 0.24));
    position.setXYZ(i, side * along * 0.050 + x * width, 0.045 * Math.sin(along * 2.3) - 0.075 * along ** 3 + y * 0.011 + 0.10 * x * x * width, along * 0.175);
  }
  ear.computeVertexNormals();
  return new Figure().add(ear, (p) => mix3(PIG, side > 0 ? PIG_SPOT : PIG_BLUSH, side > 0 ? 0.92 : 0.65)).build(material);
}

// It has never been farther than the fence, so it looks at everything.
function pig(material) {
  const random = makeRandom(8);
  const root = new THREE.Group();
  const bedding = new Figure();
  strawBed(bedding, 0, 420, random);
  const spots = (p) => Math.max(...PIG_PATCHES.map(([x, y, z, size]) => step01(size, size - 0.020, Math.hypot(p.x - x, p.y - y, p.z - z) + 0.035 * valueNoise(p.x * 13, p.z * 13 + p.y * 9))));
  const barrelOf = blend(0.12, ellipsoid(0, 0.50, -0.20, 0.235, 0.245, 0.36), ellipsoid(0, 0.49, 0.18, 0.215, 0.225, 0.26), ellipsoid(0, 0.42, -0.02, 0.215, 0.20, 0.40), taperedCapsule(v3(0, 0.54, 0.26), v3(0, 0.59, 0.36), 0.185, 0.130));
  const body = new Figure().sculpt(v3(0, 0.49, -0.04), barrelOf, (p) => mix3(mix3(PIG, SOIL, 0.30 * step01(0.36, 0.24, p.y)), PIG_SPOT, spots(p)), { across: 64, down: 56, reach: 0.8 });
  for (const s of [-1, 1]) {
    for (const z of [0.24, -0.38]) {
      body.sculpt(v3(s * 0.115, 0.20, z), blend(0.03, taperedCapsule(v3(s * 0.115, 0.36, z), v3(s * 0.115, 0.09, z + 0.01), 0.088, 0.044), ellipsoid(s * 0.115, 0.05, z + 0.02, 0.044, 0.048, 0.055)), (p) => mix3(SOIL, PIG, step01(0.05, 0.10, p.y)), { across: 22, down: 26 });
    }
  }
  for (let i = 0; i < 15; i++) {
    const [turn, next] = [i * 0.62, (i + 1) * 0.62];
    const curl = (angle) => v3(0.040 * Math.sin(angle), 0.60 + 0.040 * Math.cos(angle), -0.500 - angle * 0.012);
    body.add(...((([g, m]) => [g, PIG_BLUSH, m])(between(curl(turn), curl(next), 0.0115, 0.0115, 7))));
  }
  const neck = new THREE.Group();
  neck.position.set(0, 0.63, 0.44);
  const ears = [-1, 1].map((side) => {
    const ear = pigEar(material, side);
    ear.position.set(side * 0.078, 0.125, 0.055);
    neck.add(ear);
    return ear;
  });
  neck.add(pigHead(material));
  root.add(bedding.build(material), body.build(material), neck);
  return {
    root,
    move({ clock, speed, bend }) {
      const flutters = Math.min(1, speed / 12);
      neck.rotation.set(-0.10 + 0.10 * Math.sin(clock * 0.9) - 0.12 * flutters, 0.55 * Math.sin(clock * 0.47) * Math.sin(clock * 0.21 + 1) + bend * 0.5, 0.08 * Math.sin(clock * 0.6));
      ears.forEach((ear, i) => { ear.rotation.x = 0.16 * flutters * Math.sin(clock * 23 + i) - 0.75 * flutters + 0.12 * Math.max(0, Math.sin(clock * 1.7 + i * 2)) ** 8; });
    },
  };
}

function turnedLeg(figure, from, to) {
  figure.add(...((([g, m]) => [g, grained(BIRCH), m])(between(from, to, 0.013, 0.019))));
  for (const k of [0.25, 0.32, 0.72]) {
    const at = from.clone().lerp(to, k);
    figure.add(new THREE.SphereGeometry(0.024, 12, 8).scale(1, 0.62, 1), BIRCH_DARK, placed(at.x, at.y, at.z));
  }
}

function wheelOf(material) {
  const figure = new Figure().add(new THREE.TorusGeometry(WHEEL_RADIUS, 0.024, 10, 60).scale(1, 1, 1.35), grained(BIRCH)).add(new THREE.TorusGeometry(WHEEL_RADIUS + 0.021, 0.006, 6, 60), BIRCH_DARK, placed(0, 0, 0.017)).add(new THREE.TorusGeometry(WHEEL_RADIUS + 0.021, 0.006, 6, 60), BIRCH_DARK, placed(0, 0, -0.017)).add(new THREE.CylinderGeometry(0.036, 0.036, 0.095, 18), BIRCH_DARK, placed(0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 12; i++) {
    const turn = (i / 12) * TWO_PI;
    const out = (r) => v3(Math.cos(turn) * r, Math.sin(turn) * r, 0);
    turnedLeg(figure, out(0.03), out(WHEEL_RADIUS - 0.015));
  }
  const wheel = figure.build(material);
  wheel.rotation.y = Math.PI / 2;
  return new THREE.Group().add(wheel);
}

// A sloping bench on three legs, the wheel at its lower end, and flax waiting on the distaff.
function spinningWheel(material) {
  const root = new THREE.Group();
  const figure = new Figure();
  const add = ([geometry, lies], colour) => figure.add(geometry, colour, lies);
  figure.add(new THREE.BoxGeometry(0.17, 0.042, 0.74, 4, 1, 12), grained(BIRCH, 5), placed(0, 0.405, 0.06, -0.24));
  for (const [x, z] of [[-0.055, -0.22], [0.055, -0.22], [0, 0.30]]) turnedLeg(figure, v3(x * 4.2, 0, z * 1.25), v3(x, z > 0 ? 0.46 : 0.33, z));
  for (const s of [-1, 1]) {
    turnedLeg(figure, v3(s * 0.066, 0.34, WHEEL_AT.z + 0.02), v3(s * 0.066, WHEEL_AT.y + 0.05, WHEEL_AT.z));
    turnedLeg(figure, v3(s * 0.066, 0.49, 0.32), v3(s * 0.066, 0.80, 0.36));
  }
  add(between(v3(-0.085, WHEEL_AT.y, WHEEL_AT.z), v3(0.085, WHEEL_AT.y, WHEEL_AT.z), 0.009, 0.009), IRON);
  add(between(v3(-0.075, 0.74, 0.35), v3(0.13, 0.74, 0.35), 0.008, 0.008), IRON);
  add(between(v3(-0.045, 0.74, 0.35), v3(0.035, 0.74, 0.35), 0.030, 0.030, 16), YARNS[1]);
  turnedLeg(figure, v3(0.055, 0.50, 0.40), v3(0.075, 1.16, 0.44));
  const flax = (p) => Math.atan2(p.x - 0.073, p.z - 0.44);
  const bundle = blend(0.05, taperedCapsule(v3(0.072, 1.05, 0.44), v3(0.075, 1.29, 0.44), 0.088, 0.030), ellipsoid(0.072, 1.02, 0.44, 0.080, 0.060, 0.080));
  figure.sculpt(v3(0.073, 1.12, 0.44), (p) => bundle(p) + 0.006 * Math.sin(flax(p) * 11 + p.y * 14) + 0.004 * Math.sin(flax(p) * 23 - p.y * 20), (p) => mix3(FLAX, SPRUCE_BOARD, 0.30 + 0.30 * Math.sin(flax(p) * 11 + p.y * 14)), { across: 84, down: 36, reach: 0.4 });
  figure.add(new THREE.TorusGeometry(0.080, 0.009, 6, 26).scale(1, 1, 1.8), RIBBON, placed(0.073, 1.125, 0.44, Math.PI / 2));
  for (const s of [-1, 1]) add(between(v3(0.073 + s * 0.012, 1.125, 0.525), v3(0.073 + s * 0.050, 0.985, 0.550), 0.010, 0.012, 6), RIBBON);
  const random = makeRandom(5);
  figure.add(new THREE.CylinderGeometry(0.19, 0.15, 0.17, 30, 6, true), (p) => WICKER.map((c) => c * (0.6 + 0.6 * Math.abs(Math.sin(p.y * 160) * Math.sin(Math.atan2(p.x + 0.33, p.z + 0.52) * 15)))), placed(-0.33, 0.085, -0.52));
  figure.add(new THREE.TorusGeometry(0.192, 0.014, 7, 34), WICKER, placed(-0.33, 0.17, -0.52, Math.PI / 2));
  [[-0.40, -0.56], [-0.26, -0.58], [-0.33, -0.43], [-0.33, -0.53]].forEach(([x, z], i) => {
    figure.add(new THREE.SphereGeometry(0.078, 20, 14), (p) => YARNS[i].map((c) => c * (0.72 + 0.4 * Math.abs(Math.sin((p.x * (1 + i) + p.y * 2 + p.z * (3 - i)) * 85)))), placed(x, i === 3 ? 0.235 : 0.16, z, i, i * 2));
  });
  for (let i = 0; i < 40; i++) figure.add(new THREE.BoxGeometry(0.006, 0.004, random.range(0.1, 0.2)), STRAW, placed(random.range(-0.5, 0.5), 0.006, random.range(-0.8, 0.8), 0, random.range(0, 3)));
  const wheel = wheelOf(material);
  wheel.position.copy(WHEEL_AT);
  const band = new Figure();
  for (const s of [-1, 1]) band.add(...((([g, m]) => [g, TWINE, m])(between(v3(0, WHEEL_AT.y + s * WHEEL_RADIUS * 1.04 * Math.cos(0.3), WHEEL_AT.z + WHEEL_RADIUS * (s > 0 ? -0.10 : 0.30)), v3(0, 0.74 + s * 0.028, 0.35), 0.0035, 0.0035, 5))));
  root.add(figure.build(material), band.build(material), wheel);
  return { root, move({ travelled }) { wheel.rotation.x = travelled * 1.9; } };
}

const barrelRim = (z, r = BARREL.radius) => [new THREE.TorusGeometry(r, 0.014, 6, 64).scale(1, 1, 2.2), IRON, placed(0, 0, z)];

function boardedEnd(figure, z) {
  const boards = 11;
  for (let i = 0; i < boards; i++) {
    const width = (BARREL.radius * 1.935) / boards;
    const x = (i - (boards - 1) / 2) * width;
    const shade = 0.82 + 0.34 * ((i * 7) % 5) / 5;
    const board = new THREE.BoxGeometry(width * 0.965, 2, 0.030, 5, 6, 1);
    const { position } = board.attributes;
    for (let v = 0; v < position.count; v++) position.setY(v, position.getY(v) * Math.sqrt(Math.max(0, (BARREL.radius * 0.968) ** 2 - (x + position.getX(v)) ** 2)));
    figure.add(board, grained(SPRUCE_BOARD.map((c) => c * shade), i * 3), placed(x, 0, z));
  }
  figure.add(new THREE.CylinderGeometry(BARREL.radius * 0.975, BARREL.radius * 0.975, 0.012, 48), [0.05, 0.03, 0.015], placed(0, 0, z, Math.PI / 2));
}

// It seats two, or four who have known each other for a long time.
function barrelSauna(material) {
  const root = new THREE.Group();
  const inside = new THREE.Group();
  inside.position.y = BARREL.y - 0.53;
  const figure = new Figure();
  const { radius, length, staves } = BARREL;
  const back = -length / 2 - 0.03;
  for (let i = 0; i < staves; i++) {
    const turn = (i / staves) * TWO_PI;
    const shade = 0.78 + 0.36 * ((i * 11) % 7) / 7;
    figure.add(new THREE.BoxGeometry((TWO_PI * (radius + 0.021)) / staves, 0.042, length + 0.10, 1, 1, 10), grained(SPRUCE_BOARD.map((c) => c * shade), i * 5), placed(Math.sin(turn) * radius, Math.cos(turn) * radius, 0, 0, 0, -turn));
  }
  for (const z of [-0.62, 0, 0.62]) figure.add(...barrelRim(z, radius + 0.024));
  boardedEnd(figure, length / 2 - 0.02);
  boardedEnd(figure, -length / 2 + 0.02);
  const doorZ = -length / 2 - 0.004;
  figure.add(new THREE.BoxGeometry(0.50, 1.02, 0.028), grained([0.30, 0.165, 0.07], 9), placed(-0.10, -0.03, doorZ));
  for (const y of [-0.40, 0.36]) figure.add(new THREE.BoxGeometry(0.46, 0.050, 0.014), IRON, placed(-0.10, y, doorZ - 0.020));
  figure.add(new THREE.BoxGeometry(0.026, 0.19, 0.032), [0.55, 0.36, 0.18], placed(0.085, -0.06, doorZ - 0.030));
  for (const s of [-1, 1]) {
    figure.add(new THREE.BoxGeometry(0.030, 0.31, 0.020), [0.22, 0.12, 0.05], placed(-0.10 + s * 0.125, 0.185, doorZ - 0.018));
    figure.add(new THREE.BoxGeometry(0.28, 0.030, 0.020), [0.22, 0.12, 0.05], placed(-0.10, 0.185 + s * 0.14, doorZ - 0.018));
  }
  const pipe = [v3(0, radius * 0.94, STOVE_PIPE.z), v3(0, STOVE_PIPE.top - BARREL.y, STOVE_PIPE.z)];
  figure.add(...((([g, m]) => [g, IRON, m])(between(...pipe, 0.055, 0.055, 18))));
  figure.add(new THREE.CylinderGeometry(0.105, 0.115, 0.05, 20), IRON, placed(0, radius + 0.02, STOVE_PIPE.z));
  figure.add(new THREE.ConeGeometry(0.115, 0.070, 20), IRON, placed(0, pipe[1].y + 0.085, STOVE_PIPE.z));
  for (let i = 0; i < 3; i++) figure.add(new THREE.BoxGeometry(0.007, 0.075, 0.007), IRON, placed(Math.cos(i * 2.1) * 0.052, pipe[1].y + 0.02, STOVE_PIPE.z + Math.sin(i * 2.1) * 0.052));
  const cap = new THREE.CylinderGeometry(radius + 0.030, radius + 0.030, length + 0.10, 72, 52, true, -0.92, 1.84).rotateX(Math.PI / 2).rotateZ(Math.PI);
  const { position } = cap.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const turn = Math.atan2(x, y);
    const edge = Math.max(0, 1 - Math.max(Math.abs(turn) / (0.80 + 0.11 * valueNoise(z * 5 + 9, turn > 0 ? 3 : 8)), Math.abs(z) / (length / 2 + 0.05)) ** 6);
    const melted = step01(0.10, 0.26, Math.hypot(x, z - STOVE_PIPE.z));
    const thick = (0.075 + 0.020 * valueNoise(x * 6 + 5, z * 6 + 5)) * Math.sqrt(edge) * melted;
    const out = (radius + 0.012 + thick) / Math.hypot(x, y);
    position.setXY(i, x * out, y * out);
  }
  cap.computeVertexNormals();
  figure.add(cap, SNOW);
  const whisk = birchWhisk().build(material);
  whisk.position.set(0.30, 0.22, back - 0.055);
  whisk.scale.setScalar(0.72);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.26).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: WINDOW_LIGHT }));
  glow.position.set(-0.10, 0.185, doorZ - 0.016);
  const guest = new THREE.Mesh(new THREE.ShapeGeometry(silhouette(), 12).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.10, 0.035, 0.008) }));
  guest.position.set(-0.10, 0.06, doorZ - 0.0175);
  for (const lit of [glow, guest]) lit.layers.set(1);
  inside.add(figure.build(material), whisk, glow, guest);
  root.add(inside);
  return {
    root,
    chimney: v3(0, STOVE_PIPE.top - 0.53 + 0.05, STOVE_PIPE.z),
    move({ clock, bend }) {
      guest.position.x = -0.10 + 0.035 * Math.sin(clock * 0.5) + clamp1(bend) * 0.03;
      guest.rotation.z = 0.10 * Math.sin(clock * 0.8);
    },
  };
}

const clamp1 = (v) => Math.max(-1, Math.min(1, v));

// Somebody's head and shoulders in a felt hat, against the light.
function silhouette() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.098, 0);
  shape.bezierCurveTo(-0.098, 0.040, -0.060, 0.046, -0.020, 0.056);
  shape.lineTo(-0.020, 0.066);
  shape.bezierCurveTo(-0.046, 0.074, -0.046, 0.118, -0.041, 0.130);
  shape.bezierCurveTo(-0.058, 0.124, -0.064, 0.128, -0.060, 0.136);
  shape.bezierCurveTo(-0.036, 0.146, -0.044, 0.192, 0.004, 0.206);
  shape.bezierCurveTo(0.044, 0.192, 0.036, 0.146, 0.060, 0.136);
  shape.bezierCurveTo(0.064, 0.128, 0.058, 0.124, 0.041, 0.130);
  shape.bezierCurveTo(0.046, 0.118, 0.046, 0.074, 0.020, 0.066);
  shape.lineTo(0.020, 0.056);
  shape.bezierCurveTo(0.060, 0.046, 0.098, 0.040, 0.098, 0);
  return shape;
}

const KALJU = 'Nurme Kalju';
const box = (top) => ({ centre: v3(0, (top + 0.30) / 2, 0), half: v3(0.60, (top - 0.30) / 2 - 0.04, 0.88) });

// mass: with the trailer itself, in kilograms. rises: how much higher the camera has to look from. answers: to the horn.
export const LOADS = {
  potatoes: { build: potatoes, mass: 420, box: box(1.05), rises: 0.15, answers: [
    [`${KALJU}: „Loe kartulid üle! Neid oli 812!“`, 'Kalju at Nurme: “Count the potatoes! There were 812!”'],
  ] },
  pig: { build: pig, mass: 260, box: box(1.05), rises: 0.20, sound: 'oink', answers: [
    ['Siga: „Röh.“ Ta on sinuga nõus.', 'The pig says “röh”. It agrees with you.'],
    ['Siga: „Röh-röh!“ See tähendab: kurvis aeglasemalt.', 'The pig says “röh-röh”. That means: slower in the bends.'],
  ] },
  wheel: { build: spinningWheel, mass: 170, box: box(0.90), rises: 0.25, answers: [
    ['Kuuse Leida: „Kiiremini! Sokil on kand puudu!“', 'Leida at Kuuse: “Faster! The sock still has no heel!”'],
  ] },
  barrel: { build: barrelSauna, mass: 520, box: box(1.90), rises: 0.95, sound: 'knock', answers: [
    ['Kärusaunast: „Uks kinni! Leil läheb välja!“', 'From the trailer: “Shut the door! You are letting the steam out!”'],
    ['Kärusaunast: „Kas juba kohal? Ei? Väga hea.“', 'From the trailer: “Are we there yet? No? Excellent.”'],
    ['Kärusaunast: „Kurvis viskas leili ise. Tee veel!“', 'From the trailer: “That bend threw the water on the stones by itself. Do it again!”'],
  ] },
};
