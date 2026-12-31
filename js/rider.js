import * as THREE from 'three';
import { BOOT, DRIVER, KNIT, SOLE, TROUSERS, driverTorso } from './driverFigure.js';
import { Limb } from './limb.js';
import { placeOnRim } from './steeringGrips.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';
import { clamp } from './util.js';

const RIM = [0.30, 0.19, 0.075];
const GLASS = [0.030, 0.026, 0.020];
const SHINE = [0.62, 0.66, 0.70];
const STRAP = [0.075, 0.045, 0.026];

const HIPS = v3(0, 0.700, -0.085);
const SHOULDER = v3(0.170, 0.948, -0.060);
const [UPPER, FORE] = [0.280, 0.265];
const CUFF = { long: 0.080, radius: 0.040 };
const LEANS_FORWARD = 0.13;
const [LEANS_IN, FARTHEST_LEAN] = [3.2, 0.42];
const LYING = Math.PI / 2;

const quilting = (p) => Math.abs(Math.sin(p.z * 62)) * 0.005;

// One boot on either side of an engine that is wider than whoever rides it.
function astride() {
  const figure = new Figure();
  const seat = blend(0.05, ellipsoid(0, 0.700, -0.085, 0.165, 0.095, 0.120), ellipsoid(0, 0.665, -0.030, 0.140, 0.062, 0.110));
  figure.sculpt(v3(0, 0.69, -0.07), (p) => seat(p) - quilting(p), DRIVER.cloth, { across: 36, down: 26 });
  for (const s of [-1, 1]) {
    const [hip, knee, ankle] = [v3(s * 0.090, 0.668, -0.045), v3(s * 0.212, 0.618, 0.285), v3(s * 0.228, 0.262, 0.058)];
    figure.sculpt(hip.clone().lerp(knee, 0.5), taperedCapsule(hip, knee, 0.082, 0.062), TROUSERS, { across: 24, down: 26, reach: 0.4 });
    figure.sculpt(knee.clone().lerp(ankle, 0.45), taperedCapsule(knee, ankle, 0.062, 0.048), TROUSERS, { across: 20, down: 26, reach: 0.4 });
    const boot = blend(0.03, taperedCapsule(knee.clone().lerp(ankle, 0.62), ankle, 0.060, 0.056), ellipsoid(ankle.x + s * 0.008, 0.205, ankle.z + 0.075, 0.048, 0.043, 0.112));
    figure.sculpt(v3(ankle.x, 0.245, ankle.z + 0.03), (p) => Math.max(boot(p), 0.166 - p.y), (p) => (p.y < 0.186 ? SOLE : BOOT), { across: 28, down: 26, reach: 0.4 });
  }
  return figure;
}

function sleeve(length, from, to) {
  const arm = taperedCapsule(v3(0, 0, 0), v3(0, 0, length), from, to);
  return new Figure().sculpt(v3(0, 0, length / 2), (p) => arm(p) - quilting(p), DRIVER.cloth, { across: 22, down: 34, reach: 0.3 });
}

// The cuff belongs to the sleeve, so that no turn of the hand can take it off the arm.
function cuffedSleeve() {
  const ends = FORE - CUFF.long;
  return sleeve(ends - 0.020, 0.044, 0.036).sculpt(v3(0, 0, ends + CUFF.long * 0.35), taperedCapsule(v3(0, 0, ends), v3(0, 0, ends + CUFF.long * 0.6), CUFF.radius, CUFF.radius - 0.003), KNIT, { across: 26, down: 16 });
}

// Closed round a bar that runs along x, with the back of the hand up and the wrist behind.
function mitten() {
  const hand = blend(0.014,
    ellipsoid(0, 0.012, -0.012, 0.042, 0.026, 0.034),
    ellipsoid(0, 0.000, 0.026, 0.041, 0.027, 0.017),
    ellipsoid(0, -0.020, 0.004, 0.036, 0.014, 0.022),
    taperedCapsule(v3(0, 0.014, -0.026), v3(0, 0.022, -0.064), 0.028, 0.026));
  return new Figure().sculpt(v3(0, 0.004, 0), hand, DRIVER.mitten, { across: 30, down: 22 });
}

// Two round glasses and a strap, for whoever has the wind in the face.
function goggles({ eye, turned, radius, strap }) {
  const figure = new Figure();
  for (const s of [-1, 1]) {
    const place = (geometry) => geometry.rotateY(s * turned).translate(s * eye.x, eye.y, eye.z);
    const glass = (p) => mix3(GLASS, SHINE, step01(radius * 0.34, radius * 0.24, Math.hypot(p.x - s * eye.x + radius * 0.30, p.y - eye.y - radius * 0.38)));
    figure.add(place(new THREE.SphereGeometry(radius, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.36)), glass);
    figure.add(place(new THREE.TorusGeometry(radius, radius * 0.20, 10, 30)), RIM);
    figure.add(place(new THREE.CylinderGeometry(radius * 1.05, radius * 1.18, radius * 0.75, 26, 1, true).rotateX(Math.PI / 2).translate(0, 0, -radius * 0.40)), STRAP);
  }
  const { wide, long, z, tilt, height } = strap;
  figure.add(new THREE.TorusGeometry(1, 0.055, 8, 56).scale(1, 1, height).rotateX(Math.PI / 2 + tilt).scale(wide, (wide + long) / 2, long).translate(0, eye.y, z), STRAP);
  return figure;
}

export const driverGoggles = () => goggles({ eye: v3(0.031, 0.014, 0.090), turned: 0.22, radius: 0.026, strap: { wide: 0.086, long: 0.100, z: -0.006, tilt: 0, height: 2.4 } });
export const dogGoggles = () => goggles({ eye: v3(0.032, 0.020, 0.060), turned: 0.62, radius: 0.021, strap: { wide: 0.064, long: 0.072, z: -0.010, tilt: -0.25, height: 2.0 } });

const [shoulder, grip, elbowPoints] = [v3(), v3(), v3()];
const [across, turning, sweeping] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const [X, Y] = [v3(1, 0, 0), v3(0, 1, 0)];

// Somebody with one leg on either side: holds the bars wherever they turn, and leans into every bend.
export class Rider {
  constructor(part, root) {
    this.root = new THREE.Group();
    root.add(this.root);
    this.torso = new THREE.Group();
    this.torso.position.copy(HIPS);
    this.root.add(this.torso);
    this.chest = part(driverTorso(), HIPS.clone().negate(), this.torso);
    this.legs = part(astride(), v3(), this.root);
    this.arms = [-1, 1].map((side) => new Limb(side, [sleeve(UPPER, 0.052, 0.045), cuffedSleeve(), mitten()], [UPPER, FORE], part, this.root));
  }

  // From the saddle one sees one's knees, and arms that are drawn finer than these.
  showFrom(isWithin) {
    this.chest.visible = !isWithin;
    for (const arm of this.arms) arm.show(!isWithin);
  }

  // Against the way the springs give, which is where the bend is.
  leanOf(bodyRoll) {
    return clamp(-bodyRoll * LEANS_IN, -FARTHEST_LEAN, FARTHEST_LEAN);
  }

  ride(wheel, { steer, bodyRoll }, head) {
    this.torso.rotation.set(LEANS_FORWARD, 0, this.leanOf(bodyRoll));
    this.torso.updateMatrix();
    head.position.sub(HIPS).applyMatrix4(this.torso.matrix);
    for (const arm of this.arms) {
      const { side } = arm;
      shoulder.copy(SHOULDER).setX(side * SHOULDER.x).sub(HIPS).applyMatrix4(this.torso.matrix);
      placeOnRim(wheel, steer + side * wheel.apart, grip);
      // Out of the surface in which the bars turn, and along the bar.
      across.setFromAxisAngle(X, wheel.tilt - LYING);
      arm.end.quaternion.copy(across).multiply(turning.setFromAxisAngle(Y, steer)).multiply(sweeping.setFromAxisAngle(Y, side * wheel.sweep));
      elbowPoints.set(side * 0.9, -0.6, -0.5);
      arm.reach(shoulder, grip, elbowPoints);
    }
  }
}
