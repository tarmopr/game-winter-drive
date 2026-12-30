import * as THREE from 'three';
import { valueNoise } from './util.js';
import { growCoat, makeStrands } from './fur.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const SKIN = [0.50, 0.27, 0.17];
const BEARD = [0.52, 0.49, 0.45];
const KNIT = [0.58, 0.51, 0.40];
export const PATTERN = [0.36, 0.035, 0.03];
const COAT = [0.050, 0.085, 0.10];
const TROUSERS = [0.045, 0.043, 0.048];
const BOOT = [0.110, 0.060, 0.032];
const SOLE = [0.018, 0.016, 0.015];
export const TONGUE = [0.52, 0.10, 0.11];
const EYE = [0.006, 0.005, 0.005];
const DOG_IRIS = [0.16, 0.070, 0.022];
const EAR_SHADE = [0.22, 0.075, 0.05];
const EYE_GLINT = [1.6, 1.6, 1.7];
export const BLACK_FUR = [0.020, 0.017, 0.016];
export const TAN_FUR = [0.30, 0.125, 0.045];
export const WHITE_FUR = [0.62, 0.57, 0.50];

export function shavenFace(figure, skin, hairColor) {
  const face = blend(0.03,
    ellipsoid(0, 0, -0.006, 0.073, 0.098, 0.088),
    ellipsoid(0, -0.052, 0.024, 0.052, 0.052, 0.060),
    ellipsoid(0, 0.028, 0.066, 0.046, 0.012, 0.016),
    taperedCapsule(v3(0, 0.014, 0.080), v3(0, -0.018, 0.098), 0.008, 0.014));
  figure.sculpt(v3(0, 0, 0), face, skin, { across: 48, down: 34 });
  for (const s of [-1, 1]) {
    figure.sculpt(v3(s * 0.027, 0.010, 0.078), ellipsoid(s * 0.027, 0.010, 0.078, 0.0075, 0.0075, 0.006), EYE, { across: 10, down: 8 });
    ear(figure, s, skin);
  }
  return headOfHair(figure, hairColor);
}

export function ear(figure, side, skin, headWidth = 1) {
  const s = side * headWidth;
  const shell = blend(0.008, ellipsoid(s * 0.080, 0.004, -0.010, 0.0075, 0.024, 0.0165), ellipsoid(s * 0.077, -0.020, -0.002, 0.0065, 0.011, 0.009));
  const hollow = ellipsoid(s * 0.091, 0.004, -0.007, 0.0075, 0.0145, 0.0090);
  const depth = (p) => step01(0, 0.004, -hollow(p) + 0.004);
  figure.sculpt(v3(s * 0.076, 0, -0.008), (p) => Math.max(shell(p), -hollow(p)), (p) => mix3(skin, EAR_SHADE, 0.55 * depth(p)), { across: 16, down: 14, reach: 0.08 });
}

// Goes round the ears, stops above the collar and leaves the face free.
function headOfHair(figure, colour) {
  const locks = (p) => valueNoise(Math.atan2(p.x, -p.z) * 13 + 60, p.y * 16 + 40) * 0.006;
  const cap = ellipsoid(0, 0.006, -0.012, 0.075, 0.098, 0.088);
  const face = ellipsoid(0, -0.030, 0.088, 0.110, 0.092, 0.098);
  const roundEars = (p) => Math.hypot(p.y + 0.004, p.z + 0.006) - 0.029;
  const neckline = (p) => -0.066 - p.y + 0.010 * Math.cos(p.x * 40);
  const isBeside = (p) => (Math.abs(p.x) > 0.045 ? -roundEars(p) : -1);
  return figure.sculpt(v3(0, 0.012, -0.022), (p) => Math.max(cap(p) - locks(p), -face(p), isBeside(p), neckline(p)), colour, { across: 60, down: 32, reach: 0.2 });
}

export function beardedFace(figure, skin, beardColor) {
  shavenFace(figure, skin, beardColor);
  const whiskers = (p) => valueNoise(p.x * 240 + 40, p.y * 90 + p.z * 160 + 40) * 0.005;
  const beard = blend(0.02,
    ellipsoid(0, -0.074, 0.040, 0.056, 0.050, 0.052),
    ellipsoid(0.026, -0.034, 0.082, 0.026, 0.010, 0.012),
    ellipsoid(-0.026, -0.034, 0.082, 0.026, 0.010, 0.012));
  return figure.sculpt(v3(0, -0.066, 0.040), (p) => beard(p) - whiskers(p), beardColor, { across: 60, down: 36 });
}

export function knittedHat(figure) {
  const ribs = (p, count, depth) => Math.cos(Math.atan2(p.x, p.z + 0.008) * count) * depth;
  const crown = ellipsoid(0, 0.040, -0.008, 0.089, 0.094, 0.103);
  figure.sculpt(v3(0, 0.055, -0.008), (p) => Math.max(crown(p) - ribs(p, 22, 0.0022), 0.036 - p.y), (p) => {
    const band = step01(0.074, 0.076, p.y) * step01(0.102, 0.100, p.y);
    const zigzag = Math.abs(((Math.atan2(p.x, p.z + 0.008) * 9) / Math.PI % 2 + 2) % 2 - 1) * 0.018 + 0.079;
    return mix3(KNIT, PATTERN, band * (Math.abs(p.y - zigzag) < 0.006 ? 1 : 0.0) + step01(0.103, 0.104, p.y) * step01(0.109, 0.108, p.y));
  }, { across: 176, down: 60 });
  const cuff = (p) => Math.hypot(Math.max(0, Math.abs(p.y - 0.044) - 0.016), Math.max(0, Math.hypot(p.x, (p.z + 0.008) * 0.86) - 0.089)) - 0.008;
  figure.sculpt(v3(0, 0.044, -0.008), (p) => cuff(p) - ribs(p, 30, 0.0022), KNIT, { across: 180, down: 26 });
  figure.sculpt(v3(0, 0.150, -0.010), (p) => ellipsoid(0, 0.150, -0.010, 0.030, 0.027, 0.030)(p) - valueNoise(p.x * 190 + 9, p.y * 190 + p.z * 230 + 30) * 0.010, PATTERN, { across: 40, down: 26 });
  return figure;
}

// What the driver wears when seen on foot.
export const DRIVER = { cloth: COAT, trim: PATTERN, scarf: [PATTERN, KNIT], trousers: TROUSERS, mitten: PATTERN, hat: 'knitted', beard: BEARD, length: 0.10 };

function driverBody() {
  const figure = new Figure();
  const quilting = (p) => Math.abs(Math.sin(p.y * 78)) * 0.006;
  const torso = blend(0.06,
    ellipsoid(0, 0.86, -0.075, 0.180, 0.170, 0.105),
    ellipsoid(0.145, 0.945, -0.070, 0.070, 0.055, 0.070),
    ellipsoid(-0.145, 0.945, -0.070, 0.070, 0.055, 0.070));
  figure.sculpt(v3(0, 0.88, -0.072), (p) => torso(p) - quilting(p), COAT, { across: 60, down: 60 });
  for (const s of [-1, 1]) {
    const elbow = v3(s * 0.225, 0.885, 0.08);
    const wrist = v3(s * 0.145, 0.955, 0.245);
    figure.sculpt(v3(s * 0.205, 0.915, 0.0), (p) => taperedCapsule(v3(s * 0.185, 0.945, -0.06), elbow, 0.052, 0.045)(p) - quilting(p), COAT, { across: 22, down: 26 });
    figure.sculpt(elbow.clone().lerp(wrist, 0.5), taperedCapsule(elbow, wrist, 0.044, 0.033), COAT, { across: 20, down: 24 });
    const mitten = blend(0.015, ellipsoid(s * 0.132, 0.972, 0.272, 0.028, 0.036, 0.030), ellipsoid(s * 0.112, 0.985, 0.258, 0.013, 0.020, 0.013));
    figure.sculpt(v3(s * 0.132, 0.972, 0.272), mitten, PATTERN, { across: 24, down: 18 });
  }
  const scarfColor = (p) => (Math.sin(Math.atan2(p.x, p.z + 0.06) * 14 + p.y * 60) > 0.55 ? KNIT : PATTERN);
  const wrap = (radius, tube, y, tilt) => figure.add(new THREE.TorusGeometry(radius, tube, 12, 60).rotateX(Math.PI / 2 + tilt).translate(0, y, -0.052), scarfColor);
  wrap(0.074, 0.027, 1.004, 0.12);
  wrap(0.066, 0.024, 1.034, -0.10);
  figure.sculpt(v3(0.060, 0.93, 0.030), blend(0.01, taperedCapsule(v3(0.045, 0.99, 0.020), v3(0.062, 0.86, 0.042), 0.022, 0.026)), scarfColor, { across: 16, down: 24 });
  return figure;
}

// Sitting on a cushion, with both boots on the floor by the pedals.
function driverLegs() {
  const figure = new Figure();
  const seat = blend(0.05, ellipsoid(0, 0.695, -0.085, 0.165, 0.090, 0.115), ellipsoid(0, 0.660, -0.040, 0.150, 0.070, 0.110));
  figure.sculpt(v3(0, 0.69, -0.07), seat, COAT, { across: 36, down: 26 });
  for (const s of [-1, 1]) {
    const [hip, knee, ankle] = [v3(s * 0.085, 0.665, -0.05), v3(s * 0.125, 0.655, 0.340), v3(s * 0.120, 0.265, 0.385)];
    figure.sculpt(hip.clone().lerp(knee, 0.5), taperedCapsule(hip, knee, 0.082, 0.063), TROUSERS, { across: 24, down: 24, reach: 0.4 });
    figure.sculpt(knee.clone().lerp(ankle, 0.45), taperedCapsule(knee, ankle, 0.063, 0.048), TROUSERS, { across: 20, down: 26, reach: 0.4 });
    const boot = blend(0.03, taperedCapsule(ankle.clone().setY(0.34), ankle, 0.060, 0.056), ellipsoid(ankle.x, 0.195, ankle.z + 0.075, 0.050, 0.045, 0.115));
    figure.sculpt(v3(ankle.x, 0.235, ankle.z + 0.03), (p) => Math.max(boot(p), 0.152 - p.y), (p) => (p.y < 0.172 ? SOLE : BOOT), { across: 28, down: 26, reach: 0.4 });
  }
  return figure;
}

export function dogFur(p) {
  const blaze = step01(0.016, 0.010, Math.abs(p.x)) * step01(-0.02, 0.02, p.z);
  const muzzle = step01(0.074, 0.090, p.z);
  const cheek = step01(0.012, -0.006, p.y) * step01(-0.05, -0.01, p.z);
  const brow = step01(0.010, 0.007, Math.hypot(Math.abs(p.x) - 0.026, p.y - 0.036)) * step01(0.02, 0.03, p.z);
  return mix3(mix3(BLACK_FUR, TAN_FUR, Math.max(cheek, brow)), WHITE_FUR, Math.max(blaze, muzzle));
}

const DOG_EYE = v3(0.030, 0.018, 0.052);
const BACKWARD = v3(0, -0.2, -1);
const DOWNWARD = v3(0, -1, -0.1);

function headPile(p) {
  const toEye = Math.hypot(Math.abs(p.x) - DOG_EYE.x, p.y - DOG_EYE.y, p.z - DOG_EYE.z);
  return 0.0065 * step01(0.012, 0.026, toEye) * step01(0.150, 0.085, p.z);
}

function dogHead() {
  const figure = new Figure();
  const coat = (p) => valueNoise(p.x * 260 + 50, p.y * 200 + p.z * 90 + 50) * 0.0025;
  const skull = blend(0.030,
    ellipsoid(0, 0.012, -0.004, 0.056, 0.052, 0.066),
    ellipsoid(0, -0.018, 0.030, 0.044, 0.032, 0.044),
    taperedCapsule(v3(0, -0.010, 0.052), v3(0, -0.018, 0.122), 0.029, 0.021));
  figure.sculpt(v3(0, 0, 0.012), (p) => skull(p) - coat(p), dogFur, { across: 72, down: 48, pile: headPile, comb: BACKWARD });
  figure.sculpt(v3(0, -0.004, 0.140), ellipsoid(0, -0.004, 0.140, 0.012, 0.009, 0.009), EYE, { across: 14, down: 10 });
  for (const s of [-1, 1]) {
    const eye = DOG_EYE.clone().setX(s * DOG_EYE.x);
    const pupil = (p) => mix3(DOG_IRIS, EYE, step01(0.0062, 0.0052, Math.hypot(p.x - eye.x - s * 0.0022, p.y - eye.y)));
    figure.sculpt(eye, ellipsoid(eye.x, eye.y, eye.z, 0.0115, 0.0105, 0.0105), pupil, { across: 24, down: 20 });
    const glint = v3(eye.x + s * 0.0040, eye.y + 0.0042, eye.z + 0.0088);
    figure.sculpt(glint, ellipsoid(glint.x, glint.y, glint.z, 0.0022, 0.0022, 0.0018), EYE_GLINT, { across: 8, down: 6 });
  }
  return figure;
}

const EAR_ROOT = v3(0.047, 0.036, -0.008);

function dogEar(s) {
  const at = (x, y, z) => v3(s * x - s * EAR_ROOT.x, y - EAR_ROOT.y, z - EAR_ROOT.z);
  const lobe = at(0.068, -0.026, 0.004);
  const ear = blend(0.02,
    taperedCapsule(at(0.045, 0.040, -0.012), at(0.064, 0.018, -0.004), 0.014, 0.017),
    ellipsoid(lobe.x, lobe.y, lobe.z, 0.0095, 0.052, 0.031));
  return new Figure().sculpt(at(0.066, -0.006, 0), ear, (p) => mix3(TAN_FUR, BLACK_FUR, step01(-0.081, -0.016, p.y) * 0.75), { across: 34, down: 34, pile: 0.0045, comb: DOWNWARD });
}

function dogJaw() {
  const jaw = taperedCapsule(v3(0, 0, 0), v3(0, -0.004, 0.056), 0.019, 0.013);
  const tongue = blend(0.008, ellipsoid(0, 0.010, 0.040, 0.012, 0.0045, 0.034), ellipsoid(0, -0.004, 0.074, 0.013, 0.015, 0.005));
  return new Figure()
    .sculpt(v3(0, -0.002, 0.028), jaw, WHITE_FUR, { across: 22, down: 18 })
    .sculpt(v3(0, 0.008, 0.052), tongue, TONGUE, { across: 20, down: 16 });
}

function dogBody() {
  const figure = new Figure();
  const coat = (p) => valueNoise(p.x * 160 + 50, p.y * 80 + p.z * 160 + 50) * 0.006;
  const chest = blend(0.05,
    ellipsoid(0, 0.915, -0.095, 0.092, 0.120, 0.100),
    ellipsoid(0, 0.950, -0.045, 0.066, 0.080, 0.062),
    taperedCapsule(v3(0, 0.975, -0.070), v3(0, 1.075, -0.040), 0.060, 0.046));
  figure.sculpt(v3(0, 0.96, -0.075), (p) => chest(p) - coat(p), (p) => mix3(BLACK_FUR, WHITE_FUR, step01(0.050, 0.036, Math.abs(p.x)) * step01(-0.03, -0.005, p.z)), { across: 56, down: 48, pile: 0.011, comb: DOWNWARD });
  figure.add(new THREE.TorusGeometry(0.0535, 0.0085, 10, 40).rotateX(Math.PI / 2 + 0.28).translate(0, 1.036, -0.054), PATTERN);
  figure.sculpt(v3(0, 1.006, 0.006), ellipsoid(0, 1.006, 0.006, 0.010, 0.011, 0.004), [0.55, 0.36, 0.10], { across: 14, down: 10 });
  return figure;
}

// Sits the way dogs do: haunches down, front legs straight.
function dogForelegs() {
  const figure = new Figure();
  for (const s of [-1, 1]) {
    const [shoulder, paw] = [v3(s * 0.052, 0.860, -0.040), v3(s * 0.050, 0.612, 0.018)];
    figure.sculpt(shoulder.clone().lerp(paw, 0.5), taperedCapsule(shoulder, paw, 0.036, 0.021), (p) => mix3(TAN_FUR, WHITE_FUR, step01(0.720, 0.680, p.y)), { across: 20, down: 28, pile: 0.006, comb: DOWNWARD, reach: 0.3 });
    figure.sculpt(v3(s * 0.050, 0.602, 0.036), ellipsoid(s * 0.050, 0.602, 0.036, 0.026, 0.019, 0.036), WHITE_FUR, { across: 18, down: 12, pile: 0.003 });
  }
  return figure;
}

function dogHaunches() {
  const figure = new Figure();
  const coat = (p) => valueNoise(p.x * 160 + 50, p.y * 80 + p.z * 160 + 50) * 0.006;
  const back = blend(0.05, taperedCapsule(v3(0, 0.900, -0.110), v3(0, 0.700, -0.185), 0.092, 0.098), ellipsoid(0, 0.670, -0.190, 0.088, 0.075, 0.085));
  figure.sculpt(v3(0, 0.78, -0.150), (p) => back(p) - coat(p), BLACK_FUR, { across: 44, down: 40, pile: 0.011, comb: DOWNWARD });
  for (const s of [-1, 1]) {
    const thigh = blend(0.03, ellipsoid(s * 0.088, 0.680, -0.120, 0.046, 0.088, 0.092), taperedCapsule(v3(s * 0.100, 0.630, -0.080), v3(s * 0.104, 0.612, -0.010), 0.036, 0.026));
    figure.sculpt(v3(s * 0.092, 0.665, -0.100), (p) => thigh(p) - coat(p), (p) => mix3(BLACK_FUR, TAN_FUR, step01(0.655, 0.625, p.y)), { across: 26, down: 26, pile: 0.008, comb: DOWNWARD });
    figure.sculpt(v3(s * 0.105, 0.602, 0.012), ellipsoid(s * 0.105, 0.602, 0.012, 0.027, 0.020, 0.042), WHITE_FUR, { across: 18, down: 12, pile: 0.003 });
  }
  const tail = blend(0.03, taperedCapsule(v3(0, 0.625, -0.255), v3(0.130, 0.602, -0.245), 0.026, 0.024), taperedCapsule(v3(0.130, 0.602, -0.245), v3(0.185, 0.602, -0.140), 0.024, 0.012));
  return figure.sculpt(v3(0.10, 0.605, -0.230), tail, (p) => mix3(BLACK_FUR, WHITE_FUR, step01(-0.175, -0.150, p.z)), { across: 26, down: 24, pile: 0.012, comb: BACKWARD, reach: 0.35 });
}

const DOG_SEAT = -0.31;
const SITS_TALLER = 0.045;
const PAPER = [0.52, 0.50, 0.44];
const INK = [0.07, 0.07, 0.075];
const DOG_HIP = v3(0, 0.80, -0.09);

// One foreleg, reaching from the shoulder as far as the wheel is away in most cars.
const REACH = 0.40;
const PAWS_APART = 0.72;
const PAWS_TURN = 0.6;
const PAW_ABOVE_RIM = 0.022;

function pawOnWheel() {
  const paw = v3(0, 0, REACH);
  return new Figure()
    .sculpt(v3(0, 0, REACH / 2), taperedCapsule(v3(0, 0, 0), paw, 0.036, 0.021), (p) => mix3(TAN_FUR, WHITE_FUR, step01(REACH - 0.13, REACH - 0.08, p.z)), { across: 20, down: 32, pile: 0.006, comb: v3(0, 0, 1), reach: 0.3 })
    .sculpt(paw, ellipsoid(0, 0.006, REACH + 0.006, 0.026, 0.022, 0.030), WHITE_FUR, { across: 20, down: 14, pile: 0.004 });
}

// Printed on both sides, so that people outside can read the back page.
function newspaper() {
  const figure = new Figure();
  const print = (p) => {
    const row = ((p.y + 1) * 62) % 1;
    const isColumn = Math.abs(Math.abs(p.x) % 0.062 - 0.031) < 0.024;
    const isHeading = p.y > 0.085 && p.y < 0.108 && Math.abs(p.x) < 0.13;
    const isPicture = p.y > 0.005 && p.y < 0.062 && p.x > 0.02 && p.x < 0.125;
    return isHeading || isPicture || (p.y < 0.07 && row < 0.42 && isColumn) ? INK : PAPER;
  };
  for (const s of [-1, 1]) figure.add(new THREE.BoxGeometry(0.155, 0.25, 0.002, 60, 120, 1).translate(s * 0.0775, 0, 0).rotateY(s * 0.24), print);
  return figure;
}

export class Occupants {
  constructor(material, cabinLighting, root) {
    const strands = makeStrands({ isCar: true, ambient: 1, ...cabinLighting });
    const part = (figure, position, parent) => {
      const pivot = new THREE.Group();
      const mesh = figure.build(material);
      pivot.position.copy(position);
      pivot.add(figure.isFurry ? growCoat(mesh, strands) : mesh);
      parent.add(pivot);
      return pivot;
    };
    this.isSeenFromWithin = false;
    this.cab = new THREE.Group();
    root.add(this.cab);
    this.driver = new THREE.Group();
    this.cab.add(this.driver);
    this.driverBody = part(driverBody(), v3(0, 0, 0), this.driver);
    this.legs = [part(driverLegs(), v3(0, 0, 0), this.driver)];
    this.driverHead = part(knittedHat(beardedFace(new Figure(), SKIN, BEARD)), v3(0, 1.120, -0.045), this.driver);
    this.newspaper = part(newspaper(), v3(0, 0.985, 0.300), this.driver);
    this.newspaper.rotation.x = -0.30;

    this.dogSide = new THREE.Group();
    this.cab.add(this.dogSide);
    this.paws = [-1, 1].map((side) => ({ side, pivot: part(pawOnWheel(), v3(DOG_SEAT + side * 0.055, 0.955, 0.010), this.dogSide) }));
    this.dog = new THREE.Group();
    this.dog.position.copy(DOG_HIP).setX(DOG_SEAT);
    this.dogSide.add(this.dog);
    const torso = part(dogBody(), DOG_HIP.clone().negate(), this.dog);
    this.legs.push(part(dogHaunches(), v3(0, 0, 0), torso));
    this.forelegs = part(dogForelegs(), v3(0, 0, 0), torso);
    this.dogHead = part(dogHead(), v3(0, 1.118, -0.022), torso);
    this.dogEars = [1, -1].map((s) => ({ side: s, pivot: part(dogEar(s), v3(s * EAR_ROOT.x, EAR_ROOT.y, EAR_ROOT.z), this.dogHead) }));
    this.dogJaw = part(dogJaw(), v3(0, -0.030, 0.052), this.dogHead);
  }

  sitIn(seats, wheel) {
    this.seats = seats;
    this.wheel = wheel;
    this.cab.position.set(0, seats.lift, seats.ahead);
    this.changeSeats(this.dogDrives ?? false);
  }

  // The driver sees neither the back of the own head nor the own chest, but everybody's knees.
  showFrom(isWithin, wheel) {
    this.isSeenFromWithin = isWithin;
    this.wheel = wheel;
    this.showParts();
  }

  showParts() {
    const { isSeenFromWithin: isWithin, dogDrives } = this;
    const showsLegs = isWithin || Boolean(this.seats.legroom);
    this.driverHead.visible = this.driverBody.visible = !isWithin;
    this.newspaper.visible = dogDrives && !isWithin;
    for (const legs of this.legs) legs.visible = showsLegs;
    this.forelegs.visible = showsLegs && !dogDrives;
    for (const { pivot } of this.paws) pivot.visible = dogDrives;
  }

  // The forelegs stretch to the rim of whatever wheel there is, and turn it a little way.
  layPawsOnWheel(steer) {
    const { x, y, z, tilt, radius } = this.wheel;
    for (const { side, pivot } of this.paws) {
      const angle = steer * PAWS_TURN - side * PAWS_APART;
      const up = Math.cos(angle) * radius;
      const way = v3(DOG_SEAT - (x - this.seats.driver) - Math.sin(angle) * radius, y + up * Math.cos(tilt) + PAW_ABOVE_RIM, z + up * Math.sin(tilt)).sub(pivot.position);
      const length = way.length();
      pivot.scale.z = length / REACH;
      pivot.rotation.set(-Math.asin(way.y / length), Math.atan2(way.x, way.z), 0, 'YXZ');
    }
  }

  changeSeats(dogDrives) {
    this.dogDrives = dogDrives;
    const { driver, dog } = this.seats;
    this.driver.position.x = dogDrives ? dog : driver;
    this.dogSide.scale.x = dogDrives ? -1 : 1;
    this.dogSide.position.x = dogDrives ? driver + DOG_SEAT : dog - DOG_SEAT;
    this.showParts();
  }

  pose({ steer, bodyRoll }, dog) {
    const { clock, out, sleep, isDriving = false } = dog;
    if (isDriving !== this.dogDrives) this.changeSeats(isDriving);
    const shakes = dog.driverShake * 0.22 * Math.sin(clock * 11);
    if (isDriving) {
      this.layPawsOnWheel(steer);
      this.driverHead.rotation.set(0.30 - dog.driverGlance * 0.28, 0.10 * Math.sin(clock * 0.9) + dog.driverGlance * 0.95 + shakes, bodyRoll * 1.6);
    } else this.driverHead.rotation.set(0.02, steer * 0.55 - dog.driverGlance * 0.95 + shakes, bodyRoll * 1.6);

    const mirrored = isDriving ? -1 : 1;
    const lean = dog.lean * mirrored;
    const roll = bodyRoll * mirrored;
    const bounce = dog.bounce * Math.abs(Math.sin(clock * 9)) * 0.022;
    const breath = Math.sin(clock * (dog.jaw > 0.1 ? 13 : 2.2)) * 0.003;
    this.dog.position.set(DOG_SEAT - out * 0.25 + dog.toDriver * 0.16 + lean, DOG_HIP.y + (isDriving ? SITS_TALLER : 0) + out * 0.05 + bounce + breath - sleep * 0.035, DOG_HIP.z + out * 0.20 + dog.toDriver * 0.10 + dog.surge);
    this.dog.rotation.set(dog.surge * 2.2 + dog.toDriver * 0.25 + sleep * 0.12, out * -0.25, -lean * 3.2 + out * 0.78 - dog.toDriver * 0.42 + roll);

    const nod = dog.snap * 0.32;
    this.dogHead.rotation.set(dog.pitch - nod, dog.yaw, dog.roll - out * 0.70 + dog.toDriver * 0.2 - lean * 2);
    this.dogJaw.rotation.x = dog.jaw + dog.snap * 0.5;
    const flutter = dog.flap * (0.75 + 0.22 * Math.sin(clock * 19) + 0.12 * Math.sin(clock * 31));
    for (const { side, pivot } of this.dogEars) {
      pivot.rotation.set(flutter * 1.5, 0, side * (dog.ears * 0.5 + flutter * 0.45 + 0.10 * Math.abs(lean) * 10 + bounce * 14));
    }
  }
}
