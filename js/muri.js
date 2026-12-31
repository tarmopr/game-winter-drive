import * as THREE from 'three';
import { valueNoise, clamp, lerp } from './util.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const EYE = [0.006, 0.005, 0.005];
const IRIS = [0.16, 0.070, 0.022];
const EYE_GLINT = [1.6, 1.6, 1.7];
const COLLAR = [0.36, 0.035, 0.03];
const TAG = [0.55, 0.36, 0.10];
export const TONGUE = [0.52, 0.10, 0.11];
export const BLACK_FUR = [0.020, 0.017, 0.016];
export const TAN_FUR = [0.30, 0.125, 0.045];
export const WHITE_FUR = [0.62, 0.57, 0.50];

export function dogFur(p) {
  const blaze = step01(0.016, 0.010, Math.abs(p.x)) * step01(-0.02, 0.02, p.z);
  const muzzle = step01(0.074, 0.090, p.z);
  const cheek = step01(0.012, -0.006, p.y) * step01(-0.05, -0.01, p.z);
  const brow = step01(0.010, 0.007, Math.hypot(Math.abs(p.x) - 0.026, p.y - 0.036)) * step01(0.02, 0.03, p.z);
  const lip = step01(0.0050, 0.0020, Math.abs(p.y + 0.0325)) * step01(0.055, 0.070, p.z);
  return mix3(mix3(mix3(BLACK_FUR, TAN_FUR, Math.max(cheek, brow)), WHITE_FUR, Math.max(blaze, muzzle)), BLACK_FUR, 0.85 * lip);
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
  figure.sculpt(v3(0, -0.007, 0.1345), ellipsoid(0, -0.007, 0.1345, 0.0135, 0.0095, 0.0100), EYE, { across: 18, down: 14 });
  for (const s of [-1, 1]) {
    const eye = DOG_EYE.clone().setX(s * DOG_EYE.x);
    const pupil = (p) => mix3(IRIS, EYE, step01(0.0062, 0.0052, Math.hypot(p.x - eye.x - s * 0.0022, p.y - eye.y)));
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
  return new Figure().sculpt(v3(0, -0.002, 0.028), jaw, WHITE_FUR, { across: 22, down: 18 });
}

function dogTongue() {
  const tongue = blend(0.008, ellipsoid(0, 0.010, 0.040, 0.012, 0.0045, 0.034), ellipsoid(0, -0.004, 0.074, 0.013, 0.015, 0.005));
  return new Figure().sculpt(v3(0, 0.008, 0.052), tongue, TONGUE, { across: 20, down: 16 });
}

// Hangs from the upper edge of the eye, so that stretching it closes the eye.
const LID_ROOT = 0.0125;

function eyelid(s) {
  const lid = ellipsoid(0, -LID_ROOT, 0, 0.0142, 0.0132, 0.0132);
  return new Figure().sculpt(v3(0, -LID_ROOT, 0), lid, (p) => mix3(BLACK_FUR, TAN_FUR, 0.55 * step01(-0.006, 0.008, s * p.x)), { across: 18, down: 14 });
}

const PANTS_FROM = 0.07;
const [BLINKS_EVERY, BLINK_SECONDS] = [4.3, 0.11];
const HIP = v3(0, 0.710, -0.170);
const NECK = v3(0, 0.965, -0.075);
const HEAD = v3(0, 1.118, -0.022);
const JAW = v3(0, -0.030, 0.052);
const CHIN = v3(0, -0.052, 0.075);
const SHOULDER = v3(0.052, 0.872, -0.045);
const [UPPER, FORE] = [0.135, 0.150];

const ruffled = (p) => valueNoise(p.x * 160 + 50, p.y * 80 + p.z * 160 + 50) * 0.006;

// The back goes along with the chest, down to where it bends.
function chest() {
  const front = blend(0.05,
    ellipsoid(0, 0.915, -0.095, 0.092, 0.120, 0.100),
    ellipsoid(0, 0.950, -0.045, 0.066, 0.080, 0.062),
    taperedCapsule(v3(0, 0.975, -0.070), v3(0, 1.005, -0.060), 0.060, 0.052));
  const back = taperedCapsule(v3(0, 0.900, -0.110), v3(0, 0.710, -0.180), 0.092, 0.103);
  return new Figure()
    .sculpt(v3(0, 0.96, -0.075), (p) => front(p) - ruffled(p), (p) => mix3(BLACK_FUR, WHITE_FUR, step01(0.050, 0.036, Math.abs(p.x)) * step01(-0.03, -0.005, p.z)), { across: 56, down: 48, pile: 0.011, comb: DOWNWARD })
    .sculpt(v3(0, 0.80, -0.145), (p) => back(p) - ruffled(p), BLACK_FUR, { across: 44, down: 40, pile: 0.011, comb: DOWNWARD });
}

function neck() {
  const shape = taperedCapsule(v3(0, 0.955, -0.077), v3(0, 1.078, -0.039), 0.061, 0.046);
  return new Figure()
    .sculpt(v3(0, 1.02, -0.058), (p) => shape(p) - ruffled(p), (p) => mix3(BLACK_FUR, WHITE_FUR, step01(0.034, 0.024, Math.abs(p.x)) * step01(-0.03, -0.005, p.z)), { across: 44, down: 34, pile: 0.010, comb: DOWNWARD })
    .add(new THREE.TorusGeometry(0.0535, 0.0085, 10, 40).rotateX(Math.PI / 2 + 0.28).translate(0, 1.036, -0.054), COLLAR)
    .sculpt(v3(0, 1.006, 0.006), ellipsoid(0, 1.006, 0.006, 0.010, 0.011, 0.004), TAG, { across: 14, down: 10 });
}

function haunches() {
  const figure = new Figure();
  const rump = ellipsoid(0, 0.670, -0.190, 0.092, 0.080, 0.088);
  figure.sculpt(v3(0, 0.670, -0.190), (p) => rump(p) - ruffled(p), BLACK_FUR, { across: 40, down: 30, pile: 0.011, comb: DOWNWARD });
  for (const s of [-1, 1]) {
    const thigh = blend(0.03, ellipsoid(s * 0.088, 0.680, -0.120, 0.046, 0.088, 0.092), taperedCapsule(v3(s * 0.100, 0.630, -0.080), v3(s * 0.104, 0.612, -0.010), 0.036, 0.026));
    figure.sculpt(v3(s * 0.092, 0.665, -0.100), (p) => thigh(p) - ruffled(p), (p) => mix3(BLACK_FUR, TAN_FUR, step01(0.655, 0.625, p.y)), { across: 26, down: 26, pile: 0.008, comb: DOWNWARD });
    figure.sculpt(v3(s * 0.105, 0.602, 0.012), ellipsoid(s * 0.105, 0.602, 0.012, 0.027, 0.020, 0.042), WHITE_FUR, { across: 18, down: 12, pile: 0.003 });
  }
  const tail = blend(0.03, taperedCapsule(v3(0, 0.625, -0.255), v3(0.130, 0.602, -0.245), 0.026, 0.024), taperedCapsule(v3(0.130, 0.602, -0.245), v3(0.185, 0.602, -0.140), 0.024, 0.012));
  return figure.sculpt(v3(0.10, 0.605, -0.230), tail, (p) => mix3(BLACK_FUR, WHITE_FUR, step01(-0.175, -0.150, p.z)), { across: 26, down: 24, pile: 0.012, comb: BACKWARD, reach: 0.35 });
}

const ALONG = v3(0, 0, 1);

function limb(length, from, to, colorAt, overhang = 0) {
  return new Figure().sculpt(v3(0, 0, length / 2), taperedCapsule(v3(0, 0, -overhang), v3(0, 0, length), from, to), colorAt, { across: 22, down: 30, pile: 0.006, comb: ALONG, reach: 0.3 });
}

const upperArm = () => limb(UPPER, 0.041, 0.027, (p) => mix3(BLACK_FUR, TAN_FUR, step01(0.02, 0.07, p.z)));
const forearm = () => limb(FORE, 0.027, 0.0175, (p) => mix3(TAN_FUR, WHITE_FUR, step01(0.050, 0.085, p.z)));

function paw() {
  const toes = blend(0.008, ellipsoid(0, 0, 0.014, 0.025, 0.019, 0.032), ...[-0.014, 0, 0.014].map((x) => ellipsoid(x, -0.003, 0.040, 0.0085, 0.012, 0.012)));
  return new Figure().sculpt(v3(0, 0, 0.014), toes, WHITE_FUR, { across: 26, down: 18, pile: 0.003, comb: ALONG });
}

const [shoulder, target, way, pole, elbow, elbowPoints] = Array.from({ length: 6 }, () => v3());

// Two joints that take the paw to where it wants to be, as far as it reaches.
class Foreleg {
  constructor(side, part, parent) {
    this.side = side;
    [this.upper, this.fore, this.paw] = [upperArm(), forearm(), paw()].map((figure) => part(figure, v3(), parent));
  }

  show(isShown) {
    for (const piece of [this.upper, this.fore, this.paw]) piece.visible = isShown;
  }

  reach(from, to, elbowSide, turned, drooping) {
    way.subVectors(to, from);
    const length = clamp(way.length(), Math.abs(FORE - UPPER) + 0.03, UPPER + FORE - 0.002);
    way.normalize();
    pole.copy(elbowSide).addScaledVector(way, -way.dot(elbowSide)).normalize();
    const bend = Math.acos((UPPER ** 2 + length ** 2 - FORE ** 2) / (2 * UPPER * length));
    elbow.copy(from).addScaledVector(way, Math.cos(bend) * UPPER).addScaledVector(pole, Math.sin(bend) * UPPER);
    this.upper.position.copy(from);
    this.upper.quaternion.setFromUnitVectors(ALONG, pole.subVectors(elbow, from).normalize());
    this.paw.position.copy(from).addScaledVector(way, length);
    this.fore.position.copy(elbow);
    this.fore.quaternion.setFromUnitVectors(ALONG, pole.subVectors(this.paw.position, elbow).normalize());
    this.paw.rotation.set(drooping, turned, 0, 'YXZ');
  }
}

const ON_SEAT = v3(0.050, 0.612, 0.018);
const LYING = v3(0.062, 0.618, 0.125);
const PAW_ON_SILL = v3(-0.030, 0.020, 0.075);
const ON_DRIVER = v3(0.405, 0.930, 0.165);
const ON_HORN = v3(0.600, 0.960, 0.360);
const HALFWAY_TO_DRIVER = 0.35;
const BACKWARDS = v3(0, -0.3, -1);
const DOWNWARDS = v3(0.2, -1, -0.35);
const AWAY_FROM_DOOR = v3(1, -0.35, -0.1);
const SITS_TALLER = 0.045;
const OUT_THROUGH_WINDOW = v3(-0.150, 0.140, 0.150);
const LEANS_OUT = 0.45;
const STRETCHES_NECK = 0.25;
const TOWARDS_DRIVER = v3(0.124, 0.030, 0.082);
const [HIPS_FOLLOW, HIPS_FOLLOW_OUT] = [0.35, 0.92];
const HIPS_RISE_OUT = 0.035;
const SINKS = 0.038;
const FARTHEST_SLIDE = 0.17;

// Muri on a seat, in the frame of that seat: the door is on the side of -x and the driver on the side of +x.
export class SeatedMuri {
  constructor(part) {
    this.root = new THREE.Group();
    this.hips = part(haunches(), v3(), this.root);
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.torso = part(chest(), HIP.clone().negate(), this.body);
    this.neck = new THREE.Group();
    this.neck.position.copy(NECK);
    this.torso.add(this.neck);
    part(neck(), NECK.clone().negate(), this.neck);
    this.head = part(dogHead(), HEAD.clone().sub(NECK), this.neck);
    this.ears = [1, -1].map((side) => ({ side, pivot: part(dogEar(side), v3(side * EAR_ROOT.x, EAR_ROOT.y, EAR_ROOT.z), this.head) }));
    this.jaw = part(dogJaw(), JAW, this.head);
    this.tongue = part(dogTongue(), v3(), this.jaw);
    this.lids = [1, -1].map((side) => part(eyelid(side), v3(side * DOG_EYE.x, DOG_EYE.y + LID_ROOT, DOG_EYE.z), this.head));
    this.forelegs = [-1, 1].map((side) => new Foreleg(side, part, this.root));
    this.sill = null;
    this.leansOut = 1;
  }

  // The sill is where a chin fits between the door and the glass, seen from the seat. A bus has none beside the conductor.
  // Who sits outside already has less far to lean.
  sitBeside(sill, leansOut = 1) {
    this.sill = sill;
    this.leansOut = leansOut;
  }

  showLegs(isShown, areForelegsFree) {
    this.hips.visible = isShown;
    this.showsForelegs = isShown && areForelegsFree;
    this.canLeanOut = areForelegsFree;
    for (const leg of this.forelegs) leg.show(this.showsForelegs);
  }

  pose(mood, { lean, roll, isDriving }) {
    const { clock, toDriver, sleep, surge } = mood;
    const out = mood.out * this.leansOut;
    const rest = this.sill ? mood.rest : 0;
    const lie = Math.max(mood.lie, mood.rest - rest);
    const bounce = mood.bounce * Math.abs(Math.sin(clock * 9)) * 0.022;
    const breath = Math.sin(clock * (mood.jaw > 0.1 ? 13 : 2.2)) * 0.003;
    this.body.position.copy(HIP).addScaledVector(OUT_THROUGH_WINDOW, out).addScaledVector(TOWARDS_DRIVER, toDriver);
    this.body.position.x += lean;
    this.body.position.y += (isDriving ? SITS_TALLER : 0) + bounce + breath - lie * SINKS;
    this.body.position.z += surge;
    this.body.rotation.set(surge * 3.2 + toDriver * 0.25 + lie * 1.02 + rest * 0.30 + out * LEANS_OUT, out * -0.25 - rest * 0.46, -lean * 2.5 + out * 0.78 - toDriver * 0.42 + rest * 0.20 + roll);
    this.neck.rotation.set(lie * lerp(-0.72, 0.22, sleep) + rest * 0.42 - out * LEANS_OUT * 0.8 + surge * 2.2, rest * -0.02, out * STRETCHES_NECK);

    const nod = mood.snap * 0.32;
    this.head.rotation.set(mood.pitch - nod - lie * lerp(0.25, 0.95, sleep) - rest * 0.62, mood.yaw, mood.roll - out * (0.70 + STRETCHES_NECK) + toDriver * 0.2 - lean * 2 - rest * 0.10);
    this.jaw.rotation.x = mood.jaw + mood.snap * 0.5;
    this.tongue.visible = this.jaw.rotation.x > PANTS_FROM;
    const closed = Math.max(step01(0.35, 0.85, sleep), step01(BLINK_SECONDS, 0, Math.abs((clock % BLINKS_EVERY) - BLINK_SECONDS)));
    for (const lid of this.lids) {
      lid.visible = closed > 0.05;
      lid.scale.y = closed;
    }
    const flutter = mood.flap * (0.75 + 0.22 * Math.sin(clock * 19) + 0.12 * Math.sin(clock * 31));
    for (const { side, pivot } of this.ears) pivot.rotation.set(flutter * 1.5, 0, side * (mood.ears * 0.5 + flutter * 0.45 + Math.abs(lean) + bounce * 14));

    if (rest > 0.01) this.layChinOnSill(rest);
    this.hips.position.subVectors(this.body.position, HIP).multiplyScalar(lerp(HIPS_FOLLOW, HIPS_FOLLOW_OUT, out));
    this.hips.position.y = out * HIPS_RISE_OUT;
    this.hips.rotation.y = out * -0.35;
    const showsForelegs = this.showsForelegs || (this.canLeanOut && out > 0.01);
    for (const leg of this.forelegs) {
      leg.show(showsForelegs);
      this.place(leg, { ...mood, rest, lie });
    }
  }

  // Slides the whole dog until the chin lies where it should.
  layChinOnSill(share) {
    this.body.updateMatrix();
    for (const joint of [this.torso, this.neck, this.head]) joint.updateMatrix();
    way.copy(CHIN);
    for (const joint of [this.head, this.neck, this.torso, this.body]) way.applyMatrix4(joint.matrix);
    this.body.position.addScaledVector(way.subVectors(this.sill, way).clampLength(0, FARTHEST_SLIDE), share);
  }

  // Paws stay where they are while the body sways over them.
  place(leg, { out, toDriver, paw: asking, rest, lie, clock }) {
    const { side } = leg;
    this.body.updateMatrix();
    shoulder.copy(SHOULDER).setX(side * SHOULDER.x).sub(HIP).applyMatrix4(this.body.matrix);
    target.copy(ON_SEAT).lerp(LYING, lie);
    target.x *= side;
    elbowPoints.copy(BACKWARDS);
    let [turned, drooping] = [0, lie * 0.15];
    if (this.sill && out + rest > 0) {
      const share = clamp(out + (side < 0 ? rest : 0), 0, 1);
      target.lerp(way.copy(PAW_ON_SILL).setZ(PAW_ON_SILL.z + side * 0.050).add(this.sill), share);
      elbowPoints.lerp(AWAY_FROM_DOOR, share);
      turned = -1.35 * share;
    }
    if (side > 0 && asking > 0) {
      target.lerp(way.copy(ON_DRIVER).lerp(ON_HORN, clamp((toDriver - HALFWAY_TO_DRIVER) / (1 - HALFWAY_TO_DRIVER), 0, 1)), asking);
      target.y += 0.02 * Math.sin(clock * 7) * asking;
      elbowPoints.lerp(DOWNWARDS, asking);
      turned = 1.1 * asking;
      drooping = 0.5 * asking;
    }
    leg.reach(shoulder, target, elbowPoints, turned, drooping);
  }
}

// One foreleg, reaching from the shoulder as far as the wheel is away in most cars.
export const REACH = 0.40;

export function pawOnWheel() {
  const end = v3(0, 0, REACH);
  return new Figure()
    .sculpt(v3(0, 0, REACH / 2), taperedCapsule(v3(0, 0, 0), end, 0.036, 0.021), (p) => mix3(TAN_FUR, WHITE_FUR, step01(REACH - 0.13, REACH - 0.08, p.z)), { across: 20, down: 32, pile: 0.006, comb: ALONG, reach: 0.3 })
    .sculpt(end, ellipsoid(0, 0.006, REACH + 0.006, 0.026, 0.022, 0.030), WHITE_FUR, { across: 20, down: 14, pile: 0.004 });
}
