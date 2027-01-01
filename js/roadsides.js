import * as THREE from 'three';
import { roads, groundHeight, isClearOfHouses, lakeDistance } from './layout.js';
import { busStop } from './props.js';
import { isClearAt } from './colliders.js';

const LAMP_REACH = 7;
const STANDS_OFF_ROAD = 2.1;
const ELBOW_ROOM = 1.1;
const FAR_FROM_BUS_STOP = 34;
const FAR_FROM_OTHERS = 45;
const PLACED_BEYOND = 95;
const HEARS_WITHIN = 11;
const LEFT_BEHIND = 17;
export const OUT_OF_SIGHT = 85;
const AT_LEISURE = ['away', 'waiting', 'content', 'done'];

const [mainRoad] = roads;

// Places beside the main road with so much room to stand, in metres.
export function placesByRoad(room) {
  const { samples, halfWidth } = mainRoad;
  const spots = [];
  for (let i = 0; i < samples.length; i += 7) {
    const { x, z } = samples[i];
    const next = samples[(i + 2) % samples.length];
    const length = Math.hypot(next.x - x, next.z - z);
    for (const side of [-1, 1]) {
      const out = { x: (-(next.z - z) / length) * side, z: ((next.x - x) / length) * side };
      const spot = { x: x + out.x * (halfWidth + STANDS_OFF_ROAD), z: z + out.z * (halfWidth + STANDS_OFF_ROAD), out };
      const isAlone = Math.hypot(busStop.queue.x - spot.x, busStop.queue.z - spot.z) > FAR_FROM_BUS_STOP;
      const isFree = isAlone && isClearOfHouses(spot.x, spot.z, 15) && lakeDistance(spot.x, spot.z) > 5 && isClearAt(spot.x, spot.z, room);
      if (isFree) spots.push(spot);
    }
  }
  return spots;
}

// Those of them in the light of a street lamp.
export const findRoadsides = (streetLamps) => placesByRoad(ELBOW_ROOM).filter((spot) => streetLamps.some(({ position }) => Math.hypot(position.x - spot.x, position.z - spot.z) < LAMP_REACH));

export function isTakenByOthers({ stories }, self, x, z, reach = FAR_FROM_OTHERS) {
  return [...Object.values(stories), ...stories.calendar.festivities].some((other) => other !== self && other.isWithin?.(reach, x, z));
}

// The free roadside that is least out of the way between the car and the next house, or simply near.
export function roadsideAhead(roadsides, application, self) {
  const { physics: car, game } = application;
  const marker = game.target?.marker ?? car;
  const detour = ({ x, z }) => Math.hypot(x - car.x, z - car.z) + Math.hypot(x - marker.x, z - marker.z);
  const free = roadsides.filter(({ x, z }) => Math.hypot(x - car.x, z - car.z) > PLACED_BEYOND && !isTakenByOthers(application, self, x, z));
  return free.length ? free.reduce((best, spot) => (detour(spot) < detour(best) ? spot : best)) : null;
}

// Somebody who waits by the road until the car stops. Each state is a method called every frame.
export class RoadsideScene {
  constructor(application, { appearsAfter = 1, radius = 0.45, eyeHeight = 1.3, roadsides = findRoadsides(application.lights.streetLamps) } = {}) {
    const { physics, game, sound, surprises, passenger, sparks, puffs, choice, chase } = application;
    Object.assign(this, { village: application, car: physics, game, sound, surprises, passenger, sparks, puffs, choice, chase, appearsAfter, eyeHeight, roadsides });
    this.root = new THREE.Group();
    this.root.visible = false;
    this.body = { x: 0, z: 0, r: radius, kind: 'soft' };
    this.clock = 0;
    this.state = 'away';
    this.distance = Infinity;
  }

  reset() {
    this.leave('away');
  }

  save() {
    return { isDone: this.state === 'done' };
  }

  restore({ isDone }) {
    if (isDone) this.state = 'done';
  }

  leave(state = 'done') {
    this.state = state;
    this.distance = Infinity;
    this.root.visible = false;
    this.car.grid.remove(this.body);
  }

  isWithin(reach, x, z) {
    return this.root.visible && Math.hypot(this.root.position.x - x, this.root.position.z - z) < reach;
  }

  // In the middle of something with the driver.
  get isBusy() {
    return !AT_LEISURE.includes(this.state);
  }

  get isCarStill() {
    return Math.hypot(this.car.vx, this.car.vz) < 0.6;
  }

  get isLeftBehind() {
    return this.distance > LEFT_BEHIND || !this.isCarStill;
  }

  get attraction() {
    if (['away', 'done'].includes(this.state) || this.distance > HEARS_WITHIN + 3) return null;
    const { x, y, z } = this.root.position;
    return new THREE.Vector3(x, y + (this.choice.isOpen ? this.eyeHeight / 2 : this.eyeHeight), z);
  }

  get spectacle() {
    if (!this.root.visible) return [];
    const { x, z } = this.root.position;
    return [{ x, z, distance: this.distance, seen: this.distance < 34, isHushed: this.distance < HEARS_WITHIN }];
  }

  update(dt) {
    this.clock += dt;
    if (this.root.visible) this.distance = Math.hypot(this.root.position.x - this.car.x, this.root.position.z - this.car.z);
    this[this.state](dt);
  }

  away() {
    if (this.game.state !== 'driving' || this.game.progress < this.appearsAfter || this.game.isRoadTaken) return;
    const spot = roadsideAhead(this.roadsides, this.village, this);
    if (spot) this.standAt(spot);
  }

  standAt({ x, z, out }) {
    this.moveTo(x, z, Math.atan2(-out.x, -out.z));
    this.root.visible = true;
    this.state = 'waiting';
  }

  moveTo(x, z, heading) {
    this.root.position.set(x, groundHeight(x, z), z);
    this.root.rotation.y = heading;
    Object.assign(this.body, { x, z });
    this.car.grid.remove(this.body);
    this.car.grid.add(this.body);
  }

  waiting(dt) {
    if (this.distance > OUT_OF_SIGHT) return;
    this.perform(dt);
    if (this.distance < HEARS_WITHIN && this.isCarStill && !this.game.isTalking && !this.choice.isOpen && !this.game.isByHorse) this.greet();
  }

  // Goes on waving until nobody can see it any more.
  content(dt) {
    this.perform(dt);
    if (this.distance > OUT_OF_SIGHT) this.leave();
  }

  done() {}
}
