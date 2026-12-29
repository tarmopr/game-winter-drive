import * as THREE from 'three';
import { Animal } from './animals.js';
import { roads, obstacles, groundHeight, nearestRoad, roadEdge } from './layout.js';
import { distanceToObstacle } from './colliders.js';
import { clamp, damp, wrapAngle } from './util.js';

const TRAILS_AT = [452, 598, 868];
const TRAIL_REACH = 15;
const STEP_LENGTH = 0.55;
const PRINTED_WITHIN = 27;
const SCENT_WITHIN = 22;
const READ_WITHIN = 7.5;
const STANDING_STILL = 0.8;
const SHOWS_ITSELF_AT = [0, 0.35, 1];
const APPEARS_AFTER = 4;
const LOOKS_FROM = { ahead: 15, out: 5.2 };
const STAYS_FOR = 14;
const TAKES_OFF_WITHIN = 9;
const SLINKS = 2.6;
const TRAIL_LINES = [
  ['Ümarad jäljed, küünised sees. See ei olnud koer.', 'Round prints, claws tucked in. That was no dog.'],
  ['Samad jäljed, aga värsked. Muri istub äkki väga sirgelt.', 'The same prints, but fresh. Muri is suddenly sitting very straight.'],
  ['Jäljed lõpevad siin. Hm.', 'The prints end here. Hm.'],
];
const SEEN = ['Ilves. Ära hinga.', 'A lynx. Do not breathe.'];
const GONE = ['Läinud. Nagu polekski olnud.', 'Gone, as if it had never been there.'];

export const LYNX_SURPRISES = ['lynx tracks', 'lynx'].length;

const [mainRoad] = roads;
const isFree = (x, z, radius) => obstacles.every((o) => o.kind === 'brush' || distanceToObstacle(o, x, z) > radius);

function trailAt(index) {
  for (let i = index; ; i++) {
    const { x, z, tx, tz } = nearestRoad(mainRoad.samples[i].x, mainRoad.samples[i].z, ['main']);
    const steps = [];
    for (let out = -TRAIL_REACH; out <= TRAIL_REACH; out += STEP_LENGTH) {
      const drift = 1.6 * Math.sin(out * 0.21 + i);
      steps.push({ x: x - tz * out + tx * drift, z: z + tx * out + tz * drift });
    }
    if (steps.every((step) => isFree(step.x, step.z, 0.25))) return { x, z, steps };
  }
}

export class Lynx {
  constructor(scene, { physics, game, sound, surprises, passenger, tracks, wildlife }) {
    Object.assign(this, { car: physics, game, sound, surprises, passenger, tracks, wildlife });
    this.trails = TRAILS_AT.map(trailAt);
    this.animal = Object.assign(new Animal('lynx'), { x: 0, z: 0, heading: 0, speed: 0, gaze: 0 });
    scene.add(this.animal.root);
    this.reset();
  }

  reset() {
    this.read = [];
    this.isPrinted = new Set();
    this.clock = 0;
    this.appearsAt = Infinity;
    this.leave();
  }

  save() {
    return { read: this.read };
  }

  restore({ read }) {
    this.read = read;
  }

  leave() {
    this.state = null;
    this.animal.root.visible = false;
  }

  awayFromCar({ x, z }) {
    return Math.hypot(x - this.car.x, z - this.car.z);
  }

  get attraction() {
    if (this.state !== 'watching') return null;
    return new THREE.Vector3(this.animal.x, this.animal.y + 0.62, this.animal.z);
  }

  get spectacle() {
    const place = this.state ? this.animal : this.trails.find((trail, i) => !this.read.includes(i) && this.awayFromCar(trail) < SCENT_WITHIN);
    return place ? [{ x: place.x, z: place.z, distance: this.awayFromCar(place), height: 0.35, seen: true, isHushed: true }] : [];
  }

  update(dt) {
    this.clock += dt;
    this.speed = Math.hypot(this.car.vx, this.car.vz);
    this.trails.forEach((trail, i) => this.followTrail(trail, i));
    if (this.state) this[this.state](dt);
    else if (this.clock > this.appearsAt && !this.game.isTalking) this.appear();
    if (this.state) this.pose(dt);
  }

  // The snow only remembers prints close to the car, so they are pressed again on every visit.
  followTrail(trail, i) {
    const distance = this.awayFromCar(trail);
    if (distance > PRINTED_WITHIN) {
      this.isPrinted.delete(i);
      return;
    }
    if (!this.isPrinted.has(i)) {
      this.isPrinted.add(i);
      this.press(trail);
    }
    if (this.read.includes(i) || distance > READ_WITHIN || this.speed > STANDING_STILL || this.game.isTalking) return;
    const line = TRAIL_LINES[this.read.length];
    this.surprises.found.add('lynx tracks');
    this.passenger.perform('perk');
    this.game.say(...line, 5);
    if (Math.random() < SHOWS_ITSELF_AT[this.read.length]) this.appearsAt = this.clock + APPEARS_AFTER;
    this.read.push(i);
  }

  press({ steps }) {
    steps.slice(1).forEach((step, k) => {
      const heading = Math.atan2(step.x - steps[k].x, step.z - steps[k].z);
      const side = k % 2 ? 0.07 : -0.07;
      this.tracks.stampPrint(step.x + Math.cos(heading) * side, step.z - Math.sin(heading) * side, heading, ...this.animal.print);
    });
  }

  appear() {
    this.appearsAt = Infinity;
    if (this.speed > STANDING_STILL) return;
    const spot = this.lookout();
    if (!spot) return;
    this.state = 'watching';
    this.watched = 0;
    Object.assign(this.animal, spot, { y: groundHeight(spot.x, spot.z), heading: Math.atan2(this.car.x - spot.x, this.car.z - spot.z), speed: 0, gaze: 0, seated: 1 });
    this.animal.root.visible = true;
  }

  // At the edge of the headlight beam, where only the eyes give it away.
  lookout() {
    const { x, z, yaw } = this.car;
    for (const side of [1, -1]) {
      for (let ahead = LOOKS_FROM.ahead; ahead < LOOKS_FROM.ahead + 9; ahead++) {
        for (let out = LOOKS_FROM.out; out < LOOKS_FROM.out + 4; out++) {
          const spot = { x: x + Math.sin(yaw) * ahead + Math.cos(yaw) * out * side, z: z + Math.cos(yaw) * ahead - Math.sin(yaw) * out * side };
          if (roadEdge(spot.x, spot.z) > 1.4 && roadEdge(spot.x, spot.z) < 6 && isFree(spot.x, spot.z, 0.7)) return spot;
        }
      }
    }
    return null;
  }

  watching(dt) {
    this.watched += dt;
    if (this.watched > 1.2 && !this.surprises.found.has('lynx')) {
      this.surprises.found.add('lynx');
      this.game.say(...SEEN, 5);
    }
    if (this.watched > STAYS_FOR || this.speed > 2.5 || this.awayFromCar(this.animal) < TAKES_OFF_WITHIN) this.slinkAway();
  }

  slinkAway() {
    const { x, z } = nearestRoad(this.animal.x, this.animal.z);
    this.state = 'slinking';
    this.away = Math.atan2(this.animal.x - x, this.animal.z - z);
  }

  hearHorn() {
    if (this.state !== 'watching') return false;
    this.slinkAway();
    this.game.say(...GONE, 4.5);
    return true;
  }

  slinking(dt) {
    const { animal, wildlife } = this;
    animal.seated = clamp(animal.seated - dt * 2.4, 0, 1);
    if (animal.seated > 0) return;
    wildlife.steer(animal, this.away, SLINKS, dt);
    wildlife.move(animal, dt);
    if (roadEdge(animal.x, animal.z) > 14 || this.awayFromCar(animal) > 60) this.leave();
  }

  pose(dt) {
    const { animal, car } = this;
    const toCar = wrapAngle(Math.atan2(car.x - animal.x, car.z - animal.z) - animal.heading);
    animal.gaze = damp(animal.gaze, this.state === 'watching' ? clamp(toCar, -1, 1) : 0, 5, dt);
    if (animal.animate(dt, animal.speed, animal.gaze, this.awayFromCar(animal))) this.wildlife.leavePrints(animal);
    if (animal.tail && animal.seated) animal.tail.rotation.y = 0.5 * Math.sin(this.clock * 2.2);
    animal.y = damp(animal.y, groundHeight(animal.x, animal.z) - 0.04, 14, dt);
    animal.root.position.set(animal.x, animal.y, animal.z);
    animal.root.rotation.y = animal.heading;
  }
}
