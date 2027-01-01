import * as THREE from 'three';
import { groundHeight, roadEdge, isClearOfHouses, obstacles } from './layout.js';
import { distanceToObstacle } from './colliders.js';
import { hide, show } from './shattering.js';
import { clamp, smoothstep, wrapAngle } from './util.js';

const GRAVITY = 9.8;
const KICK = 0.09;
const LEAST_KICK = 0.22;
const MOST_KICK = 0.9;
const BOUNCE = 0.24;
const SETTLED_BELOW = 0.10;
const SHADOW_AROUND = 5;
const TURNS_ASIDE = [0.5, -0.5, 0.8, -0.8, 1.15, -1.15, 1.6, -1.6, 2.1, -2.1];
const BUMPER_HEIGHT = 0.62;
const ROLLS_FROM = 0.7;
const ARM_DIPS_BY = 0.35;
const WIRES_SNAP_FROM = 0.3;
const WIRES_LIE_FROM = 0.92;
const CRUSHES_BELOW = 2500;
const CRUSHES_WITHIN = 0.15;
const CRUSHES_EVERY = 0.5;
const LYING_KIND = 'brush';
const LYING_EVERY = 0.9;
export const BREAKS_OFF_AT = 0.42;

const UP = new THREE.Vector3(0, 1, 0);

const towards = (heading) => ({ x: Math.sin(heading), z: Math.cos(heading) });

// Falls the way it was pushed, but leaves the road and the houses alone.
function wayDown({ x, z }, { vx, vz }, length) {
  const pushed = Math.atan2(vx, vz);
  const trees = obstacles.filter((o) => o.kind === 'tree' && Math.hypot(o.x - x, o.z - z) < length + 1);
  const cost = (turn) => {
    const { x: dx, z: dz } = towards(pushed + turn);
    let total = Math.abs(turn) * 0.5;
    for (const share of [0.45, 0.75, 1]) {
      const at = { x: x + dx * length * share, z: z + dz * length * share };
      if (roadEdge(at.x, at.z) < 0.4) total += 3;
      if (!isClearOfHouses(at.x, at.z, 0.8)) total += 6;
      if (trees.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < 0.9)) total += 0.8;
    }
    return total;
  };
  return pushed + TURNS_ASIDE.reduce((best, turn) => (cost(turn) < cost(best) ? turn : best));
}

// How far something with its foot under the car has to lean out of its way: forwards in front of the bumper, or aside past the door.
function pushedOver(foot, heading, car) {
  const [forwardX, forwardZ] = [Math.sin(car.yaw), Math.cos(car.yaw)];
  const [dx, dz] = [foot.x - car.x, foot.z - car.z];
  const side = dx * forwardZ - dz * forwardX;
  const along = dx * forwardX + dz * forwardZ;
  const { front, back, aside } = car.dynamics.stance.reach;
  if (Math.abs(side) > aside || along > front || along < -back) return 0;
  const isBackwards = car.speed < 0;
  const forwards = Math.cos(heading - car.yaw) * (isBackwards ? -1 : 1);
  const sideways = Math.sin(heading - car.yaw);
  const toClearTheEnd = (isBackwards ? along + back : front - along) / Math.max(forwards, 0.01);
  const toClearTheSide = (aside - side * Math.sign(sideways)) / Math.max(Math.abs(sideways), 0.01);
  return Math.atan2(Math.min(toClearTheEnd, toClearTheSide), BUMPER_HEIGHT);
}

// How far it leans once it lies on the ground. widthAt: how thick it is, from 0 at the foot to 1 at the top.
function restingAngle(foot, heading, length, widthAt) {
  const { x, z } = towards(heading);
  const steepest = [0.4, 0.55, 0.7, 0.85, 1].map((share) => {
    const along = share * length;
    return Math.atan2(groundHeight(foot.x + x * along, foot.z + z * along) + widthAt(share) - foot.y, along);
  });
  return Math.PI / 2 - Math.max(...steepest);
}

// A stiff thing that turns over its foot, slowly at first and then faster and faster.
class Topple {
  constructor({ foot, heading, length, widthAt, roll = 0, buried = 0 }) {
    Object.assign(this, { foot, heading, length, roll, buried });
    this.restsAt = restingAngle(foot, heading, length, widthAt);
    this.angle = 0;
    this.rate = 0;
    this.isResting = false;
    this.hasLanded = false;
    const { x, z } = towards(heading);
    this.axis = new THREE.Vector3(z, 0, -x);
    this.turn = new THREE.Quaternion();
    this.rolled = new THREE.Quaternion();
  }

  get share() {
    return this.angle / this.restsAt;
  }

  setTurn() {
    this.rolled.setFromAxisAngle(UP, this.roll * smoothstep(ROLLS_FROM, 1, this.share));
    this.turn.setFromAxisAngle(this.axis, this.angle).multiply(this.rolled);
  }

  push(speed) {
    this.rate = clamp(speed * KICK, LEAST_KICK, MOST_KICK);
  }

  lieDown() {
    this.angle = this.restsAt;
    this.isResting = this.hasLanded = true;
    this.setTurn();
  }

  move(dt, leastAngle) {
    this.rate += ((1.5 * GRAVITY) / this.length) * Math.sin(this.angle) * dt;
    this.angle = Math.max(this.angle + this.rate * dt, leastAngle);
    if (this.angle >= this.restsAt) {
      this.angle = this.restsAt;
      this.rate *= -BOUNCE;
      this.hasLanded = true;
      if (Math.abs(this.rate) < SETTLED_BELOW) this.lieDown();
    }
    this.setTurn();
  }

  // Where a point of the standing thing has got to.
  carry(point) {
    return point.applyMatrix4(this.matrix);
  }

  // The matrix that takes the standing thing there. What was in the ground is pulled out of it.
  get matrix() {
    const { x, y, z } = this.foot;
    return new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(this.turn)).multiply(new THREE.Matrix4().makeTranslation(-x, this.buried * this.share - y, -z));
  }

  get lying() {
    const { x, z } = towards(this.heading);
    const count = Math.floor(this.length / LYING_EVERY);
    return Array.from({ length: count }, (_, i) => ({ x: this.foot.x + x * (i + 1) * LYING_EVERY, z: this.foot.z + z * (i + 1) * LYING_EVERY, r: 0.3, kind: LYING_KIND }));
  }
}

// What everything that falls over in one piece has in common.
export class Toppling {
  constructor({ foot, length, widthAt }) {
    Object.assign(this, { foot, length, widthAt });
    this.shadowReach = length + SHADOW_AROUND;
    this.crushesBelow = CRUSHES_BELOW;
  }

  comeDown({ vx, vz, heading = wayDown(this.foot, { vx, vz }, this.length) }, village) {
    this.heading = heading;
    this.topple = new Topple(this);
    this.topple.push(Math.hypot(vx, vz));
    this.letGo(village);
    return this;
  }

  // Lies there since before the round was saved.
  beGone(village, heading) {
    this.comeDown({ vx: 0, vz: 0, heading: heading ?? undefined }, village);
    this.topple.lieDown();
    this.follow();
    this.addLying(village);
    return this;
  }

  get isResting() {
    return this.topple.isResting;
  }

  update(dt, village) {
    if (this.isResting) return;
    const wasInTheAir = !this.topple.hasLanded;
    this.topple.move(dt, pushedOver(this.foot, this.heading, village.car));
    this.follow();
    if (wasInTheAir && this.topple.hasLanded) village.landed(this);
    if (this.isResting) {
      this.addLying(village);
      village.bakedShadows.changedAt(this.foot, this.shadowReach);
    }
  }

  addLying({ car }) {
    this.lying = this.topple.lying;
    for (const solid of this.lying) car.grid.add(solid);
  }

  standUp(village) {
    for (const solid of this.lying ?? []) village.car.grid.remove(solid);
    this.lying = null;
    this.heading = null;
    this.putBack(village);
  }

  // It is taken away when somebody puts it up again, and not before.
  dispose() {}

  // Whether it came down on something.
  isOver(solid) {
    const { x, z } = towards(this.heading);
    const count = Math.ceil(this.length / CRUSHES_EVERY);
    return Array.from({ length: count }, (_, i) => (i + 1) * CRUSHES_EVERY).some((along) => distanceToObstacle(solid, this.foot.x + x * along, this.foot.z + z * along) < CRUSHES_WITHIN);
  }

  // Points along what lies there, for the snow it throws up.
  get along() {
    return [0.25, 0.45, 0.65, 0.85, 1].map((share) => this.topple.carry(new THREE.Vector3(this.foot.x, this.foot.y + this.length * share, this.foot.z)));
  }
}

export class TopplingTree extends Toppling {
  constructor(tree, { height, crown, buried }) {
    const { x, z } = tree;
    super({ foot: new THREE.Vector3(x, groundHeight(x, z) + 0.05, z), length: height, widthAt: (share) => crown * (1 - share) + 0.06 });
    Object.assign(this, { tree, buried });
    this.snowyAt = [0.3, 0.45, 0.6, 0.75, 0.9].map((share) => new THREE.Vector3(x, this.foot.y + height * share, z));
  }

  letGo() {
    const { tree } = this;
    this.standing ??= { matrix: tree.matrix.clone(), sphere: tree.sphere.clone(), impostor: tree.impostor, reaches: tree.reaches };
    // The picture that stands in for a distant tree cannot lie down.
    tree.impostor = null;
    tree.reaches = [...tree.reaches.slice(0, -1), Infinity];
  }

  follow() {
    const { tree, standing, topple } = this;
    tree.matrix.multiplyMatrices(topple.matrix, standing.matrix);
    tree.sphere.center.copy(topple.carry(standing.sphere.center.clone()));
  }

  putBack() {
    const { matrix, sphere, impostor, reaches } = this.standing;
    this.tree.matrix.copy(matrix);
    this.tree.sphere.copy(sphere);
    Object.assign(this.tree, { impostor, reaches });
  }
}

function cutOut(bits, material) {
  const corners = bits.flat().filter(({ bucket }) => bucket.material === material).flatMap(({ bucket, start, end }) => bucket.index.slice(start, end).map((i) => ({ bucket, i })));
  if (!corners.length) return null;
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(corners.flatMap(({ bucket, i }) => [...bucket[name].subarray(i * size, i * size + size)]), size));
  return geometry;
}

// Pulls its wires down with it until they snap, and the light goes out. The stump stays where it was.
export class TopplingPole extends Toppling {
  constructor(bits, { x, y, z, height, armTowards, lamp = null }) {
    super({ foot: new THREE.Vector3(x, y + BREAKS_OFF_AT, z), length: height - BREAKS_OFF_AT, widthAt: (share) => (lamp ? 0.42 : 0.04) * share });
    Object.assign(this, { bits, lamp, armTowards, wires: [] });
    this.snowyAt = [0.5, 0.8, 0.95, 1].map((share) => new THREE.Vector3(x, y + height * share, z));
  }

  // end: which end of the wire hangs on this pole, and at: where.
  carries(set, wire, end, at) {
    this.wires.push({ set, wire, end, at });
  }

  // Nothing stands on edge for long: it comes to rest on its lamp, or flat on its crossarm.
  get roll() {
    const turned = wrapAngle(this.armTowards - this.heading);
    if (this.lamp) return Math.sign(turned || 1) * (Math.PI / 2 - ARM_DIPS_BY) - turned;
    return Math.PI * Math.round(turned / Math.PI) - turned;
  }

  letGo({ scene, materials, lights, post, bakedShadows }) {
    if (!this.root) {
      this.root = new THREE.Group();
      for (const material of ['pole', 'paint', 'metal']) {
        const geometry = cutOut(this.bits, material);
        if (geometry) this.root.add(new THREE.Mesh(geometry, materials[material]));
      }
      this.root.matrixAutoUpdate = false;
      scene.add(this.root);
      bakedShadows.standing.add(this.root);
    }
    this.root.visible = true;
    hide(this.bits);
    if (!this.lamp) return;
    lights.setLevel(this.lamp, 0);
    post.lamps.splice(post.lamps.indexOf(this.lamp), 1);
  }

  follow() {
    this.root.matrix.copy(this.topple.matrix);
    this.root.matrixWorldNeedsUpdate = true;
const loose = smoothstep(WIRES_SNAP_FROM, WIRES_LIE_FROM, this.topple.share);
    for (const { set, wire, end, at } of this.wires) set.hang(wire, end, { at: this.topple.carry(at.clone()), loose });
  }

  putBack({ lights, post }) {
    this.root.visible = false;
    show(this.bits);
    for (const { set, wire, end, at } of this.wires) set.hang(wire, end, { at, loose: 0 });
    if (!this.lamp) return;
    lights.setLevel(this.lamp, 1);
    post.lamps.push(this.lamp);
  }
}
