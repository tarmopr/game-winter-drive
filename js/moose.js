import * as THREE from 'three';
import { Animal } from './animals.js';
import { roads, obstacles, groundHeight, nearestRoad, isClearOfHouses, lakeDistance } from './layout.js';
import { distanceToObstacle } from './colliders.js';
import { clamp, damp, wrapAngle } from './util.js';

const WALKS = 1.5;
const COMES_FROM = 11;
const GONE_BEYOND = 13;
const CORRIDOR = 0.85;
const AHEAD = [62, 100];
const AFTER_SECONDS = 75;
const DRIVING_FASTER_THAN = 5;
const NEAR = 24;
const HEARS_WITHIN = 40;
const PATIENCE = { lit: 8, dark: 3.5 };
const STANDS_UP_IN = 1.6;
const FORGOTTEN_BEYOND = 170;
const BODY = { hx: 0.45, hz: 1.35 };
const MEETS = ['Põder. Tal ei ole kuhugi kiiret.', 'A moose. It is in no hurry whatsoever.'];
const SITS = ['Põder istus maha.', 'The moose sat down.'];
const STAYS = [
  ['Nüüd ta mõtleb. See võtab aega.', 'Now it is thinking. That takes a while.'],
  ['Põder näitas sulle oma ainsat sarve.', 'The moose showed you its only antler.'],
  ['Ehk aitab vaikus? Ja tuled kustu?', 'Perhaps silence would help? And no headlights?'],
];
const BUMPED = ['Põder ei märganud midagi.', 'The moose did not notice a thing.'];
const SNIFFS_FOR = 3.4;
const NOSE_DOWN = 0.55;
const LEAVES = ['Põder läks. Omal soovil.', 'The moose has left. By its own choice.'];

const [mainRoad] = roads;

// Places where a moose can walk straight across the road without meeting a tree.
function findCrossings() {
  const { samples, halfWidth } = mainRoad;
  const crossings = [];
  const solid = obstacles.filter(({ kind }) => kind !== 'brush');
  for (let i = 0; i < samples.length; i += 3) {
    const { x, z } = samples[i];
    const next = samples[(i + 2) % samples.length];
    const length = Math.hypot(next.x - x, next.z - z);
    const out = { x: -(next.z - z) / length, z: (next.x - x) / length };
    const nearby = solid.filter((o) => Math.hypot(o.x - x, o.z - z) < GONE_BEYOND + (o.box ? Math.hypot(o.hx, o.hz) : o.r) + 2);
    const isFree = (distance) => {
      const px = x + out.x * distance;
      const pz = z + out.z * distance;
      return isClearOfHouses(px, pz, 16) && lakeDistance(px, pz) > 5 && nearby.every((o) => distanceToObstacle(o, px, pz) > CORRIDOR);
    };
    const steps = Array.from({ length: Math.ceil(GONE_BEYOND) * 2 + 1 }, (_, k) => k - Math.ceil(GONE_BEYOND));
    if (steps.every((step) => Math.abs(step) < halfWidth || isFree(step))) crossings.push({ index: i, x, z, out });
  }
  return crossings;
}

export class Moose {
  constructor(scene, { physics, game, sound, surprises, wildlife, passenger, kratt, mode }) {
    Object.assign(this, { car: physics, game, sound, surprises, wildlife, passenger, kratt, mode });
    this.crossings = findCrossings();
    this.animal = Object.assign(new Animal('moose'), { x: 0, z: 0, heading: 0, speed: 0 });
    scene.add(this.animal.root);
    this.body = { box: true, x: 0, z: 0, yaw: 0, ...BODY, kind: 'animal' };
    this.reset();
  }

  reset() {
    this.hasMet = false;
    this.goAway();
  }

  save() {
    return { hasMet: this.hasMet };
  }

  restore({ hasMet }) {
    this.hasMet = hasMet;
  }

  goAway() {
    this.state = null;
    this.sniffing = 0;
    this.distance = Infinity;
    this.animal.root.visible = false;
    this.car.grid.remove(this.body);
  }

  get isHere() {
    return this.state !== null;
  }

  get attraction() {
    if (!this.isHere || this.distance > NEAR) return null;
    const { x, z } = this.animal;
    return new THREE.Vector3(x, this.animal.root.position.y + (this.animal.seated > 0.5 ? 1.35 : 1.5), z);
  }

  get spectacle() {
    if (!this.isHere) return [];
    return [{ x: this.animal.x, z: this.animal.z, distance: this.distance, seen: this.distance < 45 }];
  }

  update(dt, headlights) {
    if (!this.isHere) {
      this.lookForMeeting();
      return;
    }
    const { animal, car } = this;
    this.distance = Math.hypot(animal.x - car.x, animal.z - car.z);
    this.isCarStill = Math.hypot(car.vx, car.vz) < 0.8;
    this[this.state](dt, headlights);
    if (!this.isHere) return;
    this.pose(dt);
    if (this.distance > FORGOTTEN_BEYOND) this.goAway();
  }

  lookForMeeting() {
    const { car, game } = this;
    const isTime = !this.hasMet && this.mode.brings('moose') && !game.isRoadTaken && game.state === 'driving' && game.elapsed + game.roamed > AFTER_SECONDS && game.progress && car.speed > DRIVING_FASTER_THAN && !game.isTalking && !this.wildlife.active.length;
    if (!isTime) return;
    const hit = nearestRoad(car.x, car.z);
    if (hit.road !== mainRoad || hit.distance > mainRoad.halfWidth) return;
    const along = Math.sin(car.yaw) * hit.tx + Math.cos(car.yaw) * hit.tz >= 0 ? 1 : -1;
    const count = mainRoad.samples.length;
    const ahead = ({ index }) => (((index - hit.index) * along) % count + count) % count;
    const crossing = this.crossings.find((place) => ahead(place) > AHEAD[0] && ahead(place) < AHEAD[1]);
    if (crossing) this.enter(crossing);
  }

  enter({ x, z, out }) {
    const from = Math.random() < 0.5 ? 1 : -1;
    this.hasMet = true;
    this.state = 'arriving';
    this.across = { x: out.x * -from, z: out.z * -from };
    this.middle = { x, z };
    this.honks = 0;
    this.quiet = 0;
    this.isIntroduced = false;
    this.isBumped = false;
    const heading = Math.atan2(this.across.x, this.across.z);
    Object.assign(this.animal, { x: x - this.across.x * COMES_FROM, z: z - this.across.z * COMES_FROM, heading, speed: 0, gaze: 0, seated: 0 });
    this.animal.y = groundHeight(this.animal.x, this.animal.z);
    this.animal.root.visible = true;
  }

  // How far across the road the moose has come, from its own side to the other.
  get progress() {
    const { animal, middle, across } = this;
    return (animal.x - middle.x) * across.x + (animal.z - middle.z) * across.z;
  }

  arriving(dt) {
    this.walk(dt, WALKS);
    if (this.progress < 0) return;
    this.state = 'standing';
    this.sound.moose(0.3);
  }

  standing(dt, headlights) {
    this.animal.speed = damp(this.animal.speed, 0, 6, dt);
    this.introduce();
    this.feelBump();
    const isSitting = this.honks > 0;
    this.animal.seated = clamp(this.animal.seated + (isSitting ? dt / 1.1 : -dt), 0, 1);
    this.quiet = this.distance < NEAR && this.isIntroduced ? this.quiet + dt : 0;
    if (this.quiet < (headlights ? PATIENCE.lit : PATIENCE.dark)) return;
    this.state = 'rising';
  }

  rising(dt) {
    this.animal.seated = clamp(this.animal.seated - dt / STANDS_UP_IN, 0, 1);
    if (this.animal.seated > 0) return;
    this.state = 'leaving';
    if (!this.game.isTalking) this.game.say(...LEAVES, 4.5);
  }

  leaving(dt) {
    this.walk(dt, WALKS);
    if (this.progress > GONE_BEYOND) this.goAway();
  }

  introduce() {
    if (this.isIntroduced || this.distance > NEAR || !this.isCarStill || this.game.isTalking) return;
    this.isIntroduced = true;
    this.surprises.found.add('moose');
    this.game.say(...MEETS, 4.5);
  }

  feelBump() {
    const isTouched = this.distance < 3.6 && this.car.throttle > 0.2 && this.isCarStill;
    if (!isTouched || this.isBumped || this.game.isTalking) return;
    this.isBumped = true;
    this.game.say(...BUMPED, 4);
  }

  hearHorn() {
    if (!this.isHere || this.distance > HEARS_WITHIN) return false;
    if (this.state === 'leaving' || this.progress < -mainRoad.halfWidth) return false;
    this.state = 'standing';
    this.quiet = 0;
    this.isIntroduced = true;
    this.surprises.found.add('moose').add('moose sat');
    this.sound.moose(0.5);
    if (this.honks === 0) this.sound.thump(2.2);
    this.game.say(...(this.honks ? STAYS[(this.honks - 1) % STAYS.length] : SITS), 4.2);
    this.honks++;
    return true;
  }

  // Something is held out. That takes a closer look.
  sniff() {
    this.sniffing = SNIFFS_FOR;
    this.quiet = 0;
  }

  walk(dt, pace) {
    const { animal, across, car } = this;
    const isCarInTheWay = this.distance < 4.5 && ((car.x - animal.x) * across.x + (car.z - animal.z) * across.z) > 0;
    animal.speed = damp(animal.speed, isCarInTheWay ? 0 : pace, 3, dt);
    animal.x += across.x * animal.speed * dt;
    animal.z += across.z * animal.speed * dt;
  }

  pose(dt) {
    const { animal, car, body } = this;
    const toCar = wrapAngle(Math.atan2(car.x - animal.x, car.z - animal.z) - animal.heading);
    const looksAtCar = this.state === 'standing' && this.distance < 60;
    const slowNod = Math.sin(this.game.clock * 0.9) * 0.06;
    animal.gaze = damp(animal.gaze, looksAtCar ? clamp(toCar, -1.2, 1.2) : 0, 1.8, dt);
    if (animal.animate(dt, animal.speed, animal.gaze, this.distance)) this.wildlife.leavePrints(animal);
    this.sniffing = Math.max(0, this.sniffing - dt);
    animal.neck.rotation.x += slowNod + NOSE_DOWN * Math.sin(this.sniffing / SNIFFS_FOR * Math.PI);
    animal.y = damp(animal.y, groundHeight(animal.x, animal.z), 12, dt);
    animal.root.position.set(animal.x, animal.y, animal.z);
    animal.root.rotation.y = animal.heading;
    car.grid.remove(body);
    car.grid.add(Object.assign(body, { x: animal.x, z: animal.z, yaw: animal.heading }));
  }
}
