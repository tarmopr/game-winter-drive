import { PAASIK } from './carPaasik.js';
import { CAB } from './busCoach.js';
import { Passengers } from './busPeople.js';
import { busStop } from './props.js';
import { damp } from './util.js';

const AT_STOP_WITHIN = 11;
const DOOR_OPENS_AFTER = 0.8;
const DOOR_STAYS_OPEN = 6;
const SPEAKS_AFTER = 4;
const TALKS_EVERY = 14;
const ROAD_AHEAD = { x: CAB.driver, z: 9 };
const [SLIDES, HURRIES, HURTS] = [0.7, 12.5, 2];

const REMARKS = {
  starts: ['Mina istun siin. Ma ei sega. Ma ainult vaatan.', 'I shall sit here. I will not interfere. I will only watch.'],
  stops: ['Härmaküla. Väljumine eesuksest. Keegi ei välju.', 'Härmaküla. Please leave by the front door. Nobody is leaving.'],
  slides: ['Buss ei tantsi. Buss kõigub väärikalt.', 'A bus does not dance. A bus sways with dignity.'],
  hits: ['Selle kohta on vorm. Kolmes eksemplaris.', 'There is a form for that. In three copies.'],
  hurries: ['Me jõuame sõiduplaanist ette. Seda pole veel juhtunud.', 'We are running ahead of the timetable. That has never happened before.'],
};

// Whoever drives the bus also has its driver on board, and a man who has not noticed the change.
export class BorrowedBus {
  constructor(village) {
    const { car, physics, game, sound, evenings } = village;
    Object.assign(this, { model: car, car: physics, game, sound, evenings });
    this.reset();
    car.whenChanged(({ id }) => {
      this.isOut = id === PAASIK.id;
      if (this.isOut) this.passengers ??= this.takeSeats();
    });
  }

  takeSeats() {
    const passengers = new Passengers(this.model.materials.figure, this.model.coach.root, ['arvo', 'lepa']);
    passengers.admitNext();
    passengers.admitNext();
    return passengers;
  }

  reset() {
    this.said = new Set();
    this.speaksAt = SPEAKS_AFTER;
    this.clock = this.standsFor = this.openness = 0;
  }

  save() {
    return null;
  }

  get isServing() {
    return this.standsFor > DOOR_OPENS_AFTER && this.standsFor < DOOR_OPENS_AFTER + DOOR_STAYS_OPEN;
  }

  remark(moment) {
    if (this.said.has(moment) || this.game.isTalking || this.clock < this.speaksAt) return;
    this.said.add(moment);
    this.speaksAt = this.clock + TALKS_EVERY;
    this.sound.mumble(5, 118);
    const [estonian, english] = REMARKS[moment];
    this.game.say(`Arvo: „${estonian}“`, `“${english}”`, 5);
  }

  hit(impact) {
    if (this.isOut && impact > HURTS) this.remark('hits');
  }

  update(dt) {
    if (!this.isOut) return;
    this.clock += dt;
    this.serveStop(dt);
    this.passengers.show(this.evenings.choir.aboard);
    this.passengers.follow(dt, ROAD_AHEAD);
    const { car } = this;
    if (this.isServing) this.remark('stops');
    else if (car.speed > 3) this.remark('starts');
    if (car.slip > SLIDES && car.speed > 4) this.remark('slides');
    if (car.speed > HURRIES) this.remark('hurries');
  }

  serveStop(dt) {
    const { car, model } = this;
    const { queue } = busStop;
    const isAtStop = Math.hypot(car.vx, car.vz) < 0.4 && Math.hypot(car.x - queue.x, car.z - queue.z) < AT_STOP_WITHIN;
    const wasServing = this.isServing;
    this.standsFor = isAtStop ? this.standsFor + dt : 0;
    if (this.isServing !== wasServing) this.sound.airDoor();
    this.openness = damp(this.openness, this.isServing ? 1 : 0, 5, dt);
    model.coach.openDoor(this.openness);
  }
}
