import * as THREE from 'three';
import { roads, driveHeight } from './layout.js';
import { shared } from './lighting.js';
import { clamp, damp, lerp } from './util.js';

const BRAKES = 6;
const PULLS_AWAY = 1.9;
const KEEPS_CLEAR = 4.2;

export const LANE_OFF_CENTRE = 1.25;

const [mainRoad] = roads;
const count = mainRoad.samples.length;

export function onMainRoad(along) {
  const from = Math.floor(along);
  const a = mainRoad.samples[((from % count) + count) % count];
  const b = mainRoad.samples[(((from + 1) % count) + count) % count];
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const part = along - from;
  return { x: lerp(a.x, b.x, part), z: lerp(a.z, b.z, part), tx: (b.x - a.x) / length, tz: (b.z - a.z) / length, length };
}

export function poseAt(along, direction, offCentre) {
  const { x, z, tx, tz, length } = onMainRoad(along);
  return { x: x - tz * direction * offCentre, z: z + tx * direction * offCentre, yaw: Math.atan2(tx * direction, tz * direction), length };
}

export function alongMainRoadAt({ x, z }) {
  const { samples } = mainRoad;
  const distance = (i) => Math.hypot(samples[i].x - x, samples[i].z - z);
  return samples.reduce((best, _, i) => (distance(i) < distance(best) ? i : best), 0);
}

// How far it is by the main road to get from one place on it to another, driving in one direction.
export const roadBetween = (from, to, direction) => (((to - from) * direction) % count + count) % count;

// Something other than the player's car that drives round the main road. Only one of them is lit and casts a shadow at a time.
export class RoadVehicle {
  constructor(village, model, { box, body, axles, nose, exhaust }) {
    const { physics, game, sound, surprises, passenger, puffs, post } = village;
    Object.assign(this, { village, model, car: physics, game, sound, surprises, passenger, puffs, box, axles, nose, exhaustAt: exhaust });
    this.glow = { position: new THREE.Vector3(0, -99, 0), color: new THREE.Color(0, 0, 0) };
    post.lamps.push(this.glow);
    this.body = { box: true, x: 0, z: 0, yaw: 0, ...body, kind: 'house' };
    this.clock = 0;
    this.speed = this.turn = 0;
    this.distance = Infinity;
  }

  get isHere() {
    return this.model.root.visible;
  }

  isWithin(reach, x, z) {
    return this.isHere && Math.hypot(this.body.x - x, this.body.z - z) < reach;
  }

  get isCarStill() {
    return Math.hypot(this.car.vx, this.car.vz) < 0.6;
  }

  get spectacle() {
    if (!this.isHere) return [];
    const { x, z } = this.body;
    return [{ x, z, distance: this.distance, seen: this.distance < 34, isHushed: this.isServing }];
  }

  place(turn = 0) {
    const { x, z, yaw } = poseAt(this.along, this.direction, this.offCentre);
    const heading = yaw + turn;
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const { hx } = this.body;
    const heightAt = (ahead, left) => driveHeight(x + sin * ahead + cos * left, z + cos * ahead - sin * left);
    const [front, back] = this.axles.map((ahead) => (heightAt(ahead, hx) + heightAt(ahead, -hx)) / 2);
    const [left, right] = [hx, -hx].map((aside) => (heightAt(this.axles[0], aside) + heightAt(this.axles[1], aside)) / 2);
    const { root } = this.model;
    root.position.set(x, (front + back) / 2, z);
    root.rotation.set(-Math.atan2(front - back, this.axles[0] - this.axles[1]), heading, Math.atan2(left - right, hx * 2), 'YXZ');
    root.updateMatrixWorld(true);
    Object.assign(this.body, { x, z, yaw: heading });
    this.car.grid.remove(this.body);
    this.car.grid.add(this.body);
  }

  // Eases sideways to another distance from the middle of the road while driving on.
  steerTo(offCentre, metres, dt) {
    const aside = this.offCentre - offCentre;
    this.offCentre = offCentre;
    this.turn = damp(this.turn, metres > 1e-4 ? Math.atan2(aside, metres) : 0, 6, dt);
    if (metres > 0) this.place(this.turn);
  }

  castShadow() {
    shared.uVanHalf.value.copy(this.box.half);
    shared.uVanInverse.value.copy(this.model.root.matrixWorld).multiply(new THREE.Matrix4().setPosition(this.box.centre)).invert();
  }

  shine(at, color) {
    shared.uVanLampPosition.value.copy(at).applyMatrix4(this.model.root.matrixWorld);
    shared.uVanLampColor.value.copy(color);
  }

  hide() {
    this.model.root.visible = false;
    this.distance = Infinity;
    this.speed = this.turn = 0;
    this.car.grid.remove(this.body);
    this.glow.color.setScalar(0);
    shared.uVanHalf.value.setScalar(0);
    shared.uVanLampColor.value.setScalar(0);
  }

  // Speeds up or slows down towards the wanted speed, and returns the metres driven.
  advance(dt, wanted) {
    this.speed = clamp(wanted, this.speed - BRAKES * dt, this.speed + PULLS_AWAY * dt);
    const metres = this.speed * dt;
    this.along += (this.direction * metres) / onMainRoad(this.along).length;
    this.model.roll(metres);
    if (Math.random() < dt * (this.speed < 5 ? 14 : 4)) this.puffExhaust();
    return metres;
  }

  isAhead(other) {
    const { x, z, yaw } = this.body;
    const dx = other.x - x;
    const dz = other.z - z;
    const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const aside = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
    return ahead > 0 && ahead < this.nose + KEEPS_CLEAR + this.speed * 0.9 && aside < this.body.hx + 1;
  }

  puffExhaust() {
    const { x, y, z } = this.model.root.localToWorld(this.exhaustAt.clone());
    const { yaw } = this.body;
    this.puffs.emit({ x, y, z }, { x: -Math.sin(yaw) * 0.7, y: 0.25, z: -Math.cos(yaw) * 0.7 }, { size: 0.10, growth: 0.55, life: 1.5, alpha: 0.16, gravity: -0.25 });
  }
}
