import * as THREE from 'three';
import { Figure, v3, ellipsoid, taperedCapsule, blend, step01 } from './sculpt.js';
import { glowing, glowMesh } from './coachwork.js';
import { FLAME, stormLantern } from './stormLantern.js';
import { makeFlare } from './flare.js';
import { valueNoise } from './util.js';

const PAINT = [0.035, 0.105, 0.085];
const LINING = [0.42, 0.30, 0.10];
const STEEL = [0.33, 0.345, 0.37];
const RUBBER = [0.036, 0.034, 0.035];
const LEATHER = [0.085, 0.040, 0.018];
const CANVAS = [0.30, 0.20, 0.095];
const STRAP = [0.060, 0.030, 0.014];
const PAPER = [0.62, 0.58, 0.48];
const REFLECTOR = [0.45, 0.012, 0.010];
const SNOW = [0.78, 0.82, 0.90];

export const WHEEL_RADIUS = 0.355;
export const AXLES = [0.70, -0.47];
const CRANK = { y: 0.285, length: 0.170, foot: 0.105, gear: 2.3 };
const SEAT_TOP = v3(0, 0.800, -0.208);
const CROWN = v3(0, 0.735, 0.478);
const HEAD = { low: v3(0, 0.750, 0.472), high: v3(0, 0.880, 0.417) };
const STEERS_ABOUT = HEAD.high.clone().sub(HEAD.low).normalize();
const STEM_TOP = v3(0, 0.990, 0.400);
const GRIP = v3(0.285, 1.020, 0.130);
const LAMP = v3(0, 0.872, 0.555);
const LAMP_LOOK = new THREE.Color(6.0, 4.9, 3.1);
// Hangs from the bend of the handlebar, for when he stands still and the bottle gives nothing.
const LANTERN_HOOK = v3(0.150, 1.004, 0.366);
const HANGS_BELOW = 0.258;
const SPOKES = 24;

// Where the rider holds on, sits and steps, as seen from the ground between the wheels.
export const SADDLE = v3(0, 0.868, -0.235);
export const GRIPS = [GRIP, GRIP.clone().setX(-GRIP.x)];

const ABOUT_X = new THREE.Matrix4().makeRotationY(Math.PI / 2);

const tube = (figure, points, radius, color, { closed = false, around = 10 } = {}) => {
  const curve = points.length === 2 ? new THREE.LineCurve3(...points) : new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  return figure.add(new THREE.TubeGeometry(curve, points.length === 2 ? 1 : 8 * points.length, radius, around, closed), color);
};
const mirrored = (point) => [1, -1].map((side) => v3(point.x * side, point.y, point.z));
const across = (radius, width, sides = 20) => new THREE.CylinderGeometry(radius, radius, width, sides).rotateZ(Math.PI / 2);

// Part of a ring round an axle, wider than it is thick. from and to: turns, counted from straight ahead over the top.
function mudguard(figure, axle, from, to) {
  const arc = new THREE.TorusGeometry(WHEEL_RADIUS + 0.028, 0.0062, 8, 40, (to - from) * Math.PI * 2);
  const place = new THREE.Matrix4().makeTranslation(0, WHEEL_RADIUS, axle).multiply(new THREE.Matrix4().makeScale(4.4, 1, 1)).multiply(new THREE.Matrix4().makeRotationX(-from * Math.PI * 2)).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2));
  figure.add(arc, PAINT, place);
}

function wheel() {
  const figure = new Figure();
  const rings = [[WHEEL_RADIUS - 0.019, 0.019, RUBBER, 1], [WHEEL_RADIUS - 0.043, 0.0085, STEEL, 1.7]];
  for (const [radius, thick, color, wide] of rings) figure.add(new THREE.TorusGeometry(radius, thick, 10, 56), color, new THREE.Matrix4().makeScale(wide, 1, 1).multiply(ABOUT_X));
  figure.add(across(0.019, 0.090, 14), STEEL).add(across(0.030, 0.010, 14).translate(0.030, 0, 0), STEEL).add(across(0.030, 0.010, 14).translate(-0.030, 0, 0), STEEL);
  for (let i = 0; i < SPOKES; i++) {
    const turn = (i / SPOKES) * Math.PI * 2;
    const start = turn + (i % 4 < 2 ? 0.9 : -0.9);
    const rim = v3(0, Math.sin(turn), Math.cos(turn)).multiplyScalar(WHEEL_RADIUS - 0.047);
    tube(figure, [v3(i % 2 ? 0.030 : -0.030, Math.sin(start) * 0.027, Math.cos(start) * 0.027), rim], 0.0015, STEEL, { around: 4 });
  }
  return figure;
}

function frame() {
  const figure = new Figure();
  const middle = v3(0, CRANK.y, 0);
  const rear = v3(0.062, WHEEL_RADIUS, AXLES[1]);
  tube(figure, [middle, SEAT_TOP], 0.0150, PAINT);
  tube(figure, [v3(0, 0.775, -0.200), v3(0, 0.852, 0.430)], 0.0135, PAINT);
  tube(figure, [middle, v3(0, 0.768, 0.464)], 0.0155, PAINT);
  tube(figure, [HEAD.low, HEAD.high], 0.0185, PAINT, { around: 14 });
  for (const end of [HEAD.low, HEAD.high]) figure.add(new THREE.CylinderGeometry(0.0225, 0.0225, 0.014, 16), STEEL, new THREE.Matrix4().makeTranslation(...end.toArray()).multiply(new THREE.Matrix4().makeRotationX(-Math.atan2(0.055, 0.13))));
  for (const end of mirrored(rear)) {
    tube(figure, [v3(end.x * 0.45, CRANK.y, -0.02), v3(end.x, CRANK.y + 0.02, -0.16), end], 0.0095, PAINT);
    tube(figure, [v3(end.x * 0.35, 0.770, -0.200), end], 0.0075, PAINT);
    figure.add(across(0.014, 0.012, 10).translate(end.x * 1.12, end.y, end.z), STEEL);
  }
  figure.add(across(0.026, 0.074, 16).translate(0, CRANK.y, 0), PAINT);

  // A case round the chain, on the right-hand side, so that nobody has to roll up a trouser leg.
  const chaincase = blend(0.05, taperedCapsule(v3(-0.052, CRANK.y, 0.005), v3(-0.052, WHEEL_RADIUS, AXLES[1]), 0.112, 0.062));
  figure.sculpt(v3(-0.052, 0.31, -0.20), (p) => Math.max(chaincase(p), Math.abs(p.x + 0.052) - 0.013), (p) => (Math.abs(chaincase(p) + 0.016) < 0.004 ? LINING : PAINT), { across: 70, down: 40, reach: 0.6 });

  mudguard(figure, AXLES[1], 0.13, 0.60);
  for (const end of mirrored(v3(0.052, WHEEL_RADIUS, AXLES[1]))) tube(figure, [end, v3(end.x * 0.5, 0.17, -0.815)], 0.0028, STEEL, { around: 5 });

  tube(figure, [SEAT_TOP, v3(0, 0.840, -0.226)], 0.0115, STEEL);
  const saddle = blend(0.05, ellipsoid(0.052, 0.850, -0.305, 0.062, 0.026, 0.075), ellipsoid(-0.052, 0.850, -0.305, 0.062, 0.026, 0.075), taperedCapsule(v3(0, 0.852, -0.27), v3(0, 0.854, -0.105), 0.040, 0.021));
  figure.sculpt(v3(0, 0.850, -0.24), (p) => Math.max(saddle(p), 0.838 - p.y), LEATHER, { across: 44, down: 26, reach: 0.3 });
  for (const s of [-1, 1]) {
    const coil = Array.from({ length: 19 }, (_, i) => v3(s * 0.055 + 0.015 * Math.cos(i * 1.4), 0.792 + i * 0.0026, -0.345 + 0.015 * Math.sin(i * 1.4)));
    tube(figure, coil, 0.0032, STEEL, { around: 5 });
  }

  for (const s of [-1, 1]) {
    tube(figure, [v3(s * 0.028, 0.772, -0.215), v3(s * 0.070, 0.776, -0.330), v3(s * 0.072, 0.776, -0.770)], 0.0048, STEEL, { around: 6 });
    tube(figure, [v3(s * 0.071, 0.776, -0.62), v3(s * 0.066, WHEEL_RADIUS, AXLES[1])], 0.0042, STEEL, { around: 6 });
  }
  for (const z of [-0.36, -0.49, -0.63, -0.77]) tube(figure, [v3(-0.072, 0.776, z), v3(0.072, 0.776, z)], 0.0042, STEEL, { around: 6 });
  figure.add(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 16).rotateX(Math.PI / 2).translate(0, 0.520, -0.832), REFLECTOR);
  // A pump, clipped along the down tube.
  tube(figure, [v3(0.022, 0.42, 0.15), v3(0.022, 0.62, 0.33)], 0.0098, STEEL);
  return figure;
}

// Everything the post has to say this evening, under a flap that has not shut for years.
function postBag() {
  const figure = new Figure();
  const centre = v3(0, 0.930, -0.575);
  const half = v3(0.185, 0.128, 0.118);
  const sag = (p) => 0.018 * Math.cos((p.x / half.x) * 1.5) * step01(0.10, -0.12, p.y - centre.y);
  const box = (p) => {
    const q = [Math.abs(p.x - centre.x) - half.x + 0.05, Math.abs(p.y - centre.y) - half.y + 0.05, Math.abs(p.z - centre.z) - half.z + 0.05 - sag(p)];
    return Math.hypot(...q.map((d) => Math.max(d, 0))) + Math.min(Math.max(...q), 0) - 0.05;
  };
  const wrinkles = (p) => 0.0035 * valueNoise(p.x * 34 + 20, p.y * 34 + p.z * 30 + 20);
  const isStrap = (p) => Math.abs(Math.abs(p.x) - 0.095) < 0.014;
  figure.sculpt(centre, (p) => box(p) - wrinkles(p) - (isStrap(p) ? 0.004 : 0), (p) => (isStrap(p) ? STRAP : CANVAS), { across: 84, down: 56, reach: 0.4 });
  const flap = (p) => Math.max(box(p) - 0.011 - wrinkles(p), centre.y + 0.035 - 0.030 * Math.cos(p.x * 15) - p.y + (p.z > centre.z ? 0.2 : 0));
  figure.sculpt(v3(0, centre.y + 0.05, centre.z - 0.03), flap, (p) => (isStrap(p) ? STRAP : CANVAS.map((c) => c * 0.8)), { across: 64, down: 40, reach: 0.4 });
  for (const [x, tilt, lean, color] of [[-0.105, 0.16, 0.05, PAPER], [-0.030, -0.10, 0.12, [0.52, 0.60, 0.66]], [0.050, 0.07, 0.02, PAPER], [0.118, -0.20, 0.10, [0.66, 0.52, 0.34]]]) {
    figure.add(new THREE.BoxGeometry(0.105, 0.075, 0.005).rotateZ(tilt).rotateX(-lean).translate(x, centre.y + 0.140, centre.z + 0.055 + lean * 0.2), color);
  }
  const crust = ellipsoid(0.02, centre.y + 0.130, centre.z - 0.045, 0.150, 0.026, 0.070);
  return figure.sculpt(v3(0.02, centre.y + 0.130, centre.z - 0.045), (p) => crust(p) - 0.010 * valueNoise(p.x * 40 + 9, p.z * 40 + 9), SNOW, { across: 36, down: 18, reach: 0.3 });
}

// Fork, handlebar and whatever is screwed to them.
function steering() {
  const figure = new Figure();
  for (const s of [-1, 1]) {
    tube(figure, [v3(s * 0.034, CROWN.y, CROWN.z), v3(s * 0.050, 0.62, 0.530), v3(s * 0.052, 0.46, 0.605), v3(s * 0.052, WHEEL_RADIUS, AXLES[0])], 0.0090, PAINT);
    figure.add(across(0.013, 0.012, 10).translate(s * 0.060, WHEEL_RADIUS, AXLES[0]), STEEL);
    tube(figure, [v3(s * 0.052, WHEEL_RADIUS, AXLES[0]), v3(s * 0.026, 0.330, 0.317)], 0.0028, STEEL, { around: 5 });
  }
  figure.add(new THREE.BoxGeometry(0.088, 0.026, 0.034).translate(...CROWN.toArray()), PAINT);
  mudguard(figure, AXLES[0], 0.09, 0.50);
  tube(figure, [HEAD.high, v3(0, 0.975, 0.377), STEM_TOP], 0.0115, STEEL);
  tube(figure, [v3(-GRIP.x, GRIP.y, GRIP.z - 0.055), v3(-GRIP.x, GRIP.y + 0.004, GRIP.z + 0.05), v3(-0.225, 1.022, 0.285), v3(-0.120, 1.000, 0.385), STEM_TOP, v3(0.120, 1.000, 0.385), v3(0.225, 1.022, 0.285), v3(GRIP.x, GRIP.y + 0.004, GRIP.z + 0.05), v3(GRIP.x, GRIP.y, GRIP.z - 0.055)], 0.0105, STEEL);
  for (const { x, y, z } of GRIPS) tube(figure, [v3(x, y, z - 0.062), v3(x, y + 0.002, z + 0.045)], 0.0160, RUBBER, { around: 12 });

  figure.sculpt(v3(0.175, 1.048, 0.335), (p) => Math.max(ellipsoid(0.175, 1.036, 0.335, 0.029, 0.026, 0.029)(p), 1.036 - p.y), STEEL.map((c) => c * 1.5), { across: 22, down: 14, reach: 0.1 });
  const housing = blend(0.01, ellipsoid(LAMP.x, LAMP.y, LAMP.z - 0.030, 0.046, 0.046, 0.062));
  figure.sculpt(v3(0, LAMP.y, LAMP.z - 0.03), (p) => Math.max(housing(p), p.z - LAMP.z), STEEL.map((c) => c * 1.3), { across: 30, down: 22, reach: 0.15 });
  tube(figure, [v3(0, LAMP.y - 0.02, LAMP.z - 0.05), v3(0, 0.79, 0.462)], 0.0062, STEEL);
  // The bottle that makes the light, with its little wheel against the tyre.
  const bottle = v3(0.044, 0.655, 0.560);
  figure.add(new THREE.CylinderGeometry(0.017, 0.017, 0.062, 12).rotateX(-0.42).translate(...bottle.toArray()), STEEL).add(new THREE.CylinderGeometry(0.010, 0.010, 0.020, 10).rotateX(-0.42).translate(bottle.x - 0.004, bottle.y + 0.042, bottle.z - 0.018), RUBBER);
  return figure;
}

function cranks() {
  const figure = new Figure();
  for (const s of [-1, 1]) {
    tube(figure, [v3(-s * 0.072, 0, 0), v3(-s * 0.082, -s * CRANK.length, 0)], 0.0095, STEEL);
    tube(figure, [v3(-s * 0.082, -s * CRANK.length, 0), v3(-s * 0.150, -s * CRANK.length, 0)], 0.0055, STEEL);
  }
  return figure.add(across(0.014, 0.150, 12), STEEL);
}

const pedal = () => new Figure().add(new THREE.BoxGeometry(0.070, 0.016, 0.022).translate(0, 0, 0.030), RUBBER).add(new THREE.BoxGeometry(0.070, 0.016, 0.022).translate(0, 0, -0.030), RUBBER).add(new THREE.BoxGeometry(0.010, 0.008, 0.080).translate(0.036, 0, 0), STEEL).add(new THREE.BoxGeometry(0.010, 0.008, 0.080).translate(-0.036, 0, 0), STEEL);

// A tall black roadster of the kind that is handed down: rod-straight, eighteen kilos, and one gear. It is drawn about the ground between its wheels.
export class Bicycle {
  constructor({ paint, cloth, tin }) {
    this.root = new THREE.Group();
    this.fork = new THREE.Group();
    this.fork.position.copy(HEAD.low);
    const steered = new THREE.Group();
    steered.position.copy(HEAD.low).negate();
    this.fork.add(steered);
    this.wheels = AXLES.map((z) => {
      const hub = new THREE.Group();
      hub.position.set(0, WHEEL_RADIUS, z);
      hub.add(wheel().build(paint));
      return hub;
    });
    this.crank = new THREE.Group();
    this.crank.position.set(0, CRANK.y, 0);
    this.crank.add(cranks().build(paint));
    this.pedals = [1, -1].map((side) => {
      const step = new THREE.Group();
      step.position.set(side * (CRANK.foot + 0.012), side * CRANK.length, 0);
      step.add(pedal().build(paint));
      this.crank.add(step);
      return step;
    });
    this.lens = glowMesh(new THREE.CircleGeometry(0.041, 24), glowing(LAMP_LOOK.clone()), LAMP.clone().add(v3(0, 0, 0.001)));
    this.flare = makeFlare();
    this.flare.position.copy(LAMP).add(v3(0, 0, 0.03));
    this.lantern = new THREE.Group();
    this.lantern.position.copy(LANTERN_HOOK);
    const lantern = stormLantern(tin);
    lantern.position.y = -HANGS_BELOW;
    this.lantern.add(lantern);
    steered.add(steering().build(paint), this.wheels[0], this.lens, this.flare, this.lantern);
    this.root.add(frame().build(paint), postBag().build(cloth), this.wheels[1], this.crank, this.fork);
    this.turned = 0;
  }

  // metres: rolled since the last time. Whoever freewheels keeps his feet still.
  roll(metres, isPedalling) {
    for (const hub of this.wheels) hub.rotation.x += metres / WHEEL_RADIUS;
    if (isPedalling) this.turned += metres / WHEEL_RADIUS / CRANK.gear;
    this.crank.rotation.x = this.turned;
    for (const step of this.pedals) step.rotation.x = -this.turned;
  }

  steer(angle) {
    this.fork.quaternion.setFromAxisAngle(STEERS_ABOUT, angle);
  }

  // level: from 0 to 1, whatever the bottle on the front wheel gives.
  shine(level, camera) {
    this.lens.material.color.copy(LAMP_LOOK).multiplyScalar(0.02 + level);
    const distance = this.flare.getWorldPosition(v3(0, 0, 0)).distanceTo(camera.position);
    const facing = Math.max(0, camera.position.clone().sub(this.flare.getWorldPosition(v3(0, 0, 0))).normalize().dot(this.fork.getWorldDirection(v3(0, 0, 0))));
    this.flare.scale.setScalar(0.30 + 0.016 * distance);
    this.flare.material.color.copy(LAMP_LOOK).multiplyScalar(0.55 * level * facing ** 3);
  }

  // swing: to the sides and along, in radians.
  hang(aside, along) {
    this.lantern.rotation.set(along, 0, aside - this.root.rotation.z);
  }

  get flameAt() {
    return this.lantern.localToWorld(v3(0, FLAME.up - HANGS_BELOW, 0));
  }

  // Where the sole of a foot goes, in the world.
  tread(index) {
    return this.pedals[index].localToWorld(v3(0, 0.012, -0.030));
  }

  grip(index) {
    return this.fork.localToWorld(GRIPS[index].clone().sub(HEAD.low));
  }

  get lampAt() {
    return this.fork.localToWorld(LAMP.clone().sub(HEAD.low));
  }
}
