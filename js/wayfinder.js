import { houses, lakeDistance } from './layout.js';
import { placesIn } from './villagePlaces.js';

const ARRIVES_WITHIN = 13;
const HERE_FOR = 2.5;

// The place somebody has picked on the big map. The sign and the small map show the way there until the car arrives.
export class Wayfinder {
  constructor(village) {
    this.village = village;
    this.reset();
  }

  reset() {
    this.goal = null;
    this.reachedUntil = 0;
    this.show();
  }

  show() {
    document.body.classList.toggle('guided', this.goal !== null);
  }

  setGoal(id) {
    const place = placesIn(this.village).find((other) => other.id === id);
    this.reachedUntil = 0;
    if (place) {
      const { x, z } = houses.find((house) => house.id === id)?.gate ?? place;
      this.goal = { id, name: place.name[0], x, z, at: { x: place.x, z: place.z } };
    } else this.goal = null;
    this.show();
  }

  get distance() {
    const { car, goal } = this;
    if (goal.id === 'lake') return Math.max(0, lakeDistance(car.x, car.z));
    return Math.hypot(goal.x - car.x, goal.z - car.z);
  }

  get car() {
    return this.village.physics;
  }

  get hasArrived() {
    return this.reachedUntil > 0;
  }

  update() {
    if (!this.goal) return;
    const { clock } = this.village.game;
    if (this.hasArrived) {
      if (clock > this.reachedUntil) this.setGoal(null);
      return;
    }
    if (this.distance < ARRIVES_WITHIN) this.reachedUntil = clock + HERE_FOR;
  }

  save() {
    return this.goal && !this.hasArrived ? { id: this.goal.id } : {};
  }

  restore({ id }) {
    this.setGoal(id);
  }
}
