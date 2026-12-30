import { clamp, smoothstep } from './util.js';

const GRAVITY = 9.81;
const GRIP_ON_SNOW = 0.52;
const HOLDS = 0.94;
const ROLLS = 0.05;
const AIR = 0.42;
const MOST_POWER_FROM = 4;
const SPEED_RUNS_OUT_AT = 0.86;
// How hard somebody who races takes a bend and brakes, in m/s².
export const RACING_LINE = { sideways: 3.8, brakes: 2.2 };
// Metres of lead at which somebody looks in the mirror and waits a little, and metres behind at which they do what they can.
const WAITS_WHEN_AHEAD = 45;
const TRIES_HARD_WHEN_BEHIND = 45;
// Whoever has won lets the other one win a little sooner next time.
const KINDER = { each: 0.035, most: 4 };

// How a car from the garage is raced by its owner. Every figure but the owner's eagerness comes from the car itself.
export class RacingManner {
  constructor(dynamics, [least, most], lapsWon) {
    Object.assign(this, { dynamics, least, most });
    this.kindness = KINDER.each * Math.min(KINDER.most, lapsWon);
    this.cruises = dynamics.topSpeed;
    Object.assign(this, { brakes: 5, stopsGently: 3.2, leavesGap: 11, swings: 0.18 });
    this.pullsAwayAt = (speed) => this.accelerationAt(speed);
    this.keepAhead(0);
  }

  get goesRoundBelow() {
    return this.cruises;
  }

  // metres: how far ahead of the other one. Negative: behind.
  keepAhead(metres) {
    const share = clamp((WAITS_WHEN_AHEAD - metres) / (WAITS_WHEN_AHEAD + TRIES_HARD_WHEN_BEHIND), 0, 1);
    this.eagerness = this.least + (this.most - this.least) * share - this.kindness;
  }

  accelerationAt(speed) {
    const { drive, mass, pull, power, topSpeed, tyres, frontLoad, rearLoad } = this.dynamics;
    const { toFront } = drive;
    const pushes = Math.min(pull, power / Math.max(speed, MOST_POWER_FROM)) * (1 - smoothstep(topSpeed * SPEED_RUNS_OUT_AT, topSpeed, speed));
    const holds = (share, load, grip) => (share ? (load * GRIP_ON_SNOW * grip * HOLDS) / share : Infinity);
    const sticks = Math.min(holds(toFront, frontLoad, tyres.front), holds(1 - toFront, rearLoad, tyres.rear), mass * GRAVITY * GRIP_ON_SNOW);
    return Math.min(pushes, sticks) * this.eagerness / mass - ROLLS * speed - (AIR * speed ** 2) / mass;
  }
}
