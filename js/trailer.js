import * as THREE from 'three';
import { driveHeight } from './layout.js';
import { villageMaterial, shared } from './lighting.js';
import { contact } from './carPhysics.js';
import { numberPlate, PLATE } from './carModel.js';
import { textureOf } from './coachwork.js';
import { clamp, damp, wrapAngle, valueNoise } from './util.js';
import { Figure, v3, mix3 } from './sculpt.js';
import { LOADS } from './trailerLoads.js';
import { fromCar } from './views.js';

const BALL = { height: 0.42, behind: 0.13 };
const DRAWBAR = 1.95;
const BED = { floor: 0.53, halfWidth: 0.62, front: 0.90, back: -0.92, side: 0.32 };
const WHEEL = { radius: 0.27, width: 0.145, x: 0.735 };
const REACHES = 0.70;
const PASSES_UNDER = ['fence', 'brush', 'soft'];
// Any sharper, and the drawbar would touch the bumper.
const SHARPEST = 1.2;
const JUMPED = 3;
const TRACK_SLOTS = [8, 9];
const SPRING = { stiffness: 190, damping: 9 };
const FARTHER_BACK = 1.7;
const PUFFS_EVERY = 0.13;
const BOARD = [0.085, 0.135, 0.185];
const BARE = [0.25, 0.20, 0.145];
const FRAME = [0.040, 0.041, 0.044];
const RUST = [0.17, 0.065, 0.028];
const RUBBER = [0.014, 0.014, 0.015];
const RIM = [0.46, 0.44, 0.38];
const REFLECTOR = [0.42, 0.008, 0.010];

const placed = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
const flaking = (seed) => (p) => mix3(BOARD, BARE, valueNoise(p.x * 9 + p.z * 3.1 + seed, p.y * 34 + seed) > 0.42 ? 0.9 : 0.06);
const rusty = (p) => mix3(FRAME, RUST, Math.max(0, valueNoise(p.x * 11 + 4, p.z * 11 + p.y * 9)));

function cart() {
  const { floor, halfWidth, front, back, side } = BED;
  const [length, middle] = [front - back, (front + back) / 2];
  const figure = new Figure().add(new THREE.BoxGeometry(halfWidth * 2, 0.030, length, 6, 1, 12), flaking(3), placed(0, floor - 0.018, middle));
  for (let row = 0; row < 2; row++) {
    const y = floor + side * (row + 0.5) / 2;
    const height = side / 2 - 0.012;
    for (const s of [-1, 1]) figure.add(new THREE.BoxGeometry(0.026, height, length, 1, 4, 30), flaking(row * 5 + s), placed(s * halfWidth, y, middle));
    for (const z of [front, back]) figure.add(new THREE.BoxGeometry(halfWidth * 2, height, 0.026, 22, 4, 1), flaking(row * 7 + z), placed(0, y, z));
  }
  for (const s of [-1, 1]) {
    for (const z of [back + 0.03, middle, front - 0.03]) figure.add(new THREE.BoxGeometry(0.018, side + 0.10, 0.045), rusty, placed(s * (halfWidth + 0.022), floor + side / 2 - 0.04, z));
    figure.add(new THREE.BoxGeometry(0.050, 0.060, length + 0.02), rusty, placed(s * (halfWidth - 0.10), floor - 0.062, middle));
    const from = v3(s * (halfWidth - 0.10), floor - 0.075, front - 0.05);
    const to = v3(s * 0.020, BALL.height, DRAWBAR - 0.16);
    const along = to.clone().sub(from);
    const turned = new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), along.clone().normalize());
    figure.add(new THREE.BoxGeometry(0.050, 0.050, along.length()), rusty, new THREE.Matrix4().makeRotationFromQuaternion(turned).setPosition(from.add(to).multiplyScalar(0.5)));
    const guard = new THREE.CylinderGeometry(WHEEL.radius + 0.060, WHEEL.radius + 0.060, WHEEL.width + 0.045, 26, 1, true, 0.15, 2.84).rotateZ(Math.PI / 2);
    figure.add(guard, rusty, placed(s * WHEEL.x, WHEEL.radius, 0));
  }
  figure.add(new THREE.CylinderGeometry(0.022, 0.022, WHEEL.x * 2, 10), FRAME, placed(0, WHEEL.radius, 0, 0, 0, Math.PI / 2));
  figure.add(new THREE.BoxGeometry(0.070, 0.055, 0.20), FRAME, placed(0, BALL.height, DRAWBAR - 0.09));
  figure.add(new THREE.SphereGeometry(0.042, 14, 10), FRAME, placed(0, BALL.height, DRAWBAR));
  figure.add(new THREE.CylinderGeometry(0.016, 0.016, 0.30, 8), FRAME, placed(0.10, BALL.height - 0.02, DRAWBAR - 0.42));
  figure.add(new THREE.CylinderGeometry(0.050, 0.050, 0.035, 16), RUBBER, placed(0.10, BALL.height - 0.18, DRAWBAR - 0.42, 0, 0, Math.PI / 2));
  for (const s of [-1, 1]) figure.add(new THREE.CylinderGeometry(0.062, 0.062, 0.008, 3), REFLECTOR, placed(s * 0.50, floor + 0.155, back - 0.018, Math.PI / 2, 0, 0));
  return figure;
}

function cartWheel() {
  const outline = [[0, 0.030], [0.062, 0.040], [0.078, 0.018], [0.150, 0.010], [0.165, 0.045], [0.185, 0.052], [0.232, 0.070], [0.262, 0.056], [0.27, 0.022], [0.27, -0.050], [0.240, -0.072], [0.12, -0.072]];
  return new Figure().add(new THREE.LatheGeometry(outline.map(([out, x]) => new THREE.Vector2(out, x)), 34).rotateZ(-Math.PI / 2), (p) => (Math.hypot(p.y, p.z) > 0.182 ? RUBBER : RIM));
}

// Follows the car by its drawbar, cuts the corners a little, and folds up when somebody reverses without thinking.
export class Trailer {
  constructor(scene, village) {
    this.village = village;
    this.material = villageMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }, { isVan: true, wrap: 0.18, ambient: 1.15 });
    this.root = new THREE.Group();
    this.bed = new THREE.Group();
    this.bed.position.y = BED.floor;
    this.lamps = new THREE.MeshBasicMaterial();
    const lamp = new THREE.CylinderGeometry(0.046, 0.046, 0.026, 20).rotateX(Math.PI / 2);
    for (const s of [-1, 1]) {
      const mesh = new THREE.Mesh(lamp, this.lamps);
      mesh.position.set(s * 0.50, BED.floor - 0.040, BED.back - 0.022);
      mesh.layers.set(1);
      this.root.add(mesh);
    }
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.width, PLATE.height).rotateY(Math.PI), villageMaterial({ map: textureOf(numberPlate('KÄRU 22')), roughness: 0.5 }, { isVan: true }));
    plate.position.set(0, BED.floor + 0.10, BED.back - 0.018);
    this.wheels = [1, -1].map((side) => {
      const wheel = cartWheel().build(this.material);
      wheel.position.set(side * WHEEL.x, WHEEL.radius, 0);
      wheel.scale.x = side;
      return wheel;
    });
    this.root.add(cart().build(this.material), plate, this.bed, ...this.wheels);
    this.root.visible = false;
    this.loads = {};
    this.clock = this.travelled = this.answered = 0;
    this.hop = this.hopRate = 0;
    scene.add(this.root);
  }

  get isHitched() {
    return this.root.visible;
  }

  // worn: the names of everything the car wears, of which at most one is a load.
  load(worn) {
    const name = Object.keys(LOADS).find((load) => worn.has(load));
    if (name === this.name) return;
    this.name = name;
    this.cargo = LOADS[name];
    this.bed.clear();
    this.root.visible = Boolean(name);
    if (name) this.bed.add((this.loads[name] ??= this.cargo.build(this.material)).root);
    else shared.uVanHalf.value.setScalar(0);
    this.village.physics.towed = this.cargo?.mass ?? 0;
    this.village.chase.tow(name ? { back: FARTHER_BACK, up: this.cargo.rises } : { back: 0, up: 0 });
    this.axle = null;
    if (name) this.follow(0, this.village.pose);
  }

  // Where something may be tied to the back.
  get tail() {
    return this.root.localToWorld(v3(0, BALL.height, BED.back));
  }

  follow(dt, pose) {
    const { physics, car: { car: { shape } } } = this.village;
    const ball = fromCar(pose, 0, BALL.height, shape.tail - BALL.behind);
    const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(pose.orientation);
    const carHeading = Math.atan2(ahead.x, ahead.z);
    if (!this.axle || Math.hypot(ball.x - this.ball.x, ball.z - this.ball.z) > JUMPED) this.straighten(ball, carHeading);
    const before = this.axle;
    const swingTo = ({ x, z }) => {
      const pulled = Math.atan2(ball.x - x, ball.z - z);
      this.heading = carHeading + clamp(wrapAngle(pulled - carHeading), -SHARPEST, SHARPEST);
      this.axle = { x: ball.x - Math.sin(this.heading) * DRAWBAR, z: ball.z - Math.cos(this.heading) * DRAWBAR };
    };
    swingTo(before);
    const wall = physics.grid.near(this.axle.x, this.axle.z).filter(({ kind }) => !PASSES_UNDER.includes(kind)).map((o) => contact(o, this.axle.x, this.axle.z, REACHES)).find(Boolean);
    if (wall) swingTo({ x: this.axle.x + wall.nx * wall.depth, z: this.axle.z + wall.nz * wall.depth });
    this.ball = ball;
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    const rolled = (this.axle.x - before.x) * sin + (this.axle.z - before.z) * cos;
    this.travelled += rolled;
    this.speed = dt > 0 ? damp(this.speed, rolled / dt, 8, dt) : 0;
    this.stand(dt, sin, cos);
  }

  straighten(ball, heading) {
    this.ball = ball;
    this.heading = heading;
    this.axle = { x: ball.x - Math.sin(heading) * DRAWBAR, z: ball.z - Math.cos(heading) * DRAWBAR };
    this.speed = 0;
    this.height = null;
  }

  stand(dt, sin, cos) {
    const { x, z } = this.axle;
    const [left, right] = [1, -1].map((side) => driveHeight(x + cos * side * WHEEL.x, z - sin * side * WHEEL.x));
    const ground = (left + right) / 2 - 0.012;
    this.height = this.height === null || !dt ? ground : damp(this.height, ground, 20, dt);
    const shaken = Math.min(1, Math.abs(this.speed) / 9) * 2.2 * Math.sin(this.travelled * 4.1) * Math.sin(this.travelled * 1.7);
    this.hopRate += (shaken - this.hop * SPRING.stiffness - this.hopRate * SPRING.damping) * dt;
    this.hop = clamp(this.hop + this.hopRate * dt, -0.03, 0.10);
    const { root } = this;
    root.position.set(x, this.height, z);
    root.rotation.set(-Math.atan2(this.ball.y - this.height - BALL.height, DRAWBAR), this.heading, Math.atan2(left - right, WHEEL.x * 2), 'YXZ');
    this.bed.position.y = BED.floor + Math.max(0, this.hop);
    for (const wheel of this.wheels) wheel.rotation.x = this.travelled / WHEEL.radius;
    root.updateMatrixWorld(true);
  }

  // Something hit the car, and whatever is on the trailer feels it too.
  jolt(impact) {
    this.hopRate += Math.min(1.6, impact * 0.35);
  }

  update(dt) {
    if (!this.isHitched) return;
    const { village } = this;
    this.clock += dt;
    this.follow(dt, village.pose);
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    TRACK_SLOTS.forEach((slot, i) => {
      const side = (i ? -1 : 1) * WHEEL.x;
      village.tracks.stampWheel(slot, this.axle.x + cos * side, this.axle.z - sin * side, WHEEL.width, 0.6);
    });
    this.loads[this.name].move?.({ clock: this.clock, speed: Math.abs(this.speed), bend: village.physics.yawRate, travelled: this.travelled });
    this.smoke(dt);
    this.shine();
  }

  smoke(dt) {
    const { chimney } = this.loads[this.name];
    this.untilPuff = (this.untilPuff ?? 0) - dt;
    if (!chimney || this.untilPuff > 0) return;
    this.untilPuff = PUFFS_EVERY;
    const { x: vx, z: vz } = { x: Math.sin(this.heading) * this.speed, z: Math.cos(this.heading) * this.speed };
    this.village.puffs.emit(this.bed.localToWorld(chimney.clone()), { x: vx * 0.45 + 0.15, y: 0.75, z: vz * 0.45 }, { size: 0.13, growth: 0.75, life: 1.7, alpha: 0.24, gravity: -0.4 });
  }

  // The rear lamps of the car are behind its own trailer now, and the trailer throws a shadow of its own.
  shine() {
    const { half, centre } = this.cargo.box;
    this.lamps.color.setRGB(shared.uTailLight.value.r, 0.02, 0.015).multiplyScalar(1.5);
    shared.uTailPosition.value.copy(this.root.localToWorld(v3(0, 0.50, BED.back - 0.22)));
    shared.uTailBackward.value.set(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    shared.uVanHalf.value.copy(half);
    shared.uVanInverse.value.copy(this.root.matrixWorld).multiply(new THREE.Matrix4().setPosition(centre)).invert();
  }

  // Whoever rides on it has something to say about the horn, every other time.
  answer() {
    if (!this.isHitched || this.answered++ % 2) return null;
    const { sound, answers } = this.cargo;
    if (sound) this.village.sound[sound]();
    return answers[((this.answered - 1) / 2) % answers.length];
  }
}
