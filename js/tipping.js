import * as THREE from 'three';
import { clamp, smoothstep } from './util.js';

const GRAVITY = 9.81;
// How far out from the middle line the weight of a body sits, as far as rolling over is concerned.
const ROLLS_LIKE = 0.45;
const SETTLES = 1.1;
const MAY_TIP_FROM = 1.5;
// In radians. Up to the first one the springs hide it, and from the second one on nobody gets it back.
const OFF_THE_GROUND = 0.012;
const DOWN_FROM = 1.0;
// How hard that is to sit through, for every m/s of it. Muri minds from 4 on, and this he rather likes.
const [THUMPS, LANDS, STANDS] = [0.8, 1.1, 1.7];
// While it slides the clock hardly runs, but it does run, or whoever is being pushed would never get up.
const SLIDING_COUNTS = 0.15;
const ROLLS_OUT_FROM = 0.45;
const BOUNCES = 0.22;
const LIES_STILL_BELOW = 0.9;
const FALLS = 1.1;
const SINKS = 0.04;
const PICKED_UP = { waits: 1.3, heaves: [[0.10, 0.55], [0.22, 0.75]], rises: 1.05 };
const PICKING_UP = PICKED_UP.heaves.reduce((sum, [, lasts]) => sum + lasts, 0) + PICKED_UP.rises;

const inwards = new THREE.Vector3();
const spot = new THREE.Vector3();

// Whether a car keeps its wheels on the ground. It goes over the line between its outer wheels once a bend pushes harder than its weight
// holds it down. How far that line is from the weight comes from the stance, and with a single wheel in front it is never far.
export class Tipping {
  constructor() {
    this.turned = new THREE.Quaternion();
    this.moved = new THREE.Vector3();
    this.reset();
  }

  // aside: how far to the left of the wheels' middle the body lies.
  // strain: how much of what it takes to lift a wheel the bend asks for just now, up to 1. angle: in radians. side: 1 when the car goes over its left wheels, -1 over the right ones.
  reset() {
    Object.assign(this, { angle: 0, rate: 0, side: 1, aside: 0, liesFor: 0, isDown: false, hasLanded: false, jolt: 0, strain: 0 });
    this.turned.identity();
    this.moved.set(0, 0, 0);
  }

  // One of the driven wheels hangs in the air, and turns there for nothing.
  get isOffGround() {
    return this.angle > OFF_THE_GROUND;
  }

  // along and across: how hard the road pushes, in m/s². Forward and to the left are positive.
  step(dynamics, along, across, pace, dt) {
    const { stance, height, toFrontAxle } = dynamics;
    if (this.isDown) {
      this.lie(stance, pace, dt);
      return;
    }
    // On the throttle the weight presses further back, where the car is widest. On the brake it goes the other way.
    const rests = stance.reachesOut(toFrontAxle + (height * along) / GRAVITY);
    this.strain = Math.min(1, (Math.abs(across) * height) / (GRAVITY * rests));
    if (!this.angle) {
      if (Math.abs(across) * height <= GRAVITY * rests) return;
      if (pace < MAY_TIP_FROM) return;
      this.side = across > 0 ? -1 : 1;
    }
    const pushes = -across * this.side;
    const [sin, cos] = [Math.sin(this.angle), Math.cos(this.angle)];
    const turns = pushes * (height * cos + rests * sin) - GRAVITY * (rests * cos - height * sin);
    this.rate += (turns / (height ** 2 + rests ** 2 + ROLLS_LIKE ** 2) - this.rate * SETTLES) * dt;
    this.angle += this.rate * dt;
    if (this.angle <= 0) this.land();
    else if (this.angle > DOWN_FROM) this.isDown = true;
  }

  land() {
    this.jolt = Math.max(this.jolt, -this.rate * LANDS);
    this.angle = this.rate = 0;
  }

  // On its side it slides until it stops. Then whoever sits in it heaves, twice for practice, and up it goes.
  lie({ liesAt }, pace, dt) {
    if (!this.hasLanded) {
      this.rate += GRAVITY * Math.sin(this.angle) * FALLS * dt;
      this.angle += this.rate * dt;
      if (this.angle < liesAt) return;
      this.angle = liesAt;
      this.jolt = Math.max(this.jolt, this.rate * THUMPS);
      this.hasLanded = this.rate < LIES_STILL_BELOW;
      this.rate *= -BOUNCES;
      return;
    }
    const isSliding = pace > 0.3 && this.liesFor < PICKED_UP.waits;
    this.liesFor += dt * (isSliding ? SLIDING_COUNTS : 1);
    this.angle = liesAt * (1 - this.raisedBy(this.liesFor - PICKED_UP.waits));
    if (this.liesFor < PICKED_UP.waits + PICKING_UP) return;
    Object.assign(this, { angle: 0, rate: 0, liesFor: 0, isDown: false, hasLanded: false });
    this.jolt = Math.max(this.jolt, STANDS);
  }

  raisedBy(moment) {
    let from = 0;
    if (moment <= 0) return 0;
    for (const [share, lasts] of PICKED_UP.heaves) {
      if (moment < from + lasts) return share * Math.sin((Math.PI * (moment - from)) / lasts);
      from += lasts;
    }
    return clamp((moment - from) / PICKED_UP.rises, 0, 1) ** 2;
  }

  // Where that takes the body, as seen from a car on all its wheels.
  lean({ axles: [front, rear], halfTrack, rearHalfTrack, wheelbase, flanks, liesAt, liesAside }) {
    const { angle, side, turned, moved } = this;
    if (!angle) {
      turned.identity();
      moved.set(0, 0, 0);
      this.aside = 0;
      return;
    }
    this.aside = side * liesAside * smoothstep(ROLLS_OUT_FROM, liesAt, angle);
    // While it still stands on two wheels, it turns about the line between them. Down on its side, it lies along the road.
    const skew = Math.atan2(rearHalfTrack - halfTrack, wheelbase) * (1 - smoothstep(0.4, 1.3, angle)) * side;
    inwards.set(-Math.sin(skew), 0, Math.cos(skew));
    turned.setFromAxisAngle(inwards, -angle * side);
    const middle = halfTrack + ((rearHalfTrack - halfTrack) * front) / (front - rear);
    spot.set(side * middle, 0, 0);
    moved.copy(spot).negate().applyQuaternion(turned).add(spot);
    let under = 0;
    for (const [x, y] of flanks) under = Math.max(under, -(y * Math.cos(angle) - (x - middle) * Math.sin(angle)));
    moved.y += Math.max(0, under - SINKS);
  }
}
