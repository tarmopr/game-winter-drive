import { clamp, lerp } from './util.js';

// A way on foot: where somebody is after so many metres.
export class Way {
  constructor(points) {
    this.points = points;
    this.lengths = [0];
    for (let i = 1; i < points.length; i++) this.lengths.push(this.lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  }

  get length() {
    return this.lengths.at(-1);
  }

  at(travelled) {
    const i = clamp(this.lengths.findIndex((length) => length >= travelled), 1, this.points.length - 1);
    const [from, to] = [this.points[i - 1], this.points[i]];
    const share = (travelled - this.lengths[i - 1]) / (this.lengths[i] - this.lengths[i - 1] || 1);
    return { x: lerp(from.x, to.x, share), z: lerp(from.z, to.z, share), heading: Math.atan2(to.x - from.x, to.z - from.z) };
  }
}
