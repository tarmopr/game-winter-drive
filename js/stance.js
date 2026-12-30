// Where the wheels stand, where people get in, and the row of circles that keeps a vehicle out of walls.
export class Stance {
  constructor({ halfTrack, front, rear, hull, doors }) {
    this.halfTrack = halfTrack;
    this.track = halfTrack * 2;
    this.wheelbase = front - rear;
    this.axles = [front, rear];
    this.hull = hull;
    this.doors = doors;
    const [first, last] = [hull[0], hull[hull.length - 1]];
    this.reach = { front: first.z + first.r, back: last.r - last.z, aside: Math.max(...hull.map(({ r }) => r)) + 0.1 };
    this.wheels = [
      { x: halfTrack, z: front, front: true }, { x: -halfTrack, z: front, front: true },
      { x: halfTrack, z: rear, front: false }, { x: -halfTrack, z: rear, front: false },
    ];
  }
}

export const CAR_STANCE = new Stance({ halfTrack: 0.655, front: 1.16, rear: -1.13, hull: [{ z: 1.12, r: 0.76 }, { z: 0, r: 0.78 }, { z: -1.10, r: 0.76 }], doors: [{ x: 1.1, z: -0.3 }, { x: -1.1, z: -0.3 }] });
export const BUS_STANCE = new Stance({ halfTrack: 0.90, front: 1.90, rear: -1.55, hull: [{ z: 2.36, r: 1.04 }, { z: 1.18, r: 1.08 }, { z: 0, r: 1.08 }, { z: -1.18, r: 1.08 }, { z: -2.36, r: 1.04 }], doors: [{ x: 1.5, z: 2.3 }, { x: -1.5, z: 0.89 }] });
