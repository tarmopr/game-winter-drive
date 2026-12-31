import * as THREE from 'three';
import { glowing, glowMesh } from './coachwork.js';
import { villageMaterial } from './lighting.js';
import { Figure, blend, ellipsoid, mix3, step01, taperedCapsule, v3 } from './sculpt.js';
import { damp, valueNoise } from './util.js';
import { HATS, Villager, bareHand } from './villager.js';

const SIZE = 1.10;
const BIRCH = [[0.43, 0.40, 0.355], [0.040, 0.034, 0.030], [0.40, 0.25, 0.14]];
const INNER_BARK = [[0.36, 0.215, 0.105], [0.235, 0.130, 0.060]];
const MOSS = [[0.080, 0.105, 0.030], [0.160, 0.175, 0.060]];
const BEARD_MOSS = [0.255, 0.275, 0.215];
const GNARLED = [0.21, 0.135, 0.090];
const WOOD = [0.115, 0.075, 0.042];
const ROBE_ENDS = -0.66;
const LINEN = [0.33, 0.30, 0.24];
const STRING = [0.070, 0.048, 0.030];
// The crook looks ahead and a little inwards, so that the lantern hangs where he can see by it.
const STAFF = { x: 0.43, z: 0.26, height: 1.86, grip: 1.12, turn: -1.95 };
const HOOK = v3(0.122, STAFF.height - 0.105, 0.012);
const LANTERN = { hangs: 0.20, height: 0.125, radius: 0.044, glow: new THREE.Color(2.3, 1.05, 0.34) };
export const LANTERN_LIGHT = new THREE.Color(5.0, 3.1, 1.6);

const OUTFIT = {
  cloth: [0.185, 0.160, 0.125], trim: [0.12, 0.078, 0.045], trousers: [0.10, 0.085, 0.065], mitten: GNARLED, hand: bareHand, sleeveShape: barkSleeve, shin: legWraps,
  hat: 'birchBark', beard: BEARD_MOSS, beardShape: mossBeard, hair: BEARD_MOSS, scarf: [[0.105, 0.125, 0.050], [0.075, 0.092, 0.034]], wear: barkRobe,
  looks: { skin: [0.36, 0.225, 0.155], hair: BEARD_MOSS, cut: 'bald', brow: [0.29, 0.31, 0.25], browWeight: 1.7, browLift: -0.001, iris: [0.10, 0.17, 0.06], lips: [0.27, 0.11, 0.08], width: 0.94, jaw: 0.92, nose: 1.35, cheeks: 0.35, smile: 0.35, blush: 0.05, coldNose: 0.12 },
};

const around = (p) => Math.atan2(p.x, p.z);
const mossiness = (p) => step01(0.05, 0.40, 0.8 * valueNoise(p.x * 7 + 60, p.y * 6 + p.z * 7 + 60) + 1.35 * step01(0.36, 0.52, p.y) - 0.55);

// White bark has short dark lines across it, and grows darker and rougher here and there.
function birchBark(p) {
  const along = around(p) * 0.24;
  const row = Math.floor(p.y * 74);
  const from = valueNoise(along * 17 + row * 9.7 + 90, row * 5.3 + 90);
  const dash = from > 0.30 + 0.25 * valueNoise(along * 5 + 60, p.y * 6 + 60) && Math.abs(p.y * 74 - row - 0.5) < 0.23;
  const tone = mix3(BIRCH[0], BIRCH[2], 0.55 * step01(0.05, 0.75, valueNoise(along * 8 + 30, p.y * 5 + 30)));
  const scar = step01(0.50, 0.60, valueNoise(along * 12 + 130, p.y * 9 + 130));
  return dash ? BIRCH[1] : mix3(tone, BIRCH[1], 0.75 * scar);
}

// Sheets of bark, one over the other like shingles, down to the shins.
function barkRobe() {
  const flat = 1.24;
  const body = blend(0.09,
    ellipsoid(0, 0.40, 0, 0.198, 0.180, 0.165), taperedCapsule(v3(0, 0.24, 0), v3(0, ROBE_ENDS, 0), 0.176, 0.268),
    ellipsoid(0.175, 0.500, 0, 0.076, 0.062, 0.086), ellipsoid(-0.175, 0.500, 0, 0.076, 0.062, 0.086), taperedCapsule(v3(0, 0.52, 0), v3(0, 0.620, 0.01), 0.085, 0.070));
  const sheets = 5.5;
  const sheetAt = (p) => (0.40 - p.y) / (0.40 - ROBE_ENDS) * sheets + 0.20 * Math.sin(around(p) * 3 + 1) + 0.16 * valueNoise(around(p) * 3.1 + 20, 5) + 0.05 * valueNoise(around(p) * 14 + 20, 9);
  const flare = (p) => {
    const sheet = sheetAt(p);
    return sheet > 0 ? 0.024 * (sheet - Math.floor(sheet)) ** 1.6 : 0;
  };
  const moss = (p) => mossiness(p) * (0.014 + 0.012 * valueNoise(p.x * 60 + 20, p.y * 60 + p.z * 55 + 20));
  const hem = (p) => ROBE_ENDS + 0.030 * valueNoise(around(p) * 2.6 + 30, 4) + 0.018 * valueNoise(around(p) * 11 + 30, 8);
  const shape = (p) => Math.max(body(v3(p.x, p.y, p.z * flat)) / flat - flare(p) - moss(p), hem(p) - p.y);
  const colour = (p) => {
    if (mossiness(p) > 0.25) return mix3(MOSS[0], MOSS[1], 0.5 + 0.7 * valueNoise(p.x * 50 + 9, p.y * 50 + p.z * 50 + 9));
    const sheet = sheetAt(p);
    return sheet > 0 && sheet - Math.floor(sheet) > 0.93 ? INNER_BARK[1] : birchBark(p);
  };
  const figure = new Figure().sculpt(v3(0, 0.02, 0), shape, colour, { across: 170, down: 200, reach: 1.0 });
  const rope = (p) => Math.max(body(v3(p.x, p.y, p.z * flat)) / flat - 0.040 - 0.004 * Math.sin(around(p) * 40 + p.y * 160), Math.abs(p.y - 0.19 + 0.02 * p.x) - 0.017);
  return figure.sculpt(v3(0, 0.19, 0), rope, INNER_BARK[0], { across: 160, down: 40, reach: 0.5 });
}

// The same sheets round the arms, with an edge that has been through a few winters.
function barkSleeve(length, from, to) {
  const sheets = 2;
  const arm = taperedCapsule(v3(0, 0, 0), v3(0, -length + 0.02, 0), from, to + 0.006);
  const sheetAt = (p) => (-p.y / length) * sheets + 0.10 * Math.sin(around(p) * 2 + length * 90) + 0.14 * valueNoise(around(p) * 3 + 40, length * 60);
  const flare = (p) => 0.018 * Math.max(0, sheetAt(p) - Math.floor(sheetAt(p))) ** 1.5;
  const cuff = (p) => -length + 0.012 * valueNoise(around(p) * 5 + 20, 7) + 0.006 * valueNoise(around(p) * 17 + 20, 3);
  const shape = (p) => Math.max(arm(p) - flare(p), cuff(p) - p.y);
  const colour = (p) => (sheetAt(p) - Math.floor(sheetAt(p)) > 0.92 || p.y < cuff(p) + 0.004 ? INNER_BARK[1] : birchBark(v3(p.x * 2, p.y * 0.8 + length, p.z * 2)));
  return new Figure().sculpt(v3(0, -length / 2, 0), shape, colour, { across: 64, down: 70, reach: 0.4 });
}

// Beard lichen, as it hangs on an old spruce: many thin locks, none as long as the next.
const LOCKS = 13;
function mossBeard(figure, colour) {
  const root = blend(0.03, ellipsoid(0, -0.092, 0.044, 0.080, 0.048, 0.050), ellipsoid(0, -0.140, 0.066, 0.082, 0.066, 0.040));
  const thin = (p) => valueNoise(p.x * 120 + 40, p.y * 18 + p.z * 40 + 40);
  const shaded = (p) => mix3(colour.map((c) => c * 0.45), colour.map((c) => c * 1.25), step01(-0.45, 0.45, thin(p)));
  figure.sculpt(v3(0, -0.112, 0.054), (p) => root(p) - 0.010 * thin(p), shaded, { across: 72, down: 44 });
  for (let i = 0; i < LOCKS; i++) {
    const across = (i / (LOCKS - 1)) * 2 - 1;
    const inFront = i % 2 ? 0.018 : 0;
    const length = 0.255 - 0.115 * across ** 2 + 0.040 * Math.sin(i * 2.7);
    const [from, bend, tip] = [v3(across * 0.066, -0.095, 0.074 - 0.030 * across ** 2 + inFront * 0.6), v3(across * 0.082, -0.095 - length * 0.55, 0.098 - 0.034 * across ** 2 + inFront), v3(across * 0.072 + 0.012 * Math.sin(i * 5), -0.095 - length, 0.112 - 0.030 * across ** 2 + inFront)];
    const lock = blend(0.012, taperedCapsule(from, bend, 0.021, 0.017), taperedCapsule(bend, tip, 0.017, 0.0035));
    figure.sculpt(bend, (p) => lock(p) - 0.004 * thin(p), shaded, { across: 16, down: 34, reach: 0.25 });
  }
  for (const side of [-1, 1]) {
    const whisker = blend(0.008, taperedCapsule(v3(side * 0.010, -0.046, 0.100), v3(side * 0.042, -0.064, 0.090), 0.011, 0.010), taperedCapsule(v3(side * 0.042, -0.064, 0.090), v3(side * 0.066, -0.110, 0.088), 0.010, 0.003));
    figure.sculpt(v3(side * 0.040, -0.063, 0.090), (p) => whisker(p) - 0.003 * thin(p), shaded, { across: 18, down: 26, reach: 0.12 });
  }
  return figure;
}

// Strips of bark, woven the way baskets are, over a wide brim.
const HAT_TOP = v3(0, 0.262, -0.034);
HATS.birchBark = (figure) => {
  const crown = blend(0.045, taperedCapsule(v3(0, 0.055, -0.012), v3(0, 0.168, -0.030), 0.110, 0.060), ellipsoid(0, 0.056, -0.010, 0.158, 0.013, 0.152));
  const droop = (p) => 5 * Math.max(0, Math.hypot(p.x, p.z) - 0.105) ** 2 + 0.006 * Math.sin(around(p) * 2 + 0.6);
  const strips = (p) => {
    const down = Math.log(Math.max(0.01, p.distanceTo(HAT_TOP))) * 7.5;
    return [Math.sin(around(p) * 7 + down), Math.sin(around(p) * 7 - down)];
  };
  const edge = (p) => Math.min(...strips(p).map(Math.abs));
  const shape = (p) => Math.max(crown(v3(p.x, p.y + droop(p), p.z)) - 0.003 * step01(0, 0.4, edge(p)), 0.044 - droop(p) - p.y);
  const colour = (p) => {
    if (Math.hypot(p.x, p.z + 0.010) > 0.145) return INNER_BARK[1];
    const [one, other] = strips(p);
    return mix3([0.07, 0.038, 0.018], one * other > 0 ? INNER_BARK[0] : INNER_BARK[1], step01(0.05, 0.30, edge(p)));
  };
  figure.sculpt(v3(0, 0.080, -0.010), shape, colour, { across: 180, down: 110 });
  for (const [x, y, z, size] of [[0.060, 0.176, 0.010, 1], [-0.100, 0.078, 0.070, 0.8], [0.11, 0.072, -0.070, 1.1]]) {
    const tuft = ellipsoid(x, y, z, 0.038 * size, 0.017 * size, 0.034 * size);
    figure.sculpt(v3(x, y, z), (p) => tuft(p) - 0.010 * valueNoise(p.x * 130 + 9, p.y * 120 + p.z * 130 + 9), (p) => mix3(MOSS[0], MOSS[1], 0.5 + valueNoise(p.x * 90 + 9, p.z * 90 + 9)), { across: 36, down: 22 });
  }
  return figure;
};

// Strips of linen round the leg, held by a string, and shoes plaited of bark.
function legWraps() {
  const calf = taperedCapsule(v3(0, -0.02, 0), v3(0, -0.40, 0), 0.074, 0.056);
  const wound = (p) => p.y * 17 + around(p) / (Math.PI * 2);
  const wraps = (p) => calf(p) - 0.006 * (wound(p) - Math.floor(wound(p)));
  const crossed = (p) => Math.min(Math.abs(Math.sin(p.y * 13 + around(p))), Math.abs(Math.sin(p.y * 13 - around(p))));
  const foot = blend(0.03, ellipsoid(0, -0.425, 0.055, 0.060, 0.046, 0.125), ellipsoid(0, -0.400, -0.010, 0.056, 0.052, 0.062));
  const plaits = (p) => [Math.sin((p.x + p.z) * 75), Math.sin((p.x - p.z) * 75)];
  const plaited = (p) => {
    const [one, other] = plaits(p);
    return mix3(STRING, one * other > 0 ? INNER_BARK[0] : INNER_BARK[1], step01(0.05, 0.35, Math.min(Math.abs(one), Math.abs(other))));
  };
  return new Figure()
    .sculpt(v3(0, -0.22, 0), wraps, (p) => (crossed(p) < 0.10 ? STRING : mix3(LINEN, STRING, 0.35 * step01(0.75, 1, wound(p) - Math.floor(wound(p))))), { across: 60, down: 80, reach: 0.5 })
    .sculpt(v3(0, -0.42, 0.040), (p) => Math.max(foot(p), -0.471 - p.y), plaited, { across: 80, down: 50, reach: 0.3 });
}

// A candle behind bark so thin that the light comes through.
function barkLantern(material) {
  const { height, radius, hangs, glow } = LANTERN;
  const root = new THREE.Group();
  const figure = new Figure();
  for (const [y, thick] of [[-hangs, 0.014], [-hangs + height, 0.016]]) figure.add(new THREE.CylinderGeometry(radius * 1.12, radius * 1.12, thick, 20).translate(0, y, 0), INNER_BARK[1]);
  figure.add(new THREE.ConeGeometry(radius * 1.05, 0.03, 20).translate(0, -hangs + height + 0.022, 0), INNER_BARK[0]);
  for (let i = 0; i < 6; i++) figure.add(new THREE.CylinderGeometry(0.0032, 0.0032, height, 6).translate(Math.sin(i * Math.PI / 3) * radius * 1.03, -hangs + height / 2, Math.cos(i * Math.PI / 3) * radius * 1.03), INNER_BARK[1]);
  figure.add(new THREE.CylinderGeometry(0.002, 0.002, hangs - height - 0.03, 5).translate(0, -(hangs - height - 0.03) / 2, 0), STRING);
  root.add(figure.build(material), glowMesh(new THREE.CylinderGeometry(radius, radius, height, 20, 1, true), glowing(glow), v3(0, -hangs + height / 2, 0)));
  return root;
}

function staff() {
  const curve = new THREE.CatmullRomCurve3([v3(0, -0.05, 0), v3(0.018, 0.45, 0.010), v3(-0.012, 0.90, -0.008), v3(0.014, 1.35, 0.012), v3(-0.010, 1.66, 0), v3(0.05, STAFF.height, 0.02), v3(0.13, STAFF.height - 0.02, 0.02), v3(0.155, STAFF.height - 0.08, 0.015), v3(0.120, STAFF.height - 0.105, 0.012)]);
  const pole = new THREE.TubeGeometry(curve, 90, 0.019, 9);
  const { position, normal } = pole.attributes;
  for (let i = 0; i < position.count; i++) {
    const knob = 0.007 * Math.max(0, valueNoise(position.getY(i) * 9 + 20, 3)) + 0.0025 * valueNoise(position.getY(i) * 40 + 20, normal.getX(i) * 2 + 9);
    position.setXYZ(i, position.getX(i) + normal.getX(i) * knob, position.getY(i), position.getZ(i) + normal.getZ(i) * knob);
  }
  return new Figure().add(pole, (p) => WOOD.map((c) => c * (0.75 + 0.5 * valueNoise(p.y * 24 + 9, p.x * 90 + 9))));
}

// The old man of the grove. In the dark he is easily taken for a tree, and does not mind.
export class Hiievana {
  constructor() {
    const material = villageMaterial({ vertexColors: true, roughness: 0.95 }, { wrap: 0.3, ambient: 1.35, isVan: true });
    this.person = new Villager(material, OUTFIT);
    this.root = this.person.root;
    this.root.scale.setScalar(SIZE);
    this.staff = staff().build(material);
    this.lantern = barkLantern(material);
    this.lantern.position.copy(HOOK);
    this.staff.add(this.lantern);
    this.root.add(this.staff);
    Object.assign(this, { clock: 0, swinging: 0 });
    this.stride(0, 0);
  }

  // Point on the staff where a hand belongs, in the world.
  get grip() {
    return this.staff.localToWorld(v3(0, STAFF.grip, 0));
  }

  get lightAt() {
    return this.lantern.localToWorld(v3(0, -LANTERN.hangs + LANTERN.height / 2, 0));
  }

  // The staff goes ahead with every second step, and what hangs on it swings.
  stride(dt, speed) {
    this.clock += dt;
    const { phase, effort } = this.person;
    const swing = Math.sin(phase * Math.PI * 2);
    this.staff.position.set(STAFF.x, 0.05 * effort * Math.max(0, swing), STAFF.z + 0.14 * effort * swing);
    this.staff.rotation.set(0.10 * effort * swing, STAFF.turn, 0, 'XYZ');
    this.swinging = damp(this.swinging, Math.min(1, speed), 1.2, dt);
    this.lantern.rotation.set((0.02 + 0.20 * this.swinging) * Math.sin(this.clock * 4.6), 0, (0.03 + 0.12 * this.swinging) * Math.sin(this.clock * 3.9 + 1));
  }
}
