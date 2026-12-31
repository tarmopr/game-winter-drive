import * as THREE from 'three';
import { doorLeaf } from './buildings.js';
import { Hallway } from './hallway.js';
import { groundHeight, houses } from './layout.js';
import { damp, smoothstep } from './util.js';

const KEEPS_CLEAR = 1.3;
const SIDE_ROOM = 1.1;
const IN_FRONT = 1.3;
const SHRUBS_REACH = 0.9;
const OPENS_WITHIN = 1.5;
const OPEN_ANGLE = 1.75;
const [OPENS, SHUTS] = [5, 3.4];
const HITS_FRAME_AT = 0.12;
const INDOORS = { passes: 0.95, turns: 1.45, aside: 1.05 };
const LIGHT = { out: 0.80, aside: 0.70, up: 2.10, color: [5.4, 3.5, 1.7], within: 45 };

// The front door of a house for whoever goes in on foot: the way round the house, up the steps, and a leaf that swings.
// The door of the house itself stays where it is, behind this one, which is only there while it is open.
export class FrontDoor {
  constructor(village, house) {
    Object.assign(this, { village, house });
    this.angle = this.wanted = 0;
    const { across, floor, from, width, proud } = house.entrance;
    this.root = new THREE.Group();
    this.root.position.set(house.x, house.groundY + floor, house.z);
    this.root.rotation.y = house.yaw;
    const { root: hallway } = new Hallway(house.entrance, houses.indexOf(house) + 1);
    hallway.position.set(across, 0, from + proud);
    this.hinge = new THREE.Group();
    this.hinge.position.set(across - width / 2, 0, from + proud + 0.015);
    this.hinge.add(doorLeaf(village.materials, house));
    this.root.add(hallway, this.hinge);
    this.root.visible = false;
    village.scene.add(this.root);
    const { x, z } = this.before(LIGHT.out, LIGHT.aside);
    this.light = { position: new THREE.Vector3(x, house.groundY + floor + LIGHT.up, z), color: new THREE.Color() };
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

  get isOpen() {
    return this.wanted > 0;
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

  update(dt) {
    this.angle = damp(this.angle, this.wanted, this.wanted ? OPENS : SHUTS, dt);
    if (!this.wanted && this.angle < HITS_FRAME_AT) {
      this.whenShut?.();
      this.whenShut = null;
    }
    this.root.visible = this.angle > 0.02;
    this.hinge.rotation.y = -this.angle;
    if (this.root.visible) this.shine();
  }

  shine() {
    const { limelight, physics } = this.village;
    const { position, color } = this.light;
    const distance = Math.hypot(position.x - physics.x, position.z - physics.z);
    if (distance < LIGHT.within) limelight.askForLamp(this, { position, color: color.setRGB(...LIGHT.color).multiplyScalar(this.angle / OPEN_ANGLE), distance });
  }

  // Keeps somebody's feet on the steps. Returns whether the door has just opened for them.
  letIn(position) {
    position.y = this.heightAt(position);
    if (this.wanted || !this.isNear(position)) return false;
    this.open();
    return true;
  }

  open() {
    this.whenShut = null;
    this.wanted = OPEN_ANGLE;
  }

  close(whenShut = null) {
    this.whenShut = whenShut;
    this.wanted = 0;
  }
}
