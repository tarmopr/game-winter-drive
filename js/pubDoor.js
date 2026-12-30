import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { damp, smoothstep } from './util.js';

const KEEPS_CLEAR = 1.3;
const SIDE_ROOM = 1.1;
const IN_FRONT = 1.3;
const OPENS_WITHIN = 1.5;
const OPEN_ANGLE = 1.75;
const STEPS_LEAD_UP = 0.9;

// What can be seen of the room from outside: lamplight above, floorboards below.
function roomBeyond() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 112 });
  const ctx = canvas.getContext('2d');
  const light = ctx.createRadialGradient(34, 30, 2, 32, 46, 74);
  light.addColorStop(0, '#ffe2a6');
  light.addColorStop(0.35, '#dc9a4e');
  light.addColorStop(1, '#5a3014');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 64, 112);
  ctx.fillStyle = 'rgb(48 24 10 / .55)';
  ctx.fillRect(0, 92, 64, 20);
  ctx.fillRect(40, 58, 24, 34);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// The front door of the pub for whoever goes in on foot: the way round the house, up the steps, and a leaf that swings.
export class PubDoor {
  constructor(scene, house) {
    this.house = house;
    this.angle = this.wanted = 0;
    const { door: { width, height }, floor, from } = house.gallery;
    this.root = new THREE.Group();
    this.root.position.set(house.x, house.groundY + floor, house.z);
    this.root.rotation.y = house.yaw;
    const doorway = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: roomBeyond() }));
    doorway.position.set(0, height / 2, from + 0.075);
    this.hinge = new THREE.Group();
    this.hinge.position.set(-width / 2, 0, from + 0.09);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.06), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.026, 0.0085, 0.005) }));
    leaf.position.set(width / 2, height / 2, 0);
    this.hinge.add(leaf);
    this.root.add(doorway, this.hinge);
    this.root.visible = false;
    scene.add(this.root);
  }

  get middle() {
    return this.toWorld(0, this.house.gallery.from);
  }

  get outward() {
    return this.house.front;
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
    const { length, depth, gallery } = this.house;
    const { across, out } = this.toHouse(place);
    const side = Math.sign(across) || 1;
    const corner = side * (length / 2 + SIDE_ROOM);
    const front = gallery.to + IN_FRONT;
    const way = [];
    if (out < -depth / 2 && Math.abs(across) < Math.abs(corner)) way.push([corner, -depth / 2 - KEEPS_CLEAR]);
    if (out < front - 0.4) way.push([corner, front]);
    way.push([0, front], [0, gallery.from + 0.5], [0, gallery.from - 0.4]);
    return way.map(([x, z]) => this.toWorld(x, z));
  }

  heightAt(place) {
    const { gallery, groundY } = this.house;
    const { across, out } = this.toHouse(place);
    const ground = groundHeight(place.x, place.z);
    if (Math.abs(across) > 1.1) return ground;
    return THREE.MathUtils.lerp(groundY + gallery.floor, ground, smoothstep(gallery.to, gallery.to + STEPS_LEAD_UP, out));
  }

  isNear(place) {
    const { across, out } = this.toHouse(place);
    return Math.hypot(across, out - this.house.gallery.from) < OPENS_WITHIN;
  }

  update(dt) {
    this.angle = damp(this.angle, this.wanted, 5, dt);
    this.root.visible = this.angle > 0.02;
    this.hinge.rotation.y = -this.angle;
  }

  // Keeps somebody's feet on the steps. Returns whether the door has just opened for them.
  letIn(position) {
    position.y = this.heightAt(position);
    if (this.wanted || !this.isNear(position)) return false;
    this.open();
    return true;
  }

  open() {
    this.wanted = OPEN_ANGLE;
  }

  close() {
    this.wanted = 0;
  }
}
