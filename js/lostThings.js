import * as THREE from 'three';
import { roads, nearestRoad, groundHeight } from './layout.js';
import { isClearAt } from './colliders.js';
import { makeFlare } from './flare.js';
import { smoothstep } from './util.js';

const REFLECTED = new THREE.Color(13, 14, 15);
const CLEARANCE = 1.8;
const FLIGHT_SECONDS = 0.9;

// The next free spot in the bank along a road, from the given place on.
export function snowbankAt(road, index) {
  const { kind, halfWidth, samples } = roads[road];
  for (let i = index; ; i += 2) {
    const { x, z, tx, tz } = nearestRoad(samples[i].x, samples[i].z, [kind]);
    const out = halfWidth + 1.5;
    const spot = { x: x - tz * out, z: z + tx * out, yaw: Math.atan2(-tx, -tz) };
    if (isClearAt(spot.x, spot.z, CLEARANCE)) return spot;
  }
}

function reflector() {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.045, 6), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide }));
  disc.layers.set(1);
  return disc;
}

// Something forgotten in the snowbank, which twinkles in the headlights and flies to the car when it is picked up.
export class LostThing {
  constructor(scene, thing, { rotation, y, tag, size, shine = REFLECTED, sparkle = 1 }) {
    Object.assign(this, { shine, size });
    this.root = new THREE.Group();
    this.reflector = reflector();
    this.flare = makeFlare();
    thing.rotation.set(...rotation);
    thing.position.y = y;
    this.reflector.scale.setScalar(sparkle);
    this.reflector.position.set(...tag);
    this.flare.position.set(...tag);
    thing.add(this.reflector, this.flare);
    this.root.add(thing);
    this.root.scale.setScalar(size);
    this.root.visible = false;
    scene.add(this.root);
  }

  lieAt({ x, z, yaw }) {
    this.root.position.set(x, groundHeight(x, z) - 0.05, z);
    this.root.rotation.set(0, yaw, 0);
  }

  twinkle(car, headlights, clock) {
    const dx = this.root.position.x - car.x;
    const dz = this.root.position.z - car.z;
    const distance = Math.hypot(dx, dz);
    const inBeam = (dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw)) / Math.max(distance, 0.1);
    const strength = headlights ? smoothstep(0.80, 0.97, inBeam) * (1 - smoothstep(45, 100, distance)) : 0;
    const swinging = 0.6 + 0.4 * Math.sin(clock * 3.8);
    this.reflector.rotation.y = 0.5 * Math.sin(clock * 1.9);
    this.reflector.material.color.copy(this.shine).multiplyScalar(strength * swinging * 0.5 + 0.01);
    this.flare.scale.setScalar((0.42 + distance * 0.042) / this.size);
    this.flare.material.color.copy(this.shine).multiplyScalar(strength * swinging * smoothstep(5, 22, distance) * 0.35);
  }

  takeOff() {
    this.flight = { clock: 0, from: this.root.position.clone() };
  }

  // Returns true when it has landed in the car.
  fly(dt, { x, y, z, yaw }) {
    const { flight, root } = this;
    flight.clock += dt;
    const t = Math.min(1, flight.clock / FLIGHT_SECONDS);
    root.position.lerpVectors(flight.from, new THREE.Vector3(x - Math.cos(yaw) * 0.8, y + 0.6, z + Math.sin(yaw) * 0.8), t);
    root.position.y += Math.sin(t * Math.PI) * 1.6;
    root.rotation.set(t * 5, root.rotation.y, t * 3);
    if (t < 1) return false;
    this.flight = null;
    root.visible = false;
    return true;
  }
}

const SEEN_WITHIN = 120;
const NOTICED_WITHIN = 24;
const MURI_POINTS_FOR = 3;
const PICKED_UP_WITHIN = 7.5;
const STANDING_STILL = 0.8;
const PICTURE_TAKES = 1.1;

// A lost thing that lies in the same snowbank every evening, until somebody stops for it.
export class SnowbankFind {
  // stand: how it lies there, as LostThing takes it. onNoticed, onPickedUp and onLanded are told when that happens.
  constructor(scene, { physics, game }, { road, index, shape, stand, onNoticed, onPickedUp, onLanded }) {
    Object.assign(this, { car: physics, game, onNoticed, onPickedUp, onLanded, clock: 0, distance: Infinity, pointedAt: 0, takesOffAt: null });
    this.spot = snowbankAt(road, index);
    this.thing = new LostThing(scene, shape, stand);
    this.thing.lieAt(this.spot);
    this.thing.root.visible = true;
  }

  get isGone() {
    return !this.thing.root.visible;
  }

  get place() {
    const { x, z } = this.spot;
    return new THREE.Vector3(x, groundHeight(x, z) + 0.4, z);
  }

  get isWorthPointing() {
    return !this.takesOffAt && this.distance < NOTICED_WITHIN && this.pointedAt < MURI_POINTS_FOR;
  }

  get spectacle() {
    return { ...this.spot, distance: this.distance, seen: true };
  }

  update(dt, headlights) {
    const { thing, spot, car, game } = this;
    this.clock += dt;
    if (thing.flight) {
      if (thing.fly(dt, car)) this.onLanded();
      return;
    }
    if (this.takesOffAt) {
      if (this.clock > this.takesOffAt) thing.takeOff();
      return;
    }
    this.distance = Math.hypot(spot.x - car.x, spot.z - car.z);
    if (this.distance > SEEN_WITHIN) return;
    thing.twinkle(car, headlights, this.clock);
    if (this.distance > NOTICED_WITHIN) return;
    this.pointedAt += dt;
    if (!game.isTalking) this.onNoticed();
    const isParked = Math.hypot(car.vx, car.vz) < STANDING_STILL;
    if (this.distance < PICKED_UP_WITHIN && isParked && !game.isTalking) this.pickUp();
  }

  // It stays put for a moment, so that Muri's picture still has it in the snow.
  pickUp() {
    this.takesOffAt = this.clock + PICTURE_TAKES;
    this.onPickedUp();
  }
}
