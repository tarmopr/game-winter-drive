import { distanceToObstacle } from './colliders.js';
import { driveHeight } from './layout.js';
import { clamp, damp, wrapAngle } from './util.js';

// Metres from the middle of the sleigh: in the open beside it, or behind it where the road is narrow.
const PLACES = [{ right: 1.45, ahead: 0.75 }, { right: 0.15, ahead: -2.3 }];
const KEEPS_UP = { rate: 3.2, ahead: 0.30, fastest: 7 };
const NEEDS = 0.45;
const [RUNS_ABOVE, TURNS, SITS_AFTER, SITS_DOWN] = [0.35, 7, 2.2, 3.5];
const SEEN_FROM = 6;
// Who slows down or steps back comes to him by themselves.
const WAITS = { below: 1.3, within: 3.2 };

// Muri on foot, next to somebody who has no seat for a dog.
export class MuriAlongside {
  constructor({ stroll, tracks, physics }) {
    Object.assign(this, { dog: stroll.muri, tracks, grid: physics.grid });
    this.clock = this.speed = this.stoodFor = this.x = this.z = this.heading = 0;
  }

  start(sleigh, bodies) {
    this.bodies = bodies;
    Object.assign(this, { speed: 0, stoodFor: 0, heading: sleigh.heading }, this.placeBeside(sleigh, 0));
    this.dog.root.visible = true;
    this.dog.seated = 0;
  }

  stop() {
    this.dog.root.visible = false;
    this.dog.seated = 0;
  }

  placeBeside({ x, z, heading }, speed) {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const at = ({ right, ahead }) => ({ x: x - cos * right + sin * (ahead + speed * KEEPS_UP.ahead), z: z + sin * right + cos * (ahead + speed * KEEPS_UP.ahead) });
    return at(PLACES.find((place) => this.isFree(at(place))) ?? PLACES.at(-1));
  }

  isFree({ x, z }) {
    return !this.grid.near(x, z).some((one) => !this.bodies.includes(one) && one.kind !== 'brush' && distanceToObstacle(one, x, z) < NEEDS);
  }

  update(dt, sleigh, pace) {
    this.clock += dt;
    const { dog } = this;
    const to = this.placeBeside(sleigh, pace);
    const [dx, dz] = [to.x - this.x, to.z - this.z];
    const left = Math.hypot(dx, dz);
    const isBehind = dx * Math.sin(sleigh.heading) + dz * Math.cos(sleigh.heading) < 0;
    const isWaiting = isBehind && pace < WAITS.below && left < WAITS.within;
    const step = isWaiting ? 0 : Math.min(left * (1 - Math.exp(-KEEPS_UP.rate * dt)), KEEPS_UP.fastest * dt);
    if (left > 0.01) {
      this.x += (dx / left) * step;
      this.z += (dz / left) * step;
    }
    this.speed = damp(this.speed, step / dt, 8, dt);
    const isRunning = this.speed > RUNS_ABOVE;
    const facing = isRunning ? Math.atan2(dx, dz) : sleigh.heading;
    this.heading += clamp(wrapAngle(facing - this.heading), -TURNS * dt, TURNS * dt);
    this.stoodFor = isRunning ? 0 : this.stoodFor + dt;
    dog.seated = damp(dog.seated, this.stoodFor > SITS_AFTER ? 1 : 0, SITS_DOWN, dt);
    dog.root.position.set(this.x, driveHeight(this.x, this.z), this.z);
    dog.root.rotation.y = this.heading;
    const hasLanded = dog.animate(dt, isRunning ? this.speed : 0, 0.55 * Math.sin(this.clock * 0.8), SEEN_FROM);
    if (hasLanded) this.tracks.stampPrint(this.x, this.z, this.heading, 0.10, 0.07);
    dog.tail.rotation.y = 0.4 * Math.sin(this.clock * 11);
  }
}
