import * as THREE from 'three';
import { Animal } from './animals.js';
import { nearestRoad, groundHeight, roadEdge, forestDensity, isClearOfHouses, lakeDistance } from './layout.js';
import { soon } from './tailor.js';
import { distanceToObstacle } from './colliders.js';
import { makeRandom, wrapAngle, damp, clamp } from './util.js';

const HERD = { deer: 3, fox: 1, hare: 1 };
const FIRST_WAIT = 16;
const WAIT_BETWEEN = [20, 42];
const BODY_RADIUS = 0.5;
const SEEN_UP_TO = 85;
const SAFE_GAP = 2.1;
const WALL_GAP = 0.25;
const LOOK_FOR_AT = { deer: 0.55, fox: 0.25, hare: 0.12 };
const CRUISE = { deer: 9.5, fox: 5.2, hare: 8 };
const SPRINT = { deer: 14, fox: 12, hare: 16 };
// How each animal takes the horn: straight up, legs running, before it bolts back the way it came.
const LEAPS = {
  deer: { seconds: 1.5, hops: 3, height: 0.75, flips: 0, spins: 0 },
  fox: { seconds: 0.95, hops: 1, height: 1.15, flips: -1, spins: 0 },
  hare: { seconds: 1.0, hops: 1, height: 1.5, flips: 0, spins: 3 },
};
const HORN_REACH = 48;
// Ways past a car that squeezes an animal against a wall, the shortest first.
const SLIPS = [0, 0.1, -0.1, 0.2, -0.2, 0.35, -0.35, 0.5, -0.5, 0.7, -0.7, 0.9, -0.9, 1.1, -1.1];
const DETOURS = [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.8, -1.8];

export class Wildlife {
  constructor(scene, grid, puffs, tracks, sound) {
    this.sound = sound;
    this.grid = grid;
    this.puffs = puffs;
    this.tracks = tracks;
    this.random = makeRandom(Math.floor(Math.random() * 1e9));
    this.herd = Object.entries(HERD).flatMap(([kind, count]) => Array.from({ length: count }, () => {
      const animal = Object.assign(soon(() => new Animal(kind)), { active: false, height: LOOK_FOR_AT[kind] });
      animal.root.visible = false;
      scene.add(animal.root);
      return animal;
    }));
    this.wait = FIRST_WAIT;
    this.frustum = new THREE.Frustum();
    this.matrix = new THREE.Matrix4();
    this.sphere = new THREE.Sphere(new THREE.Vector3(), 1.5);
  }

  get active() {
    return this.herd.filter((animal) => animal.active);
  }

  isOpen(x, z, radius = BODY_RADIUS) {
    return !this.grid.near(x, z).some((o) => o.kind !== 'brush' && distanceToObstacle(o, x, z) < radius);
  }

  update(dt, car, camera) {
    const active = this.active;
    if (!active.length && Math.abs(car.speed) > 3) this.wait -= dt;
    if (!active.length && this.wait <= 0) {
      this.wait = this.meet(car) ? this.random.range(...WAIT_BETWEEN) : 0.7;
    }
    for (const animal of this.active) this.live(animal, dt, car, camera);
  }

  // For the title screen, where the animals play their part in front of a camera instead of a car.
  perform(dt, camera) {
    const { x, z } = camera.position;
    for (const animal of this.active) this.live(animal, dt, { x, z, vx: 0, vz: 0, speed: 0, yaw: 0 }, camera);
  }

  enter(kind, order, { x, z, heading, delay, pace, pauseAt = Infinity, pauseFor = 0, alongRoad = false }) {
    const animal = this.herd.filter((candidate) => candidate.kind === kind)[order];
    Object.assign(animal, this.arrival(x, z, heading), { state: 'performing', delay, pace, pauseAt, pauseFor, alongRoad, onward: heading });
    animal.root.visible = true;
  }

  // Comes because somebody has asked it to. The host leads it, frame by frame, until it is sent off or frightened.
  invite(kind, { x, z, heading }, lead) {
    const animal = this.herd.find((candidate) => candidate.kind === kind);
    if (animal.active) return null;
    Object.assign(animal, this.arrival(x, z, heading), { state: 'visiting', lead });
    animal.root.visible = true;
    return animal;
  }

  visiting(animal, dt) {
    animal.lead(animal, dt);
  }

  sendOff(animal) {
    Object.assign(animal, { state: 'vanishing', clock: 0, across: this.awayFromRoad(animal) });
  }

  sendAway() {
    this.active.forEach((animal) => this.retire(animal));
  }

  arrival(x, z, heading) {
    return { active: true, x, z, y: groundHeight(x, z), heading, across: heading, speed: 0, clock: 0, curious: true, gaze: 0, seen: false, distance: Infinity, alarmed: false, lift: 0, tumble: 0, bow: 0 };
  }

  performing(animal, dt) {
    const pausing = animal.clock > animal.pauseAt && animal.clock < animal.pauseAt + animal.pauseFor;
    if (animal.clock < animal.delay || pausing) {
      animal.speed = damp(animal.speed, 0, 9, dt);
      return;
    }
    const road = nearestRoad(animal.x, animal.z);
    const forward = Math.sin(animal.onward) * road.tx + Math.cos(animal.onward) * road.tz >= 0 ? 1 : -1;
    this.steer(animal, animal.alongRoad ? Math.atan2(road.tx * forward, road.tz * forward) : animal.across, animal.pace, dt);
  }

  meet(car, kind = this.random.pick(['deer', 'hare', 'fox'])) {
    const hit = nearestRoad(car.x, car.z);
    if (hit.distance > hit.road.halfWidth + 0.5) return false;
    const along = Math.sin(car.yaw) * hit.tx + Math.cos(car.yaw) * hit.tz >= 0 ? 1 : -1;
    const { samples, closed } = hit.road;
    const ahead = Math.round(44 + Math.abs(car.speed) * 1.4);
    const index = hit.index + ahead * along;
    if (!closed && (index < 4 || index > samples.length - 5)) return false;
    const at = (i) => samples[(i + samples.length) % samples.length];
    const s = at(index);
    const n = at(index + along * 2);
    const length = Math.hypot(n.x - s.x, n.z - s.z);
    const spot = { x: s.x, z: s.z, tx: (n.x - s.x) / length, tz: (n.z - s.z) / length, halfWidth: hit.road.halfWidth };
    const sides = [1, -1].filter((side) => this.isWild(spot, side));
    if (!sides.length || !this.isWild(spot, -sides[0], true)) return false;

    const side = this.random.pick(sides);
    const group = this.herd.filter((animal) => animal.kind === kind).slice(0, kind === 'deer' ? this.random.pick([1, 2, 3, 3]) : 1);
    const placed = group.filter((animal, order) => this.place(animal, spot, side, order));
    return placed.length > 0;
  }

  isWild({ x, z, tx, tz }, side, fieldWillDo = false) {
    return [10, 18].every((out) => {
      const px = x - tz * side * out;
      const pz = z + tx * side * out;
      return isClearOfHouses(px, pz, 14) && lakeDistance(px, pz) > 6 && (fieldWillDo || forestDensity(px, pz) > 0.4);
    });
  }

  place(animal, spot, side, order) {
    for (let attempt = 0; attempt < 14; attempt++) {
      const out = spot.halfWidth + 2.6 + order * 2.2 + this.random.range(0, 2);
      const slide = this.random.range(-2, 2) - order * 1.2;
      const x = spot.x - spot.tz * side * out + spot.tx * slide;
      const z = spot.z + spot.tx * side * out + spot.tz * slide;
      if (!this.isOpen(x, z, 0.9) || roadEdge(x, z) < 1.2) continue;
      const across = Math.atan2(spot.tz * side, -spot.tx * side);
      Object.assign(animal, this.arrival(x, z, across), { state: 'waiting', delay: order * this.random.range(0.45, 0.8), onward: Math.atan2(spot.tx, spot.tz) });
      animal.root.visible = true;
      return true;
    }
    return false;
  }

  live(animal, dt, car, camera) {
    const dx = animal.x - car.x;
    const dz = animal.z - car.z;
    const distance = Math.hypot(dx, dz);
    animal.distance = distance;
    animal.clock += dt;
    const closing = -(dx * car.vx + dz * car.vz) / (distance || 1);
    this[animal.state](animal, dt, { distance, closing, car });
    this.stayClear(animal, car, distance, closing);
    this.move(animal, dt);

    const toCar = wrapAngle(Math.atan2(-dx, -dz) - animal.heading);
    animal.gaze = damp(animal.gaze, clamp(toCar, -1.5, 1.5), 7, dt);
    const leaping = animal.state === 'leaping';
    const landed = animal.animate(dt, leaping ? CRUISE[animal.kind] : animal.speed, animal.gaze, distance);
    if (landed && !leaping) this.leavePrints(animal);
    animal.torso.rotation.x += animal.tumble;
    animal.neck.rotation.x += animal.bow;
    const { root } = animal;
    const deep = clamp(roadEdge(animal.x, animal.z), 0, 1);
    animal.y = damp(animal.y, groundHeight(animal.x, animal.z) - 0.06 * deep, 18, dt);
    root.position.set(animal.x, animal.y + animal.lift, animal.z);
    root.rotation.y = animal.heading;

    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.matrix);
    this.sphere.center.set(animal.x, animal.y + 0.6, animal.z);
    const inView = this.frustum.intersectsSphere(this.sphere);
    if (inView && distance < 60) animal.seen = true;
    if (['performing', 'visiting'].includes(animal.state)) return;
    if (distance > SEEN_UP_TO || (!inView && distance > 26 && animal.state !== 'waiting')) this.retire(animal);
  }

  alarm() {
    const startled = this.active.filter((animal) => !animal.alarmed && animal.distance < HORN_REACH);
    startled.forEach((animal, order) => Object.assign(animal, { state: 'leaping', alarmed: true, clock: -0.16 * order, speed: 0, turnedFrom: animal.heading, across: this.awayFromRoad(animal) }));
    const kind = startled[0]?.kind;
    if (kind === 'deer') startled.forEach((_, order) => this.sound.gruffBark(0.2 + order * 0.42));
    if (kind === 'fox') [0.1, 0.38].forEach((delay) => this.sound.yip(delay));
    if (kind === 'hare') this.sound.squeak();
    return kind;
  }

  awayFromRoad({ x, z }) {
    const road = nearestRoad(x, z);
    return Math.atan2(x - road.x, z - road.z);
  }

  leaping(animal, dt) {
    const { seconds, hops, height, flips, spins } = LEAPS[animal.kind];
    const t = clamp(animal.clock / seconds, 0, 1);
    const turn = wrapAngle(animal.across - animal.turnedFrom) + spins * Math.PI * 2;
    animal.speed = 0;
    animal.heading = animal.turnedFrom + turn * t;
    animal.lift = height * Math.abs(Math.sin(Math.PI * hops * t));
    animal.tumble = flips * Math.PI * 2 * t * t * (3 - 2 * t);
    if (t < 1) return;
    Object.assign(animal, { state: 'vanishing', clock: 0, heading: wrapAngle(animal.heading), lift: 0, tumble: 0 });
    this.leavePrints(animal);
  }

  retire(animal) {
    animal.active = false;
    animal.root.visible = false;
  }

  waiting(animal, dt, { distance, car }) {
    animal.speed = 0;
    const startled = distance < 24 + Math.abs(car.speed) * 1.1 || animal.clock > 9;
    if (!startled) return;
    animal.delay -= dt;
    if (animal.delay > 0) return;
    animal.clock = 0;
    animal.state = animal.kind === 'hare' ? 'racing' : 'crossing';
  }

  crossing(animal, dt, { distance, closing }) {
    this.steer(animal, animal.across, CRUISE[animal.kind], dt);
    const onRoad = roadEdge(animal.x, animal.z) < -0.8;
    if (onRoad && animal.kind === 'fox' && animal.curious && distance > 17 && closing < 9) {
      animal.state = 'staring';
      animal.clock = 0;
      return;
    }
    if (animal.clock > 1.2 && roadEdge(animal.x, animal.z) > 5) animal.state = 'vanishing';
  }

  staring(animal, dt, { distance, closing }) {
    animal.speed = damp(animal.speed, 0, 9, dt);
    if (animal.clock < 1.6 && distance - closing * 1.1 > 9) return;
    animal.curious = false;
    animal.clock = 0;
    animal.state = 'crossing';
  }

  // A hare caught in the beam runs straight down the road before it thinks of turning off.
  // It takes the lane the car is not in, or the car would hide it from the chase camera.
  racing(animal, dt, { distance, car }) {
    const road = nearestRoad(animal.x, animal.z);
    const forward = Math.sin(animal.onward) * road.tx + Math.cos(animal.onward) * road.tz >= 0 ? 1 : -1;
    animal.onward = Math.atan2(road.tx * forward, road.tz * forward);
    const zigzag = Math.sin(animal.clock * 5.2) * 0.42;
    const carLane = nearestRoad(car.x, car.z);
    const carSide = (car.x - carLane.x) * road.tz - (car.z - carLane.z) * road.tx;
    const lane = (carSide > 0 ? -1 : 1) * road.road.halfWidth * 0.62;
    const downTheLane = Math.atan2(road.x + road.tz * lane + road.tx * forward * 6 - animal.x, road.z - road.tx * lane + road.tz * forward * 6 - animal.z);
    const pace = clamp(car.speed + (12 - distance) * 0.9, 6, SPRINT.hare);
    this.steer(animal, downTheLane + zigzag, pace, dt);
    if (animal.clock < 4.5 && distance > 6) return;
    animal.across = animal.onward + (this.random() < 0.5 ? 1 : -1) * 1.25;
    animal.clock = 0;
    animal.state = 'crossing';
  }

  vanishing(animal, dt) {
    animal.bow = damp(animal.bow, 0, 6, dt);
    this.steer(animal, animal.across + Math.sin(animal.clock * 1.3) * 0.3, (animal.alarmed ? SPRINT : CRUISE)[animal.kind], dt);
  }

  stayClear(animal, car, distance, closing) {
    if (animal.state !== 'leaping' && closing > 0.5 && distance < 5 + closing * 0.55 && animal.state !== 'waiting') animal.speed = Math.max(animal.speed, SPRINT[animal.kind]);
    if (distance > 5) return;
    const sin = Math.sin(car.yaw);
    const cos = Math.cos(car.yaw);
    const along = clamp((animal.x - car.x) * sin + (animal.z - car.z) * cos, -1.6, 1.6);
    const px = animal.x - car.x - sin * along;
    const pz = animal.z - car.z - cos * along;
    const gap = Math.hypot(px, pz) || 0.01;
    if (gap >= SAFE_GAP) return;
    const away = Math.atan2(px, pz);
    const pushed = SLIPS.map((turn) => ({ x: animal.x - px + Math.sin(away + turn) * SAFE_GAP, z: animal.z - pz + Math.cos(away + turn) * SAFE_GAP })).find(({ x, z }) => this.isOpen(x, z, WALL_GAP));
    Object.assign(animal, pushed);
    if (animal.state === 'waiting') Object.assign(animal, { state: 'vanishing', across: away, clock: 0 });
  }

  // Looks for a way round whatever is ahead.
  steer(animal, wanted, speed, dt) {
    const reach = 1.6 + animal.speed * 0.22;
    const detour = DETOURS.find((turn) => [0.5, 1].every((share) => this.isOpen(animal.x + Math.sin(wanted + turn) * reach * share, animal.z + Math.cos(wanted + turn) * reach * share))) ?? Math.PI;
    this.walk(animal, wanted + detour, speed, dt);
  }

  walk(animal, wanted, speed, dt) {
    animal.heading = wrapAngle(animal.heading + clamp(wrapAngle(wanted - animal.heading), -7 * dt, 7 * dt));
    animal.speed = damp(animal.speed, speed, 4.5, dt);
  }

  move(animal, dt) {
    const x = animal.x + Math.sin(animal.heading) * animal.speed * dt;
    const z = animal.z + Math.cos(animal.heading) * animal.speed * dt;
    if (!this.isOpen(x, z, WALL_GAP)) {
      animal.speed *= Math.exp(-8 * dt);
      return;
    }
    animal.x = x;
    animal.z = z;
  }

  leavePrints(animal) {
    const [length, width] = animal.print;
    const sin = Math.sin(animal.heading);
    const cos = Math.cos(animal.heading);
    for (const [side, ahead] of [[-0.07, 0.25], [0.07, 0.32], [-0.09, -0.15], [0.09, -0.1]]) {
      this.tracks.stampPrint(animal.x + cos * side + sin * ahead, animal.z - sin * side + cos * ahead, animal.heading, length, width);
    }
    if (roadEdge(animal.x, animal.z) < 0.2) return;
    for (let i = 0; i < 3; i++) {
      this.puffs.emit({ x: animal.x + this.random.range(-0.2, 0.2), y: animal.y + 0.08, z: animal.z + this.random.range(-0.2, 0.2) }, { x: sin * animal.speed * 0.2 + this.random.range(-0.5, 0.5), y: this.random.range(0.5, 1.3), z: cos * animal.speed * 0.2 + this.random.range(-0.5, 0.5) }, { size: 0.12, growth: 0.7, life: 0.6, alpha: 0.24, gravity: 2.6 });
    }
  }
}

