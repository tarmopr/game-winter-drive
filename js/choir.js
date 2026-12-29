import * as THREE from 'three';
import { houses, groundHeight } from './layout.js';
import { villageMaterial, shared, CHOIR_GROUP } from './lighting.js';
import { Villager, AT_EASE } from './villager.js';
import { Figure, v3 } from './sculpt.js';
import { clamp, damp } from './util.js';

const SINGERS = {
  kase: { cloth: [0.17, 0.045, 0.04], trim: [0.10, 0.03, 0.03], hat: 'kerchief', hatColor: [0.58, 0.54, 0.46], scarf: [[0.50, 0.42, 0.26], [0.18, 0.08, 0.06]], pitch: 1 },
  tamme: { cloth: [0.05, 0.06, 0.075], trim: [0.03, 0.035, 0.045], hat: 'ushanka', hatColor: [0.07, 0.05, 0.04], hatBand: [0.16, 0.11, 0.07], beard: [0.42, 0.40, 0.37], belly: 0.07, pitch: 0.5 },
  saare: { cloth: [0.06, 0.13, 0.085], trim: [0.04, 0.09, 0.06], hat: 'beanie', hatColor: [0.50, 0.44, 0.34], hatBand: [0.30, 0.10, 0.07], scarf: [[0.42, 0.10, 0.08], [0.50, 0.46, 0.38]], pitch: 1.007 },
  oja: { cloth: [0.30, 0.20, 0.07], trim: [0.18, 0.12, 0.05], hat: 'kerchief', hatColor: [0.44, 0.07, 0.06], pitch: 1.5 },
  korterid: { cloth: [0.13, 0.075, 0.17], trim: [0.08, 0.05, 0.11], hat: 'beanie', hatColor: [0.16, 0.24, 0.36], hatBand: [0.55, 0.52, 0.46], scarf: [[0.55, 0.52, 0.46], [0.16, 0.24, 0.36]], belly: 0.05, pitch: 0.994 },
  pihla: { cloth: [0.10, 0.15, 0.24], trim: [0.07, 0.10, 0.16], hat: 'kerchief', hatColor: [0.52, 0.36, 0.12], scarf: [[0.12, 0.20, 0.32], [0.55, 0.50, 0.40]], pitch: 0.75 },
  lepa: { cloth: [0.15, 0.11, 0.07], trim: [0.09, 0.065, 0.045], hat: 'ushanka', hatColor: [0.13, 0.08, 0.05], hatBand: [0.24, 0.17, 0.10], beard: [0.20, 0.12, 0.06], belly: 0.04, pitch: 0.503 },
};
// The last pair looks back at whoever follows the car.
const SEATS = [
  { at: [0.335, -0.455, -0.63], size: 0.84, turn: 0 },
  { at: [-0.335, -0.455, -0.63], size: 0.84, turn: 0 },
  { at: [0, -0.425, -0.60], size: 0.80, turn: 0 },
  { at: [0.195, 0.985, -0.06], size: 0.66, turn: 0 },
  { at: [-0.195, 0.985, -0.06], size: 0.66, turn: 0 },
  { at: [0.195, 0.985, -0.40], size: 0.66, turn: Math.PI },
  { at: [-0.195, 0.985, -0.40], size: 0.66, turn: Math.PI },
];
const HANDS_IN_LAP = { forward: 0.35, out: 0.04, bend: 1.0 };
const ROOF_SEATS_FROM = 3;
const ROOM_ON_ROOF = 0.55;
const SONG_SECONDS = 4.6;
const BEAT = 0.54;
const SINGS_AFTER = 1.4;
const HUMS_EVERY = [26, 44];
const ENCORES = 4;
const STAGE_FROM_GATE = 6.2;
const ROW_RADIUS = 3.1;
const FACE_HEIGHT = 1.25;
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

// Neighbours who squeeze into the car one by one, and stand before the church in the end.
export class Choir {
  constructor(scene, car, physics, sound) {
    Object.assign(this, { scene, model: car, car: physics, sound });
    this.wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.3, ambient: 1.25 });
    this.flame = new THREE.MeshBasicMaterial({ color: FLAME });
    this.bodies = Object.keys(SINGERS).map(() => ({ x: 0, z: 0, r: 0.3, kind: 'soft' }));
    this.clock = 0;
    this.aboard = [];
    this.leave();
  }

  // Only an evening with singers pays for sculpting them.
  person(id) {
    this.people ??= {};
    return (this.people[id] ??= this.withCandle(new Villager(this.model.materials.figure, { ...SINGERS[id], length: 0.12 })));
  }

  withCandle(person) {
    const { x, y, z, height } = CANDLE;
    const wax = new Figure().add(new THREE.CylinderGeometry(0.013, 0.014, height, 10).rotateX(1.35).translate(x, y, z + height / 2), WAX).build(this.wool);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8).scale(1, 1, 2.3).rotateX(-0.22).translate(x, y - 0.026, z + height + 0.030), this.flame);
    flame.layers.set(1);
    person.candle = new THREE.Group().add(wax, flame);
    person.arms[0].elbow.add(person.candle);
    return person;
  }

  leave() {
    for (const id of this.aboard) this.people[id].root.removeFromParent();
    for (const body of this.bodies) this.car.grid.remove(body);
    this.aboard = [];
    this.stage = null;
    shared.uGroupLevel.value[CHOIR_GROUP] = 0;
    this.car.roofLoadHeight = 0;
    this.singsAt = Infinity;
    this.singsUntil = 0;
    this.encores = 0;
  }

  dress(person, material, isStanding) {
    person.root.traverse((part) => { if (part.isMesh && part.material !== this.flame) part.material = material; });
    for (const { hip } of person.legs) hip.visible = isStanding;
    person.candle.visible = isStanding;
  }

  board(id) {
    if (!SINGERS[id]) return;
    const person = this.person(id);
    const { at, size, turn } = SEATS[this.aboard.length];
    this.dress(person, this.model.materials.figure, false);
    person.root.position.set(...at);
    person.root.rotation.set(0, turn, 0);
    person.root.scale.setScalar(size);
    const isOnRoof = this.aboard.length >= ROOF_SEATS_FROM;
    (isOnRoof ? this.model.rack : this.model.body).add(person.root);
    this.aboard.push(id);
    if (this.aboard.length > ROOF_SEATS_FROM) this.car.roofLoadHeight = ROOM_ON_ROOF;
    this.singsAt = this.clock + SINGS_AFTER;
  }

  performAtChurch() {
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
    const sideways = clamp(-(this.car.yawRate ?? 0) * 0.12, -0.25, 0.25);
    this.aboard.forEach((id, i) => {
      const glance = 0.35 * Math.sin(this.clock * 0.41 + i * 2.1);
      const holdsCandle = this.stage ? { forward: 0.45, out: 0.02, bend: 1.22 } : HANDS_IN_LAP;
      this.people[id].wanted = {
        ...AT_EASE,
        tilt: (this.stage ? 0 : sideways * (SEATS[i].turn ? -1 : 1)) + (isSinging ? 0.14 * swing : 0),
        nod: isSinging ? -0.14 + 0.07 * Math.abs(swing) : 0.04,
        turn: isSinging ? 0 : glance,
        arms: [holdsCandle, this.stage ? AT_EASE.arms[1] : HANDS_IN_LAP],
      };
      this.people[id].update(dt);
    });
  }
}
