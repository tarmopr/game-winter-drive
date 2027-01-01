import { CAR_STANCE } from './stance.js';

const GRAVITY = 9.81;
const WATTS_PER_HORSE = 450;
const WEIGHT_AT_THE_ENDS = 0.244;
// Radians of lean for every m/s² and every metre of height.
const PITCHES = 0.016;
const ROLLS = 0.0236;
const SPRINGS = 95;
const DAMPERS = 11;
const SNOW_DEPTH = 0.30;
const ORDINARY_CLEARANCE = 0.17;
const ORDINARY_WHEEL = { radius: 0.292, width: 0.155 };
const HELD_BY_BELLY = 0.82;
// In kilograms on every square metre between the wheels and the ground. An ordinary car brings five thousand.
const SNOW_CARRIES = 1500;

// How hard deep snow holds a car, against one of ordinary clearance and tyres. The belly ploughs whatever reaches
// it, and that packs harder the deeper it goes. A wide tyre pushes more snow, and a tall one rolls over it.
function heldBySnow(clearance, { radius, width }) {
  const ploughs = Math.max(0, (SNOW_DEPTH - clearance) / (SNOW_DEPTH - ORDINARY_CLEARANCE)) ** 1.5;
  const rolls = (width / ORDINARY_WHEEL.width) * (ORDINARY_WHEEL.radius / radius);
  return HELD_BY_BELLY * ploughs + (1 - HELD_BY_BELLY) * rolls;
}

const footprint = ({ radius, width }) => 2 * radius * width;

export const REAR_DRIVE = { toFront: 0, name: ['Tagavedu', 'Rear-wheel drive'] };
export const FRONT_DRIVE = { toFront: 1, name: ['Esivedu', 'Front-wheel drive'] };
export const ALL_WHEEL_DRIVE = { toFront: 0.5, name: ['Nelikvedu', 'Four-wheel drive'] };

// What makes one car feel different from another, in kilograms, metres, newtons and watts.
// balance: share of the weight on the front wheels. swing: how much of it sits out at the ends.
// height: of the centre of gravity. softness: how far and how slowly the body leans, and the weight with it.
// tyres: grip of each axle. brakes: share of an ordinary car's. steering: how quickly the wheels turn.
// clearance: from the road to the lowest thing under the car. wheels: the size of a tyre, and frontWheels where those are
// smaller ones. stance: where they stand.
// aside: how far to the right of the driven wheel the weight sits, if there is a sidecar.
// sprungFor: the load the rear springs were made for, if that is far more than the car puts on them by itself.
export class Dynamics {
  constructor(figures) {
    const { drive, mass, balance, wheelbase, height, pull, power, topSpeed, swing = 1, tyres = { front: 1.06, rear: 1.18 }, steering = 6.5, softness = 1, clearance, wheels, frontWheels = wheels, brakes = 1, stance = CAR_STANCE, aside = 0, sprungFor = null } = figures;
    Object.assign(this, { figures, drive, mass, pull, power, topSpeed, tyres, steering, height, softness, clearance, wheels, frontWheels, brakes, stance, aside, sprungFor });
    this.weight = mass * GRAVITY;
    const { lead = 0 } = stance;
    const besideShare = aside / stance.track;
    this.besideLoad = this.weight * besideShare;
    this.toRearAxle = wheelbase * (balance + lead * besideShare);
    this.toFrontAxle = wheelbase - this.toRearAxle;
    this.frontLoad = this.weight * balance;
    this.rearLoad = this.weight - this.frontLoad - this.besideLoad;
    this.pitches = PITCHES * height * softness;
    this.rolls = ROLLS * height * softness;
    this.springs = SPRINGS / softness;
    this.dampers = DAMPERS / softness;
    this.shiftsAlong = height / (wheelbase * GRAVITY);
    this.shiftsAcross = height / (stance.track * GRAVITY);
    this.shiftsBeside = aside ? this.shiftsAcross : 0;
    this.lead = lead;
    const sinks = Math.min(1, (mass * (1 - besideShare)) / (footprint(wheels) + footprint(frontWheels)) / SNOW_CARRIES);
    this.heldBySnow = (sinks * (heldBySnow(clearance, wheels) + heldBySnow(clearance, frontWheels))) / 2;
    this.inertia = mass * wheelbase ** 2 * WEIGHT_AT_THE_ENDS * swing;
  }

  // The same car with something on it: so many kilograms, that far ahead of its middle, and that high above the road.
  carrying({ mass: load, at, height: loadHeight }) {
    const { mass, balance, height } = this.figures;
    const [, rearAxle] = this.stance.axles;
    const whole = mass + load;
    const toFront = (at - rearAxle) / this.stance.wheelbase;
    return new Dynamics({ ...this.figures, mass: whole, balance: (mass * balance + load * toFront) / whole, height: (mass * height + load * loadHeight) / whole });
  }

  // The size of the tyre that stands in one of the four places.
  tyreOf({ front }) {
    return front ? this.frontWheels : this.wheels;
  }

  get wheelbase() {
    return this.toFrontAxle + this.toRearAxle;
  }

  get horses() {
    return Math.round(this.power / WATTS_PER_HORSE);
  }
}
