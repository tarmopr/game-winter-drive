import * as THREE from 'three';
import { JONNIPUNN } from './carJonnipunn.js';
import { SINGERS } from './choir.js';
import { driveHeight } from './layout.js';
import { shared } from './lighting.js';
import { glowing, glowMesh } from './coachwork.js';
import { HOOD, PIPE } from './tractorShape.js';
import { AT_EASE, Villager } from './villager.js';
import { liftOf, VehicleModel } from './vehicleModel.js';
import { PartMesh, v3 } from './partMesh.js';
import { damp } from './util.js';

const { shape, lamps: LAMPS, dynamics } = JONNIPUNN;
const { stance } = dynamics;
const [FRONT_AXLE, REAR_AXLE] = stance.axles;
const LIFT = liftOf(JONNIPUNN);
const POLE = { length: 2.3, radius: 0.034, height: 0.50 };
const NOSE = shape.nose + 0.05;
const TRACK_SLOTS = [8, 9];
const SEEN_WITHIN = 85;
const SHINES_WITHIN = 70;
const JUMPED = 3;

const SEATED = { x: 0, y: 0.875 - 0.90 * 0.86, z: -0.60, size: 0.86 };
const WHEEL = { x: 0, y: 0.88, z: 0.31, radius: 0.20 };
const HANDS_AT = [0.5, 2.64];
const SITS = { ...AT_EASE, sit: 1, knees: 0.9, lean: 0.06 };
const BESIDE = { x: -0.86, z: 0.76, heading: Math.PI / 2 };
const STEADY_HAND = v3(-0.23, 1.00 + LIFT, 0.58);
const CRANKS_AT = 9;
const WORK_COAT = { cloth: [0.17, 0.19, 0.16], trim: [0.09, 0.10, 0.085], length: 0.16 };

// What throws a shadow. In the yard the lantern stands on the bonnet, so that is left out.
const CASTS = { yard: { centre: v3(0, 0.68, -1.08), half: v3(0.56, 0.36, 0.92) }, road: { centre: v3(0, 1.15, -0.30), half: v3(0.62, 0.80, 1.55) } };
const LAMPS_AT = v3(0, LAMPS.y + LIFT, shape.nose + 0.8);
const LAMP_COLOR = new THREE.Color(4.4, 3.4, 2.1);
const LANTERN_AT = v3(0.05, HOOD.top + LIFT - 0.015, 0.52);
const FLAME = { up: 0.105, color: new THREE.Color(3.4, 1.9, 0.75), light: new THREE.Color(2.6, 1.7, 0.9) };

// How the tractor hangs on the hook: a pole and not a rope, because it has nothing to stop itself with.
export const ON_THE_POLE = {
  mass: dynamics.mass, drawbar: POLE.length + NOSE - REAR_AXLE, sharpest: 1.0,
  hull: [{ z: 0, r: 0.84 }, { z: -0.86, r: 0.74 }, { z: 1.3, r: 0.62 }, { z: 2.6, r: 0.12 }, { z: 3.4, r: 0.12 }],
};

// Turns about the end that is tied to the tractor.
function pole(material) {
  const hinge = new THREE.Group();
  hinge.position.set(0, POLE.height, NOSE);
  hinge.add(new THREE.Mesh(new THREE.CylinderGeometry(POLE.radius, POLE.radius * 1.35, POLE.length, 12).rotateX(Math.PI / 2).translate(0, 0, POLE.length / 2), material));
  return hinge;
}

// A storm lantern, so that he can see what he is up against.
function lantern({ rust }) {
  const root = new THREE.Group();
  const metal = new PartMesh();
  const across = (radius, top, height, y) => metal.add(new THREE.CylinderGeometry(top, radius, height, 18).translate(0, y, 0), new THREE.Matrix4());
  across(0.062, 0.056, 0.045, 0.022);
  across(0.030, 0.036, 0.018, 0.053);
  across(0.044, 0.026, 0.030, 0.172);
  for (const side of [-1, 1]) metal.add(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 6).translate(side * 0.060, 0.115, 0), new THREE.Matrix4());
  metal.add(new THREE.TorusGeometry(0.060, 0.0035, 6, 20, Math.PI).translate(0, 0.19, 0), new THREE.Matrix4());
  const flame = glowMesh(new THREE.SphereGeometry(0.034, 14, 12).scale(1, 1.25, 1), glowing(FLAME.color), v3(0, FLAME.up, 0));
  root.add(metal.build(rust), flame);
  root.position.copy(LANTERN_AT);
  return root;
}

// The tractor behind Tamme, and the man who has been about to start it for years.
export class JaansTractor {
  constructor(scene, village) {
    this.village = village;
    this.model = new VehicleModel(village.environment, JONNIPUNN);
    this.root = this.model.root;
    this.pole = pole(this.model.materials.wood);
    this.lantern = lantern(this.model.materials);
    this.root.add(this.pole, this.lantern);
    this.jaan = new Villager(this.model.materials.figure, { ...SINGERS.tamme, ...WORK_COAT });
    this.body = { box: true, x: 0, z: 0, yaw: 0, hx: 0.92, hz: 1.90, kind: 'house' };
    this.glow = { position: v3(0, -99, 0), color: new THREE.Color(0, 0, 0) };
    village.post.lamps.push(this.glow);
    this.clock = this.sinceStroke = this.kick = this.cranked = this.level = 0;
    this.waves = false;
    scene.add(this.root);
  }

  // Out on its own four wheels, with Jaan beside the engine.
  parkAt({ x, z, yaw }) {
    this.stand(x, z, yaw);
    this.pole.visible = false;
    this.lantern.visible = true;
    this.root.add(this.jaan.root);
    this.jaan.root.scale.setScalar(0.98);
    this.jaan.placeAt(BESIDE.x, 0, BESIDE.z, BESIDE.heading);
    this.ball = null;
    const middle = -0.42;
    Object.assign(this.body, { x: x + Math.sin(yaw) * middle, z: z + Math.cos(yaw) * middle, yaw });
    this.village.physics.grid.add(this.body);
  }

  // On the pole, with Jaan at the wheel.
  getReady() {
    this.leaveYard();
    this.pole.visible = true;
    this.lantern.visible = false;
    this.model.coachRoot.add(this.jaan.root);
    this.jaan.root.scale.setScalar(SEATED.size);
    this.jaan.placeAt(SEATED.x, SEATED.y, SEATED.z, 0);
    this.jaan.wanted = SITS;
    this.jaan.update(9);
    this.hands = HANDS_AT.map((angle, i) => this.jaan.reachFor(i, this.model.coachRoot.localToWorld(v3(WHEEL.x + Math.cos(angle) * WHEEL.radius, WHEEL.y + 0.03, WHEEL.z - Math.sin(angle) * WHEEL.radius * 0.6)), 0.15));
    this.speed = 0;
  }

  leaveYard() {
    this.village.physics.grid.remove(this.body);
  }

  hide() {
    this.leaveYard();
    this.root.visible = false;
    this.glow.color.setScalar(0);
  }

  stand(x, z, yaw) {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const heightAt = (ahead, left) => driveHeight(x + sin * ahead + cos * left, z + cos * ahead - sin * left);
    const sides = [stance.halfTrack, -stance.halfTrack];
    const [front, back] = [FRONT_AXLE, REAR_AXLE].map((ahead) => (heightAt(ahead, sides[0]) + heightAt(ahead, sides[1])) / 2);
    const [left, right] = sides.map((aside) => heightAt(REAR_AXLE, aside));
    const slope = (front - back) / (FRONT_AXLE - REAR_AXLE);
    this.root.position.set(x, back - slope * REAR_AXLE, z);
    this.root.rotation.set(-Math.atan(slope), yaw, Math.atan2(left - right, stance.track), 'YXZ');
    this.root.updateMatrixWorld(true);
  }

  // ball: where the hook is. heading: the way the pole points.
  trail(dt, ball, heading) {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    const axle = { x: ball.x - sin * ON_THE_POLE.drawbar, z: ball.z - cos * ON_THE_POLE.drawbar };
    const hasJumped = !this.ball || Math.hypot(ball.x - this.ball.x, ball.z - this.ball.z) > JUMPED;
    const rolled = hasJumped ? 0 : (axle.x - this.axle.x) * sin + (axle.z - this.axle.z) * cos;
    const turned = hasJumped || !dt ? 0 : Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading)) / dt;
    Object.assign(this, { ball: { x: ball.x, z: ball.z }, axle, heading });
    this.speed = dt > 0 ? damp(this.speed, rolled / dt, 8, dt) : 0;
    this.stand(axle.x - sin * REAR_AXLE, axle.z - cos * REAR_AXLE, heading);
    this.pointPoleAt(ball);
    this.model.roll(rolled);
    this.model.sway(dt, { speed: Math.abs(this.speed), yawRate: turned, acceleration: 0 });
    TRACK_SLOTS.forEach((slot, i) => {
      const side = (i ? -1 : 1) * stance.halfTrack;
      this.village.tracks.stampWheel(slot, axle.x + cos * side, axle.z - sin * side, dynamics.wheels.width, 0.75);
    });
    return rolled;
  }

  pointPoleAt(ball) {
    const to = this.root.worldToLocal(ball.clone()).sub(this.pole.position);
    this.pole.rotation.set(-Math.atan2(to.y, Math.hypot(to.x, to.z)), Math.atan2(to.x, to.z), 0, 'YXZ');
  }

  // One stroke of the only cylinder: the lid jumps, the whole thing shakes, and a ring of smoke goes up.
  stroke(strength) {
    this.kick = Math.min(1, strength);
    const at = this.model.coachRoot.localToWorld(v3(PIPE.x, PIPE.top + 0.05, PIPE.z));
    const drift = { x: Math.sin(this.heading ?? 0) * (this.speed ?? 0) * 0.5, z: Math.cos(this.heading ?? 0) * (this.speed ?? 0) * 0.5 };
    this.village.puffs.emit(at, { x: drift.x + 0.12, y: 1.1 + strength, z: drift.z }, { size: 0.13 + 0.12 * strength, growth: 0.7 + 0.5 * strength, life: 1.5 + strength, alpha: 0.58 + 0.25 * strength, gravity: -0.4 });
  }

  // Bent over the engine. pull: whether he is turning it over just now.
  tinker(dt, isCranking, lookAt) {
    if (isCranking) this.cranked += dt * CRANKS_AT;
    const handle = this.model.coach.turnCrank(this.cranked);
    this.jaan.wanted = { ...AT_EASE, lean: 0.40, nod: lookAt ? -0.05 : 0.38, turn: lookAt ?? 0, arms: [this.jaan.reachFor(0, handle), this.jaan.reachFor(1, this.root.localToWorld(STEADY_HAND.clone()))] };
    this.jaan.update(dt);
  }

  straighten(dt, turn) {
    this.jaan.wanted = { ...AT_EASE, turn, arms: [{ forward: 0.10, out: 0.12, bend: 0.3 }, { forward: 0.55, out: 0.08, bend: 1.5, inward: 0.6 }] };
    this.jaan.update(dt);
  }

  // At the wheel, and once it runs, with a fist in the air.
  drive(dt, isTriumphant) {
    const fist = { forward: 2.35, out: 0.22, bend: 0.55 };
    this.jaan.wanted = { ...SITS, nod: isTriumphant ? -0.12 : 0.05, turn: this.model.steer * 0.8, arms: isTriumphant ? [this.hands[0], fist] : this.hands };
    this.jaan.update(dt);
  }

  // lamps: from 0 to 1. They live on whatever the engine gives them.
  live(dt, lamps, distance) {
    this.clock += dt;
    this.kick *= Math.exp(-11 * dt);
    this.level = damp(this.level, lamps, 9, dt);
    const { body, coach } = this.model;
    body.position.set(0.006 * this.kick * Math.sin(this.clock * 61), 0.014 * this.kick, 0);
    coach.openPipe(this.kick);
    this.model.lightUp({ lamps: this.level, brakes: 0 });
    this.model.follow();
    this.root.visible = distance < SEEN_WITHIN;
    this.shine(distance);
  }

  // There is one spare shadow and one spare lamp in the village, and the bus and the shop need them more.
  get mayShine() {
    const { bus, shopVan } = this.village.stories;
    return !bus.isOnTheRoad && !shopVan.isHere && bus.state !== 'waking' && !this.village.trailer.isHitched;
  }

  // In the yard the lantern gives more light than the lamps do.
  get lightSource() {
    if (!this.lantern.visible) return { at: LAMPS_AT, color: LAMP_COLOR.clone().multiplyScalar(this.level) };
    const flicker = 0.92 + 0.05 * Math.sin(this.clock * 9.1) + 0.03 * Math.sin(this.clock * 23);
    return { at: LANTERN_AT.clone().add(v3(0, FLAME.up + 0.12, 0)), color: FLAME.light.clone().multiplyScalar(flicker) };
  }

  shine(distance) {
    const { at, color } = this.lightSource;
    this.glow.color.copy(color).multiplyScalar(this.root.visible ? 0.22 : 0);
    this.glow.position.copy(at).applyMatrix4(this.root.matrixWorld);
    if (distance > SHINES_WITHIN || !this.mayShine) return;
    const { half, centre } = CASTS[this.lantern.visible ? 'yard' : 'road'];
    shared.uVanHalf.value.copy(half);
    shared.uVanInverse.value.copy(this.root.matrixWorld).multiply(new THREE.Matrix4().setPosition(centre)).invert();
    shared.uVanLampPosition.value.copy(this.glow.position);
    shared.uVanLampColor.value.copy(color);
  }

  putOut() {
    if (!this.mayShine) return;
    shared.uVanHalf.value.setScalar(0);
    shared.uVanLampColor.value.setScalar(0);
  }
}
