import * as THREE from 'three';
import { AXLES, Bicycle, SADDLE } from './bicycle.js';
import { driveHeight, groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { AT_EASE, Villager } from './villager.js';
import { v3 } from './sculpt.js';
import { clamp, damp, lerp } from './util.js';

const TRACK_SLOTS = [30, 31];
const TYRE = 0.045;
const HIP = 0.90;
const STEP = { length: 0.56, lift: 0.10 };
const CHANGES = 6;
const LEANS_INTO = 0.55;
const MOST_STEER = 0.7;
const WHEELBASE = AXLES[0] - AXLES[1];
const LOOKS_AHEAD = { turn: 0, nod: 0 };

const AT_SADDLE = v3(0.02, SADDLE.y + 0.035, -0.215);
const WALKS_BESIDE = 0.43;
// On the right of the road, where the bank slopes down and the ground is somewhere else.
const FLAT_ON_HIS_BACK = { x: -1.95, z: -0.10, hip: 0.13, head: 0.10, reach: 0.72 };
const GETS_UP_AT = -1.72;
const FALLEN = { roll: 1.42, aside: -0.35, reach: 1.0, sinksIn: 0.03 };
const HOLDS_UP = { at: v3(-0.17, 1.33, 0.40), inward: 0.75, turned: 0.45 };
const SNEEZE = { draws: 0.75, bursts: 0.16, recovers: 0.7 };

const blended = (points, weights) => points.reduce((sum, point, i) => sum.addScaledVector(point, weights[i]), v3(0, 0, 0));
const summed = (values, weights) => values.reduce((sum, value, i) => sum + value * weights[i], 0);

// How somebody holds himself with a bicycle. Each pose says, in the space over the ground, where the hips, the soles and the palms are, and eases into every other one.
const POSES = {
  rides: ({ bicycle, inRoot }) => ({ hip: inRoot(bicycle.root, v3(0, SADDLE.y + 0.096, SADDLE.z + 0.030)), pitch: 0, roll: bicycle.root.rotation.z, lean: 0.17, feet: [0, 1].map((i) => inRoot(null, bicycle.tread(i))), hands: [0, 1].map((i) => inRoot(null, bicycle.grip(i))), inward: [0.35, 0.35] }),
  walks: ({ stride, side, holdsBySaddle }) => ({ hip: v3(side * WALKS_BESIDE, HIP - 0.015, -0.19), pitch: 0, roll: 0, lean: 0.20, feet: [0, 0.5].map((half, i) => footfall(stride + half, side * WALKS_BESIDE + (i ? -0.085 : 0.085))), ...holdsBySaddle(1.15) }),
  stands: ({ bicycle, inRoot }) => ({ hip: v3(0.02, HIP - 0.025, -0.035), pitch: 0, roll: 0, lean: 0.03, feet: [v3(0.215, 0, 0.03), v3(-0.185, 0, -0.02)], hands: [0, 1].map((i) => inRoot(null, bicycle.grip(i))), inward: [0.35, 0.35] }),
  lies: ({ clock, onSnow }) => {
    const { x, z, hip, head, reach } = FLAT_ON_HIS_BACK;
    const [lies, rests] = [onSnow(x, z, hip), onSnow(x, z - reach, head)];
    const kicks = (i) => [0.11 * Math.sin(clock * 5 + i * 2.4), 0.10 * Math.cos(clock * 5 + i * 2.4)];
    return { hip: lies, pitch: Math.atan2(rests.y - lies.y, reach) - Math.PI / 2, roll: 0.12, lean: 0, feet: [0.13, -0.13].map((aside, i) => v3(x + aside, lies.y + 0.69 + kicks(i)[0], z + 0.34 + kicks(i)[1])), hands: [0.62, -0.62].map((aside, i) => v3(x + aside, lies.y + 0.19 + 0.10 * Math.sin(clock * 4.3 + i), z - 0.52)), inward: [0, 0] };
  },
  // On his feet again, bent over the bicycle, which still lies there.
  rises: ({ onSnow, holdsBySaddle }) => ({ hip: onSnow(GETS_UP_AT, 0, HIP - 0.17), pitch: 0, roll: 0, yaw: 1.25, lean: 0.85, feet: [0.13, -0.13].map((along) => onSnow(GETS_UP_AT + 0.05, -along, 0)), ...holdsBySaddle(0.3) }),
};
const NAMES = Object.keys(POSES);

// Where a foot is after so many steps: half the time on the ground and going back with it, half the time in the air.
function footfall(stride, x) {
  const phase = stride - Math.floor(stride);
  const isOnGround = phase < 0.5;
  const share = isOnGround ? phase * 2 : (phase - 0.5) * 2;
  const z = (isOnGround ? 0.5 - share : share - 0.5) * STEP.length;
  return v3(x, isOnGround ? 0 : STEP.lift * Math.sin(share * Math.PI), z - 0.13);
}

// Somebody and his bicycle: riding it, pushing it uphill, standing astride it, or in the snow some way from it.
export class Cyclist {
  constructor(village, outfit) {
    this.village = village;
    const paint = villageMaterial({ vertexColors: true, roughness: 0.42 }, { wrap: 0.10, ambient: 1.3, isVan: true });
    const wool = villageMaterial({ vertexColors: true, roughness: 0.92 }, { wrap: 0.32, ambient: 1.5, isVan: true });
    const tin = villageMaterial({ color: 0x59605f, roughness: 0.45 }, { wrap: 0.10, ambient: 1.4, isVan: true });
    this.root = new THREE.Group();
    this.bicycle = new Bicycle({ paint, cloth: wool, tin });
    this.rider = new Villager(wool, outfit);
    this.root.add(this.bicycle.root, this.rider.root);
    this.weights = NAMES.map((name) => (name === 'rides' ? 1 : 0));
    this.clock = this.stride = this.lean = this.steer = this.turned = this.raised = 0;
    this.side = 1;
    this.held = null;
    this.sneezed = Infinity;
    this.spot = { x: 0, z: 0, heading: 0 };
  }

  sneeze() {
    this.sneezed = -SNEEZE.draws;
  }

  // Something in his right mitten for everybody to see, or null to put it away.
  holdUp(object) {
    this.held?.removeFromParent();
    this.held = object;
    if (object) this.root.add(object);
  }

  // From the first tickle until he has got over it.
  get isSneezing() {
    return this.sneezed < SNEEZE.recovers;
  }

  // Whether it is out this very moment.
  get isBursting() {
    return this.sneezed >= 0 && this.sneezed < SNEEZE.bursts;
  }

  // Without a way there, as at the beginning of an evening.
  appearAt({ x, z, heading }) {
    this.spot = { x, z, heading };
    TRACK_SLOTS.forEach((slot) => this.village.tracks.stampWheel(slot, x, z, TYRE, 0));
  }

  // pose: a name from POSES. metres: rolled since the last time. looks: where he turns his head.
  update(dt, { x, z, heading, metres, speed, pose, isPedalling, looks = LOOKS_AHEAD }) {
    this.clock += dt;
    this.sneezed += dt;
    const turning = metres > 1e-4 ? Math.atan2(Math.sin(heading - this.spot.heading), Math.cos(heading - this.spot.heading)) / metres : 0;
    this.turned = damp(this.turned, turning, 5, dt);
    this.spot = { x, z, heading };
    this.changeTo(pose, dt);
    // He pushes from the side he got up on, until he has been in the saddle again.
    if (pose === 'lies') this.side = -1;
    if (this.weightOf('rides') > 0.95) this.side = 1;
    this.standOnRoad(x, z, heading);
    this.balance(dt, speed, metres);
    this.bicycle.roll(metres, isPedalling);
    this.stride += metres / (STEP.length * 2);
    this.root.updateMatrixWorld(true);
    this.hold(dt, looks);
    this.leaveTracks();
  }

  changeTo(pose, dt) {
    const towards = this.weights.map((weight, i) => damp(weight, NAMES[i] === pose ? 1 : 0, CHANGES, dt));
    const sum = towards.reduce((a, b) => a + b);
    this.weights = towards.map((weight) => weight / sum);
  }

  weightOf(name) {
    return this.weights[NAMES.indexOf(name)];
  }

  standOnRoad(x, z, heading) {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const [front, rear] = AXLES.map((axle) => driveHeight(x + sin * axle, z + cos * axle));
    const slope = (front - rear) / WHEELBASE;
    this.root.position.set(x, rear - slope * AXLES[1], z);
    this.root.rotation.set(-Math.atan(slope), heading, 0, 'YXZ');
  }

  // The slower, the more he wobbles. In a bend he leans in.
  balance(dt, speed, metres) {
    const rides = this.weightOf('rides');
    const unsteady = rides * (0.012 + 0.055 * Math.exp(-speed / 1.1));
    const shaken = this.isBursting ? 0.16 : 0;
    const wobble = unsteady * Math.sin(this.clock * 2.9) + 0.5 * unsteady * Math.sin(this.clock * 4.7);
    const bend = clamp(this.turned * speed ** 2 / 9.81, -0.3, 0.3);
    this.lean = damp(this.lean, wobble - bend * LEANS_INTO + shaken * rides, 9, dt);
    this.steer = damp(this.steer, clamp(Math.atan(this.turned * WHEELBASE) + wobble * 1.7 + shaken, -MOST_STEER, MOST_STEER), 9, dt);
    const falls = this.weightOf('lies') + this.weightOf('rises');
    const { root } = this.bicycle;
    const [foot, bar] = [this.onSnow(FALLEN.aside, 0, -FALLEN.sinksIn).y, this.onSnow(FALLEN.aside - FALLEN.reach, 0, -FALLEN.sinksIn).y];
    root.rotation.z = this.lean + 0.035 * this.weightOf('stands') - 0.03 * this.side * this.weightOf('walks') + (FALLEN.roll - Math.atan2(bar - foot, FALLEN.reach)) * falls;
    root.position.set(FALLEN.aside * falls, foot * falls, 0);
    this.bicycle.steer(this.steer + 0.5 * falls);
    const jolted = Math.min(1, speed / 2);
    this.bicycle.hang((0.02 + 0.07 * jolted) * Math.sin(this.clock * 3.7) - this.steer * 0.3, (0.02 + 0.10 * jolted) * Math.sin(this.clock * 4.9));
    if (metres === 0 && falls > 0.5) this.bicycle.wheels[0].rotation.x += dt * 3;
  }

  // A point so far over the snow, wherever that is beside the road.
  onSnow(x, z, up) {
    const at = this.root.localToWorld(v3(x, 0, z));
    return this.root.worldToLocal(at.setY(groundHeight(at.x, at.z) + up));
  }

  hold(dt, { turn, nod }) {
    const { rider, root, bicycle, side } = this;
    const onSnow = (...at) => this.onSnow(...at);
    const inRoot = (object, point) => root.worldToLocal(object ? object.localToWorld(point.clone()) : point);
    // The hand in front on the grip, the other one behind the saddle.
    const holdsBySaddle = (inward) => {
      const [grip, saddle] = [inRoot(null, bicycle.grip(side > 0 ? 0 : 1)), inRoot(bicycle.root, AT_SADDLE)];
      return side > 0 ? { hands: [grip, saddle], inward: [inward, 0] } : { hands: [saddle, grip], inward: [0, inward] };
    };
    const poses = NAMES.map((name, i) => (this.weights[i] > 0.002 ? POSES[name]({ bicycle, inRoot, onSnow, holdsBySaddle, side, stride: this.stride, clock: this.clock }) : null));
    const present = poses.map((pose, i) => ({ pose, weight: this.weights[i] })).filter(({ pose }) => pose);
    const weights = present.map(({ weight }) => weight / present.reduce((sum, one) => sum + one.weight, 0));
    const of = (key) => summed(present.map(({ pose }) => pose[key] ?? 0), weights);
    const at = (key, i) => blended(present.map(({ pose }) => pose[key][i]), weights);

    this.raised = damp(this.raised, this.held ? 1 : 0, 5, dt);
    rider.root.rotation.set(of('pitch'), of('yaw'), of('roll'), 'YXZ');
    rider.root.position.copy(blended(present.map(({ pose }) => pose.hip), weights)).sub(v3(0, HIP, 0).applyEuler(rider.root.rotation));
    const drawn = this.sneezed < 0 ? 1 + this.sneezed / SNEEZE.draws : 0;
    const burst = this.sneezed >= 0 ? Math.max(0, 1 - this.sneezed / SNEEZE.recovers) * Math.min(1, this.sneezed / 0.05) : 0;
    rider.wanted = { ...AT_EASE, lean: of('lean'), turn, nod: nod + 0.05, arms: [0, 1].map((i) => rider.reachFor(i, root.localToWorld(at('hands', i).lerp(HOLDS_UP.at, i * this.raised)), lerp(summed(present.map(({ pose }) => pose.inward[i]), weights), HOLDS_UP.inward, i * this.raised))) };
    rider.update(dt);
    rider.head.rotation.x += 0.55 * burst - 0.42 * drawn ** 2;
    rider.body.rotation.x += 0.20 * burst - 0.10 * drawn ** 2;
    if (drawn > 0.4 || burst > 0.3) rider.expression.lids.visible = true;
    rider.root.updateMatrixWorld(true);
    [0, 1].forEach((i) => rider.stepOn(i, root.localToWorld(at('feet', i))));
    this.held?.position.copy(inRoot(rider.arms[1].elbow, rider.palmPoint(v3(0, 0, 0.02)))).add(v3(0, 0.075, 0.02));
    this.held?.rotation.set(-0.12, HOLDS_UP.turned, 0.06);
  }

  leaveTracks() {
    if (this.weightOf('lies') + this.weightOf('rises') > 0.2) return;
    const { x, z, heading } = this.spot;
    TRACK_SLOTS.forEach((slot, i) => {
      const along = AXLES[i];
      const strays = i ? 0 : Math.sin(this.steer) * 0.06;
      this.village.tracks.stampWheel(slot, x + Math.sin(heading) * along + Math.cos(heading) * strays, z + Math.cos(heading) * along - Math.sin(heading) * strays, TYRE, 0.55);
    });
  }

  get face() {
    return this.rider.head.getWorldPosition(v3(0, 0, 0));
  }
}
