import { clamp, smoothstep } from './util.js';

const GRAVITY = 9.81;
// How far the springs give under the load they were made for, in metres.
const GIVES = 0.10;
// Leaves of steel rub against each other, and that is all that calms them: in seconds, under the load they were made for.
const RUBS = 0.090;
// Ridges that traffic leaves in packed snow: how high, how close together, and how far apart the rough stretches are.
const RIDGE = { height: 0.026, close: 1.7, rough: 0.047 };
// However hard the tail jumps, the axle under it keeps this much of what it carries.
const LEAST_LOAD = 0.15;
const MOST_LOAD = 1.8;
// A load of less than this, and then of more than all of it, is a tail that has jumped and come down.
const IN_THE_AIR = 0.45;

const ridgeAt = (x, z) => {
  const rough = 0.25 + 0.75 * smoothstep(-0.35, 0.45, Math.sin(x * RIDGE.rough + 1.3) + Math.sin(z * RIDGE.rough * 1.2 + 0.4));
  return 0.5 * RIDGE.height * rough * (Math.sin(x * RIDGE.close + 1.3 * Math.sin(z * 0.21)) + Math.sin(z * RIDGE.close + 1.3 * Math.sin(x * 0.19)));
};

// The rear of a vehicle whose springs were made for more than it weighs. The less it carries, the harder they throw it.
export class TailSprings {
  constructor() {
    this.reset();
  }

  // height: how far the tail is above where it rests. load: the share of its usual weight that the axle carries now.
  // thud: how hard it has come down since somebody last asked, in metres a second.
  reset() {
    Object.assign(this, { height: 0, rate: 0, ridge: null, load: 1, thud: 0, isUp: false });
  }

  // Somewhere else the road has another height, and that is not a ridge.
  changeRoads() {
    this.ridge = null;
  }

  step({ sprungFor, rearLoad }, x, z, dt) {
    if (!sprungFor) return;
    const ridge = ridgeAt(x, z);
    const climbs = this.ridge === null ? 0 : (ridge - this.ridge) / dt;
    this.ridge = ridge;
    const full = rearLoad / (sprungFor * GRAVITY);
    const pressed = (ridge - this.height + RUBS * full * (climbs - this.rate)) / (GIVES * full);
    this.rate += GRAVITY * Math.max(-1, pressed) * dt;
    this.height += this.rate * dt;
    this.load = clamp(1 + pressed, LEAST_LOAD, MOST_LOAD);
    if (this.load < IN_THE_AIR) this.isUp = true;
    if (!this.isUp || this.load < 1) return;
    this.isUp = false;
    this.thud = Math.max(this.thud, Math.abs(this.rate));
  }

  takeThud() {
    const { thud } = this;
    this.thud = 0;
    return thud;
  }
}
