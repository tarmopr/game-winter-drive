import * as THREE from 'three';
import { Figure, blend, ellipsoid, mix3, step01, taperedCapsule, v3 } from './sculpt.js';
import { OUTDOORS } from './thingModels.js';
import { damp, valueNoise } from './util.js';

const BACK = [[0.110, 0.125, 0.045], [0.185, 0.180, 0.066], [0.070, 0.060, 0.034]];
const BELLY = [0.36, 0.34, 0.19];
const LIPS = [0.030, 0.026, 0.016];
const THROAT = [0.42, 0.40, 0.24];
const EYE = [[0.72, 0.42, 0.045], [0.50, 0.23, 0.020], [0.006, 0.006, 0.006]];
const PEAT_MOSS = [[0.30, 0.055, 0.035], [0.36, 0.27, 0.080], [0.16, 0.19, 0.050]];
const COTTON = [0.70, 0.69, 0.64];
const BIRCH = [0.17, 0.115, 0.070];
const BERRY = [0.62, 0.018, 0.026];
const ICE = [0.62, 0.72, 0.78];
const OAR = [[0.30, 0.245, 0.175], [0.16, 0.125, 0.085]];
const NECK = v3(0, 0.76, 0.06);
const EYES = { x: 0.168, y: 0.252, z: 0.128, radius: 0.076 };
const CROWN = { y: 0.292, radius: 0.128, points: 9 };
const TUFTS = 21;
const SHOULDERS = { x: 0.31, y: 0.66, z: 0.06 };
const OAR_LENGTH = 2.15;
const OAR_HELD = { rowing: 0.42, resting: 0.12 };
const BLINK = { every: 4.1, seconds: 0.18 };

const warts = (p) => step01(0.50, 0.85, valueNoise(p.x * 22 + 7, p.y * 22 + p.z * 17));
const wartyBack = (p) => mix3(mix3(BACK[0], BACK[1], 0.5 + 0.7 * valueNoise(p.x * 6 + 3, p.y * 6 + p.z * 5)), BACK[2], warts(p) * 0.8);
const skin = (front) => (p) => mix3(wartyBack(p), BELLY, front(p) * (0.9 + 0.1 * valueNoise(p.x * 30, p.y * 30)));

function buildBody() {
  const figure = new Figure();
  const belly = blend(0.14, ellipsoid(0, 0.33, 0.02, 0.37, 0.33, 0.33), ellipsoid(0, 0.62, 0.02, 0.27, 0.22, 0.22));
  figure.sculpt(v3(0, 0.42, 0.02), (p) => belly(p) - 0.006 * warts(p), skin((p) => step01(0.04, 0.17, p.z - 0.35 * Math.abs(p.x))), { across: 60, down: 52, reach: 0.6 });
  for (const side of [-1, 1]) {
    const leg = blend(0.05, taperedCapsule(v3(side * 0.24, 0.16, -0.02), v3(side * 0.47, 0.44, 0.22), 0.135, 0.092), taperedCapsule(v3(side * 0.47, 0.44, 0.22), v3(side * 0.36, 0.07, 0.30), 0.080, 0.045));
    figure.sculpt(v3(side * 0.43, 0.32, 0.17), (p) => leg(p) - 0.004 * warts(p), skin(() => 0), { across: 40, down: 40, reach: 0.6 });
    for (const [turn, long] of [[-0.55, 0.17], [-0.10, 0.22], [0.38, 0.19]]) {
      const heel = v3(side * 0.36, 0.035, 0.30);
      const toe = v3(side * 0.36 + Math.sin(turn * side + 0.25 * side) * long, 0.022, 0.30 + Math.cos(turn) * long);
      const digit = blend(0.02, taperedCapsule(heel, toe, 0.040, 0.013), ellipsoid(toe.x, toe.y, toe.z, 0.026, 0.019, 0.026));
      figure.sculpt(heel.clone().lerp(toe, 0.4), digit, skin(() => 0.15), { across: 18, down: 18, reach: 0.3 });
    }
  }
  addCloak(figure);
  return figure;
}

// Peat moss over the shoulders, in every colour a bog has in October, and tufts of cotton grass where a richer king has ermine.
function addCloak(figure) {
  const outer = blend(0.10, ellipsoid(0, 0.36, -0.06, 0.41, 0.42, 0.34), ellipsoid(0, 0.66, -0.01, 0.335, 0.20, 0.265));
  const lumps = (p) => 0.018 * valueNoise(p.x * 13 + 5, p.y * 13 + p.z * 11) + 0.008 * valueNoise(p.x * 41, p.y * 41 + p.z * 37);
  const open = (p) => 0.02 + p.z * 0.95 - Math.abs(p.x) * 1.45;
  const cloak = (p) => Math.max(outer(p) - lumps(p), open(p), 0.05 - p.y);
  figure.sculpt(v3(0, 0.46, -0.14), cloak, (p) => {
    const patch = valueNoise(p.x * 5 + 40, p.y * 5 + p.z * 4);
    const tone = patch > 0 ? mix3(PEAT_MOSS[1], PEAT_MOSS[0], patch * 2.4) : mix3(PEAT_MOSS[1], PEAT_MOSS[2], -patch * 2.4);
    return tone.map((c) => c * (0.72 + 0.45 * valueNoise(p.x * 47, p.y * 47 + p.z * 43)));
  }, { across: 76, down: 62, reach: 0.65 });
  for (let i = 0; i < TUFTS; i++) {
    const turn = (i / TUFTS) * Math.PI * 2;
    const middle = v3(Math.sin(turn) * 0.305, 0.735 + 0.010 * Math.sin(i * 2.7), 0.02 + Math.cos(turn) * 0.235);
    const size = 0.046 + 0.009 * Math.sin(i * 5);
    const wool = (p) => 0.013 * valueNoise(p.x * 38 + i, p.y * 38 + p.z * 34) + 0.005 * valueNoise(p.x * 95, p.y * 95 + p.z * 90);
    const tuft = ellipsoid(middle.x, middle.y, middle.z, size, size * 0.85, size);
    figure.sculpt(middle, (p) => tuft(p) - wool(p), (p) => COTTON.map((c) => c * (0.80 + 16 * Math.max(0, wool(p)))), { across: 26, down: 20, reach: 0.12 });
  }
}

function buildHead() {
  const figure = new Figure();
  const { x, y, z } = EYES;
  const skull = blend(0.07, ellipsoid(0, 0.105, 0.035, 0.300, 0.140, 0.225), ellipsoid(-x, y - 0.045, z - 0.045, 0.094, 0.088, 0.088), ellipsoid(x, y - 0.045, z - 0.045, 0.094, 0.088, 0.088), ellipsoid(0, 0.13, 0.20, 0.10, 0.055, 0.07));
  const upper = (p) => Math.max(skull(p) - 0.003 * warts(p), mouthLine(p) - p.y);
  figure.sculpt(v3(0, 0.14, 0.03), upper, (p) => {
    const isLip = step01(0.012, 0.004, p.y - mouthLine(p)) * step01(-0.02, 0.05, p.z);
    const nostril = Math.min(Math.hypot(p.x - 0.036, p.y - 0.158), Math.hypot(p.x + 0.036, p.y - 0.158)) < 0.0075 && p.z > 0.2;
    return nostril ? LIPS : mix3(skin(() => 0.25 * step01(0.13, 0.05, p.y))(p), LIPS, isLip * 0.85);
  }, { across: 72, down: 48, reach: 0.5 });
  return figure;
}

// The mouth goes from ear to ear, for as far as a frog has ears, and droops a little: it has been a long row.
const mouthLine = (p) => 0.062 + 0.020 * Math.cos(Math.min(1, Math.abs(p.x) / 0.27) * Math.PI) - 0.012;

function buildJaw() {
  const jaw = blend(0.05, ellipsoid(0, 0.060, 0.030, 0.283, 0.092, 0.212), ellipsoid(0, 0.015, 0.05, 0.19, 0.075, 0.15));
  return new Figure().sculpt(v3(0, 0.030, 0.03), (p) => Math.max(jaw(p), p.y - mouthLine(p) + 0.004), (p) => mix3(THROAT, wartyBack(p), step01(0.19, 0.27, Math.abs(p.x)) * 0.9), { across: 60, down: 34, reach: 0.45 });
}

function buildEyeball() {
  const { radius } = EYES;
  return new Figure().add(new THREE.SphereGeometry(radius, 44, 32), (p) => {
    const [across, up] = [Math.abs(p.x) / radius, Math.abs(p.y) / radius];
    if (p.z < 0) return BACK[2];
    if (Math.hypot(across, up) > 0.80) return EYE[2];
    return mix3(EYE[0], EYE[1], step01(0.3, 0.8, Math.hypot(across, up)) + 0.35 * valueNoise(Math.atan2(p.y, p.x) * 9, 4));
  }).add(new THREE.SphereGeometry(radius, 36, 20), EYE[2], new THREE.Matrix4().makeTranslation(0, 0, 0.80 * radius).scale(v3(0.54, 0.30, 0.25)));
}

const buildLid = () => new Figure().add(new THREE.SphereGeometry(EYES.radius + 0.008, 32, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), wartyBack);

// Birch twigs, icicles, and cranberries where the jewels would be.
function buildCrown() {
  const figure = new Figure();
  const { radius, points } = CROWN;
  for (const [lift, wave, thick] of [[0, 0, 0.0105], [0.016, 1.9, 0.0085], [0.030, 3.6, 0.0075]]) {
    const twist = Array.from({ length: 25 }, (_, i) => {
      const turn = (i / 24) * Math.PI * 2;
      const out = radius + 0.006 * Math.sin(turn * 4 + wave);
      return v3(Math.sin(turn) * out, lift + 0.006 * Math.cos(turn * 4 + wave), Math.cos(turn) * out);
    });
    figure.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(twist, true), 72, thick, 7, true), (p) => BIRCH.map((c) => c * (0.8 + 0.5 * valueNoise(p.x * 60, p.z * 60 + p.y * 90))));
  }
  for (let i = 0; i < points; i++) {
    const turn = (i / points) * Math.PI * 2;
    const tall = i % 2 ? 0.090 : 0.150;
    const at = new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeTranslation(0, 0.030 + tall / 2, radius + 0.012)).multiply(new THREE.Matrix4().makeRotationX(0.16));
    figure.add(new THREE.CylinderGeometry(0.0022, 0.0105, tall, 7), i % 2 ? BIRCH : ICE, at);
    figure.add(new THREE.SphereGeometry(0.0145, 12, 10), BERRY, new THREE.Matrix4().makeTranslation(Math.sin(turn + 0.35) * (radius + 0.011), 0.017, Math.cos(turn + 0.35) * (radius + 0.011)));
  }
  return figure;
}

// Held by its middle: the origin is where the hands are. The blade is below them.
function buildOar() {
  const wood = (p) => mix3(...OAR, step01(-0.6, -1.15, p.y) + 0.25 * valueNoise(p.x * 50, p.y * 6 + p.z * 50));
  const figure = new Figure();
  figure.add(new THREE.CylinderGeometry(0.021, 0.023, OAR_LENGTH * 0.76, 10), wood, new THREE.Matrix4().makeTranslation(0, 0.10, 0));
  figure.sculpt(v3(0, -0.98, 0), (p) => Math.max(ellipsoid(0, -0.98, 0, 0.095, 0.36, 0.05)(p), Math.abs(p.z) - 0.013), wood, { across: 24, down: 34, reach: 0.45 });
  figure.add(new THREE.SphereGeometry(0.030, 12, 10), wood, new THREE.Matrix4().makeTranslation(0, 0.10 + OAR_LENGTH * 0.38, 0));
  return figure;
}

function buildArm(side) {
  const arm = blend(0.03, taperedCapsule(v3(0, 0, 0), v3(side * 0.10, -0.20, 0.09), 0.066, 0.046), taperedCapsule(v3(side * 0.10, -0.20, 0.09), v3(side * 0.02, -0.17, 0.30), 0.045, 0.032));
  const figure = new Figure().sculpt(v3(side * 0.07, -0.15, 0.10), arm, skin(() => 0.1), { across: 30, down: 34, reach: 0.4 });
  const wrist = v3(side * 0.02, -0.17, 0.30);
  for (const [up, out] of [[0.045, 0.02], [0.015, 0.045], [-0.02, 0.045], [-0.05, 0.015]]) {
    const tip = wrist.clone().add(v3(-side * out, up, 0.055));
    figure.sculpt(wrist.clone().lerp(tip, 0.5), blend(0.01, taperedCapsule(wrist, tip, 0.020, 0.010), ellipsoid(tip.x, tip.y, tip.z, 0.016, 0.016, 0.016)), skin(() => 0.35), { across: 12, down: 12, reach: 0.14 });
  }
  return figure;
}

// Sookuningas: he owns every bog between here and Pusu, and has carried most of them himself.
export class BogKing {
  constructor() {
    const damped = OUTDOORS(0.42, 0, { vertexColors: true });
    const dry = OUTDOORS(0.88, 0, { vertexColors: true });
    const wet = OUTDOORS(0.06, 0, { vertexColors: true });
    this.root = new THREE.Group();
    this.body = buildBody().build(dry);
    this.head = new THREE.Group();
    this.head.position.copy(NECK);
    this.jaw = buildJaw().build(damped);
    this.crown = buildCrown().build(damped);
    this.crown.position.set(0, CROWN.y - 0.020, 0.055);
    this.crown.rotation.set(0.16, 0, 0.12);
    this.lids = [];
    this.eyes = [-1, 1].map((side) => {
      const socket = new THREE.Group();
      socket.position.set(side * EYES.x, EYES.y, EYES.z);
      socket.rotation.y = side * 0.30;
      const lid = buildLid().build(damped);
      this.lids.push(lid);
      const ball = buildEyeball().build(wet);
      socket.add(ball, lid);
      this.head.add(socket);
      return ball;
    });
    this.head.add(buildHead().build(damped), this.jaw, this.crown);
    this.rower = new THREE.Group();
    this.rower.position.set(SHOULDERS.x, SHOULDERS.y, SHOULDERS.z);
    this.oar = buildOar().build(dry);
    this.oar.position.set(0.02, OAR_HELD.resting, 0.36);
    this.oar.rotation.x = Math.PI;
    this.rower.add(buildArm(1).build(damped), this.oar);
    this.rest = buildArm(-1).build(damped);
    this.rest.position.set(-SHOULDERS.x, SHOULDERS.y, SHOULDERS.z);
    this.root.add(this.body, this.head, this.rower, this.rest);
    this.root.visible = false;
    this.expression = { isTalking: false };
    this.clock = 0;
    this.jawOpen = 0;
  }

  blink() {
    this.clock = Math.ceil(this.clock / BLINK.every) * BLINK.every;
  }

  // turn: where he looks. beat: of the music, or nothing. stroke: from -1 to 1 while he rows, or nothing. weary: how far his eyes are shut.
  update(dt, { turn = 0, beat = null, stroke = null, weary }) {
    this.clock += dt;
    const t = this.clock;
    const breath = Math.sin(t * 1.5);
    const isMerry = beat !== null;
    const bounce = isMerry ? Math.abs(Math.sin(beat * Math.PI / 2)) : 0;
    this.body.scale.set(1 + 0.012 * breath - 0.03 * bounce, 1 + 0.006 * breath + 0.045 * bounce, 1 + 0.016 * breath - 0.02 * bounce);
    const { isTalking } = this.expression;
    this.jawOpen = damp(this.jawOpen, isTalking ? 0.10 + 0.13 * Math.abs(Math.sin(t * 8.3) * Math.sin(t * 5.1)) : isMerry ? 0.07 : 0, 16, dt);
    this.jaw.rotation.x = this.jawOpen;
    this.jaw.scale.y = 1 + 0.10 * Math.max(0, Math.sin(t * 3.1)) * (isTalking ? 0 : 1);
    this.head.position.y = NECK.y + 0.045 * bounce * 0.8 + 0.004 * breath;
    this.head.rotation.set(damp(this.head.rotation.x, stroke === null ? (isTalking ? 0.05 * Math.sin(t * 4.2) : 0.03) : 0.16 * stroke, 6, dt), damp(this.head.rotation.y, turn, 4, dt), damp(this.head.rotation.z, isMerry ? 0.13 * Math.sin(beat * Math.PI / 2) : 0.02 * Math.sin(t * 0.7), 6, dt));
    const sinceBlink = t % BLINK.every;
    const shut = sinceBlink < BLINK.seconds ? 1 : isMerry ? 0.05 : weary;
    for (const lid of this.lids) lid.rotation.x = damp(lid.rotation.x, -0.95 + 1.75 * shut, 26, dt);
    const isRowing = stroke !== null;
    this.oar.rotation.x = damp(this.oar.rotation.x, isRowing ? 0 : Math.PI, 5, dt);
    this.oar.position.y = damp(this.oar.position.y, isRowing ? OAR_HELD.rowing : OAR_HELD.resting, 5, dt);
    const [lean, across] = stroke === null ? [isMerry ? -0.10 * bounce : 0, -0.17] : [0.62 * stroke, -0.26];
    this.rower.rotation.set(damp(this.rower.rotation.x, lean, 9, dt), damp(this.rower.rotation.y, isRowing ? -0.15 : 0, 6, dt), damp(this.rower.rotation.z, across, 6, dt));
    this.rest.rotation.set(damp(this.rest.rotation.x, isMerry ? 0.35 * Math.sin(beat * Math.PI) - 0.5 : isRowing ? lean * 0.6 - 0.1 : 0.1, 10, dt), damp(this.rest.rotation.y, isRowing ? 1.05 : 0, 6, dt), damp(this.rest.rotation.z, isRowing ? 0 : -0.30, 6, dt));
    this.root.rotation.x = damp(this.root.rotation.x, isRowing ? 0.20 * stroke : 0, 8, dt);
  }
}
