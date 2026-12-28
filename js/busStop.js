import * as THREE from 'three';
import { obstacles, groundHeight } from './layout.js';
import { busStop } from './props.js';
import { villageMaterial } from './lighting.js';
import { distanceToObstacle } from './colliders.js';
import { Villager, AT_EASE } from './villager.js';
import { clamp, damp, wrapAngle } from './util.js';

const CLOSE_ENOUGH = 5;
const CAR_REACH = 1.9;
const NOTICES_WITHIN = 16;
const GIVES_UP_PLACE_AT = 13;
const LONGEST_WALK = 30;
const SIDESTEP = { calm: 1.1, pressed: 2.9 };
const MOMENTS = { introduced: 1.2, glances: 8, nods: 15 };
const SHOES = 0.62;
const HANDS_IN_POCKETS = [{ forward: -0.05, out: 0.13, bend: 0.55 }, { forward: -0.05, out: 0.13, bend: 0.55 }];
const LINES = {
  introduced: ['Buss tuleb homme. Tema on juba kohal.', 'The bus comes tomorrow. This one likes to be early.'],
  glances: ['Vaatas korraks su rehve. Täna väga jutukas.', 'A quick look at your tyres, not the usual boots. Chatty today.'],
  nods: ['Noogutus! Siinkandis on see sõprus.', 'A nod! Around here, that is friendship.'],
  crowded: ['Viis meetrit. Palun.', 'Five metres. Please.'],
  walks: ['Siis juba parem jala.', 'Rather walk, then.'],
};
const HELLO = [
  ['„Tere.“ Selle nädala jutud on nüüd räägitud.', '“Hello.” That is all the talking done for this week.'],
  ['Mütsi alt kostis ohe.', 'There was a sigh from under the hat.'],
];

export const BUS_STOP_SURPRISES = ['nod', 'hello'].length;

const isFree = (x, z) => obstacles.every((o) => distanceToObstacle(o, x, z) > 0.45);

export class BusStop {
  constructor(scene, { physics, game, sound, surprises, wildlife }) {
    Object.assign(this, { car: physics, game, sound, surprises, wildlife });
    this.person = new Villager(villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.3 }), {
      cloth: [0.075, 0.085, 0.060], trim: [0.050, 0.055, 0.042], scarf: [[0.30, 0.215, 0.075], [0.075, 0.060, 0.045]], mitten: [0.055, 0.050, 0.050],
      hat: 'ushanka', hatColor: [0.060, 0.055, 0.050], hatBand: [0.115, 0.080, 0.052],
    });
    scene.add(this.person.root);
    this.furthest = this.walkable();
    this.body = { x: 0, z: 0, r: 0.35, kind: 'soft' };
    this.reset();
  }

  reset() {
    this.distance = Infinity;
    this.along = 0;
    this.speed = 0;
    this.heading = busStop.facing;
    this.company = 0;
    this.told = new Set();
    this.honks = 0;
  }

  save() {
    return { told: [...this.told] };
  }

  restore({ told }) {
    this.told = new Set(told);
  }

  spot(along) {
    const { queue, tx, tz } = busStop;
    return { x: queue.x + tx * along, z: queue.z + tz * along };
  }

  walkable() {
    let along = 0;
    while (along < LONGEST_WALK && isFree(this.spot(along + 0.5).x, this.spot(along + 0.5).z)) along += 0.5;
    return along;
  }

  get place() {
    return this.spot(this.along);
  }

  get attraction() {
    if (this.distance > NOTICES_WITHIN) return null;
    const { x, z } = this.place;
    return new THREE.Vector3(x, groundHeight(x, z) + 1.25, z);
  }

  get spectacle() {
    const { x, z } = this.place;
    return this.distance < 14 ? [{ x, z, distance: this.distance, seen: true, isHushed: true }] : [];
  }

  update(dt) {
    const { x, z } = this.place;
    const { car } = this;
    this.distance = Math.hypot(car.x - x, car.z - z);
    if (this.distance > 120) return;
    this.keepDistance(dt);
    this.keepCompany(dt);
    this.pose(dt);
  }

  // Five metres from any other person, measured to the nearest door of the car.
  keepDistance(dt) {
    const { queue, tx, tz } = busStop;
    const carAlong = (this.car.x - queue.x) * tx + (this.car.z - queue.z) * tz;
    const aside = Math.abs((this.car.x - queue.x) * -tz + (this.car.z - queue.z) * tx);
    const wide = CLOSE_ENOUGH + CAR_REACH;
    const isCrowded = this.distance < wide;
    const clearance = Math.sqrt(Math.max(0, wide ** 2 - aside ** 2));
    const goal = clamp(carAlong + clearance > 0 && carAlong < this.along + 2 ? Math.max(0, carAlong + clearance) : 0, 0, this.furthest);
    const hurry = this.distance < wide - 1.5 ? SIDESTEP.pressed : SIDESTEP.calm;
    const wantsToMove = Math.abs(goal - this.along) > 0.15 && (goal > this.along || !isCrowded);
    this.speed = damp(this.speed, wantsToMove ? Math.sign(goal - this.along) * Math.min(hurry, Math.abs(goal - this.along) * 2 + 0.3) : 0, 7, dt);
    this.along = clamp(this.along + this.speed * dt, 0, this.furthest);
    if (isCrowded && this.speed > 0.4) this.tell('crowded');
    if (this.along > GIVES_UP_PLACE_AT) this.tell('walks');
  }

  keepCompany(dt) {
    const isQuiet = this.distance < NOTICES_WITHIN && Math.hypot(this.car.vx, this.car.vz) < 0.5 && Math.abs(this.speed) < 0.2;
    this.company = isQuiet ? this.company + dt : 0;
    for (const [moment, after] of Object.entries(MOMENTS)) if (this.company > after) this.tell(moment);
  }

  tell(moment) {
    if (this.told.has(moment) || this.game.isTalking) return;
    this.told.add(moment);
    this.toldAt = this.game.clock;
    this.gesture = moment;
    if (moment === 'nods') this.surprises.found.add('nod');
    this.game.say(...LINES[moment], 5);
  }

  hearHorn() {
    if (this.distance > NOTICES_WITHIN) return false;
    this.surprises.found.add('hello');
    this.company = Math.min(this.company, MOMENTS.introduced);
    this.gesture = 'startled';
    this.toldAt = this.game.clock;
    if (this.honks === 0) this.sound.mumble(2, 118);
    else this.sound.sigh();
    this.game.say(...HELLO[Math.min(this.honks++, HELLO.length - 1)], 4.8);
    return true;
  }

  pose(dt) {
    const { person, car } = this;
    const { x, z } = this.place;
    const walking = Math.abs(this.speed) > 0.25;
    const alongRoad = Math.atan2(busStop.tx, busStop.tz) + (this.speed < 0 ? Math.PI : 0);
    this.heading += clamp(wrapAngle((walking ? alongRoad : busStop.facing) - this.heading), -4 * dt, 4 * dt);
    const toCar = clamp(wrapAngle(Math.atan2(car.x - x, car.z - z) - this.heading), -1.1, 1.1);
    const since = this.game.clock - (this.toldAt ?? -99);
    const isGlancing = this.gesture === 'glances' && since < 1.6;
    const isNodding = this.gesture === 'nods' && since > 0.5 && since < 1.7;
    const isStartled = this.gesture === 'startled' && since < 0.9;
    const nod = isNodding ? 0.10 + 0.28 * Math.sin((since - 0.5) * 5.2) : isGlancing ? 0.38 : isStartled ? -0.05 : SHOES;
    person.wanted = { ...AT_EASE, lean: 0.05, nod, turn: isNodding || isGlancing || isStartled ? toCar : 0, arms: HANDS_IN_POCKETS };
    if (person.update(dt, Math.abs(this.speed))) this.wildlife.tracks.stampPrint(x, z, this.heading, 0.26, 0.10);
    person.placeAt(x, groundHeight(x, z) + 0.02, z, this.heading);
    car.grid.remove(this.body);
    car.grid.add(Object.assign(this.body, { x, z }));
  }
}
