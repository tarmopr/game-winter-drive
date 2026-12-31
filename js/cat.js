import * as THREE from 'three';
import { animalMaterials } from './animals.js';
import { furMaterials, growCoat } from './fur.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';
import { damp } from './util.js';

const COAT = [0.165, 0.150, 0.130];
const STRIPE = [0.040, 0.036, 0.033];
const BIB = [0.46, 0.44, 0.40];
const NOSE = [0.24, 0.10, 0.09];
const IN_EAR = [0.22, 0.12, 0.10];
const EYE_BASE = [0.16, 0.13, 0.012];
const PUPIL = [0.004, 0.004, 0.004];
const WHISKER = [0.55, 0.54, 0.50];
const DOWN = v3(0, -0.9, -0.2);
const EYE = { x: 0.0225, y: 0.012, z: 0.0405, radius: 0.0108 };

const striped = (p) => mix3(COAT, STRIPE, step01(0.35, 0.75, Math.sin(p.y * 105 + 9 * Math.abs(p.x) + 1.4 * Math.sin(p.z * 40))) * 0.85);
const bodyColor = (p) => mix3(striped(p), BIB, step01(0.055, 0.035, Math.abs(p.x) + 0.10 * Math.max(0, 0.10 - p.y)) * step01(0.055, 0.080, p.z));
const headColor = (p) => {
  const brow = step01(0.024, 0.036, p.y) * step01(0.3, 0.6, Math.sin(Math.abs(p.x) * 460 + 1.4)) * step01(0.030, 0.022, Math.abs(p.x));
  const cheek = step01(0.034, 0.042, Math.abs(p.x)) * step01(0.4, 0.7, Math.sin(p.y * 260 + 1)) * step01(0.02, 0, p.y);
  return mix3(mix3(COAT, STRIPE, Math.max(brow, cheek) * 0.9), BIB, step01(0.002, -0.012, p.y) * step01(0.018, 0.036, p.z));
};

// Wound round the paws, because the ice is cold.
const TAIL = [v3(0.055, 0.032, -0.135), v3(0.125, 0.028, -0.060), v3(0.128, 0.026, 0.035), v3(0.080, 0.025, 0.105)];
const TIP = [v3(0, 0, 0), v3(-0.050, 0.004, 0.026), v3(-0.092, 0.012, 0.018)];
const chain = (points, from, to) => blend(0.02, ...points.slice(1).map((point, i) => taperedCapsule(points[i], point, from + ((to - from) * i) / (points.length - 1), from + ((to - from) * (i + 1)) / (points.length - 1))));
const ringed = (p) => mix3(COAT, STRIPE, step01(0.1, 0.5, Math.sin((p.z - p.x) * 95)) * 0.9);

function furry(parts) {
  const figure = new Figure();
  for (const { centre, shape, color, across = 34, down = 28, pile = 0, comb = DOWN, reach = 0.4 } of parts) figure.sculpt(centre, shape, color, { across, down, pile, comb, reach });
  return growCoat(figure.build(furMaterials().undercoat));
}

function head() {
  const bareRoundEyes = (p) => 0.007 * step01(0.012, 0.030, Math.hypot(Math.abs(p.x) - EYE.x, p.y - EYE.y, p.z - EYE.z)) * step01(0.064, 0.040, p.z);
  const skull = blend(0.018,
    ellipsoid(0, 0.010, 0, 0.055, 0.047, 0.050),
    ellipsoid(0.028, -0.014, 0.014, 0.028, 0.026, 0.030),
    ellipsoid(-0.028, -0.014, 0.014, 0.028, 0.026, 0.030),
    ellipsoid(0.010, -0.014, 0.044, 0.014, 0.012, 0.015),
    ellipsoid(-0.010, -0.014, 0.044, 0.014, 0.012, 0.015));
  const ear = (s) => (p) => Math.max(taperedCapsule(v3(s * 0.033, 0.036, -0.004), v3(s * 0.044, 0.084, -0.008), 0.023, 0.003)(p), Math.abs(p.z + 0.006) - 0.009);
  const pivot = new THREE.Group();
  pivot.add(furry([
    { centre: v3(0, 0, 0.004), shape: skull, color: headColor, across: 56, down: 44, pile: bareRoundEyes, comb: v3(0, -0.3, -1) },
    ...[-1, 1].map((s) => ({ centre: v3(s * 0.036, 0.052, -0.006), shape: ear(s), color: (p) => (p.z > 0.001 && Math.abs(Math.abs(p.x) - 0.037) < 0.010 ? IN_EAR : COAT), across: 28, down: 22, pile: 0.002 })),
    { centre: v3(0, -0.003, 0.0565), shape: ellipsoid(0, -0.003, 0.0565, 0.0062, 0.0042, 0.0040), color: NOSE, across: 14, down: 10 },
  ]));
  const bristles = new Figure();
  for (const s of [-1, 1]) for (const lift of [-0.10, 0.02, 0.14]) {
    const whisker = new THREE.CylinderGeometry(0.0002, 0.0005, 0.062, 4).translate(0, 0.031, 0).rotateZ(-s * (Math.PI / 2 - lift)).rotateY(s * 0.35);
    bristles.add(whisker.translate(s * 0.014, -0.012, 0.048), WHISKER);
  }
  pivot.add(bristles.build(furMaterials().undercoat));
  const { x, y, z, radius } = EYE;
  for (const s of [-1, 1]) {
    const eye = new Figure()
      .sculpt(v3(0, 0, 0), ellipsoid(0, 0, 0, radius, radius, radius), (p) => (Math.hypot(p.x / 0.62, p.y) < radius * 0.62 && p.z > 0 ? PUPIL : EYE_BASE), { across: 30, down: 24 })
      .build(animalMaterials().eye);
    eye.position.set(s * x, y, z);
    pivot.add(eye);
  }
  return pivot;
}

// Sits, waits and is in charge.
export class Cat {
  constructor() {
    this.root = new THREE.Group();
    const body = blend(0.05,
      ellipsoid(0, 0.098, -0.060, 0.088, 0.098, 0.104),
      taperedCapsule(v3(0, 0.135, -0.045), v3(0, 0.262, 0.030), 0.078, 0.050),
      ellipsoid(0.070, 0.058, 0.010, 0.036, 0.054, 0.070),
      ellipsoid(-0.070, 0.058, 0.010, 0.036, 0.054, 0.070));
    this.root.add(furry([
      { centre: v3(0, 0.140, -0.030), shape: (p) => Math.max(body(p), -p.y), color: bodyColor, across: 60, down: 56, pile: 0.013 },
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.031, 0.100, 0.066), shape: blend(0.012, taperedCapsule(v3(s * 0.034, 0.190, 0.040), v3(s * 0.030, 0.022, 0.074), 0.027, 0.018), ellipsoid(s * 0.030, 0.014, 0.088, 0.021, 0.014, 0.027)), color: (p) => mix3(striped(p), BIB, step01(0.060, 0.035, p.y)), across: 26, down: 34, pile: 0.005 })),
      { centre: v3(0.110, 0.028, -0.010), shape: chain(TAIL, 0.024, 0.021), color: ringed, across: 60, down: 40, pile: 0.011, comb: v3(0, 0, 1) },
    ]));
    this.tip = new THREE.Group();
    this.tip.position.copy(TAIL.at(-1));
    this.tip.add(furry([{ centre: v3(-0.045, 0.005, 0.018), shape: chain(TIP, 0.021, 0.012), color: STRIPE, across: 30, down: 24, pile: 0.010, comb: v3(-1, 0, 0) }]));
    this.head = head();
    this.head.position.set(0, 0.312, 0.052);
    this.root.add(this.tip, this.head);
    this.clock = this.turn = this.nod = 0;
  }

  // turn and nod: where it looks, in radians. The tip of its tail shows how much it cares.
  update(dt, { turn, nod, cares }) {
    this.clock += dt;
    this.turn = damp(this.turn, turn, 7, dt);
    this.nod = damp(this.nod, nod, 7, dt);
    this.head.rotation.set(this.nod, this.turn, 0, 'YXZ');
    this.tip.rotation.y = 0.30 * Math.max(0, Math.sin(this.clock * (1.6 + 5 * cares))) ** 3;
    this.tip.rotation.z = -0.25 * cares * Math.max(0, Math.sin(this.clock * 6.3));
  }
}
