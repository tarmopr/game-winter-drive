import * as THREE from 'three';
import { ContactShadows } from './contactShadows.js';
import { furMaterials, growCoat } from './fur.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';
import { villageMaterial } from './lighting.js';
import { clamp, damp, lerp, smoothstep, valueNoise } from './util.js';

const COAT = [0.205, 0.092, 0.038];
const BACK = [0.140, 0.058, 0.024];
const BELLY = [0.300, 0.165, 0.080];
const FLAXEN = [0.470, 0.330, 0.180];
const FLAXEN_ROOTS = [0.260, 0.155, 0.072];
const SOCKS = [0.360, 0.265, 0.165];
const BLAZE = [0.62, 0.58, 0.52];
const MUZZLE = [0.075, 0.042, 0.032];
const NOSTRIL = [0.012, 0.008, 0.007];
const HOOF = [0.055, 0.043, 0.034];
const [HORN_SOLE, FROG] = [[0.42, 0.33, 0.23], [0.16, 0.125, 0.095]];
const EYE = [0.020, 0.009, 0.005];
const GLINT = [0.85, 0.88, 0.95];
const LEATHER = [0.045, 0.022, 0.012];
const PADDING = [0.105, 0.052, 0.024];
const ASH_WOOD = [0.33, 0.20, 0.095];
const BRASS = [0.62, 0.40, 0.10];

const DOWNWARD = v3(0, -1.1, -0.15);
const HANGING = v3(0, -2.4, -0.35);
const TAILWARD = v3(0, -0.45, -1.1);
const NOSE_TO_NAPE = v3(0, 0.05, -1.0);

const narrowed = (shape, share) => {
  const at = v3(0, 0, 0);
  return (p) => shape(at.set(p.x / share, p.y, p.z)) * share;
};

const torso = blend(0.13,
  ellipsoid(0, 1.075, 0.36, 0.245, 0.330, 0.33),
  ellipsoid(0, 1.055, -0.06, 0.285, 0.310, 0.52),
  ellipsoid(0, 1.130, -0.50, 0.268, 0.290, 0.32),
  ellipsoid(0, 1.310, 0.34, 0.085, 0.115, 0.24),
  ellipsoid(0, 1.060, 0.60, 0.170, 0.200, 0.13));
const torsoColor = (p) => mix3(mix3(COAT, BACK, step01(1.18, 1.40, p.y)), BELLY, step01(0.92, 0.76, p.y));

const NECK = { at: v3(0, 1.225, 0.560), from: v3(0, -0.030, -0.070), to: v3(0, 0.430, 0.360), radii: [0.255, 0.135], narrow: 0.62 };
const neckShape = narrowed(taperedCapsule(NECK.from, NECK.to, ...NECK.radii), NECK.narrow);
const alongNeck = NECK.to.clone().sub(NECK.from).normalize();
// Up and back, square to the neck.
const crestward = v3(0, alongNeck.z, -alongNeck.y);
const upNeck = (p) => (p.y - NECK.from.y) * alongNeck.y + (p.z - NECK.from.z) * alongNeck.z;
const aboveNeck = (p) => (p.y - NECK.from.y) * crestward.y + (p.z - NECK.from.z) * crestward.z;
// Locks fall from the crest to both sides, so they differ along the neck and hardly at all along themselves.
const locks = (p) => valueNoise(upNeck(p) * 34 + Math.sign(p.x) * 7 + 40, aboveNeck(p) * 5 + 40);
const mane = (p) => Math.max(neckShape(p) - 0.014 - 0.024 * locks(p), 0.035 + 0.13 * (locks(p) - 0.62) - aboveNeck(p));
const maneColor = (p) => mix3(FLAXEN_ROOTS, FLAXEN, 1.5 * valueNoise(p.x * 70 + 40, p.z * 70 + p.y * 8 + 40) - 0.15);
const strands = (p) => valueNoise(p.x * 60 + 40, (p.z * 0.8 + p.y * 0.6) * 60 + 40);

const HEAD = { at: v3(0, 0.485, 0.405), nose: 0.86 };
const headShape = blend(0.055,
  ellipsoid(0, 0.000, 0.055, 0.092, 0.098, 0.130),
  ellipsoid(0.046, -0.078, 0.085, 0.040, 0.092, 0.098),
  ellipsoid(-0.046, -0.078, 0.085, 0.040, 0.092, 0.098),
  taperedCapsule(v3(0, -0.012, 0.130), v3(0, -0.038, 0.390), 0.080, 0.058),
  ellipsoid(0, -0.055, 0.448, 0.062, 0.066, 0.068),
  ellipsoid(0, -0.108, 0.420, 0.036, 0.032, 0.050));
const blaze = (p) => step01(0.030, 0.018, Math.abs(p.x) + 0.05 * Math.abs(p.z - 0.12)) * step01(0.0, 0.03, p.y + 0.16 * p.z) * step01(0.05, 0.09, p.z) * step01(0.44, 0.38, p.z);
const headColor = (p) => mix3(mix3(COAT, MUZZLE, step01(0.375, 0.475, p.z)), BLAZE, blaze(p));
const EYES = { x: 0.081, y: 0.026, z: 0.128, radius: 0.0265 };
const EARS = { x: 0.050, y: 0.082, z: -0.012, length: 0.150 };

const slope = (shape, { x, y, z }) => {
  const e = 1e-3;
  return v3(shape(v3(x + e, y, z)) - shape(v3(x - e, y, z)), shape(v3(x, y + e, z)) - shape(v3(x, y - e, z)), shape(v3(x, y, z + e)) - shape(v3(x, y, z - e))).normalize();
};

// A strap laid over a shape. It goes past the points given, each of them drawn onto the surface first, and stands off from it by lift.
function strapOver(shape, points, { width, lift, isClosed = false, pieces = 40 }) {
  const path = new THREE.CatmullRomCurve3(points, isClosed, 'centripetal');
  const [position, normal, index] = [[], [], []];
  const middles = path.getSpacedPoints(pieces).map((at) => {
    for (let i = 0; i < 6; i++) at.addScaledVector(slope(shape, at), -shape(at));
    return at;
  });
  middles.forEach((at, i) => {
    const out = slope(shape, at);
    const [before, after] = isClosed ? [middles[(i + pieces - 1) % pieces], middles[(i + 1) % pieces]] : [middles[Math.max(0, i - 1)], middles[Math.min(pieces, i + 1)]];
    const across = after.clone().sub(before).cross(out).normalize();
    for (const [aside, up] of [[-0.5, -0.02], [-0.42, 0], [0.42, 0], [0.5, -0.02]]) {
      position.push(...at.clone().addScaledVector(across, aside * width).addScaledVector(out, lift + up).toArray());
      normal.push(...out.clone().addScaledVector(across, Math.sign(aside) * (up ? 0.9 : 0.25)).normalize().toArray());
    }
    if (i < pieces) for (const k of [0, 1, 2]) { const a = i * 4 + k; index.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
  });
  const strap = new THREE.BufferGeometry();
  strap.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  strap.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  strap.setIndex(index);
  return strap;
}
const onBothSides = (points) => [1, -1].map((side) => points.map(([x, y, z]) => v3(side * x, y, z)));
const around = (points) => { const [left, right] = onBothSides(points); return [...left, ...right.reverse()]; };

// Where the reins are tied, on the head.
export const BIT = v3(0.071, -0.074, 0.378);

// Rings on the collar, which keep the reins off the neck.
export const COLLAR_RINGS = [1, -1].map((side) => v3(side * 0.232, 1.345, 0.520));

const COLLAR = { at: v3(0, 1.225, 0.590), half: v3(0.192, 0.290, 0), leans: -0.46 };
// Where the shafts end, beside the shoulders.
export const SHAFT_ENDS = [1, -1].map((side) => v3(side * 0.375, 0.985, 0.700));

const collarLoop = (grow, turnFrom, turnTo, closed) => {
  const count = closed ? 24 : 14;
  const points = Array.from({ length: count }, (_, i) => {
    const turn = turnFrom + ((turnTo - turnFrom) * i) / (closed ? count : count - 1);
    const pear = 1 - 0.16 * Math.sin(turn);
    return v3(Math.cos(turn) * (COLLAR.half.x + grow) * pear, Math.sin(turn) * (COLLAR.half.y + grow), 0).applyEuler(new THREE.Euler(COLLAR.leans, 0, 0)).add(COLLAR.at);
  });
  return new THREE.CatmullRomCurve3(points, closed);
};

// Lengths of a leg, from the joint inside the body to the fetlock, and where that joint is.
const LEGS = {
  front: { z: 0.475, x: 0.158, y: 1.010, upper: 0.560, cannon: 0.315, slides: 0.17, bends: 1, folds: { late: 0.8, high: 1 } },
  hind: { z: -0.520, x: 0.165, y: 1.095, upper: 0.585, cannon: 0.410, slides: 0.22, bends: -1, folds: { late: 1.3, high: 0.85 } },
};
const PASTERN = 0.155;
const FETLOCK = { sunk: 0.128, risen: 0.186 };

const upperLeg = {
  front: { shape: (l) => blend(0.05, taperedCapsule(v3(0, 0.02, 0.01), v3(0, -l * 0.55, -0.005), 0.118, 0.076), taperedCapsule(v3(0, -l * 0.5, 0), v3(0, -l, 0), 0.078, 0.052)), reach: 0.7 },
  hind: { shape: (l) => blend(0.07, taperedCapsule(v3(0, 0.02, 0.02), v3(0, -l * 0.42, 0.075), 0.185, 0.120), taperedCapsule(v3(0, -l * 0.42, 0.060), v3(0, -l, 0), 0.105, 0.052), ellipsoid(0, -l, -0.022, 0.040, 0.055, 0.048)), reach: 0.8 },
};

// The body with the thighs on it, which the breeching goes round.
const HIND_AT = v3(LEGS.hind.x, LEGS.hind.y, LEGS.hind.z);
const thigh = upperLeg.hind.shape(LEGS.hind.upper);
const onThigh = v3(0, 0, 0);
const haunches = blend(0.03, torso, (p) => thigh(onThigh.set(Math.abs(p.x), p.y, p.z).sub(HIND_AT)));

// The light saddle carries the shafts, and the breeching holds the sleigh back downhill.
function harness(leather) {
  const figure = new Figure();
  const lay = (points, options, color = LEATHER) => figure.add(strapOver(haunches, points, { lift: 0.021, ...options }), color);
  lay(around([[0.02, 1.42, 0.215], [0.20, 1.30, 0.215], [0.28, 1.05, 0.215], [0.18, 0.80, 0.215], [0.02, 0.74, 0.215]]), { width: 0.050, isClosed: true, pieces: 64 });
  lay([v3(0.24, 1.24, 0.215), v3(0.14, 1.38, 0.215), v3(0, 1.42, 0.215), v3(-0.14, 1.38, 0.215), v3(-0.24, 1.24, 0.215)], { width: 0.135, lift: 0.036, pieces: 24 }, PADDING);
  lay([v3(0, 1.42, 0.17), v3(0, 1.38, -0.15), v3(0, 1.43, -0.50), v3(0, 1.32, -0.76)], { width: 0.032 });
  lay(around([[0.26, 1.10, 0.20], [0.29, 1.06, -0.10], [0.30, 1.02, -0.45], [0.22, 1.03, -0.74], [0.03, 1.05, -0.80]]), { width: 0.038, lift: 0.030, pieces: 84 });
  for (const side of onBothSides([[0.01, 1.42, -0.42], [0.15, 1.36, -0.45], [0.28, 1.15, -0.49], [0.31, 1.02, -0.50]])) lay(side, { width: 0.028, lift: 0.027, pieces: 24 });
  figure.add(new THREE.TubeGeometry(collarLoop(0, 0, Math.PI * 2, true), 44, 0.064, 14, true), PADDING);
  for (const side of [0, 1]) {
    const half = collarLoop(0.056, side ? Math.PI * 0.56 : Math.PI * 0.44, side ? Math.PI * 1.46 : -Math.PI * 0.46, false);
    figure.add(new THREE.TubeGeometry(half, 26, 0.0225, 8), ASH_WOOD);
    figure.add(new THREE.SphereGeometry(0.030, 12, 8).translate(...half.getPoint(0).toArray()), BRASS);
  }
  for (const { x, y, z } of COLLAR_RINGS) figure.add(new THREE.TorusGeometry(0.021, 0.0045, 8, 18).translate(x, y, z), BRASS);
  return figure.build(leather);
}

function bridle(leather) {
  const figure = new Figure();
  const lay = (points, width, isClosed = false) => figure.add(strapOver(headShape, points, { width, lift: 0.0085, isClosed, pieces: isClosed ? 44 : 26 }), LEATHER);
  lay(around([[0.02, 0.055, 0.295], [0.075, 0.0, 0.295], [0.06, -0.09, 0.300], [0.01, -0.115, 0.305]]), 0.022, true);
  lay([v3(0.074, 0.02, 0.055), v3(0.05, 0.10, 0.060), v3(0, 0.105, 0.060), v3(-0.05, 0.10, 0.060), v3(-0.074, 0.02, 0.055)], 0.020);
  for (const side of onBothSides([[0.01, 0.105, -0.045], [0.085, 0.055, 0.010], [0.092, -0.010, 0.075], [0.080, -0.035, 0.220], [0.068, -0.068, 0.372]])) lay(side, 0.018);
  for (const side of [1, -1]) figure.add(new THREE.TorusGeometry(0.024, 0.0045, 8, 18).rotateY(Math.PI / 2).translate(side * BIT.x, BIT.y, BIT.z), BRASS);
  return figure.build(leather);
}

const cannonShape = (l) => blend(0.025, ellipsoid(0, 0, 0.004, 0.050, 0.060, 0.050), taperedCapsule(v3(0, -0.02, 0), v3(0, -l, 0), 0.040, 0.038), ellipsoid(0, -l, -0.006, 0.041, 0.043, 0.047));
const sockAt = (l) => (p) => mix3(COAT, SOCKS, step01(-l * 0.02, -l * 0.85, p.y));

// What only the smith gets to see: a pale sole, and the frog in it.
const soleShape = new THREE.Shape().absarc(0, 0, 0.066, 0, Math.PI * 2);
const frogShape = new THREE.Shape([[-0.024, -0.060], [0.024, -0.060], [0.006, 0.014], [-0.006, 0.014]].map(([x, z]) => new THREE.Vector2(x, z)));
const flatShape = (shape, below) => new THREE.ShapeGeometry(shape, 8).rotateX(Math.PI / 2).translate(0, -PASTERN - 0.012 - below, 0.010);

function hoofOf({ undercoat, strands }) {
  const pastern = taperedCapsule(v3(0, 0, 0), v3(0, -PASTERN + 0.075, 0), 0.040, 0.044);
  const hoof = (p) => Math.max(Math.hypot(p.x, p.z - 0.010) - (0.054 - 0.30 * (p.y + PASTERN - 0.078)), p.y + PASTERN - 0.078, -PASTERN - 0.012 - p.y);
  const feather = (p) => 0.050 * step01(0.03, -0.02, p.y) * step01(0.030, -0.035, p.z);
  return growCoat(new Figure()
    .sculpt(v3(0, -0.045, 0), pastern, SOCKS, { across: 14, down: 12, pile: (p) => 0.006 + feather(p), comb: DOWNWARD })
    .sculpt(v3(0, -PASTERN + 0.030, 0.008), hoof, HOOF, { across: 22, down: 18 })
    .add(flatShape(soleShape, 0.0008), HORN_SOLE)
    .add(flatShape(frogShape, 0.003), FROG)
    .build(undercoat), strands);
}

// One stride. Where every hoof is, as a share of it, and for how much of it a hoof is on the ground.
const WALK = { stride: 1.60, onGround: 0.62, lift: 0.09, bob: 0.010, nods: 0.050, starts: { frontLeft: 0.25, frontRight: 0.75, hindLeft: 0, hindRight: 0.5 } };
const TROT = { stride: 2.45, onGround: 0.43, lift: 0.19, bob: 0.030, nods: 0.012, starts: { frontLeft: 0.5, frontRight: 1, hindLeft: 0, hindRight: 0.5 } };
const GAITS = ['stride', 'onGround', 'lift', 'bob', 'nods'];
const TROTS_FROM = 2.1;

// A forefoot in the hand of a smith: how far behind the shoulder and how high the fetlock is, and how the sole looks up.
const RAISED = { back: -0.24, up: 0.60, out: 0.30, sole: 2.45 };

const HOOF_SHADE = { width: 0.30, length: 0.36, fadesOver: 0.16 };
const BODY_SHADE = { width: 1.05, length: 2.30, x: 0, z: 0 };

const share = (value) => value - Math.floor(value);

// The sole of a hoof, seen from the fetlock. What the smith nails on goes here.
export const SOLE = v3(0, -PASTERN - 0.012, 0.010);
const moist = () => villageMaterial({ vertexColors: true, roughness: 0.16 }, { isVan: true });

// Raudi, an Estonian horse of 145 centimetres.
export class Horse {
  constructor({ leather, fur = furMaterials(), eyes: gloss = moist() }) {
    const { undercoat: coat, strands } = fur;
    this.root = new THREE.Group();
    this.trunk = new THREE.Group();
    this.root.add(this.trunk);
    const furry = (parent, figure) => parent.add(growCoat(figure.build(coat), strands));
    furry(this.trunk, new Figure().sculpt(v3(0, 1.10, -0.04), torso, torsoColor, { across: 40, down: 32, reach: 1.1, pile: 0.017, comb: TAILWARD }));

    this.neck = new THREE.Group();
    this.neck.position.copy(NECK.at);
    furry(this.neck, new Figure()
      .sculpt(NECK.from.clone().lerp(NECK.to, 0.5), neckShape, COAT, { across: 22, down: 24, reach: 0.7, pile: 0.018, comb: TAILWARD })
      .sculpt(NECK.from.clone().lerp(NECK.to, 0.55).addScaledVector(crestward, 0.07), mane, maneColor, { across: 48, down: 42, reach: 0.7, pile: 0.026, comb: HANGING }));
    this.head = new THREE.Group();
    this.head.position.copy(HEAD.at);
    furry(this.head, this.sculptHead());
    this.head.add(bridle(leather));
    const eyes = new Figure();
    for (const side of [1, -1]) eyes.sculpt(v3(side * EYES.x, EYES.y, EYES.z), ellipsoid(side * EYES.x, EYES.y, EYES.z, EYES.radius, EYES.radius, EYES.radius), EYE, { across: 18, down: 12 });
    for (const side of [1, -1]) eyes.add(new THREE.SphereGeometry(0.0042, 8, 6).translate(side * (EYES.x + 0.0205), EYES.y + 0.0115, EYES.z + 0.0100), GLINT);
    this.head.add(eyes.build(gloss));
    this.ears = new THREE.Group();
    this.ears.position.set(0, EARS.y, EARS.z);
    furry(this.ears, this.sculptEars());
    this.head.add(this.ears);
    this.neck.add(this.head);
    this.trunk.add(this.neck);

    this.tail = new THREE.Group();
    this.tail.position.set(0, 1.265, -0.775);
    const hair = blend(0.05, taperedCapsule(v3(0, 0, 0.02), v3(0, -0.12, -0.085), 0.040, 0.062), taperedCapsule(v3(0, -0.12, -0.085), v3(0, -0.50, -0.105), 0.066, 0.082), taperedCapsule(v3(0, -0.50, -0.105), v3(0, -0.80, -0.060), 0.080, 0.016));
    furry(this.tail, new Figure().sculpt(v3(0, -0.38, -0.090), (p) => hair(p) - 0.014 * valueNoise(p.x * 70 + 40, p.z * 70 + p.y * 9 + 40), maneColor, { across: 26, down: 30, reach: 0.7, pile: 0.028, comb: HANGING }));
    this.trunk.add(this.tail);

    this.legs = Object.entries(LEGS).flatMap(([end, spec]) => [1, -1].map((side) => this.leg(end, spec, side, furry, fur)));
    Object.assign(this, { phase: 0, effort: 0, trots: 0, clock: 0, gaze: { turn: 0, drop: 0 }, alarm: 0, landed: [] });
    this.wanted = { turn: 0, drop: 0, alarm: 0, raises: null };
    this.shade = new ContactShadows([...this.legs.map(({ x, z, side }) => ({ ...HOOF_SHADE, x: side * x, z })), BODY_SHADE]);
    this.root.add(this.shade.mesh);
  }

  harnessUp(leather) {
    this.trunk.add(harness(leather));
  }

  sculptHead() {
    const pile = (p) => 0.011 * step01(0.40, 0.20, p.z) * step01(EYES.radius, EYES.radius * 2.6, Math.hypot(Math.abs(p.x) - EYES.x, p.y - EYES.y, p.z - EYES.z));
    const lid = (side) => ellipsoid(side * (EYES.x - 0.006), EYES.y + 0.010, EYES.z - 0.002, 0.024, 0.024, 0.032);
    const figure = new Figure().sculpt(v3(0, -0.030, 0.170), blend(0.02, headShape, lid(1), lid(-1)), headColor, { across: 44, down: 42, reach: 0.6, pile, comb: NOSE_TO_NAPE });
    for (const side of [1, -1]) {
      const nostril = v3(side * 0.039, -0.040, 0.497);
      figure.sculpt(nostril, ellipsoid(nostril.x, nostril.y, nostril.z, 0.0125, 0.0190, 0.0130), NOSTRIL, { across: 14, down: 10 });
      figure.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v3(0, -0.092, 0.508), v3(side * 0.030, -0.092, 0.488), v3(side * 0.048, -0.086, 0.440), v3(side * 0.056, -0.076, 0.395)]), 12, 0.0028, 5), NOSTRIL);
    }
    const forelock = blend(0.03, taperedCapsule(v3(0, 0.095, -0.030), v3(0.006, 0.085, 0.080), 0.040, 0.034), taperedCapsule(v3(0.006, 0.085, 0.080), v3(0.014, 0.052, 0.190), 0.032, 0.008));
    return figure.sculpt(v3(0.004, 0.085, 0.060), (p) => forelock(p) - 0.012 * strands(p), maneColor, { across: 20, down: 20, reach: 0.4, pile: 0.020, comb: v3(0, -0.2, 1.0) });
  }

  sculptEars() {
    const figure = new Figure();
    const up = v3(0, Math.cos(HEAD.nose), -Math.sin(HEAD.nose));
    for (const side of [1, -1]) {
      const root = v3(side * EARS.x, 0, 0);
      const middle = root.clone().addScaledVector(up, EARS.length * 0.45).add(v3(side * 0.010, 0, 0));
      const tip = root.clone().addScaledVector(up, EARS.length).add(v3(side * 0.004, 0, 0.012));
      const ear = blend(0.012, taperedCapsule(root, middle, 0.020, 0.028), taperedCapsule(middle, tip, 0.028, 0.004));
      const hollow = taperedCapsule(root.clone().addScaledVector(up, 0.02).add(v3(0, 0.012, 0.026)), tip.clone().add(v3(0, 0.004, 0.020)), 0.018, 0.008);
      figure.sculpt(middle, (p) => Math.max(ear(p), -hollow(p)), (p) => (hollow(p) < 0.004 ? MUZZLE : COAT), { across: 16, down: 16, reach: 0.2, pile: 0.007, comb: up });
    }
    return figure;
  }

  leg(end, spec, side, furry, fur) {
    const upper = new THREE.Group();
    const cannon = new THREE.Group();
    const foot = new THREE.Group();
    const { shape, reach } = upperLeg[end];
    const upperShape = shape(spec.upper);
    furry(upper, new Figure().sculpt(v3(0, -spec.upper * 0.45, 0.02), upperShape, (p) => mix3(COAT, BACK, 0.4 * step01(-0.35, -0.5, p.y)), { across: 20, down: 22, reach, pile: (p) => 0.003 + 0.010 * step01(-spec.upper, -spec.upper * 0.65, p.y), comb: DOWNWARD }));
    const below = cannonShape(spec.cannon);
    cannon.add(new Figure().sculpt(v3(0, -spec.cannon / 2, 0), below, sockAt(spec.cannon), { across: 18, down: 26, reach: 0.4 }).build(fur.undercoat));
    foot.add(hoofOf(fur));
    upper.rotation.order = 'ZXY';
    this.trunk.add(upper, cannon, foot);
    return { ...spec, side, name: `${end}${side > 0 ? 'Left' : 'Right'}`, upper, cannon, foot, upperLength: spec.upper, cannonLength: spec.cannon, raised: 0 };
  }

  // rolled: how far the ground has gone by since the last frame, in metres. Returns the hooves that have just come down.
  update(dt, speed, rolled) {
    this.clock += dt;
    this.trots = damp(this.trots, speed > TROTS_FROM ? 1 : 0, 4, dt);
    this.effort = damp(this.effort, clamp(Math.abs(speed) / 0.7, 0, 1), 7, dt);
    const [stride, onGround, lift, bob, nods] = GAITS.map((name) => lerp(WALK[name], TROT[name], this.trots));
    const before = this.phase;
    this.phase += rolled / stride;
    const { landed } = this;
    landed.length = 0;
    const beat = this.phase * Math.PI * 4;
    const breath = Math.sin(this.clock * 1.5);
    this.trunk.position.y = this.effort * bob * Math.cos(beat + 0.6) + 0.002 * breath;
    this.trunk.rotation.x = this.effort * 0.006 * Math.sin(beat);
    for (const [i, leg] of this.legs.entries()) {
      const start = lerp(WALK.starts[leg.name], TROT.starts[leg.name], this.trots);
      if (Math.floor(this.phase - start) > Math.floor(before - start) && this.effort > 0.3) landed.push(leg);
      leg.raised = damp(leg.raised, this.wanted.raises === leg.name ? 1 : 0, 3.2, dt);
      this.move(leg, share(this.phase - start), stride, onGround, lift);
      const nearness = clamp(1 - (leg.foot.position.y + this.trunk.position.y - FETLOCK.sunk) / HOOF_SHADE.fadesOver, 0.05, 1);
      this.shade.lay(i, HOOF_SHADE.width * nearness, HOOF_SHADE.length * nearness, leg.side * leg.x, leg.foot.position.z);
    }
    this.carryHead(dt, beat, nods);
    this.tail.rotation.set(0.10 * this.effort + 0.03 * breath, 0, 0.05 * Math.sin(this.phase * Math.PI * 2) * this.effort + 0.05 * Math.sin(this.clock * 0.9) * (1 - this.effort));
    return landed;
  }

  // A hoof stays where it stands while the body goes over it, and swings forward folded.
  move(leg, at, stride, onGround, lift) {
    const sweep = stride * onGround * this.effort;
    const isDown = at < onGround;
    const over = isDown ? at / onGround : (at - onGround) / (1 - onGround);
    const ahead = isDown ? 0.5 - over : smoothstep(0, 1, over) - 0.5;
    const folded = isDown ? 0 : Math.sin(Math.PI * over ** leg.folds.late) * this.effort;
    const standing = leg.bends > 0 ? 0.015 : -0.125;
    const z = lerp(leg.z + standing + ahead * sweep, leg.z + RAISED.back, leg.raised);
    const pivotZ = leg.z + ahead * leg.slides * this.effort;
    const walks = lerp(FETLOCK.sunk, FETLOCK.risen, clamp(4 * ahead * ahead, 0, 1) * this.effort + (1 - this.effort) * 0.35) + folded * lift * leg.folds.high - this.trunk.position.y;
    const fetlock = lerp(walks, RAISED.up, leg.raised);

    const [dy, dz] = [fetlock - leg.y, z - pivotZ];
    const far = clamp(Math.hypot(dy, dz), 0.3, leg.upperLength + leg.cannonLength - 0.002);
    const straight = Math.atan2(-dz, -dy);
    const inner = Math.acos(clamp((leg.upperLength ** 2 + far ** 2 - leg.cannonLength ** 2) / (2 * leg.upperLength * far), -1, 1));
    const thigh = straight - leg.bends * inner;
    leg.upper.position.set(leg.side * leg.x, leg.y, pivotZ);
    leg.upper.rotation.x = thigh;
    const knee = { y: leg.y - Math.cos(thigh) * leg.upperLength, z: pivotZ - Math.sin(thigh) * leg.upperLength };
    const end = { y: leg.y - Math.cos(straight) * far, z: pivotZ - Math.sin(straight) * far };
    const aside = RAISED.out * leg.raised;
    leg.upper.rotation.z = leg.side * aside;
    const outwards = (y) => leg.side * (leg.x + Math.sin(aside) * (leg.y - y));
    leg.cannon.position.set(outwards(knee.y), lerp(leg.y, knee.y, Math.cos(aside)), knee.z);
    leg.cannon.rotation.x = Math.atan2(knee.z - end.z, knee.y - end.y);
    leg.foot.position.set(outwards(end.y), end.y, end.z);
    const height = end.y + this.trunk.position.y;
    const planted = -Math.acos(clamp(height / PASTERN, -1, 1));
    leg.foot.rotation.x = lerp(isDown ? planted : lerp(planted, leg.cannon.rotation.x + 0.55, folded), RAISED.sole, leg.raised);
  }

  // wanted.drop: 1 has the nose at the snow. wanted.alarm: ears back and head up.
  carryHead(dt, beat, nods) {
    const { gaze, wanted } = this;
    gaze.turn = damp(gaze.turn, wanted.turn, 3.5, dt);
    gaze.drop = damp(gaze.drop, wanted.drop, 2.5, dt);
    this.alarm = damp(this.alarm, wanted.alarm, 5, dt);
    const { alarm } = this;
    const nod = nods * Math.sin(beat - 0.9) * this.effort + 0.012 * Math.sin(this.clock * 1.5);
    this.neck.rotation.set(0.06 * this.trots + nod + 1.15 * gaze.drop - 0.20 * alarm, gaze.turn * 0.55, 0);
    this.head.rotation.set(HEAD.nose - nod * 0.6 - 0.35 * gaze.drop - 0.10 * alarm, gaze.turn * 0.45, 0);
    this.ears.rotation.x = -0.75 * alarm + 0.05 * Math.sin(this.clock * 0.7) + 0.12 * Math.max(0, Math.sin(this.clock * 2.3) - 0.93) * 10;
  }
}
