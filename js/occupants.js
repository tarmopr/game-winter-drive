import * as THREE from 'three';
import { valueNoise } from './util.js';
import { growCoat, makeStrands } from './fur.js';
import { SeatedMuri, pawOnWheel, REACH } from './muri.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const SKIN = [0.50, 0.27, 0.17];
const BEARD = [0.52, 0.49, 0.45];
const KNIT = [0.58, 0.51, 0.40];
export const PATTERN = [0.36, 0.035, 0.03];
const COAT = [0.050, 0.085, 0.10];
const TROUSERS = [0.045, 0.043, 0.048];
const BOOT = [0.110, 0.060, 0.032];
const SOLE = [0.018, 0.016, 0.015];
const EYE = [0.006, 0.005, 0.005];
const BLINK = 0.13;
const EAR_SHADE = [0.22, 0.075, 0.05];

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

// Eyelids for either of the two faces: they blink now and then, or stay shut.
export class Eyelids {
  constructor(head, material, skin) {
    const lids = new Figure();
    const lid = skin.map((c) => c * 0.88);
    for (const s of [-1, 1]) lids.sculpt(v3(s * 0.027, 0.010, 0.0785), ellipsoid(s * 0.027, 0.010, 0.0785, 0.0108, 0.0092, 0.0078), (p) => (p.y < 0.0062 ? EYE : lid), { across: 20, down: 18 });
    this.mesh = lids.build(material);
    this.mesh.visible = false;
    head.add(this.mesh);
    this.blinksIn = Math.random() * 4;
  }

  update(dt, areShut) {
    this.blinksIn -= dt;
    if (this.blinksIn < -BLINK) this.blinksIn = 1.8 + Math.random() * 3.6;
    this.mesh.visible = areShut || this.blinksIn < 0;
  }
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
  }, { across: 176, down: 60, finerBy: 1 });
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

// Between the door and the glass, a little ahead of whoever sits there.
function sillOf(shape, { dog, lift, ahead }) {
  if (!shape.paneHeights) return null;
  const [belt] = shape.paneHeights;
  return v3(-shape.cabinX(CHIN_AT, belt) + 0.055 - dog, belt + 0.004 - lift, CHIN_AT - ahead);
}

const CHIN_AT = 0.09;
const PAPER = [0.52, 0.50, 0.44];
const INK = [0.07, 0.07, 0.075];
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

const DOG_SEAT = -0.31;
const PAWS_APART = 0.72;
const PAWS_TURN = 0.6;
const PAW_ABOVE_RIM = 0.022;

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
    this.muri = new SeatedMuri(part);
    this.muri.root.position.x = DOG_SEAT;
    this.dogSide.add(this.muri.root);
  }

  sitIn({ seats, shape }, wheel) {
    this.seats = seats;
    this.wheel = wheel;
    this.cab.position.set(0, seats.lift, seats.ahead);
    this.muri.sitBeside(sillOf(shape, seats), seats.leansOut);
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
    const { legroom = false, perch = 0 } = this.seats;
    const showsLegs = isWithin || legroom;
    const isInOpenAir = perch > 0;
    this.driverHead.visible = this.driverBody.visible = !isWithin;
    this.newspaper.visible = dogDrives && !isWithin;
    for (const legs of this.legs) legs.visible = showsLegs || (isInOpenAir && dogDrives);
    this.muri.showLegs(showsLegs || (isInOpenAir && !dogDrives), !dogDrives);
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
    const { driver, dog, perch = 0 } = this.seats;
    this.driver.position.set(dogDrives ? dog : driver, dogDrives ? perch : 0, 0);
    this.dogSide.scale.x = dogDrives ? -1 : 1;
    this.dogSide.position.set(dogDrives ? driver + DOG_SEAT : dog - DOG_SEAT, dogDrives ? 0 : perch, 0);
    this.showParts();
  }

  pose({ steer, bodyRoll }, dog) {
    const { clock, isDriving = false } = dog;
    if (isDriving !== this.dogDrives) this.changeSeats(isDriving);
    const shakes = dog.driverShake * 0.22 * Math.sin(clock * 11);
    if (isDriving) {
      this.layPawsOnWheel(steer);
      this.driverHead.rotation.set(0.30 - dog.driverGlance * 0.28, 0.10 * Math.sin(clock * 0.9) + dog.driverGlance * 0.95 + shakes, bodyRoll * 1.6);
    } else this.driverHead.rotation.set(0.02, steer * 0.55 - dog.driverGlance * 0.95 + shakes, bodyRoll * 1.6);

    const mirrored = isDriving ? -1 : 1;
    this.muri.pose(dog, { lean: dog.lean * mirrored, roll: bodyRoll * mirrored, isDriving });
  }
}
