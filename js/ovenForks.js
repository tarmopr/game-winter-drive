import * as THREE from 'three';
import { BRIDGE, bridgeHeight } from './lightBridge.js';
import { glowMesh, glowing } from './coachwork.js';
import { villageMaterial } from './lighting.js';
import { Figure, blend, ellipsoid, mix3, step01, taperedCapsule, v3 } from './sculpt.js';
import { damp, valueNoise } from './util.js';

const SOOT = [0.0085, 0.0078, 0.0080];
const ASH = [0.050, 0.047, 0.046];
const IRON = [0.030, 0.031, 0.034];
const EMBER = new THREE.Color(4.2, 1.15, 0.16);
const SIZES = [1.0, 0.86, 1.08, 0.78, 1.02, 0.90, 0.72];
const HIP = 0.33;
const SHOULDER = 0.62;
const PLACES = 0.72;
const ENTERS = { x: BRIDGE.half + 0.5, facing: -Math.PI / 2 };
const CLIMBS = { every: 0.34, pace: 2.1 };
const GRAVITY = 9.5;
const HALF_TURNED = 1.0;
const FIGURE_LASTS = 2;

// The great light behind them creeps round their edges.
const RIM = 'float edge = 1.0 - min(1.0, abs(dot(normalize(vViewPosition), normal))); outgoingLight += vec3(0.02, 0.17, 0.15) * edge * edge * edge;';

const sooty = (p) => mix3(SOOT, ASH, step01(0.55, 0.9, valueNoise(p.x * 30 + 4, p.y * 24 + p.z * 30)) * 0.5);

// The iron of an oven fork: two horns that once held a pot.
function buildBody() {
  const figure = new Figure();
  const pot = blend(0.05, ellipsoid(0, 0.42, 0, 0.105, 0.135, 0.095), taperedCapsule(v3(0, 0.45, 0), v3(0, 0.74, 0), 0.055, 0.031));
  figure.sculpt(v3(0, 0.50, 0), pot, sooty, { across: 26, down: 34, reach: 0.5 });
  const horns = new THREE.CatmullRomCurve3([[-0.125, 1.10, 0.015], [-0.150, 0.98, 0], [-0.135, 0.85, 0], [-0.065, 0.765, 0], [0, 0.750, 0], [0.065, 0.765, 0], [0.135, 0.85, 0], [0.150, 0.98, 0], [0.125, 1.10, 0.015]].map((p) => v3(...p)));
  figure.add(new THREE.TubeGeometry(horns, 44, 0.024, 9), IRON);
  for (const side of [-1, 1]) figure.add(new THREE.SphereGeometry(0.024, 10, 8).translate(side * 0.125, 1.10, 0.015), IRON);
  figure.sculpt(v3(0, 0.80, 0.004), ellipsoid(0, 0.80, 0.004, 0.082, 0.066, 0.056), sooty, { across: 22, down: 16, reach: 0.2 });
  return figure;
}

function buildLeg() {
  const foot = blend(0.02, ellipsoid(0, -HIP + 0.030, 0.035, 0.040, 0.030, 0.082), taperedCapsule(v3(0, 0, 0), v3(0, -HIP + 0.05, 0), 0.024, 0.019));
  return new Figure().sculpt(v3(0, -HIP / 2, 0), foot, sooty, { across: 16, down: 30, reach: 0.35 });
}

function buildArm() {
  const figure = new Figure().sculpt(v3(0, -0.14, 0), taperedCapsule(v3(0, 0, 0), v3(0, -0.29, 0), 0.020, 0.014), sooty, { across: 12, down: 22, reach: 0.3 });
  for (const turn of [-0.5, 0, 0.5]) figure.add(new THREE.CapsuleGeometry(0.0085, 0.055, 3, 7).translate(0, -0.035, 0), SOOT, new THREE.Matrix4().makeRotationZ(turn).setPosition(0, -0.29, 0));
  return figure;
}

const slot = (i, count) => (i - (count - 1) / 2) * PLACES;

// What each figure of the dance asks of dancer i at a given beat: where to be, which way to look, how high, and what the arms and legs do.
const FIGURES = [
  (i, beat, count) => ({ x: slot(i, count), z: 0, facing: 0, hop: 0.16, arms: 2.5, kick: (Math.floor(beat) + i) % 2 ? 1.0 : -1.0, sway: 0.14 * Math.sin(beat * Math.PI / 2) }),
  (i, beat, count) => {
    const turn = beat * 0.42 + (i / count) * Math.PI * 2;
    return { x: 2.5 * Math.cos(turn), z: 0.36 * Math.sin(turn), facing: -HALF_TURNED * Math.sin(turn), hop: 0.10, arms: 1.25, kick: Math.sin(beat * Math.PI) * 0.9, sway: 0 };
  },
  (i, beat, count) => {
    const isAlone = i === count - 1;
    const pair = isAlone ? i : Math.floor(i / 2) * 2 + 0.5;
    const turn = beat * 1.15 + (i % 2) * Math.PI;
    const out = isAlone ? 0 : 0.31;
    return { x: slot(pair, count) + out * Math.sin(turn), z: out * Math.cos(turn), facing: HALF_TURNED * Math.sin(turn + Math.PI), hop: 0.07, arms: 1.55, kick: 0.5 * Math.sin(beat * Math.PI), sway: 0.10 };
  },
  (i, beat, count) => ({ x: slot(i, count), z: 0.12 * Math.sin(i * 2.2), facing: 0, hop: 0.42 * Math.max(0, Math.sin(beat * 0.85 - i * 0.9)) ** 3, arms: 1.2 + 1.7 * Math.max(0, Math.sin(beat * 0.85 - i * 0.9)), kick: 0, sway: 0 }),
];

// Seven creatures as black as the inside of a chimney, who have waited a hundred years for somebody with a radio.
export class OvenForks {
  constructor() {
    this.root = new THREE.Group();
    const skin = villageMaterial({ vertexColors: true, roughness: 0.72 }, { wrap: 0.3, ambient: 1.6, fragmentFinish: RIM });
    const [body, leg, arm] = [buildBody(), buildLeg(), buildArm()].map((figure) => {
      const { geometry, detailedCount } = figure.build(skin);
      geometry.setDrawRange(0, detailedCount);
      return geometry;
    });
    const part = (geometry, position) => {
      const mesh = new THREE.Mesh(geometry, skin);
      mesh.position.copy(position);
      return mesh;
    };
    const eye = new THREE.SphereGeometry(0.0125, 10, 8);
    const ember = glowing(EMBER);
    this.dancers = SIZES.map((size, i) => {
      const root = new THREE.Group();
      const trunk = new THREE.Group();
      trunk.position.y = HIP;
      const eyes = [-1, 1].map((side) => glowMesh(eye, ember, v3(side * 0.030, 0.812 - HIP, 0.054)));
      const legs = [-1, 1].map((side) => part(leg, v3(side * 0.050, HIP, 0)));
      const arms = [-1, 1].map((side) => part(arm, v3(side * 0.050, SHOULDER - HIP, 0)));
      trunk.add(part(body, v3(0, -HIP, 0)), ...eyes, ...arms);
      root.add(trunk, ...legs);
      root.scale.setScalar(size);
      this.root.add(root);
      return { root, trunk, eyes, legs, arms, i, x: ENTERS.x, z: 0, facing: ENTERS.facing, lift: 0, climbs: 0, speed: 0, blinkAt: 1 + i * 0.7 };
    });
    this.root.visible = false;
  }

  gather() {
    this.root.visible = true;
    for (const dancer of this.dancers) Object.assign(dancer, { x: ENTERS.x, z: 0, facing: ENTERS.facing, lift: 0, climbs: 0, leavesAfter: dancer.i * CLIMBS.every });
  }

  get areInPlace() {
    return this.dancers.every((dancer) => Math.abs(dancer.x - slot(dancer.i, this.dancers.length)) < 0.05);
  }

  leap() {
    for (const dancer of this.dancers) if (dancer.lift <= 0) Object.assign(dancer, { climbs: 2.4 + 0.5 * Math.sin(dancer.i * 4), lift: 0.001 });
  }

  // manner: 'comes', 'waits', 'dances', 'bows' or 'holds'.
  update(dt, clock, manner, { beat = 0, stroke = 0 } = {}) {
    if (!this.root.visible) return;
    for (const dancer of this.dancers) {
      const wish = this[manner](dancer, dt, clock, beat, stroke);
      this.pose(dancer, wish, dt, clock);
    }
  }

  comes(dancer, dt, clock) {
    const goal = slot(dancer.i, this.dancers.length);
    dancer.leavesAfter -= dt;
    if (dancer.leavesAfter > 0) return { x: ENTERS.x, z: 0, facing: ENTERS.facing, hop: 0, arms: 0.2, kick: 0, sway: 0, hidden: true };
    const x = Math.max(goal, dancer.x - CLIMBS.pace * dt);
    const isWalking = x - goal > 0.02;
    return { x, z: 0, facing: isWalking ? ENTERS.facing : 0, hop: 0, arms: isWalking ? 0.5 : 0.15, kick: isWalking ? 0.8 * Math.sin(clock * 13 + dancer.i) : 0, sway: 0, isExact: true };
  }

  waits(dancer, dt, clock) {
    const { i } = dancer;
    return { x: slot(i, this.dancers.length), z: 0, facing: 0.22 * Math.sin(clock * 0.6 + i * 1.9), hop: 0, arms: 0.14 + 0.06 * Math.sin(clock * 1.3 + i), kick: 0, sway: 0.05 * Math.sin(clock * 1.4 + i * 1.3) };
  }

  dances({ i }, dt, clock, beat) {
    const step = FIGURES[Math.floor(beat / 4 / FIGURE_LASTS) % FIGURES.length](i, beat, this.dancers.length);
    return { ...step, hop: step.hop * (step.kick || step.sway ? Math.abs(Math.sin(beat * Math.PI)) : 1) };
  }

  bows({ i }) {
    return { x: slot(i, this.dancers.length), z: 0, facing: 0, hop: 0, arms: 0.3, kick: 0, sway: 0, bow: 0.95 };
  }

  // While somebody is moving the ground.
  holds({ i }, dt, clock, beat, stroke) {
    return { x: slot(i, this.dancers.length), z: 0, facing: 0, hop: 0, arms: 1.45 + 0.25 * Math.sin(clock * 9 + i), kick: 0.35 * stroke, sway: 0.34 * stroke };
  }

  pose(dancer, { x, z, facing, hop, arms, kick, sway, bow = 0, hidden = false, isExact = false }, dt, clock) {
    const { root, trunk, eyes, legs } = dancer;
    root.visible = !hidden;
    dancer.x = isExact ? x : damp(dancer.x, x, 7, dt);
    dancer.z = isExact ? z : damp(dancer.z, z, 7, dt);
    dancer.facing += Math.atan2(Math.sin(facing - dancer.facing), Math.cos(facing - dancer.facing)) * (1 - Math.exp(-10 * dt));
    if (dancer.lift > 0) {
      dancer.climbs -= GRAVITY * dt;
      dancer.lift = Math.max(0, dancer.lift + dancer.climbs * dt);
    }
    root.position.set(dancer.x, bridgeHeight(dancer.x / BRIDGE.half) + hop + dancer.lift, dancer.z);
    root.rotation.y = dancer.facing;
    const reached = dancer.lift > 0 ? 2.7 : arms;
    const soft = (from, to, pace) => damp(from, to, pace, dt);
    root.rotation.z = soft(root.rotation.z, sway, 9);
    trunk.rotation.x = soft(trunk.rotation.x, bow, 7);
    legs.forEach((leg, k) => {
      const side = k ? 1 : -1;
      leg.rotation.x = soft(leg.rotation.x, -kick * side, 16);
    });
    dancer.arms.forEach((arm, k) => {
      const side = k ? 1 : -1;
      arm.rotation.set(soft(arm.rotation.x, bow ? -0.3 : 0, 9), 0, side * soft(Math.abs(arm.rotation.z), reached, 11));
    });
    if (clock > dancer.blinkAt + 0.13) dancer.blinkAt = clock + 1.5 + 2.5 * Math.abs(Math.sin(clock * 3 + dancer.i));
    const open = clock > dancer.blinkAt ? 0.1 : 1;
    for (const eye of eyes) eye.scale.y = open;
  }
}
