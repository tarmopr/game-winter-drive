import { isTouchScreen } from './phone.js';
import { recall } from './storage.js';

// A little too early is better than waiting for the screen's next call. In milliseconds.
const EARLY_IS_FINE = 3.5;
// Part of a call that a picture may come too early. More than half, or a screen that drops from 90 to 60 would hover on the edge.
const MAY_BE_EARLY = 0.6;
const SLOWEST_SCREEN = 1000 / 60;
const CALLS_PER_LOOK = 61;
const FRAMES_A_SECOND = { normal: isTouchScreen ? 60 : Infinity, save: 30 };

export const chosenBattery = () => (Object.hasOwn(FRAMES_A_SECOND, recall('battery')) ? recall('battery') : 'normal');

// A phone asks for up to 120 pictures a second, more after every touch. Drawing them all only makes it hot, and then slow.
export class Pacer {
  constructor(battery) {
    this.save(battery);
    this.last = this.called = -Infinity;
    this.screen = SLOWEST_SCREEN;
    this.gaps = [];
  }

  save(battery) {
    this.every = 1000 / FRAMES_A_SECOND[battery];
  }

  // Every how many calls of the screen there is a picture. One that calls 90 times a second can only give 45 evenly.
  get calls() {
    return Math.max(1, Math.ceil((this.every - EARLY_IS_FINE) / this.screen));
  }

  // The time between two pictures when all goes well.
  get smoothGap() {
    return this.calls * this.screen;
  }

  isDue(now) {
    this.watchScreen(now - this.called);
    this.called = now;
    if (now - this.last < (this.calls - MAY_BE_EARLY) * this.screen) return false;
    this.last = now;
    return true;
  }

  // A busy moment makes the screen look slower than it is, so only the fastest it has been counts.
  watchScreen(gap) {
    this.gaps.push(gap);
    if (this.gaps.length < CALLS_PER_LOOK) return;
    const usual = this.gaps.sort((a, b) => a - b)[Math.floor(CALLS_PER_LOOK / 2)];
    this.screen = Math.min(this.screen, usual);
    this.gaps = [];
  }
}
