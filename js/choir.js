import * as THREE from 'three';
import { houses, groundHeight } from './layout.js';
import { shared, CHOIR_GROUP } from './lighting.js';
import { AT_EASE } from './villager.js';
import { Carpool } from './carpool.js';
import { Figure } from './sculpt.js';
import { damp } from './util.js';

export const SINGERS = {
  kase: { cloth: [0.17, 0.045, 0.04], trim: [0.10, 0.03, 0.03], hat: 'kerchief', hatColor: [0.58, 0.54, 0.46], hatBand: [0.38, 0.07, 0.06], scarf: [[0.50, 0.42, 0.26], [0.18, 0.08, 0.06]], pitch: 1 },
  tamme: { cloth: [0.05, 0.06, 0.075], trim: [0.03, 0.035, 0.045], hat: 'ushanka', hatColor: [0.07, 0.05, 0.04], hatBand: [0.16, 0.11, 0.07], beard: [0.42, 0.40, 0.37], belly: 0.07, pitch: 0.5 },
  saare: { cloth: [0.06, 0.13, 0.085], trim: [0.04, 0.09, 0.06], hat: 'beanie', hatColor: [0.50, 0.44, 0.34], hatBand: [0.30, 0.10, 0.07], scarf: [[0.42, 0.10, 0.08], [0.50, 0.46, 0.38]], pitch: 1.007 },
  oja: { cloth: [0.30, 0.20, 0.07], trim: [0.18, 0.12, 0.05], hat: 'kerchief', hatColor: [0.44, 0.07, 0.06], hatBand: [0.55, 0.46, 0.36], pitch: 1.5 },
  korterid: { cloth: [0.13, 0.075, 0.17], trim: [0.08, 0.05, 0.11], hat: 'beanie', hatColor: [0.16, 0.24, 0.36], hatBand: [0.55, 0.52, 0.46], scarf: [[0.55, 0.52, 0.46], [0.16, 0.24, 0.36]], belly: 0.05, pitch: 0.994 },
  pihla: { cloth: [0.10, 0.15, 0.24], trim: [0.07, 0.10, 0.16], hat: 'kerchief', hatColor: [0.52, 0.36, 0.12], hatBand: [0.12, 0.20, 0.32], scarf: [[0.12, 0.20, 0.32], [0.55, 0.50, 0.40]], pitch: 0.75 },
  lepa: { cloth: [0.15, 0.11, 0.07], trim: [0.09, 0.065, 0.045], hat: 'ushanka', hatColor: [0.13, 0.08, 0.05], hatBand: [0.24, 0.17, 0.10], beard: [0.20, 0.12, 0.06], belly: 0.04, pitch: 0.503 },
};
const SONG_SECONDS = 4.6;
const BEAT = 0.54;
const SINGS_AFTER = 1.4;
const HUMS_EVERY = [26, 44];
const ENCORES = 4;
const STAGE_FROM_GATE = 6.2;
const ROW_RADIUS = 3.1;
const FACE_HEIGHT = 1.25;
const HOLDS_CANDLE = { forward: 0.45, out: 0.02, bend: 1.22 };
const CANDLE = { x: 0, y: -0.255, z: 0.045, height: 0.17 };
const WAX = [0.62, 0.57, 0.46];
const FLAME = new THREE.Color(9, 5, 1.7);
const FOOTLIGHT = { color: [7.2, 4.1, 1.6], radius: 9, height: 1.35, before: 1.5 };

const church = houses.find((house) => house.type === 'church');
const inward = new THREE.Vector3(church.x - church.gate.x, 0, church.z - church.gate.z).normalize();
const beforeChurch = (distance) => ({ x: church.gate.x + inward.x * distance, z: church.gate.z + inward.z * distance });
const stage = beforeChurch(STAGE_FROM_GATE);

// All the candles together, registered while the village is being built because lights are baked.
export function lightStage(lights) {
  const { x, z } = beforeChurch(STAGE_FROM_GATE - FOOTLIGHT.before);
  lights.add({ position: [x, groundHeight(x, z) + FOOTLIGHT.height, z], color: FOOTLIGHT.color, radius: FOOTLIGHT.radius, group: CHOIR_GROUP });
  shared.uGroupLevel.value[CHOIR_GROUP] = 0;
}

// Seven singers for the church. They warm up their voices on the way, and stand before it with candles in the end.
export class Choir extends Carpool {
  constructor(scene, village) {
    super(scene, village, SINGERS);
    this.flame = new THREE.MeshBasicMaterial({ color: FLAME });
    this.leave();
  }

  withThings(person) {
    const { x, y, z, height } = CANDLE;
    const wax = new Figure().add(new THREE.CylinderGeometry(0.013, 0.014, height, 10).rotateX(1.35).translate(x, y, z + height / 2), WAX).build(this.wool);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8).scale(1, 1, 2.3).rotateX(-0.22).translate(x, y - 0.026, z + height + 0.030), this.flame);
    flame.layers.set(1);
    person.candle = new THREE.Group().add(wax, flame);
    person.arms[0].elbow.add(person.candle);
    return person;
  }

  thingOf({ candle }) {
    return candle;
  }

  leave() {
    super.leave();
    shared.uGroupLevel.value[CHOIR_GROUP] = 0;
    this.singsAt = Infinity;
    this.singsUntil = 0;
    this.encores = 0;
  }

  dress(person, material, isStanding) {
    super.dress(person, material, isStanding);
    person.candle.visible = isStanding;
  }

  board(id) {
    super.board(id);
    this.singsAt = this.clock + SINGS_AFTER;
  }

  arrive() {
    this.aboard.forEach((id, i) => {
      const person = this.people[id];
      const angle = Math.atan2(inward.x, inward.z) + (i - (this.aboard.length - 1) / 2) * 0.22;
      const spot = { x: stage.x + Math.sin(angle) * ROW_RADIUS - inward.x * ROW_RADIUS, z: stage.z + Math.cos(angle) * ROW_RADIUS - inward.z * ROW_RADIUS };
      this.dress(person, this.wool, true);
      person.root.scale.setScalar(0.94 + 0.03 * (i % 3));
      person.placeAt(spot.x, groundHeight(spot.x, spot.z), spot.z, angle + Math.PI);
      this.scene.add(person.root);
      Object.assign(this.bodies[i], spot);
      this.car.grid.add(this.bodies[i]);
    });
    this.stage = new THREE.Vector3(stage.x, groundHeight(stage.x, stage.z) + FACE_HEIGHT, stage.z);
    this.car.roofLoadHeight = 0;
    this.singsAt = this.clock + SINGS_AFTER;
    this.encores = ENCORES;
  }

  sing() {
    this.sound.choir(this.aboard.map((id) => SINGERS[id].pitch));
    this.singsUntil = this.clock + SONG_SECONDS;
    const [soonest, latest] = HUMS_EVERY;
    if (!this.stage) this.singsAt = this.clock + soonest + Math.random() * (latest - soonest);
    else this.singsAt = --this.encores > 0 ? this.singsUntil + 0.3 : Infinity;
  }

  get attraction() {
    return this.stage && this.encores > 0 ? this.stage : null;
  }

  update(dt, isInterrupted) {
    this.clock += dt;
    if (this.stage) shared.uGroupLevel.value[CHOIR_GROUP] = damp(shared.uGroupLevel.value[CHOIR_GROUP], 0.93 + 0.07 * Math.sin(this.clock * 9) * Math.sin(this.clock * 5.3), 3, dt);
    if (this.clock > this.singsAt && (this.stage || !isInterrupted)) this.sing();
    const isSinging = this.clock < this.singsUntil;
    const swing = Math.sin((this.clock / BEAT) * Math.PI);
    this.aboard.forEach((id, i) => {
      const pose = this.stage ? this.standing(i) : this.rideOf(i);
      this.people[id].wanted = {
        ...pose,
        tilt: pose.tilt + (isSinging ? 0.14 * swing : 0),
        nod: isSinging ? -0.14 + 0.07 * Math.abs(swing) : pose.nod,
        turn: isSinging ? 0 : pose.turn,
      };
      this.people[id].update(dt);
    });
  }

  standing(i) {
    return { ...this.rideOf(i), sit: 0, knees: 0, tilt: 0, arms: [HOLDS_CANDLE, AT_EASE.arms[1]] };
  }
}
