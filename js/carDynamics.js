const GRAVITY = 9.81;
const WATTS_PER_HORSE = 450;
const WEIGHT_AT_THE_ENDS = 0.244;
const TRACK = 1.31;
// Radians of lean for every m/s² and every metre of height.
const PITCHES = 0.016;
const ROLLS = 0.0236;
const SPRINGS = 95;
const DAMPERS = 11;

export const REAR_DRIVE = { toFront: 0, name: ['Tagavedu', 'Rear-wheel drive'] };
export const FRONT_DRIVE = { toFront: 1, name: ['Esivedu', 'Front-wheel drive'] };
export const ALL_WHEEL_DRIVE = { toFront: 0.5, name: ['Nelikvedu', 'Four-wheel drive'] };

// What makes one car feel different from another, in kilograms, metres, newtons and watts.
// balance: share of the weight on the front wheels. swing: how much of it sits out at the ends.
// height: of the centre of gravity. softness: how far and how slowly the body leans, and the weight with it.
// tyres: grip of each axle. brakes: share of an ordinary car's. steering: how quickly the wheels turn.
// wades: how hard deep snow holds it.
export class Dynamics {
  constructor({ drive, mass, balance, wheelbase, height, pull, power, topSpeed, swing = 1, tyres = { front: 1.06, rear: 1.18 }, steering = 6.5, softness = 1, wades = 1, brakes = 1 }) {
    Object.assign(this, { drive, mass, pull, power, topSpeed, tyres, steering, height, softness, wades, brakes });
    this.weight = mass * GRAVITY;
    this.toFrontAxle = wheelbase * (1 - balance);
    this.toRearAxle = wheelbase * balance;
    this.frontLoad = this.weight * balance;
    this.rearLoad = this.weight * (1 - balance);
    this.pitches = PITCHES * height * softness;
    this.rolls = ROLLS * height * softness;
    this.springs = SPRINGS / softness;
    this.dampers = DAMPERS / softness;
    this.shiftsAlong = height / (wheelbase * GRAVITY);
    this.shiftsAcross = height / (TRACK * GRAVITY);
    this.inertia = mass * wheelbase ** 2 * WEIGHT_AT_THE_ENDS * swing;
  }

  get wheelbase() {
    return this.toFrontAxle + this.toRearAxle;
  }

  get horses() {
    return Math.round(this.power / WATTS_PER_HORSE);
  }
}
