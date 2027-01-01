import { damp } from './util.js';

// What the church clock shows after so many steps of the evening, in hours. Midnight strikes after the fourth, and it dawns after the seventh.
const BY_THEN = [19.2, 20.1, 21.2, 22.4, 23.5, 25.5, 28.5, 32.9, 33.3];
const CATCHES_UP = 0.09;
const MIDNIGHT = 24;
const THIRTEEN = 13;
const TURNS_ROUND_AT = 1.3;

// The time by which every clock in the village goes, whether it is right or not.
export class VillageTime {
  constructor({ game }) {
    this.game = game;
    this.reset();
  }

  reset() {
    Object.assign(this, { hours: BY_THEN[0], astray: 0, wrong: null, magic: 0 });
  }

  save() {
    return { hours: this.hours };
  }

  restore({ hours }) {
    this.hours = hours;
  }

  get shown() {
    return this.hours + this.astray;
  }

  // The hour in which the animals can speak lasts for so many seconds.
  strikeMidnight(seconds) {
    this.hours = MIDNIGHT;
    this.magic = 1 / seconds;
  }

  goWrong() {
    this.wrong = THIRTEEN;
  }

  comeRight() {
    this.wrong = null;
  }

  update(dt) {
    this.goOn(dt);
    if (this.wrong !== null) this.wrong -= dt / 60;
    this.astray = damp(this.astray, this.wrong === null ? 0 : this.wrong - this.hours, TURNS_ROUND_AT, dt);
  }

  goOn(dt) {
    if (this.hours > MIDNIGHT + 1) this.magic = 0;
    this.hours += dt * (this.magic || 1 / 3600);
    if (this.magic) return;
    const due = BY_THEN[Math.min(this.game.progress, BY_THEN.length - 1)];
    if (this.hours < due) this.hours = Math.min(due, this.hours + dt * CATCHES_UP);
  }
}
