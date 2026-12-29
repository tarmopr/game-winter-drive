import * as THREE from 'three';
import { roads, obstacles, nearestRoad, groundHeight } from './layout.js';
import { distanceToObstacle } from './colliders.js';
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
    if (obstacles.every((obstacle) => distanceToObstacle(obstacle, spot.x, spot.z) > CLEARANCE)) return spot;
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
