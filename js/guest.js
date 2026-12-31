import * as THREE from 'three';
import { AT_EASE } from './villager.js';
import { clamp, damp, wrapAngle } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const HELD_BESIDE = 0.047;
const HELD_AT = 0.075;
const MOUTH = v3(0, -0.050, 0.150);
const CHEST = v3(0, 0.33, 0.38);
const FARTHEST_GLANCE = 1.15;
const WALKS = 1.15;
const ARRIVED = 0.03;

// Somebody in a room: looks at whoever speaks, holds things, walks about. What they are busy with is a generator that gets the seconds passed.
// What is under way already can't be begun again with yield*: that would hand it no time at all.
export function* inOrder(underWay, next) {
  for (let dt = 0; !underWay.next(dt).done;) dt = yield;
  yield* next;
}

export class Guest {
  constructor(person, { name, pitch }) {
    Object.assign(this, { person, name, pitch });
    this.heading = person.root.rotation.y;
    this.pose = {};
    this.hands = [null, null];
    this.resting = AT_EASE.arms;
    this.holding = null;
    this.watching = null;
    this.gaze = null;
    this.busy = null;
    this.clock = Math.random() * 20;
  }

  get root() {
    return this.person.root;
  }

  get isBusy() {
    return this.busy !== null;
  }

  do(task) {
    this.busy = task;
  }

  doNext(task) {
    this.do(this.busy ? inOrder(this.busy, task) : task);
  }

  put(index, goal) {
    this.hands[index] = goal;
  }

  // Which hand reaches a point with the least twisting.
  handFor({ x, z }) {
    const { position } = this.root;
    const across = (x - position.x) * Math.cos(this.heading) - (z - position.z) * Math.sin(this.heading);
    return across > 0 ? 0 : 1;
  }

  hold(glass, index) {
    this.holding = { glass, index, tilt: 0 };
  }

  letGo() {
    this.holding = null;
  }

  mouth(into = v3(0, 0, 0)) {
    return this.root.parent.worldToLocal(this.person.head.localToWorld(into.copy(MOUTH)));
  }

  inFront(into = v3(0, 0, 0)) {
    return this.root.parent.worldToLocal(this.person.body.localToWorld(into.copy(CHEST)));
  }

  palm(index) {
    const { elbow } = this.person.arms[index];
    this.root.updateWorldMatrix(true, true);
    return this.root.parent.worldToLocal(elbow.localToWorld(this.person.palmPoint(v3(0, 0, 0))));
  }

  *wait(seconds) {
    for (let left = seconds; left > 0;) left -= yield;
  }

  *walkTo(x, z) {
    for (;;) {
      const { position } = this.root;
      const [dx, dz] = [x - position.x, z - position.z];
      const left = Math.hypot(dx, dz);
      if (left < ARRIVED) break;
      const dt = yield;
      const step = Math.min(left, WALKS * dt);
      position.x += (dx / left) * step;
      position.z += (dz / left) * step;
      this.wantedHeading = Math.atan2(dx, dz) * 0.75;
      this.speed = WALKS;
    }
    this.wantedHeading = 0;
    this.speed = 0;
  }

  // Lifts the glass from where it stands, drinks and puts it back.
  *sip(glass, share = 0.12, onSwallow = () => {}) {
    const stands = glass.root.position.clone();
    yield* this.take(glass);
    const { index } = this.holding;
    this.put(index, () => this.mouth().add(v3(0, -0.045, 0)));
    yield* this.wait(0.75);
    this.holding.wantedTilt = 0.95;
    onSwallow();
    const before = glass.level;
    for (let gone = 0; gone < 1; gone += (yield) / 1.1) glass.level = Math.max(0, before - share * Math.min(1, gone));
    this.holding.wantedTilt = 0;
    yield* this.wait(0.35);
    yield* this.give(glass, stands);
  }

  *take(glass) {
    const index = this.handFor(glass.root.position);
    const side = this.person.arms[index].side;
    const beside = v3(Math.cos(this.heading) * side * HELD_BESIDE, HELD_AT, -Math.sin(this.heading) * side * HELD_BESIDE);
    this.put(index, glass.root.position.clone().add(beside));
    yield* this.wait(0.55);
    this.hold(glass, index);
  }

  *give(glass, place) {
    const { index } = this.holding;
    const side = this.person.arms[index].side;
    const beside = v3(Math.cos(this.heading) * side * HELD_BESIDE, HELD_AT, -Math.sin(this.heading) * side * HELD_BESIDE);
    this.put(index, place.clone().add(beside));
    yield* this.wait(0.6);
    this.letGo();
    const from = glass.root.position.clone();
    for (let t = 0; t < 1; t += (yield) / 0.12) glass.root.position.lerpVectors(from, place, Math.min(1, t));
    glass.root.position.copy(place);
    glass.root.rotation.set(0, 0, 0);
    this.put(index, null);
  }

  // Holds the glass up in the middle for a while, and then drinks.
  *toast(glass, onSwallow) {
    const stands = glass.root.position.clone();
    yield* this.take(glass);
    const { index } = this.holding;
    this.put(index, () => this.inFront().add(v3(0, 0.12, 0)));
    yield* this.wait(1.3);
    this.put(index, () => this.mouth().add(v3(0, -0.045, 0)));
    yield* this.wait(0.7);
    this.holding.wantedTilt = 1;
    onSwallow?.();
    const before = glass.level;
    for (let gone = 0; gone < 1; gone += (yield) / 1.2) glass.level = Math.max(0, before - 0.2 * Math.min(1, gone));
    this.holding.wantedTilt = 0;
    yield* this.wait(0.35);
    yield* this.give(glass, stands);
  }

  update(dt) {
    this.clock += dt;
    if (this.busy?.next(dt).done) this.busy = null;
    this.heading += wrapAngle((this.wantedHeading ?? this.heading) - this.heading) * (1 - Math.exp(-7 * dt));
    this.root.rotation.y = this.heading;
    this.person.wanted = { ...AT_EASE, ...this.pose, ...this.glance(), arms: this.hands.map((goal, i) => this.armPose(goal, i)) };
    this.person.update(dt, this.speed ?? 0);
    if (this.holding) this.carry(dt);
  }

  armPose(goal, index) {
    if (!goal) goal = this.resting[index];
    if (typeof goal === 'function') goal = goal();
    return goal.isVector3 ? this.person.reachFor(index, this.root.parent.localToWorld(goal.clone())) : goal;
  }

  glance() {
    const idle = { turn: 0.16 * Math.sin(this.clock * 0.33), nod: this.pose.nod ?? 0.03 };
    if (!this.watching) return idle;
    const { position } = this.root;
    const { x, y, z } = this.watching();
    const [dx, dz] = [x - position.x, z - position.z];
    const eyes = position.y + 1.62 * this.root.scale.y;
    const turn = clamp(wrapAngle(Math.atan2(dx, dz) - this.heading), -FARTHEST_GLANCE, FARTHEST_GLANCE);
    const talks = this.person.expression?.isTalking ? 0.035 * Math.sin(this.clock * 7.3) + 0.03 * Math.sin(this.clock * 4.1) : 0;
    return { turn, nod: clamp(-Math.atan2(y - eyes, Math.hypot(dx, dz)), -0.3, 0.5) + talks, tilt: 0.05 * Math.sin(this.clock * 0.5) };
  }

  carry(dt) {
    const { holding, person, root } = this;
    const { glass, index } = holding;
    const { side, elbow } = person.arms[index];
    root.updateWorldMatrix(true, true);
    const at = root.parent.worldToLocal(elbow.localToWorld(person.palmPoint(v3(-side * HELD_BESIDE, 0, 0))));
    holding.tilt = damp(holding.tilt, holding.wantedTilt ?? 0, 7, dt);
    glass.root.rotation.order = 'YXZ';
    glass.root.rotation.set(-holding.tilt, this.heading, 0);
    glass.root.position.copy(at).sub(v3(0, HELD_AT, 0).applyEuler(glass.root.rotation));
  }
}
