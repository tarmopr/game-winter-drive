import * as THREE from 'three';
import { broom } from './broom.js';
import { Hen } from './cargo.js';
import { EILNE, EILNE_HANDLE } from './carEilne.js';
import { HOSTS } from './hosts.js';
import { LanternLight } from './lanternLight.js';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { bigShawl, shawlEnd } from './shawl.js';
import { drifted } from './wheelDrifts.js';
import { v3 } from './sculpt.js';
import { stormLantern } from './stormLantern.js';
import { clamp, damp, wrapAngle } from './util.js';
import { VehicleModel } from './vehicleModel.js';
import { AT_EASE, Villager } from './villager.js';

const [HEARD, GRIP, TIP, ALONG] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const UP = new THREE.Vector3(0, 1, 0);
const DRAWN_WITHIN = 110;
const GETS_READY_WITHIN = 30;
const HEARD_WITHIN = 26;
const NECK_TURNS = 1.2;
const LANTERN = { at: v3(-2.35, 0.02, 2.15), size: 1.1 };
const CASTS = { centre: v3(0, 0.55, 0), half: v3(0.95, 0.55, 1.95) };
const HEAPS = { x: 0.86, wide: 0.34, long: 0.52, high: 0.15 };
const HEN = { x: -0.36, y: 0.27, z: 0.02, heading: -1.0, size: 1.25, flapsFor: 1.6 };
const SHAWL = [[0.135, 0.150, 0.175], [0.36, 0.055, 0.050]];
const OUTDOORS = {
  cloth: [0.085, 0.075, 0.070], length: 0.40, mitten: [0.42, 0.40, 0.36],
  looks: { skin: [0.56, 0.34, 0.255], hair: [0.52, 0.51, 0.49], cut: 'bald', brow: [0.42, 0.40, 0.37], browWeight: 0.65, browLift: 0.005, iris: [0.09, 0.17, 0.26], lips: [0.46, 0.14, 0.12], width: 0.98, jaw: 0.88, nose: 1.0, cheeks: 1.15, smile: 0.9, blush: 0.5, coldNose: 0.35 },
};
const WHITE_HEN = { feathers: [0.62, 0.58, 0.50], hackles: [0.66, 0.60, 0.48], tail: [0.40, 0.36, 0.30] };

const FACES_CAR = Math.PI / 2;
const PLACES = {
  sweeping: { x: -1.60, z: 1.52, heading: FACES_CAR },
  pulling: { x: -1.40, z: EILNE_HANDLE.z, heading: FACES_CAR },
  aside: { x: -2.05, z: -0.95, heading: FACES_CAR - 0.75 },
};
const [WALKS, JUMPS] = [0.8, 2.4];
// From the tip on the bonnet to where the hands hold the stick.
const BROOM = { tip: v3(-0.62, 0.86, 1.14), hands: v3(-1.14, 1.10, 1.62), stroke: 0.22, every: 2.5, tipBelow: 1.04, grips: [0.92, 0.62] };
const HANDLE = { at: v3(-0.880, EILNE_HANDLE.y, EILNE_HANDLE.z), apart: 0.045 };
const TUG = { seconds: 1.2, stoops: 0.34, leansBack: 0.30, rocks: 0.035, gives: 0.022 };
const FLIES_UP = { to: 1.85, settles: 6.4, swings: 7.6, for: 1.4 };
const AT_REST = { arms: [{ forward: 0.62, out: -0.02, bend: 0.95 }, { forward: 0.45, out: 0.02, bend: 1.65, inward: 0.7 }] };
const RAISES_ARMS_FOR = 1.6;
// Upright beside her, seen from her, while she has something to say. It stays there when she goes.
const LEANS_ON = v3(0.34, 0.95, 0.28);
const HOLDS_BROOM_AT = v3(0.34, 1.10, 0.28);
const TURNS_TO_LISTENER = 0.62;
const CABIN_LIGHT = 2.2;
const SLIDES = { count: 16, along: [-0.6, 0.5] };

// The car that somebody has left in a yard, and the woman who has kept it clear of snow since. All places are those of the car.
export class WaitingCar {
  constructor(scene, village) {
    this.village = village;
    this.root = new THREE.Group();
    this.root.visible = false;
    this.machine = new VehicleModel(village.environment, EILNE);
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.35, ambient: 1.4 });
    this.person = this.dressed(wool);
    this.broom = broom().build(wool);
    this.lantern = stormLantern(villageMaterial({ color: 0x3a3f42, roughness: 0.5, metalness: 0.6 }, { snowCover: 0 }));
    this.lantern.scale.setScalar(LANTERN.size);
    this.lantern.position.copy(LANTERN.at);
    const heaps = [-1, 1].flatMap((side) => EILNE.dynamics.stance.axles.map((z) => ({ ...HEAPS, x: side * HEAPS.x, z: z - 0.05 })));
    this.root.add(this.machine.root, drifted(heaps, village.materials), this.person.root, this.broom, this.lantern);
    this.hen = new Hen(this.machine.coachRoot, { breed: WHITE_HEN, plumage: this.machine.materials.figure });
    this.hen.root.scale.setScalar(HEN.size);
    for (const { pivot } of this.hen.legs) pivot.visible = false;
    this.light = new LanternLight(village, this.root, { at: LANTERN.at, size: LANTERN.size, casts: CASTS });
    this.planted = new THREE.Vector3();
    this.bodies = [{ at: v3(0, 0, 0), box: true, hx: 0.98, hz: 2.02, kind: 'house' }, { at: v3(-1.75, 0, 0.3), box: true, hx: 0.45, hz: 1.75, kind: 'soft' }];
    this.clock = 0;
    scene.add(this.root);
  }

  dressed(wool) {
    const { outfit: { hat, hatColor, hatBand, hair, trim }, scale } = HOSTS.vana;
    const person = new Villager(wool, { hat, hatColor, hatBand, hair, trim, ...OUTDOORS });
    person.root.scale.set(...scale);
    person.body.add(bigShawl(SHAWL).build(wool));
    for (const { side, shoulder } of person.arms) shoulder.add(shawlEnd(side, SHAWL).build(wool));
    return person;
  }

  stand({ x, z, yaw }) {
    this.root.position.set(x, groundHeight(x, z), z);
    this.root.rotation.y = yaw;
    this.root.updateMatrixWorld(true);
    for (const body of this.bodies) {
      const at = this.root.localToWorld(body.at.clone());
      Object.assign(body, { x: at.x, z: at.z, yaw });
      this.village.physics.grid.add(body);
    }
    this.machine.openDoor(0);
    this.hen.root.visible = false;
    Object.assign(this, { does: 'sweeping', tuggedAt: -Infinity, openedAt: null, cabinLight: 0, isKeeperIn: false });
    Object.assign(this.person.root.position, { x: PLACES.sweeping.x, y: 0, z: PLACES.sweeping.z });
    this.heading = PLACES.sweeping.heading;
    this.plantBroom();
  }

  leave() {
    for (const body of this.bodies) this.village.physics.grid.remove(body);
    this.root.visible = false;
    this.light.goOut();
  }

  get berth() {
    const { position: { x, z }, rotation: { y: yaw } } = this.root;
    return { x, z, yaw };
  }

  get isAtDoor() {
    const { x, z } = PLACES.pulling;
    const { position } = this.person.root;
    return this.does === 'pulling' && Math.hypot(position.x - x, position.z - z) < 0.1;
  }

  comeToDoor() {
    this.plantBroom();
    this.does = 'pulling';
  }

  plantBroom() {
    this.planted.copy(LEANS_ON).applyAxisAngle(UP, this.heading).add(this.person.root.position);
  }

  tug() {
    this.tuggedAt = this.clock;
  }

  // What the frost has held since 1987 lets go at once.
  flyOpen() {
    Object.assign(this, { openedAt: this.clock, does: 'aside' });
    this.hen.root.visible = true;
    this.shedSnow();
  }

  shedSnow() {
    const { puffs } = this.village;
    for (let i = 0; i < SLIDES.count; i++) {
      const side = i % 2 ? 1 : -1;
      const from = this.root.localToWorld(v3(side * (0.35 + 0.4 * Math.random()), 1.15, SLIDES.along[0] + (SLIDES.along[1] - SLIDES.along[0]) * Math.random()));
      const away = v3(side * (0.6 + 1.3 * Math.random()), 0.9 + 0.9 * Math.random(), 0.5 * (Math.random() - 0.5)).applyQuaternion(this.root.quaternion);
      puffs.emit(from, away, { size: 0.12 + 0.12 * Math.random(), growth: 0.6, life: 1.0 + 0.4 * Math.random(), alpha: 0.42, gravity: 3.4 });
    }
  }

  // listener: whom she looks at while she talks.
  live(dt, { distance, listener }) {
    this.root.visible = distance < DRAWN_WITHIN;
    this.clock += dt;
    if (!this.root.visible) {
      this.light.goOut();
      return;
    }
    if (this.openedAt === null && distance < GETS_READY_WITHIN) this.machine.prepareDoor();
    this.person.root.visible = !this.isKeeperIn;
    if (!this.isKeeperIn) this.keep(dt, listener);
    this.placeBroom();
    if (distance < HEARD_WITHIN) this.soundOfBroom(1 - distance / HEARD_WITHIN);
    if (this.openedAt === null) this.rock();
    else this.swingDoors(dt);
    this.machine.lightUp({ lamps: 0, brakes: 0 });
    this.machine.follow();
    this.light.burn(this.clock, distance);
  }

  get tugging() {
    const gone = (this.clock - this.tuggedAt) / TUG.seconds;
    return gone < 1 ? Math.sin(Math.PI * gone) : 0;
  }

  get isSweeping() {
    return this.does === 'sweeping' && !this.isWalking && !this.isListening && !this.isKeeperIn;
  }

  soundOfBroom(nearness) {
    const isOnMetal = this.isSweeping && Math.abs(Math.sin(this.clock * BROOM.every)) > 0.98;
    if (isOnMetal && !this.wasOnMetal) this.village.sound.broomSweeps(nearness);
    this.wasOnMetal = isOnMetal;
  }

  rock() {
    const { tugging } = this;
    this.machine.body.rotation.z = tugging * TUG.rocks * (1 + 0.5 * Math.sin(this.clock * 31));
    this.machine.openDoor(tugging * TUG.gives);
  }

  swingDoors(dt) {
    const since = this.clock - this.openedAt;
    this.machine.body.rotation.z = 0;
    this.cabinLight = damp(this.cabinLight, CABIN_LIGHT, 5, dt);
    if (since < FLIES_UP.for) this.machine.openDoor(Math.max(0.02, FLIES_UP.to * (1 - Math.exp(-FLIES_UP.settles * since) * Math.cos(FLIES_UP.swings * since))));
    this.machine.lightCabin(this.cabinLight);
    const flapping = clamp(1 - since / HEN.flapsFor, 0, 1);
    this.hen.pose({ x: HEN.x, y: HEN.y + 0.05 * flapping, z: HEN.z, heading: HEN.heading + 0.25 * Math.sin(this.clock * 0.7), stride: this.clock * 11, pace: 0, flapping, pecking: 0 });
  }

  keep(dt, listener) {
    const { person } = this;
    this.isListening = Boolean(listener);
    const { x, z } = person.root.position;
    const heard = listener && this.root.worldToLocal(HEARD.copy(listener));
    const away = heard ? wrapAngle(Math.atan2(heard.x - x, heard.z - z) - PLACES[this.does].heading) : 0;
    this.walk(dt, this.does === 'pulling' ? 0 : away * TURNS_TO_LISTENER);
    const turn = heard ? clamp(wrapAngle(PLACES[this.does].heading + away - this.heading), -NECK_TURNS, NECK_TURNS) : 0;
    person.wanted = { ...AT_EASE, turn, ...this.pose() };
  }

  // A few steps from one place to the next, and backwards if something flies up in front of her.
  walk(dt, turnsBy) {
    const { person: { root }, person } = this;
    const goal = PLACES[this.does];
    const [dx, dz] = [goal.x - root.position.x, goal.z - root.position.z];
    const left = Math.hypot(dx, dz);
    this.isWalking = left > 0.02;
    const isJumping = this.does === 'aside';
    const step = Math.min(left, (isJumping ? JUMPS : WALKS) * dt);
    if (this.isWalking) {
      root.position.x += (dx / left) * step;
      root.position.z += (dz / left) * step;
    }
    const looksAlong = this.isWalking && !isJumping && left > 0.25;
    this.heading += wrapAngle((looksAlong ? Math.atan2(dx, dz) : goal.heading + turnsBy) - this.heading) * (1 - Math.exp(-7 * dt));
    root.rotation.y = this.heading;
    person.update(dt, this.isWalking ? (isJumping ? -JUMPS : WALKS) : 0);
  }

  pose() {
    if (this.isWalking && this.does !== 'aside') return {};
    if (this.does === 'aside') return this.clock - this.openedAt < RAISES_ARMS_FOR ? { lean: -0.14, arms: [{ forward: 1.9, out: 0.55, bend: 0.75 }, { forward: 1.7, out: 0.65, bend: 0.85 }] } : AT_REST;
    if (this.does === 'pulling') return this.poseAtHandle();
    return this.isListening ? this.poseBesideBroom() : this.poseWithBroom();
  }

  poseBesideBroom() {
    const { position } = this.person.root;
    const hold = this.person.reachFor(0, this.root.localToWorld(GRIP.copy(HOLDS_BROOM_AT).applyAxisAngle(UP, this.heading).add(position)), 0.2);
    return { arms: [hold, AT_REST.arms[1]] };
  }

  poseAtHandle() {
    const { tugging, person } = this;
    const arms = [-1, 1].map((along, i) => person.reachFor(i, this.root.localToWorld(GRIP.copy(HANDLE.at).setZ(HANDLE.at.z + along * HANDLE.apart)), 0.1));
    return { lean: TUG.stoops - (TUG.stoops + TUG.leansBack) * tugging, nod: -0.1, arms };
  }

  poseWithBroom() {
    const { person, clock } = this;
    this.pointBroom();
    const arms = BROOM.grips.map((far, i) => person.reachFor(i, this.root.localToWorld(GRIP.copy(TIP).addScaledVector(ALONG, far)), 0.15));
    return { lean: 0.20 + 0.03 * Math.sin(clock * BROOM.every), nod: 0.28, arms };
  }

  // Leaves TIP where the twigs are and ALONG as the way from there up the stick.
  pointBroom() {
    const stroke = this.isSweeping ? Math.sin(this.clock * BROOM.every) : 0;
    TIP.copy(BROOM.tip);
    TIP.x += stroke * BROOM.stroke;
    TIP.y += this.isSweeping ? 0.05 * Math.max(0, Math.cos(this.clock * BROOM.every)) : 0;
    ALONG.copy(BROOM.hands).sub(TIP).normalize();
  }

  placeBroom() {
    const { broom: held } = this;
    if (this.isListening && this.does === 'sweeping') this.plantBroom();
    if (this.isListening || this.does !== 'sweeping' || this.isKeeperIn) {
      held.position.copy(this.planted);
      held.rotation.set(0.04, 0, 0.03);
      return;
    }
    this.pointBroom();
    held.position.copy(TIP).addScaledVector(ALONG, BROOM.tipBelow);
    held.quaternion.setFromUnitVectors(UP, ALONG);
  }
}
