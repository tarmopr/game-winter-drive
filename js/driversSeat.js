import { v3 } from './partMesh.js';
import { damp } from './util.js';
import { engineOf } from './gearbox.js';
import { RearView } from './rearView.js';

const REVS_FOLLOW = 5;
const WARMS_UP_IN = 240;
const FUEL = 0.62;
const WITHIN = { halfWidth: 0.9, low: 0.5, high: 2.4 };

// Decides when the inside of the car is worth drawing, and tells it what the car is doing.
export class DriversSeat {
  constructor(village) {
    this.village = village;
    this.revs = 0;
    this.running = 0;
    this.rearView = new RearView();
    this.framesInSeat = 0;
  }

  update(dt) {
    const { physics, car, passenger, pose, headlights, news, stories } = this.village;
    const speed = Math.hypot(physics.speed, physics.lateral);
    this.running += dt;
    this.revs = damp(this.revs, engineOf(physics).revs, REVS_FOLLOW, dt);
    if (!this.isTaken) return;
    car.cockpit.update(dt, {
      steer: pose.steer,
      dogDrives: passenger.isDriving,
      outOfWindow: stories.sparkler.isInHand ? stories.sparkler.grip : null,
      headline: news.headline,
      lamps: headlights ? 1 : 0,
      speed: speed * 3.6,
      revs: this.revs,
      fuel: FUEL,
      heat: 0.55 * Math.min(1, this.running / WARMS_UP_IN),
      hours: stories.villageTime.shown,
      hourHand: stories.villageTime.shown % 12,
    });
  }

  // Other cameras look at the car from outside, also while this view is chosen.
  get isTaken() {
    const { chase, camera, car } = this.village;
    if (!chase.isInSeat) return false;
    const { x, y, z } = car.body.worldToLocal(v3().copy(camera.position));
    const { nose, tail } = car.car.shape;
    return Math.abs(x) < WITHIN.halfWidth && y > WITHIN.low && y < WITHIN.high && z < nose && z > tail;
  }

  settle() {
    const { isTaken } = this;
    this.village.car.showFrom(isTaken);
    this.rearView.isLive = isTaken;
    this.framesInSeat = isTaken ? this.framesInSeat + 1 : 0;
    this.isMirrorDue = isTaken && this.framesInSeat % this.village.quality.mirrorEvery === 1;
    if (this.isMirrorDue) this.rearView.follow(this.village.car);
    return this.isMirrorDue ? [this.rearView.camera] : [];
  }

  drawMirrors() {
    const { renderer, scene, car, vegetation } = this.village;
    if (this.isMirrorDue) vegetation.detail.withMirroredTrees(() => this.rearView.draw(renderer, scene, car));
  }
}
