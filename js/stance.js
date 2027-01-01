import { clamp, lerp } from './util.js';

const BESIDE_METAL = 0.08;

// Where the wheels stand, where people get in, and the row of circles that keeps a vehicle out of walls.
export class Stance {
  // flanks: how far out and how high a body touches the ground when it lies on its side, at what angle it does, and how far aside of the wheels it is then.
  constructor({ halfTrack, rearHalfTrack = halfTrack, front, rear, hull, doors, flanks = [], liesAt = Math.PI / 2, liesAside = 0 }) {
    this.halfTrack = halfTrack;
    this.rearHalfTrack = rearHalfTrack;
    this.track = halfTrack + rearHalfTrack;
    this.wheelbase = front - rear;
    this.axles = [front, rear];
    Object.assign(this, { flanks, liesAt, liesAside });
    this.hull = hull.map((part) => ({ x: 0, ...part }));
    this.doors = doors;
    const [first, last] = [hull[0], hull[hull.length - 1]];
    const [left, right] = [1, -1].map((side) => Math.max(...this.hull.map(({ x, r }) => side * x + r)));
    this.reach = { front: first.z + first.r, back: last.r - last.z, aside: Math.max(left, right) + 0.1 };
    // The box that others keep clear of, and how far to the left its middle is.
    this.size = { hx: (left + right) / 2 + 0.1 - BESIDE_METAL, hz: (this.reach.front + this.reach.back) / 2 };
    this.offCentre = (left - right) / 2;
    this.wheels = this.standOn();
    this.lie = { base: 0, climbs: 0, tilts: 0 };
  }

  standOn() {
    const { halfTrack, rearHalfTrack, axles: [front, rear] } = this;
    return [
      { x: halfTrack, z: front, front: true }, { x: -halfTrack, z: front, front: true },
      { x: rearHalfTrack, z: rear, front: false }, { x: -rearHalfTrack, z: rear, front: false },
    ];
  }

  // From the middle out to the line between the front and the rear wheel of one side, so many metres behind the front axle.
  reachesOut(behindFront) {
    return lerp(this.halfTrack, this.rearHalfTrack, clamp(behindFront / this.wheelbase, 0, 1));
  }

  // The axles with a wheel under each side of the coach.
  get arched() {
    return this.axles;
  }

  // From where to where nothing hangs under the floor.
  get floor() {
    const [front, rear] = this.axles;
    return [rear - 0.32, front + 0.45];
  }

  // From how high the ground is under each wheel: the height of the middle, and how much higher the front and the left are.
  lieOf([frontLeft, frontRight, rearLeft, rearRight]) {
    const [front, rear] = [(frontLeft + frontRight) / 2, (rearLeft + rearRight) / 2];
    return this.lies((front + rear) / 2, front - rear, (frontLeft + rearLeft - frontRight - rearRight) / 2);
  }

  // Asked for a hundred times a second, so the answer is written over the last one.
  lies(base, climbs, tilts) {
    const { lie } = this;
    lie.base = base;
    lie.climbs = climbs;
    lie.tilts = tilts;
    return lie;
  }
}

// Two wheels in line, and beside them a third one that neither pulls, steers, brakes nor turns: it stands on a ski.
export class SidecarStance extends Stance {
  constructor({ beside, ...rest }) {
    super({ halfTrack: 0, ...rest });
    this.beside = beside;
    this.track = Math.abs(beside.x);
    this.wheels = this.standOn();
  }

  standOn() {
    const { axles: [front, rear], beside } = this;
    return [{ x: 0, z: front, front: true }, { x: 0, z: rear, front: false }, { ...beside, front: false, isBeside: true }];
  }

  // Whoever rides it hangs out on the light side, and holds it up.
  reachesOut() {
    return Infinity;
  }

  // How far forward of the rear wheel the third one stands, as a share of the wheelbase.
  get lead() {
    return (this.beside.z - this.axles[1]) / this.wheelbase;
  }

  lieOf([front, rear, beside]) {
    const { axles: [ahead], wheelbase, lead } = this;
    return this.lies(front - ((front - rear) * ahead) / wheelbase, front - rear, rear + (front - rear) * lead - beside);
  }
}

// However hard it brakes, the weight never stands on the one wheel alone.
const LEAST_REACH = 0.05;

// One wheel in front, under the middle of the nose, and two behind.
export class TricycleStance extends Stance {
  constructor(measures) {
    super({ ...measures, halfTrack: 0 });
    this.track = this.rearHalfTrack * 2;
  }

  reachesOut(behindFront) {
    return Math.max(LEAST_REACH, super.reachesOut(behindFront));
  }

  standOn() {
    const { rearHalfTrack, axles: [front, rear] } = this;
    return [{ x: 0, z: front, front: true }, { x: rearHalfTrack, z: rear, front: false }, { x: -rearHalfTrack, z: rear, front: false }];
  }

  get arched() {
    return [this.axles[1]];
  }

  // The front wheel has a well of its own.
  get floor() {
    const [front, rear] = this.axles;
    return [rear - 0.32, front - 0.40];
  }

  lieOf([front, left, right]) {
    const { axles: [ahead], wheelbase } = this;
    const climbs = front - (left + right) / 2;
    return this.lies(front - (climbs * ahead) / wheelbase, climbs, left - right);
  }
}

export const CAR_STANCE = new Stance({ halfTrack: 0.655, front: 1.16, rear: -1.13, hull: [{ z: 1.12, r: 0.76 }, { z: 0, r: 0.78 }, { z: -1.10, r: 0.76 }], doors: [{ x: 1.1, z: -0.3 }, { x: -1.1, z: -0.3 }] });
// Five and a half metres, most of them between the axles.
export const ESIMEES_STANCE = new Stance({ halfTrack: 0.745, front: 1.60, rear: -1.47, hull: [{ z: 1.66, r: 0.90 }, { z: 0.72, r: 0.92 }, { z: -0.22, r: 0.92 }, { z: -1.10, r: 0.92 }, { z: -1.84, r: 0.90 }], doors: [{ x: 1.25, z: 0 }, { x: -1.25, z: 0 }] });
// Low and wide, with most of what it weighs behind the seats.
export const EILNE_STANCE = new Stance({ halfTrack: 0.712, front: 1.22, rear: -1.19, hull: [{ z: 1.18, r: 0.82 }, { z: 0, r: 0.84 }, { z: -1.14, r: 0.82 }], doors: [{ x: 1.15, z: -0.3 }, { x: -1.15, z: -0.3 }] });
// Two wheels in front and nearly one behind. Everybody gets in and out through the face.
export const MULL_STANCE = new Stance({ halfTrack: 0.535, rearHalfTrack: 0.225, front: 0.66, rear: -0.80, hull: [{ z: 0.56, r: 0.62 }, { z: -0.36, r: 0.62 }, { z: -1.06, r: 0.46 }], doors: [{ x: 0.75, z: 1.40 }, { x: -0.75, z: 1.40 }] });
// As wide as a car and a third as high. The wheels stand outside, and the nose goes first.
export const RACER_STANCE = new Stance({ halfTrack: 0.700, rearHalfTrack: 0.680, front: 1.22, rear: -1.10, hull: [{ z: 1.48, r: 0.44 }, { z: 1.12, r: 0.76 }, { z: 0.10, r: 0.70 }, { z: -1.06, r: 0.78 }, { z: -1.36, r: 0.52 }], doors: [{ x: 1.15, z: -0.05 }, { x: -1.15, z: -0.05 }] });
// Short, narrow, and with a box for company behind the wheels that do the work.
export const TRACTOR_STANCE = new Stance({ halfTrack: 0.70, front: 1.05, rear: -0.65, hull: [{ z: 0.90, r: 0.70 }, { z: 0.10, r: 0.78 }, { z: -0.68, r: 0.86 }, { z: -1.52, r: 0.76 }], doors: [{ x: 1.25, z: -0.2 }, { x: -1.25, z: -0.2 }] });
// A boat two metres wide, counted over its wheels.
export const WADER_STANCE = new Stance({ halfTrack: 0.957, rearHalfTrack: 0.937, front: 1.02, rear: -0.92, hull: [{ z: 1.56, r: 0.46 }, { z: 0.98, r: 0.98 }, { z: 0.02, r: 1.00 }, { z: -0.90, r: 0.98 }, { z: -1.32, r: 0.54 }], doors: [{ x: 1.40, z: 0.05 }, { x: -1.40, z: 0.05 }] });
export const BUS_STANCE = new Stance({ halfTrack: 0.90, front: 1.90, rear: -1.55, hull: [{ z: 2.36, r: 1.04 }, { z: 1.18, r: 1.08 }, { z: 0, r: 1.08 }, { z: -1.18, r: 1.08 }, { z: -2.36, r: 1.04 }], doors: [{ x: 1.5, z: 2.3 }, { x: -1.5, z: 0.89 }] });
// A long nose over the front wheels, and the other two under the middle of the load.
export const LORRY_STANCE = new Stance({ halfTrack: 0.80, front: 1.98, rear: -1.32, hull: [{ z: 2.10, r: 0.88 }, { z: 1.10, r: 0.98 }, { z: 0.10, r: 1.05 }, { z: -0.90, r: 1.07 }, { z: -1.88, r: 1.07 }], doors: [{ x: 1.45, z: 0.85 }, { x: -1.45, z: 0.85 }] });
// The motorcycle stands on the middle line, and the basket hangs out to the right of it.
export const SIDECAR_STANCE = new SidecarStance({ front: 0.72, rear: -0.73, beside: { x: -1.13, z: -0.50, raised: 0.032 }, hull: [{ x: 0, z: 0.80, r: 0.34 }, { x: -0.10, z: 0.25, r: 0.46 }, { x: -0.72, z: 0.22, r: 0.42 }, { x: -0.76, z: -0.52, r: 0.50 }, { x: 0, z: -0.62, r: 0.44 }], doors: [{ x: 0.85, z: -0.30 }, { x: -1.55, z: -0.10 }] });
// As wide as any small car, on a triangle that is only wide at the back.
export const KOLMAS_STANCE = new TricycleStance({ rearHalfTrack: 0.60, front: 1.14, rear: -0.69, hull: [{ z: 1.02, r: 0.62 }, { z: 0.06, r: 0.72 }, { z: -0.90, r: 0.72 }], doors: [{ x: 1.10, z: -0.05 }, { x: -1.10, z: -0.05 }], flanks: [[0.71, 0.25], [0.60, 1.34]], liesAt: 1.55, liesAside: 0.98 });
