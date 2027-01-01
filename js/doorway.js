import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { smoothstep } from './util.js';

const KEEPS_CLEAR = 1.3;
const SIDE_ROOM = 1.1;
const IN_FRONT = 1.3;
const SHRUBS_REACH = 0.9;
const OPENS_WITHIN = 1.5;
const INDOORS = { passes: 0.95, turns: 1.45, aside: 1.05 };

// The way into a house for whoever goes in on foot: round the house, up the steps and over the threshold. Nothing here has to be opened.
export class Doorway {
  standsOpen = true;

  constructor(house) {
    this.house = house;
  }

  get middle() {
    return this.before(0);
  }

  // A place so many metres in front of the door, and so many to the side where the handle is.
  before(metres, aside = 0) {
    const { across, from } = this.house.entrance;
    return this.toWorld(across + aside, from + metres);
  }

  get outward() {
    return this.house.front;
  }

  get inward() {
    const { front } = this.house;
    return Math.atan2(-front.x, -front.z);
  }

  get filmedFrom() {
    return this.house.entrance.filmedFrom;
  }

  toWorld(across, out) {
    const { x, z, right, front } = this.house;
    return { x: x + right.x * across + front.x * out, z: z + right.z * across + front.z * out };
  }

  toHouse({ x, z }) {
    const { house, house: { right, front } } = this;
    const dx = x - house.x;
    const dz = z - house.z;
    return { across: dx * right.x + dz * right.z, out: dx * front.x + dz * front.z };
  }

  // Round the corners instead of through the walls.
  wayFrom(place) {
    const { length, depth, entrance } = this.house;
    const { across, out } = this.toHouse(place);
    const side = Math.sign(across) || 1;
    const corner = side * (length / 2 + SIDE_ROOM);
    const front = Math.max(entrance.to, depth / 2 + SHRUBS_REACH) + IN_FRONT;
    const way = [];
    if (out < -depth / 2 && Math.abs(across) < Math.abs(corner)) way.push([corner, -depth / 2 - KEEPS_CLEAR]);
    if (out < front - 0.4) way.push([corner, front]);
    way.push(...[front, entrance.from + 0.5].map((at) => [entrance.across, at]));
    return [...way.map(([x, z]) => this.toWorld(x, z)), ...this.wayInside(-1)];
  }

  // Over the threshold and aside, to where nobody outside sees one any more. side: 1 is where the handle is.
  wayInside(side) {
    return [this.before(-INDOORS.passes), this.before(-INDOORS.turns, side * INDOORS.aside)];
  }

  heightAt(place) {
    const { entrance, groundY } = this.house;
    const { across, out } = this.toHouse(place);
    const ground = groundHeight(place.x, place.z);
    if (Math.abs(across - entrance.across) > 1.1) return ground;
    return THREE.MathUtils.lerp(groundY + entrance.floor, ground, smoothstep(entrance.to, entrance.to + entrance.stairs, out));
  }

  isNear(place) {
    const { across, out } = this.toHouse(place);
    return Math.hypot(across - this.house.entrance.across, out - this.house.entrance.from) < OPENS_WITHIN;
  }

  close() {}
}
