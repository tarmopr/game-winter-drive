import * as THREE from 'three';
import { ContactShadows } from './contactShadows.js';
import { Figure, blend, ellipsoid, mix3, step01, taperedCapsule, v3 } from './sculpt.js';
import { makeRandom, valueNoise } from './util.js';

const STRAW = [[0.80, 0.60, 0.25], [0.66, 0.47, 0.17], [0.88, 0.70, 0.34]];
const SACKING = [0.62, 0.49, 0.32];
const COAL = [0.016, 0.014, 0.013];
const ROPE = [0.36, 0.27, 0.15];
const POLE = [0.25, 0.165, 0.095];
const RAGS = [0.40, 0.36, 0.30];
const SOOT = [0.030, 0.026, 0.024];
const SMUDGE = [0.090, 0.066, 0.055];
const EYE_WHITE = [0.80, 0.78, 0.74];
const TICKET = [0.78, 0.66, 0.20];
const SNOW = [0.84, 0.88, 0.95];
const PATCHES = [[0.46, 0.105, 0.065], [0.14, 0.24, 0.37], [0.46, 0.36, 0.18]];

// From the soles up.
const HIPS = 0.66;
const CHEST = 1.06;
const NECK = 1.235;
const HEAD = v3(0, 1.375, 0.012);
const SHOULDERS = 1.135;
const SLEEVES_END = 0.555;
const POLE_HALF = 0.72;
export const STRAW_MANS_SHADE = { width: 0.80, length: 0.85, x: 0, z: -0.06 };
export const STRAW_MAN_HIPS = HIPS;
export const STRAW_MAN_ARMS = 0.74;

// What he is wearing is whatever somebody had no more use for.
export const STRAW_MEN = [
  { coat: [0.300, 0.212, 0.135], trousers: [0.330, 0.285, 0.215], hat: 'cap', hatColour: [0.130, 0.115, 0.105], eyes: 'dots', mouth: 'crooked', seed: 3 },
  { coat: [0.215, 0.250, 0.265], trousers: [0.190, 0.150, 0.115], hat: 'felt', hatColour: [0.215, 0.165, 0.110], eyes: 'crosses', mouth: 'flat', seed: 11 },
  { coat: [0.255, 0.240, 0.150], trousers: [0.170, 0.190, 0.215], hat: 'scarf', hatColour: [0.44, 0.085, 0.065], eyes: 'dots', mouth: 'round', seed: 23 },
];

const UP = v3(0, 1, 0);

// Loose straws that stick out of a cuff, a collar or a hole. All of them are one piece, so that they are sewn in one stitch.
function tuft(figure, random, { at, towards, count, length, spread, thick = 0.0042 }) {
  const [position, normal, index, tints] = [[], [], [], []];
  const [axis, turn] = [v3(), new THREE.Quaternion()];
  for (let i = 0; i < count; i++) {
    axis.copy(towards).normalize().add(v3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(spread)).normalize();
    const straw = new THREE.CylinderGeometry(thick * 0.7, thick, length * (0.65 + 0.6 * random()), 4, 1, true);
    straw.translate(0, straw.parameters.height * 0.42, 0).applyQuaternion(turn.setFromUnitVectors(UP, axis));
    straw.translate(at.x + (random() - 0.5) * spread * 0.07, at.y + (random() - 0.5) * spread * 0.07, at.z + (random() - 0.5) * spread * 0.07);
    const base = position.length / 3;
    position.push(...straw.attributes.position.array);
    normal.push(...straw.attributes.normal.array);
    for (const corner of straw.index.array) index.push(base + corner);
    tints.push(...Array(straw.attributes.position.count).fill(STRAW[Math.floor(random() * STRAW.length)]));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  let next = 0;
  return figure.addBundle(geometry, () => tints[next++], index.length / count);
}

const lumps = (p, size, depth) => valueNoise(p.x * size + 20, p.y * size + p.z * size + 20) * depth;
const worn = (colour, p) => colour.map((c) => c * (0.72 + 0.5 * valueNoise(p.x * 26 + 30, p.y * 26 + p.z * 22 + 30)));

const line = (x, y, [ax, ay], [bx, by]) => {
  const [dx, dy] = [bx - ax, by - ay];
  const along = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - dx * along, y - ay - dy * along);
};

const EYES = {
  dots: (x, y) => Math.hypot(Math.abs(x) - 0.038, (y - 0.022) * 0.85) - 0.0085,
  crosses: (x, y) => Math.min(line(Math.abs(x), y, [0.026, 0.010], [0.050, 0.034]), line(Math.abs(x), y, [0.050, 0.010], [0.026, 0.034])) - 0.0015,
};
const MOUTHS = {
  crooked: (x, y) => Math.min(line(x, y, [-0.040, -0.046], [0.012, -0.052]), line(x, y, [0.012, -0.052], [0.044, -0.030])),
  flat: (x, y) => line(x, y, [-0.036, -0.046], [0.036, -0.046]),
  round: (x, y) => Math.abs(Math.hypot(x, y + 0.048) - 0.014),
};

// Drawn with a piece of coal, by somebody in a hurry.
function coalFace(p, { eyes, mouth }) {
  if (p.z < HEAD.z) return 1;
  const [x, y] = [p.x, p.y - HEAD.y];
  const brows = line(Math.abs(x), y, [0.020, 0.050], [0.058, 0.058 + (x > 0 ? 0.012 : -0.004)]);
  const nose = line(x, y, [0.004, 0.012], [-0.006, -0.018]);
  return Math.min(EYES[eyes](x, y), brows, nose, MOUTHS[mouth](x, y));
}

// How finely the head is modelled, all round and from top to bottom: for one who sits in the car, and for one of many.
const HEADS = { alone: { across: 84, down: 60 }, inTheRow: { across: 60, down: 44 } };

function head(figure, random, looks, grid) {
  const sack = blend(0.03, ellipsoid(HEAD.x, HEAD.y, HEAD.z, 0.106, 0.122, 0.108), taperedCapsule(v3(0, NECK + 0.05, 0.004), v3(0, NECK, 0), 0.052, 0.058));
  const weave = (p) => SACKING.map((c) => c * (0.86 + 0.28 * valueNoise(p.x * 130 + 40, p.y * 130 + p.z * 90 + 40)));
  const colour = (p) => mix3(mix3(weave(p), SOOT, 0.5 * step01(0.55, 0.95, valueNoise(p.x * 14 + 9, p.y * 14 + 9))), COAL, step01(0.0062, 0.0038, coalFace(p, looks)));
  figure.sculpt(HEAD, (p) => sack(p) - lumps(p, 24, 0.008), colour, { ...grid, reach: 0.25, finerBy: 1 });
  figure.add(new THREE.TorusGeometry(0.060, 0.010, 6, 20).rotateX(Math.PI / 2).translate(0, NECK + 0.012, 0), ROPE);
  for (const turn of [0, 1.9, 3.4, 4.8]) tuft(figure, random, { at: v3(Math.sin(turn) * 0.05, NECK - 0.01, Math.cos(turn) * 0.05), towards: v3(Math.sin(turn), 0.25, Math.cos(turn)), count: 12, length: 0.14, spread: 1.0 });
}

const HATS = {
  cap(figure, colour) {
    const crown = blend(0.02, ellipsoid(0, HEAD.y + 0.098, HEAD.z - 0.008, 0.132, 0.044, 0.134), ellipsoid(0, HEAD.y + 0.068, HEAD.z - 0.004, 0.112, 0.046, 0.114));
    figure.sculpt(v3(0, HEAD.y + 0.090, HEAD.z - 0.006), (p) => Math.max(crown(p) - lumps(p, 30, 0.006), HEAD.y + 0.052 - p.y), (p) => worn(colour, p), { across: 44, down: 24, reach: 0.25, finerBy: 1 });
    figure.sculpt(v3(0, HEAD.y + 0.062, HEAD.z + 0.118), ellipsoid(0, HEAD.y + 0.062, HEAD.z + 0.118, 0.082, 0.008, 0.046), SOOT, { across: 26, down: 10, reach: 0.15, finerBy: 1 });
  },
  felt(figure, colour) {
    const crown = blend(0.02, taperedCapsule(v3(0, HEAD.y + 0.085, HEAD.z), v3(0.012, HEAD.y + 0.155, HEAD.z - 0.012), 0.094, 0.066), ellipsoid(0.004, HEAD.y + 0.070, HEAD.z, 0.188, 0.014, 0.182));
    figure.sculpt(v3(0, HEAD.y + 0.100, HEAD.z), (p) => Math.max(crown(p) - lumps(p, 18, 0.010), HEAD.y + 0.052 - p.y), (p) => worn(Math.abs(p.y - HEAD.y - 0.098) < 0.010 && Math.hypot(p.x, p.z) < 0.12 ? SOOT : colour, p), { across: 52, down: 36, reach: 0.3, finerBy: 1 });
  },
  scarf(figure, colour) {
    const cloth = ellipsoid(0, HEAD.y + 0.014, HEAD.z - 0.014, 0.121, 0.132, 0.122);
    const opening = ellipsoid(0, HEAD.y - 0.010, HEAD.z + 0.125, 0.082, 0.096, 0.100);
    const dotted = (p) => (Math.sin(p.x * 90) * Math.sin(p.y * 90) > 0.72 ? RAGS : worn(colour, p));
    figure.sculpt(v3(0, HEAD.y + 0.020, HEAD.z - 0.030), (p) => Math.max(cloth(p), -opening(p)) - lumps(p, 26, 0.004), dotted, { across: 56, down: 40, reach: 0.3, finerBy: 1 });
    for (const s of [-1, 1]) figure.sculpt(v3(s * 0.042, NECK + 0.018, HEAD.z + 0.088), taperedCapsule(v3(s * 0.006, NECK + 0.030, HEAD.z + 0.090), v3(s * 0.082, NECK - 0.004, HEAD.z + 0.092), 0.012, 0.024), (p) => worn(colour, p), { across: 12, down: 12, reach: 0.15 });
  },
};

// An old threshing jacket, stuffed by eye.
function jacket(figure, random, { coat: colour }) {
  const body = blend(0.07, ellipsoid(0, CHEST, 0, 0.205, 0.175, 0.150), ellipsoid(0.012, 0.84, 0.018, 0.196, 0.165, 0.162), taperedCapsule(v3(0, 0.82, 0), v3(0, 0.58, 0), 0.172, 0.205));
  const waist = (p) => 0.030 * Math.exp(-(((p.y - 0.865) / 0.035) ** 2));
  const shape = (p) => Math.max(body(p) + waist(p) - lumps(p, 13, 0.030), 0.585 + 0.018 * Math.sin(Math.atan2(p.x, p.z) * 5) - p.y);
  const isPatch = (p, x, y, half) => p.z > 0 && Math.abs(p.x - x) < half && Math.abs(p.y - y) < half * 0.9;
  const buttons = (p) => p.z > 0 && [1.13, 1.02, 0.94].some((y) => Math.hypot(p.x - 0.008, p.y - y) < 0.013);
  const opening = (p) => p.z > 0 && Math.abs(p.x - 0.022 - 0.012 * Math.sin(p.y * 22)) < 0.005;
  const paint = (p) => {
    if (buttons(p)) return RAGS;
    if (opening(p) || p.y < 0.60) return SOOT;
    if (isPatch(p, -0.105, 1.03, 0.046)) return worn(PATCHES[0], p);
    if (isPatch(p, 0.100, 0.745, 0.052)) return worn(PATCHES[1], p);
    return worn(colour, p);
  };
  figure.sculpt(v3(0, 0.90, 0), shape, paint, { across: 64, down: 50, reach: 0.5 });
  const belt = (turn) => v3(Math.sin(turn) * 0.186, 0.868 + 0.006 * Math.sin(turn * 3), Math.cos(turn) * 0.156 + 0.010);
  const loop = new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => belt((i / 14) * Math.PI * 2)), true);
  figure.add(new THREE.TubeGeometry(loop, 40, 0.0115, 6, true), ROPE);
  for (const [x, drop] of [[0.045, 0.15], [0.082, 0.11]]) figure.add(new THREE.CapsuleGeometry(0.0095, drop, 2, 6).rotateZ((x - 0.06) * 3).translate(x, 0.855 - drop / 2, 0.186), ROPE);
  for (const [x, y, z] of [[0.04, 0.60, 0.19], [-0.10, 0.59, 0.16], [0.15, 0.60, 0.10], [-0.17, 0.60, -0.03], [0.05, 0.59, -0.17]]) tuft(figure, random, { at: v3(x, y, z), towards: v3(x * 2, -1, z * 2), count: 13, length: 0.15, spread: 0.9 });
  tuft(figure, random, { at: v3(0.022, 1.075, 0.145), towards: v3(0.3, 0.2, 1), count: 14, length: 0.10, spread: 1.2 });
}

function arms(figure, random, { coat: colour }) {
  for (const s of [-1, 1]) {
    const [from, to] = [v3(s * 0.15, SHOULDERS - 0.012, 0), v3(s * SLEEVES_END, SHOULDERS - 0.022, 0)];
    const sleeve = taperedCapsule(from, to, 0.078, 0.062);
    const sags = (p) => 0.020 * Math.sin(Math.abs(p.x) * 26) * step01(SHOULDERS, SHOULDERS - 0.05, p.y);
    figure.sculpt(from.clone().lerp(to, 0.5), (p) => Math.max(sleeve(p) - sags(p) - lumps(p, 15, 0.016), Math.abs(p.x) - SLEEVES_END), (p) => (Math.abs(p.x) > SLEEVES_END - 0.006 ? SOOT : worn(Math.abs(Math.abs(p.x) - 0.36) < 0.035 && s > 0 && p.z > 0 ? PATCHES[2] : colour, p)), { across: 22, down: 30, reach: 0.35 });
    tuft(figure, random, { at: v3(s * (SLEEVES_END - 0.01), SHOULDERS - 0.02, 0), towards: v3(s, -0.12, 0), count: 34, length: 0.19, spread: 0.72 });
  }
}

// Whoever has one of these through both sleeves cannot put the arms down.
const poleInto = (figure, half, up) => figure.add(new THREE.CylinderGeometry(0.0135, 0.0155, half * 2, 8).rotateZ(Math.PI / 2).translate(0, up, 0), (p) => worn(POLE, p));
export const poleThroughSleeves = (half, up) => poleInto(new Figure(), half, up);

// On the face of somebody who has been caught with him: rings of soot with two wide eyes in them, and a thumb across the nose.
export function sootRoundTheEyes() {
  const figure = new Figure();
  for (const s of [-1, 1]) {
    const at = v3(s * 0.029, 0.010, 0.062);
    const ring = ellipsoid(at.x, at.y, at.z, 0.0275, 0.0290, 0.0165);
    figure.sculpt(at, (p) => ring(p) - lumps(p, 55, 0.005), (p) => mix3(COAL, SMUDGE, step01(0.018, 0.030, Math.hypot(p.x - at.x, p.y - at.y))), { across: 30, down: 22, reach: 0.08 });
    figure.add(new THREE.SphereGeometry(0.0132, 18, 12).scale(1, 1.1, 0.55).translate(s * 0.0285, 0.013, 0.0765), EYE_WHITE);
    figure.add(new THREE.SphereGeometry(0.0052, 12, 8).scale(1, 1, 0.5).translate(s * 0.0285, 0.013, 0.0835), COAL);
  }
  const thumb = taperedCapsule(v3(-0.012, -0.022, 0.092), v3(0.030, -0.034, 0.078), 0.0095, 0.0060);
  return figure.sculpt(v3(0.008, -0.028, 0.086), (p) => thumb(p) - lumps(p, 90, 0.003), SMUDGE, { across: 18, down: 14, reach: 0.06 });
}

// With a stake behind him he has three legs, and stands by himself.
const stakeInto = (figure) => figure.add(new THREE.CylinderGeometry(0.014, 0.017, 0.86, 7).rotateX(0.36).translate(0, 0.40, -0.235), (p) => worn(POLE, p));

// Two bolsters.
function legs(figure, random, { trousers: colour }) {
  for (const s of [-1, 1]) {
    const [hip, knee, ankle] = [v3(s * 0.085, HIPS, 0), v3(s * 0.115, 0.36, 0.012), v3(s * 0.120, 0.105, 0)];
    const leg = blend(0.05, taperedCapsule(hip, knee, 0.108, 0.094), taperedCapsule(knee, ankle, 0.092, 0.072));
    figure.sculpt(v3(s * 0.105, 0.38, 0.005), (p) => leg(p) - lumps(p, 14, 0.024), (p) => worn(s > 0 && p.z > 0.02 && Math.abs(p.y - 0.37) < 0.05 ? PATCHES[0] : colour, p), { across: 34, down: 38, reach: 0.45 });
    const foot = blend(0.03, ellipsoid(s * 0.128, 0.045, 0.045, 0.060, 0.050, 0.110), ellipsoid(s * 0.122, 0.080, -0.005, 0.062, 0.062, 0.062));
    figure.sculpt(v3(s * 0.126, 0.055, 0.02), (p) => Math.max(foot(p) - 0.004 * Math.sin(p.y * 150 + p.z * 90), -p.y), (p) => worn(RAGS, p), { across: 28, down: 20, reach: 0.25 });
    tuft(figure, random, { at: v3(s * 0.122, 0.125, 0.03), towards: v3(s * 0.6, 0.2, 0.7), count: 9, length: 0.10, spread: 1.1 });
  }
  return figure;
}

function upperHalf(random, looks) {
  const figure = new Figure();
  jacket(figure, random, looks);
  arms(figure, random, looks);
  return headInHat(figure, random, looks, HEADS.alone);
}

function headInHat(figure, random, looks, grid) {
  head(figure, random, looks, grid);
  HATS[looks.hat](figure, looks.hatColour);
  return figure;
}

// Paid for, and pinned on.
function ticket(figure) {
  const pinned = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.10, 0.34, 0.08)).setPosition(0.098, 1.045, 0.160);
  figure.add(new THREE.BoxGeometry(0.098, 0.136, 0.002), TICKET, pinned);
  for (const [up, half] of [[0.044, 0.030], [0.014, 0.036], [0.000, 0.028], [-0.014, 0.034], [-0.046, 0.020]]) figure.add(new THREE.BoxGeometry(half * 2, up > 0.03 ? 0.016 : 0.0055, 0.004).translate(0, up, 0), COAL, pinned);
}

// What has come down on him since he was put there. It lies on his sleeves and his shoulders, and not in him.
function snowOnSleeves(figure) {
  for (const s of [-1, 1]) {
    const [from, to] = [v3(s * 0.11, SHOULDERS + 0.064, -0.004), v3(s * 0.50, SHOULDERS + 0.040, -0.004)];
    const lying = taperedCapsule(from, to, 0.050, 0.034);
    figure.sculpt(from.clone().lerp(to, 0.5), (p) => lying(p) - lumps(p, 17, 0.016), SNOW, { across: 22, down: 18, reach: 0.35 });
  }
}

const TOP_OF_HAT = { cap: [0.132, 0.120, 0.034], felt: [0.205, 0.086, 0.030], scarf: [0.122, 0.092, 0.040] };

function snowOnHat(figure, { hat }) {
  const [up, wide, high] = TOP_OF_HAT[hat];
  const lying = ellipsoid(0, HEAD.y + up, HEAD.z - 0.008, wide, high, wide);
  figure.sculpt(v3(0, HEAD.y + up, HEAD.z - 0.008), (p) => lying(p) - lumps(p, 22, 0.012), SNOW, { across: 24, down: 14, reach: 0.25 });
}

// One of many: nothing on him moves but his head, and it does not fold up to sit in a car.
export function strawManInTheRow(looks) {
  const random = makeRandom(looks.seed + 100);
  const body = new Figure();
  jacket(body, random, looks);
  arms(body, random, looks);
  legs(body, random, looks);
  poleInto(body, POLE_HALF, SHOULDERS - 0.015);
  stakeInto(body);
  ticket(body);
  snowOnSleeves(body);
  const top = headInHat(new Figure(), random, looks, HEADS.inTheRow);
  snowOnHat(top, looks);
  return { body, head: top };
}

// Tahma-Toomas: straw in clothes that are past mending. He faces local z and stands on the origin.
export class StrawMan {
  constructor(material, looks) {
    const random = makeRandom(looks.seed);
    this.looks = looks;
    this.root = new THREE.Group();
    this.upper = upperHalf(random, looks).build(material);
    this.legs = legs(new Figure(), random, looks).build(material);
    this.pole = poleThroughSleeves(POLE_HALF, SHOULDERS - 0.015).build(material);
    this.stake = stakeInto(new Figure()).build(material);
    this.shade = new ContactShadows([STRAW_MANS_SHADE]).mesh;
    this.parts = [this.upper, this.legs, this.pole, this.stake];
    this.root.add(...this.parts, this.shade);
  }

  stand() {
    this.legs.visible = this.stake.visible = this.shade.visible = true;
    this.legs.rotation.x = 0;
    this.legs.position.set(0, 0, 0);
  }

  // His legs stick straight out in front of him, and where there is no room for them they are hidden.
  sit(hasLegroom) {
    this.stake.visible = this.shade.visible = false;
    this.legs.visible = hasLegroom;
    this.legs.rotation.x = -Math.PI / 2;
    this.legs.position.set(0, HIPS, HIPS);
  }
}
