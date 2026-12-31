const BESIDE_METAL = 0.08;

// Where the wheels stand, where people get in, and the row of circles that keeps a vehicle out of walls.
export class Stance {
  constructor({ halfTrack, rearHalfTrack = halfTrack, front, rear, hull, doors }) {
    this.halfTrack = halfTrack;
    this.rearHalfTrack = rearHalfTrack;
    this.track = halfTrack + rearHalfTrack;
    this.wheelbase = front - rear;
    this.axles = [front, rear];
    this.hull = hull;
    this.doors = doors;
    const [first, last] = [hull[0], hull[hull.length - 1]];
    this.reach = { front: first.z + first.r, back: last.r - last.z, aside: Math.max(...hull.map(({ r }) => r)) + 0.1 };
    // The box that others keep clear of.
    this.size = { hx: this.reach.aside - BESIDE_METAL, hz: (this.reach.front + this.reach.back) / 2 };
    this.wheels = [
      { x: halfTrack, z: front, front: true }, { x: -halfTrack, z: front, front: true },
      { x: rearHalfTrack, z: rear, front: false }, { x: -rearHalfTrack, z: rear, front: false },
    ];
  }
}

export const CAR_STANCE = new Stance({ halfTrack: 0.655, front: 1.16, rear: -1.13, hull: [{ z: 1.12, r: 0.76 }, { z: 0, r: 0.78 }, { z: -1.10, r: 0.76 }], doors: [{ x: 1.1, z: -0.3 }, { x: -1.1, z: -0.3 }] });
// Five and a half metres, most of them between the axles.
export const ESIMEES_STANCE = new Stance({ halfTrack: 0.745, front: 1.60, rear: -1.47, hull: [{ z: 1.66, r: 0.90 }, { z: 0.72, r: 0.92 }, { z: -0.22, r: 0.92 }, { z: -1.10, r: 0.92 }, { z: -1.84, r: 0.90 }], doors: [{ x: 1.25, z: 0 }, { x: -1.25, z: 0 }] });
// Two wheels in front and nearly one behind. Everybody gets in and out through the face.
export const MULL_STANCE = new Stance({ halfTrack: 0.535, rearHalfTrack: 0.225, front: 0.66, rear: -0.80, hull: [{ z: 0.56, r: 0.62 }, { z: -0.36, r: 0.62 }, { z: -1.06, r: 0.46 }], doors: [{ x: 0.75, z: 1.40 }, { x: -0.75, z: 1.40 }] });
// As wide as a car and a third as high. The wheels stand outside, and the nose goes first.
export const RACER_STANCE = new Stance({ halfTrack: 0.700, rearHalfTrack: 0.680, front: 1.22, rear: -1.10, hull: [{ z: 1.48, r: 0.44 }, { z: 1.12, r: 0.76 }, { z: 0.10, r: 0.70 }, { z: -1.06, r: 0.78 }, { z: -1.36, r: 0.52 }], doors: [{ x: 1.15, z: -0.05 }, { x: -1.15, z: -0.05 }] });
// Short, narrow, and with a box for company behind the wheels that do the work.
export const TRACTOR_STANCE = new Stance({ halfTrack: 0.70, front: 1.05, rear: -0.65, hull: [{ z: 0.90, r: 0.70 }, { z: 0.10, r: 0.78 }, { z: -0.68, r: 0.86 }, { z: -1.52, r: 0.76 }], doors: [{ x: 1.25, z: -0.2 }, { x: -1.25, z: -0.2 }] });
// A boat two metres wide, counted over its wheels.
export const WADER_STANCE = new Stance({ halfTrack: 0.957, rearHalfTrack: 0.937, front: 1.02, rear: -0.92, hull: [{ z: 1.56, r: 0.46 }, { z: 0.98, r: 0.98 }, { z: 0.02, r: 1.00 }, { z: -0.90, r: 0.98 }, { z: -1.32, r: 0.54 }], doors: [{ x: 1.40, z: 0.05 }, { x: -1.40, z: 0.05 }] });
export const BUS_STANCE = new Stance({ halfTrack: 0.90, front: 1.90, rear: -1.55, hull: [{ z: 2.36, r: 1.04 }, { z: 1.18, r: 1.08 }, { z: 0, r: 1.08 }, { z: -1.18, r: 1.08 }, { z: -2.36, r: 1.04 }], doors: [{ x: 1.5, z: 2.3 }, { x: -1.5, z: 0.89 }] });
