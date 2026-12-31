import * as THREE from 'three';
import { DRAWN } from './carShape.js';
import { groundHeight } from './layout.js';
import { Figure, blend, ellipsoid, mix3, step01, v3 } from './sculpt.js';
import { sewn } from './tailor.js';
import { OUTDOORS } from './thingModels.js';

const GRAVITY = 9.8;
const DETAIL = 1;
const LIES_AT = 0.02;
const FORGOTTEN_BEYOND = 60;

const [SILVER, BACK, CRUST, CRUMB] = [[0.50, 0.53, 0.55], [0.05, 0.09, 0.12], [0.36, 0.15, 0.04], [0.62, 0.38, 0.16]];
const [SKIN, EARTH] = [[0.34, 0.22, 0.11], [0.10, 0.06, 0.035]];

const herring = (figure) => {
  const back = (p) => mix3(SILVER, BACK, step01(0.004, 0.020, p.y));
  figure.sculpt(v3(0, 0, 0), blend(0.02, ellipsoid(0, 0, 0.02, 0.016, 0.030, 0.105), ellipsoid(0, 0, -0.10, 0.007, 0.012, 0.045)), back, { across: 14, down: 12 });
  for (const s of [-1, 1]) figure.sculpt(v3(0, s * 0.015, -0.144), ellipsoid(0, s * 0.015, -0.144, 0.004, 0.020, 0.024), BACK, { across: 8, down: 6 });
};
const bun = (figure) => figure.sculpt(v3(0, 0, 0), blend(0.02, ellipsoid(0, 0, 0, 0.066, 0.040, 0.066), ellipsoid(0, 0.026, 0, 0.026, 0.024, 0.026)), (p) => mix3(CRUMB, CRUST, step01(-0.02, 0.022, p.y)), { across: 16, down: 12 });
const potato = (figure) => figure.sculpt(v3(0, 0, 0), blend(0.03, ellipsoid(0, 0, 0.012, 0.036, 0.032, 0.046), ellipsoid(0.008, 0.004, -0.030, 0.030, 0.028, 0.030)), (p) => mix3(SKIN, EARTH, step01(0.4, 1, Math.sin(p.x * 190) * Math.cos(p.z * 150 + p.y * 90))), { across: 12, down: 10 });
const sock = (knitted) => (figure) => figure.sculpt(v3(0, 0, 0), blend(0.02, ellipsoid(0, 0.012, -0.055, 0.036, 0.016, 0.085), ellipsoid(0.030, 0.010, 0.050, 0.055, 0.017, 0.036)), (p) => (Math.sin(p.z * 130) > 0.2 ? knitted : [0.55, 0.52, 0.46]), { across: 16, down: 12 });

const SHAPES = { herring: [herring, 30, 0.3], bun: [bun, 24, 0.6], potato: [potato, 42, 0.9], sock: [sock([0.30, 0.03, 0.03]), 17, 0.95] };

const ONE = v3(1, 1, 1);
const matrix = new THREE.Matrix4();
const turned = new THREE.Quaternion();
const lying = new THREE.Euler();

// What somebody up there has let go of.
export class Skyfall {
  constructor(scene, { car, model, sound }) {
    Object.assign(this, { car, model, sound });
    this.showers = new Map(Object.entries(SHAPES).map(([id, [draw, count, roughness]]) => {
      const figure = new Figure();
      draw(figure);
      const { geometry, material } = figure.build(OUTDOORS(roughness, 0, { vertexColors: true }));
      const shower = new THREE.InstancedMesh(geometry, material, count);
      shower.frustumCulled = false;
      shower.visible = false;
      scene.add(shower);
      return [id, shower];
    }));
    this.pieces = [];
  }

  letGo(id, from, velocity) {
    this.clear();
    this.mesh = sewn(this.showers.get(id));
    const { start, count } = this.mesh.geometry.userData.levels[DETAIL];
    this.mesh.geometry.setDrawRange(start, count);
    this.mesh.visible = true;
    this.pieces = Array.from({ length: this.mesh.count }, () => ({
      place: from.clone().add(v3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5)),
      velocity: velocity.clone().add(v3(Math.random() * 2.6 - 1.3, Math.random() * 1.6, Math.random() * 2.6 - 1.3)),
      turn: new THREE.Quaternion().random(),
      axis: v3(0, 0, 0).randomDirection(),
      spin: 3 + Math.random() * 7,
      lies: false,
    }));
  }

  get middle() {
    if (!this.pieces.length) return null;
    return this.pieces.reduce((sum, { place }) => sum.add(place), v3(0, 0, 0)).divideScalar(this.pieces.length);
  }

  clear() {
    this.pieces = [];
    if (this.mesh) this.mesh.visible = false;
  }

  update(dt) {
    if (!this.pieces.length) return;
    const [{ place }] = this.pieces;
    if (Math.hypot(place.x - this.car.x, place.z - this.car.z) > FORGOTTEN_BEYOND) {
      this.clear();
      return;
    }
    if (this.pieces.every(({ lies }) => lies)) return;
    this.pieces.forEach((piece, i) => {
      if (!piece.lies) this.fall(piece, dt);
      this.mesh.setMatrixAt(i, matrix.compose(piece.place, piece.turn, ONE));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  fall(piece, dt) {
    const { place, velocity } = piece;
    velocity.y -= GRAVITY * dt;
    place.addScaledVector(velocity, dt);
    piece.turn.premultiply(turned.setFromAxisAngle(piece.axis, piece.spin * dt));
    this.glanceOffCar(piece);
    const ground = groundHeight(place.x, place.z) + LIES_AT;
    if (place.y > ground) return;
    place.y = ground;
    if (velocity.y < -2.2) {
      velocity.set(velocity.x * 0.35, velocity.y * -0.16, velocity.z * 0.35);
      piece.spin *= 0.4;
      this.sound.landsInSnow();
      return;
    }
    piece.lies = true;
    lying.setFromQuaternion(piece.turn, 'YXZ');
    piece.turn.setFromEuler(lying.set(Math.random() * 0.3 - 0.15, lying.y, Math.random() * 0.3 - 0.15, 'YXZ'));
  }

  glanceOffCar({ place, velocity }) {
    if (velocity.y > 0) return;
    const { x, y, z, yaw } = this.car;
    const { shape, dynamics: { clearance, stance } } = this.model.car;
    const dx = place.x - x;
    const dz = place.z - z;
    const along = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const aside = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    if (along > shape.nose || along < shape.tail || Math.abs(aside - stance.offCentre) > stance.size.hx) return;
    const top = y + shape.heightOver(aside, along) + clearance - DRAWN.clearance;
    if (place.y > top || place.y < top - 0.5) return;
    place.y = top;
    const out = Math.sign(aside || 1) * (1.2 + Math.random());
    velocity.set(Math.cos(yaw) * out + Math.sin(yaw) * 0.6, 1.4 + Math.random(), -Math.sin(yaw) * out + Math.cos(yaw) * 0.6);
    this.sound.clack();
  }
}
