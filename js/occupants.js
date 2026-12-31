import * as THREE from 'three';
import { valueNoise } from './util.js';
import { growCoat, makeStrands } from './fur.js';
import { SeatedMuri, pawOnWheel, REACH } from './muri.js';
import { DRIVER, driverBody, driverLegs, knittedHat } from './driverFigure.js';
import { Rider, dogGoggles, driverGoggles } from './rider.js';
import { placeOnRim } from './steeringGrips.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const SKIN = [0.50, 0.27, 0.17];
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
const PAWS = { apart: 0.72, turn: 0.6 };
const REACHES_FOR_BARS = 0.13;
const PAW_ABOVE_RIM = 0.022;
const HEAD = v3(0, 1.120, -0.045);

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
    this.driverHead = part(knittedHat(beardedFace(new Figure(), SKIN, DRIVER.beard)), HEAD, this.driver);
    this.newspaper = part(newspaper(), v3(0, 0.985, 0.300), this.driver);
    this.newspaper.rotation.x = -0.30;

    this.dogSide = new THREE.Group();
    this.cab.add(this.dogSide);
    this.paws = [-1, 1].map((side) => ({ side, pivot: part(pawOnWheel(), v3(DOG_SEAT + side * 0.055, 0.955, 0.010), this.dogSide) }));
    this.muri = new SeatedMuri(part);
    this.part = part;
    this.muri.root.position.x = DOG_SEAT;
    this.dogSide.add(this.muri.root);
  }

  sitIn({ seats, shape }, wheel) {
    this.seats = seats;
    this.wheel = wheel;
    this.cab.position.set(0, seats.lift, seats.ahead);
    if (seats.astride && !this.rider) this.fitOutRider();
    this.muri.sitBeside(sillOf(shape, seats), seats.leansOut);
    this.changeSeats(this.dogDrives ?? false);
  }

  // Somebody who rides instead of sitting has legs, arms and glasses of another kind. They are sewn when they are first wanted.
  fitOutRider() {
    this.rider = new Rider(this.part, this.driver);
    this.goggles = [this.part(driverGoggles(), v3(), this.driverHead), this.part(dogGoggles(), v3(), this.muri.head)];
  }

  // The driver sees neither the back of the own head nor the own chest, but everybody's knees.
  showFrom(isWithin, wheel) {
    this.isSeenFromWithin = isWithin;
    this.wheel = wheel;
    this.showParts();
  }

  showParts() {
    const { isSeenFromWithin: isWithin, dogDrives } = this;
    const { legroom = false, perch = 0, astride = false } = this.seats;
    const showsLegs = !astride && (isWithin || legroom);
    const isInOpenAir = perch > 0;
    const rides = astride && !dogDrives;
    this.driverHead.visible = !isWithin;
    this.driverBody.visible = !isWithin && !rides;
    if (this.rider) this.rider.root.visible = rides;
    this.rider?.showFrom(isWithin);
    for (const pair of this.goggles ?? []) pair.visible = astride;
    this.newspaper.visible = dogDrives && !isWithin;
    for (const legs of this.legs) legs.visible = showsLegs || (isInOpenAir && dogDrives);
    this.muri.showLegs(showsLegs || (isInOpenAir && !dogDrives) || (astride && dogDrives), !dogDrives);
    for (const { pivot } of this.paws) pivot.visible = dogDrives;
  }

  // The forelegs stretch to the rim of whatever wheel there is, and turn it a little way.
  layPawsOnWheel(steer) {
    const { seats, wheel: { paws = PAWS, ...wheel } } = this;
    for (const { side, pivot } of this.paws) {
      const at = placeOnRim({ ...wheel, ...paws }, steer * paws.turn - side * paws.apart);
      const way = v3(DOG_SEAT - (at.x - seats.driver), at.y + PAW_ABOVE_RIM, at.z - this.dogSide.position.z).sub(pivot.position);
      const length = way.length();
      pivot.scale.z = length / REACH;
      pivot.rotation.set(-Math.asin(way.y / length), Math.atan2(way.x, way.z), 0, 'YXZ');
    }
  }

  changeSeats(dogDrives) {
    this.dogDrives = dogDrives;
    const { driver, dog, perch = 0, astride = false } = this.seats;
    this.driver.position.set(dogDrives ? dog : driver, dogDrives ? perch : 0, 0);
    this.dogSide.scale.x = dogDrives ? -1 : 1;
    this.dogSide.position.set(dogDrives ? driver + DOG_SEAT : dog - DOG_SEAT, dogDrives ? 0 : perch, dogDrives && astride ? REACHES_FOR_BARS : 0);
    this.showParts();
  }

  pose(state, dog) {
    const { steer, bodyRoll } = state;
    const { clock, isDriving = false } = dog;
    if (isDriving !== this.dogDrives) this.changeSeats(isDriving);
    const shakes = dog.driverShake * 0.22 * Math.sin(clock * 11);
    if (isDriving) {
      this.layPawsOnWheel(steer);
      this.driverHead.rotation.set(0.30 - dog.driverGlance * 0.28, 0.10 * Math.sin(clock * 0.9) + dog.driverGlance * 0.95 + shakes, bodyRoll * 1.6);
    } else this.driverHead.rotation.set(0.02, steer * 0.55 - dog.driverGlance * 0.95 + shakes, bodyRoll * 1.6);
    this.driverHead.position.copy(HEAD);
    if (this.rider?.root.visible) this.rider.ride(this.wheel, state, this.driverHead);

    const mirrored = isDriving ? -1 : 1;
    this.muri.pose(dog, { lean: dog.lean * mirrored, roll: bodyRoll * mirrored, isDriving });
  }
}
