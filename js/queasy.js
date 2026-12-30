import * as THREE from 'three';
import { obstacles, groundHeight } from './layout.js';
import { distanceToObstacle } from './colliders.js';
import { villageMaterial } from './lighting.js';
import { AT_EASE } from './villager.js';
import { rearDoor, waysOut } from './backSeat.js';
import { clamp, wrapAngle } from './util.js';

const TOO_MANY = 3;
const NEEDS_FRESH_AIR = 120;
const HURRIES = 2.3;
const WALKS = 1.35;
const INTO_HEADLIGHTS = { out: 1.7, ahead: 4.4 };
const ELBOW_ROOM = 0.6;
const HEAVES = [0.45, 1.65, 2.75];
const HEAVE_SECONDS = 0.8;
const WIPES = { from: 3.9, to: 4.9 };
const KICKS = [5.2, 5.7, 6.2];
const IS_OVER_AFTER = 6.9;
const LEANS_ON_KNEES_FOR = 16;
const TALKS_WITHIN = 9;
const COMES_WITHIN = 34;
const WAVES_WITHIN = 60;
const REFUSES_EVERY = 13;
const PATIENCE = 1.5;

const STOP_THE_CAR = ['Pea kinni. Palun. Kohe.', 'Stop the car. Please. Now.'];
const REFUSALS = [
  ['Kaks minutit. Maa käib alles ringi.', 'Two minutes. The ground is still going round.'],
  ['Ei. Enne peab kuu paigale jääma.', 'No. The moon has to stand still first.'],
  ['Mina ja see auto praegu ei räägi.', 'That car and I are not on speaking terms.'],
  ['Hingan. Ära sega.', 'I am breathing. Do not interrupt.'],
];
const READY = ['Nüüd võib. Aga otse. Ainult otse.', 'All right now. But straight ahead. Only straight ahead.'];
const BACK_ABOARD = ['Kui veel ringi teed, siis mina juhin.', 'One more circle and I am driving.'];
const OFFER_KOHUKE = ['Paku kohukest', 'Offer a kohuke'];
const NO_KOHUKE = ['Ära ütle seda sõna.', 'Do not say that word.'];

const ON_KNEES = { forward: 0.72, out: 0.10, bend: 0.42 };
const FOLDED = [{ forward: 0.55, out: 0.02, bend: 1.45, inward: 0.95 }, { forward: 0.48, out: 0.02, bend: 1.40, inward: 0.95 }];
const AT_MOUTH = { forward: 1.10, out: 0.10, bend: 2.15, inward: 0.55 };

const isFree = ({ x, z }) => obstacles.every((o) => distanceToObstacle(o, x, z) > ELBOW_ROOM);

function spill() {
  const geometry = new THREE.CircleGeometry(0.30, 28).rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    const wobble = 1 + 0.20 * Math.sin(Math.atan2(z, x) * 3 + 1) + 0.12 * Math.sin(Math.atan2(z, x) * 7);
    position.setXYZ(i, x * wobble, 0, z * wobble);
    colors.push(...(i % 5 === 2 ? [0.34, 0.13, 0.03] : [0.27, 0.21, 0.08]));
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, villageMaterial({ vertexColors: true, roughness: 0.6 }, { wrap: 0.3, ambient: 1.1 }));
}

// Three doughnuts are one too many for whoever sits in the back. Muri could go on all night.
// A host is whoever gives somebody a seat: isAboard, feelSick(), then patient, stand(x, z, heading), voice and regret, and feelBetter().
export class Queasy {
  constructor(scene, village) {
    this.village = village;
    this.spill = spill();
    this.spill.visible = false;
    scene.add(this.spill);
    this.body = { x: 0, z: 0, r: 0.35, kind: 'soft' };
    this.reset();
  }

  reset() {
    this.host = null;
    this.state = 'fine';
    this.clock = 0;
    this.refusals = 0;
    this.spill.visible = false;
    this.village.physics.grid.remove(this.body);
  }

  // Whoever is out in the cold sits in the car again after a break.
  save() {
    return null;
  }

  restore() {}

  get hosts() {
    const { stories, evenings } = this.village;
    return [stories.busStop.ride, stories.santa, stories.pastor, ...(evenings.party ? [evenings.party] : [])];
  }

  get keepsSeat() {
    return this.isOutside;
  }

  get isOutside() {
    return !['fine', 'holdingOn'].includes(this.state);
  }

  get isCarStill() {
    const { vx, vz } = this.village.physics;
    return Math.hypot(vx, vz) < 0.6;
  }

  get distance() {
    const { physics } = this.village;
    return Math.hypot(this.at.x - physics.x, this.at.z - physics.z);
  }

  get spectacle() {
    if (!this.isOutside) return [];
    const { distance } = this;
    return [{ x: this.at.x, z: this.at.z, distance, seen: distance < 20 && this.state === 'sick', isHushed: true }];
  }

  isWithin(reach, x, z) {
    return this.isOutside && Math.hypot(this.at.x - x, this.at.z - z) < reach;
  }

  become(state) {
    this.state = state;
    this.clock = 0;
  }

  update(dt) {
    this.clock += dt;
    if (this.host && this.isOutside && !this.host.isUnwell) this.reset();
    this[this.state](dt);
  }

  say([estonian, english], seconds = 4.6) {
    const { sound, game } = this.village;
    const { name, pitch } = this.host.voice;
    sound.mumble(4, pitch);
    game.say(name ? `${name}: „${estonian}“` : `„${estonian}“`, `“${english}”`, seconds);
  }

  fine() {
    if (this.village.doughnuts.count < TOO_MANY) return;
    this.host = this.hosts.find(({ isAboard }) => isAboard) ?? null;
    if (!this.host) return;
    this.hasAsked = false;
    this.become('holdingOn');
  }

  holdingOn() {
    const { game, physics, doughnuts } = this.village;
    if (!this.host.isAboard) {
      this.reset();
      return;
    }
    if (this.isCarStill) {
      this.getOut();
      return;
    }
    if (this.hasAsked || game.isTalking || doughnuts.count || physics.speed < 1) return;
    this.hasAsked = true;
    this.say(STOP_THE_CAR);
  }

  getOut() {
    const { physics, sound, chase } = this.village;
    const ways = waysOut(physics, INTO_HEADLIGHTS);
    const { door, goal } = ways.find((way) => isFree(way.goal)) ?? ways[0];
    this.host.feelSick();
    this.heading = Math.atan2(goal.x - door.x, goal.z - door.z);
    this.goal = goal;
    this.stand(door);
    sound.slam();
    chase.shake = 0.15;
    this.become('hurrying');
  }

  stand({ x, z }) {
    this.at = { x, z };
    this.host.stand(x, z, this.heading);
    const { grid } = this.village.physics;
    grid.remove(this.body);
    Object.assign(this.body, { x, z });
    grid.add(this.body);
  }

  // Returns the distance left.
  walkTo({ x, z }, pace, dt) {
    const left = Math.hypot(x - this.at.x, z - this.at.z);
    const step = Math.min(left, pace * dt);
    if (left > 0.01) {
      this.turnTo(Math.atan2(x - this.at.x, z - this.at.z), 8, dt);
      this.stand({ x: this.at.x + ((x - this.at.x) / left) * step, z: this.at.z + ((z - this.at.z) / left) * step });
    }
    if (this.host.patient.update(dt, pace)) this.village.tracks.stampPrint(this.at.x, this.at.z, this.heading, 0.26, 0.10);
    return left - step;
  }

  turnTo(heading, rate, dt) {
    this.heading += wrapAngle(heading - this.heading) * (1 - Math.exp(-rate * dt));
  }

  hurrying(dt) {
    this.host.patient.wanted = { ...AT_EASE, lean: 0.20, nod: 0.3, arms: [AT_MOUTH, { forward: 0.45, out: 0.05, bend: 1.25, inward: 0.8 }] };
    if (this.walkTo(this.goal, HURRIES, dt) > 0.05) return;
    const { x, z } = this.inFront;
    this.spill.position.set(x, groundHeight(x, z) + 0.015, z);
    this.spill.scale.setScalar(0.001);
    this.spill.visible = true;
    this.become('sick');
  }

  get inFront() {
    return { x: this.at.x + Math.sin(this.heading) * 0.62, z: this.at.z + Math.cos(this.heading) * 0.62 };
  }

  sick(dt) {
    const { clock } = this;
    const happens = (moment) => clock >= moment && clock - dt < moment;
    const heave = HEAVES.find((at) => clock > at && clock < at + HEAVE_SECONDS);
    const strain = heave === undefined ? 0 : Math.sin(((clock - heave) / HEAVE_SECONDS) * Math.PI);
    if (HEAVES.some(happens)) this.throwUp();
    if (KICKS.some(happens)) this.kickSnow();
    const isKicking = clock > KICKS[0];
    const spilled = isKicking ? 1 - (clock - KICKS[0]) / (KICKS.at(-1) + 0.4 - KICKS[0]) : (clock - HEAVES[0] - 0.2) / (HEAVES.at(-1) - HEAVES[0]);
    this.spill.scale.setScalar(clamp(spilled, 0.001, 1));
    const isWiping = clock > WIPES.from && clock < WIPES.to;
    const bent = clock < WIPES.from ? 0.58 + 0.16 * strain : isKicking ? 0.08 : 0.22;
    this.patient.wanted = { ...AT_EASE, lean: bent, nod: (clock < WIPES.from ? 0.70 : 0.20) + 0.25 * strain, arms: isWiping ? [AT_MOUTH, AT_EASE.arms[1]] : clock < WIPES.from ? [ON_KNEES, ON_KNEES] : AT_EASE.arms };
    this.host.stand(this.at.x, this.at.z, this.heading);
    this.patient.update(dt, isKicking && clock < KICKS.at(-1) + 0.2 ? 0.8 : 0);
    if (clock < IS_OVER_AFTER) return;

    this.spill.visible = false;
    this.isUpset = true;
    this.refusedAt = REFUSES_EVERY;
    this.stoodFor = 0;
    this.become('recovering');
  }

  get patient() {
    return this.host.patient;
  }

  throwUp() {
    const { sound, puffs } = this.village;
    sound.retch(this.host.voice.pitch);
    const { x, z } = this.inFront;
    const y = groundHeight(x, z);
    for (let i = 0; i < 7; i++) puffs.emit({ x: x + (Math.random() - 0.5) * 0.2, y: y + 0.15 + Math.random() * 0.5, z: z + (Math.random() - 0.5) * 0.2 }, { x: 0, y: 0.25, z: 0 }, { size: 0.12, growth: 0.28, life: 1.4 + Math.random(), alpha: 0.12, gravity: -0.25 });
  }

  // Good manners at any temperature.
  kickSnow() {
    const { sound, puffs } = this.village;
    sound.bareFoot(false);
    const { x, z } = this.inFront;
    const y = groundHeight(x, z);
    for (let i = 0; i < 9; i++) puffs.emit({ x: this.at.x, y: y + 0.08, z: this.at.z }, { x: Math.sin(this.heading) * 1.5 + (Math.random() - 0.5), y: 0.6 + Math.random() * 0.6, z: Math.cos(this.heading) * 1.5 + (Math.random() - 0.5) }, { size: 0.14, growth: 0.5, life: 0.7, alpha: 0.32, gravity: 3 });
  }

  recovering(dt) {
    const { game, surprises, physics } = this.village;
    if (this.isUpset && !game.isTalking) {
      this.isUpset = false;
      surprises.found.add('queasy');
      this.say(this.host.regret, 5.4);
    }
    const isBent = this.clock < LEANS_ON_KNEES_FOR;
    const awayFromCar = Math.atan2(this.at.x - physics.x, this.at.z - physics.z);
    if (!isBent) this.turnTo(awayFromCar, 1.6, dt);
    const dizzy = 1 - this.clock / NEEDS_FRESH_AIR;
    const sway = 0.09 * dizzy * Math.sin(this.clock * 1.1);
    const looksBack = Math.sin(this.clock * 0.23) > 0.93 ? 1.1 : 0;
    this.patient.wanted = isBent
      ? { ...AT_EASE, lean: 0.50 + 0.04 * Math.sin(this.clock * 2.2), nod: 0.45, tilt: sway, arms: [ON_KNEES, ON_KNEES] }
      : { ...AT_EASE, lean: 0.02 + sway * 0.5, nod: -0.05, tilt: sway, turn: looksBack, arms: FOLDED };
    this.host.stand(this.at.x, this.at.z, this.heading);
    this.patient.update(dt);

    this.stoodFor = this.isCarStill && this.distance < TALKS_WITHIN ? this.stoodFor + dt : 0;
    if (this.clock > NEEDS_FRESH_AIR) this.become('ready');
    else if (!isBent && this.stoodFor > PATIENCE && this.clock > this.refusedAt && !game.isTalking) this.refuse(REFUSALS[this.refusals++ % REFUSALS.length]);
  }

  refuse(line) {
    this.refusedAt = this.clock + REFUSES_EVERY;
    this.say(line);
  }

  get canAnswer() {
    return this.state === 'recovering' && !this.isUpset && this.distance < COMES_WITHIN && !this.village.game.isTalking;
  }

  hearHorn() {
    if (!this.canAnswer) return false;
    this.refuse(REFUSALS[this.refusals++ % REFUSALS.length]);
    return true;
  }

  get deed() {
    if (!this.canAnswer || !this.isCarStill || this.distance > TALKS_WITHIN || !this.village.purse.count('kohuke')) return null;
    return { says: OFFER_KOHUKE, does: () => {
      this.village.sound.gasp();
      this.refuse(NO_KOHUKE);
    } };
  }

  ready(dt) {
    const { physics, game } = this.village;
    const { distance } = this;
    this.turnTo(Math.atan2(physics.x - this.at.x, physics.z - this.at.z), 3, dt);
    const waves = distance < WAVES_WITHIN && distance > TALKS_WITHIN;
    const wave = { forward: 0.25, out: 2.1 + 0.2 * Math.sin(this.clock * 6), bend: 0.6 };
    this.patient.wanted = { ...AT_EASE, arms: [waves ? wave : AT_EASE.arms[0], AT_EASE.arms[1]] };
    this.host.stand(this.at.x, this.at.z, this.heading);
    this.patient.update(dt);
    if (distance > COMES_WITHIN || game.isTalking || !this.isCarStill) return;
    this.say(READY);
    this.become('returning');
  }

  returning(dt) {
    if (!this.isCarStill || this.distance > COMES_WITHIN) {
      this.become('ready');
      return;
    }
    this.patient.wanted = AT_EASE;
    if (this.walkTo(rearDoor(this.village.physics, this.at), WALKS, dt) > 0.2) return;
    const { sound, chase, passenger } = this.village;
    this.host.feelBetter();
    sound.slam();
    chase.shake = 0.15;
    passenger.perform('perk');
    this.say(BACK_ABOARD);
    this.reset();
  }
}
