import * as THREE from 'three';
import { roads, houses, obstacles, groundHeight, driveHeight } from './layout.js';
import { shared, villageMaterial } from './lighting.js';
import { distanceToObstacle } from './colliders.js';
import { busStop } from './props.js';
import { VanModel, VAN_BOX, HATCH_LAMP, KEEPER_AT } from './vanModel.js';
import { Villager, AT_EASE } from './villager.js';
import { isTakenByOthers } from './roadsides.js';
import { clamp, damp, lerp, smoothstep, wrapAngle } from './util.js';

const APPEARS_AFTER = 1;
const VISITS = 2;
const DELIVERIES_BETWEEN = 3;
const PLACED_BEYOND = 95;
const LEAVES_SIGHT_AT = 95;
const HEARS_WITHIN = 13;
const HORN_HEARD_WITHIN = 24;
const LEFT_BEHIND = 22;
const PARKED_OFF_CENTRE = 2.85;
const LANE_OFF_CENTRE = 1.25;
const STRAIGHT_FOR = 8;
const MERGES_OVER = 12;
const CRUISES = 11;
const PULLS_AWAY = 1.9;
const BRAKES = 6;
const KEEPS_CLEAR = 4.2;
const FAR_FROM_BUS_STOP = 34;
const HOOK_POINTS = [-2.2, -1.1, 0, 1.1, 2.2];
const HATCH_COLOR = new THREE.Color(10, 6.4, 3.0);
const HEADLAMP_COLOR = new THREE.Color(5.2, 4.4, 3.2);
const HEADLAMP_AT = new THREE.Vector3(0, 0.95, 3.5);
const CUSTOMER_AT = new THREE.Vector3(1.66, 0, 0.12);
const CUSTOMER_WALKS = 1.05;

const HELLO = [
  ['Tere-tere! Kohukest ei ole. Muud ka eriti mitte.', 'Hello, hello! No kohuke. Not much of anything else either.'],
  ['Jälle sina! Ja mina jõudsin jälle enne.', 'You again! And I got here first again.'],
];
const ORDERS = [
  ['Üks kohuke, palun.', 'One kohuke, please. (a sweet curd bar)'],
  ['Kas leib on värske?', 'Is the bread fresh?'],
  ['Vorsti Murile.', 'Sausage for Muri.'],
];
const ANSWERS = [
  [
    ['Otsas. Leida ostis viimase. Kõik kakskümmend.', 'Sold out. Leida bought the last one. All twenty of them.'],
    ['Eilne. Tänast saab homme.', "It is yesterday's. You can have today's tomorrow."],
    ['Murile tasuta. Tema ei küsi kohukest.', 'Free for Muri, who never asks for a kohuke.'],
  ],
  [
    ['Üks on. Hoidsin sulle. Ära Leidale ütle!', 'There is one. I kept it for you. Not a word to Leida!'],
    ['Seesama leib. Nüüd üleeilne.', "The very same bread. Now it is from the day before yesterday."],
    ['Muri on nüüd püsiklient.', 'Muri is a regular now.'],
  ],
];
const KOHUKE_COSTS = 60;
const ON_THE_TAB = ['Üks on. Maksad siis, kui oled rikas.', 'There is one. Pay me when you are rich.'];
const KOHUKE = 0;
const SAUSAGE = 2;
const DEPARTURE = ['Nii, järgmine peatus! Kes ees, see mees!', 'Right, next stop! First come, first served!'];
const HONKED = [
  ['Kohe-kohe! Üks klient veel.', 'Just a moment! One more customer.'],
  ['Kolm … neli … nüüd pean otsast peale hakkama.', 'Three … four … now I have to count it all again.'],
  ['Hea küll, hea küll! Närviline küla!', 'All right, all right! What a nervous village!'],
];
const COUNTING = 1;
const BLOCKED = ['Sa seisad mul ees. Tuttav tunne, eks?', 'You are in my way. Now you know how that feels.'];

const [mainRoad] = roads;
const count = mainRoad.samples.length;
const keeperSays = ([estonian, english]) => [`Poe-Vello: „${estonian}“`, `“${english}”`];
const customerSays = ([estonian, english]) => [`Proua Salme: „${estonian}“`, `“${english}”`];

function onMainRoad(along) {
  const from = Math.floor(along);
  const a = mainRoad.samples[((from % count) + count) % count];
  const b = mainRoad.samples[(((from + 1) % count) + count) % count];
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const part = along - from;
  return { x: lerp(a.x, b.x, part), z: lerp(a.z, b.z, part), tx: (b.x - a.x) / length, tz: (b.z - a.z) / length, length };
}

function poseAt(along, direction, offCentre) {
  const { x, z, tx, tz, length } = onMainRoad(along);
  return { x: x - tz * direction * offCentre, z: z + tx * direction * offCentre, yaw: Math.atan2(tx * direction, tz * direction), length };
}

// The nearest free stretch of road edge to a gate, on the gate's own side.
function parkingFor(house) {
  const { gate, yard } = house;
  const index = mainRoad.samples.reduce((best, { x, z }, i) => (Math.hypot(x - gate.x, z - gate.z) < Math.hypot(mainRoad.samples[best].x - gate.x, mainRoad.samples[best].z - gate.z) ? i : best), 0);
  const { tx, tz } = onMainRoad(index);
  const direction = (yard.x - gate.x) * -tz + (yard.z - gate.z) * tx > 0 ? 1 : -1;
  const isFree = (along) => {
    const { x, z, yaw } = poseAt(along, direction, PARKED_OFF_CENTRE);
    return HOOK_POINTS.every((at) => obstacles.every((o) => distanceToObstacle(o, x + Math.sin(yaw) * at, z + Math.cos(yaw) * at) > 1.12));
  };
  const along = [0, 2, -2, 4, -4, 6, -6, 8, -8].map((step) => index + step).find(isFree);
  return along === undefined ? null : { house, along, direction };
}

// Poe-Vello's shop on wheels, always parked at the gate where the next parcel is going.
export class ShopVan {
  constructor(scene, application) {
    const { physics, game, sound, surprises, passenger, puffs, choice, post, environment, purse, treats } = application;
    Object.assign(this, { car: physics, game, sound, surprises, passenger, puffs, choice, purse, treats, village: application });
    this.model = new VanModel(environment);
    const indoorWool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.35, ambient: 1.6, isVan: true });
    this.keeper = new Villager(indoorWool, { cloth: [0.075, 0.13, 0.25], trim: [0.05, 0.09, 0.18], hat: 'beanie', hatColor: [0.26, 0.05, 0.035], hatBand: [0.55, 0.50, 0.40], beard: [0.16, 0.085, 0.040], mitten: [0.52, 0.29, 0.20], belly: 0.07, length: 0.05, isSeated: true });
    this.keeper.root.position.copy(KEEPER_AT);
    this.keeper.root.rotation.y = Math.PI / 2;
    this.model.body.add(this.keeper.root);
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.3, ambient: 1.2 });
    this.customer = new Villager(wool, { cloth: [0.16, 0.075, 0.13], trim: [0.10, 0.045, 0.08], scarf: [[0.42, 0.30, 0.10], [0.20, 0.10, 0.05]], hat: 'beanie', hatColor: [0.36, 0.33, 0.29], hatBand: [0.20, 0.10, 0.15], belly: 0.04, length: 0.52 });
    this.customer.root.scale.setScalar(0.91);
    scene.add(this.model.root, this.customer.root);
    this.glow = { position: new THREE.Vector3(0, -99, 0), color: new THREE.Color(0, 0, 0) };
    post.lamps.push(this.glow);
    this.body = { box: true, x: 0, z: 0, yaw: 0, hx: 0.99, hz: 2.52, kind: 'house' };
    this.customerBody = { x: 0, z: 0, r: 0.3, kind: 'soft' };
    this.parkings = houses.filter(({ gate, person }) => person && gate.road === mainRoad && Math.hypot(gate.x - busStop.queue.x, gate.z - busStop.queue.z) > FAR_FROM_BUS_STOP).map(parkingFor).filter(Boolean);
    this.clock = 0;
    this.reset();
  }

  reset() {
    this.visits = 0;
    this.nextAfter = APPEARS_AFTER;
    this.goAway();
  }

  save() {
    return { visits: this.visits, nextAfter: this.nextAfter };
  }

  restore({ visits, nextAfter }) {
    this.visits = visits;
    this.nextAfter = nextAfter;
  }

  goAway() {
    if (this.isServing) this.choice.close();
    this.state = 'away';
    this.isServing = false;
    this.distance = Infinity;
    this.model.root.visible = false;
    this.customer.root.visible = false;
    this.car.grid.remove(this.body);
    this.car.grid.remove(this.customerBody);
    this.glow.color.setScalar(0);
    shared.uVanHalf.value.setScalar(0);
    shared.uVanLampColor.value.setScalar(0);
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

  get attraction() {
    if (this.state !== 'parked' || this.distance > HEARS_WITHIN) return null;
    return this.model.root.localToWorld(new THREE.Vector3(1, this.choice.isOpen ? 1.05 : 1.5, KEEPER_AT.z));
  }

  get spectacle() {
    if (!this.isHere) return [];
    const { x, z } = this.body;
    return [{ x, z, distance: this.distance, seen: this.distance < 34, isHushed: this.isServing }];
  }

  update(dt) {
    this.clock += dt;
    if (this.isHere) {
      const { x, z } = this.model.root.localToWorld(new THREE.Vector3(1.4, 0, KEEPER_AT.z));
      this.distance = Math.hypot(x - this.car.x, z - this.car.z);
    }
    this[this.state](dt);
    if (!this.isHere) return;
    this.light(dt);
    this.moveCustomer(dt);
  }

  away() {
    const { game, village } = this;
    if (game.state !== 'driving' || this.visits >= VISITS || game.delivered.size < this.nextAfter || game.misdirection) return;
    const { target } = game;
    if (!target || target.distance < PLACED_BEYOND) return;
    const parking = this.parkings.find(({ house }) => house === target.marker.house);
    if (!parking || village.stories.moose.isHere || isTakenByOthers(village, this, target.marker.x, target.marker.z)) return;
    this.park(parking);
  }

  park({ house, along, direction }) {
    Object.assign(this, { state: 'parked', house, along, direction, offCentre: PARKED_OFF_CENTRE, speed: 0, travelled: 0, openness: 1, headlamps: 0, honks: 0, hasServed: false, isServing: false, leavesAt: Infinity, hasGrumbled: false });
    this.visit = this.visits++;
    this.nextAfter = this.game.delivered.size + DELIVERIES_BETWEEN;
    this.model.root.visible = true;
    shared.uVanHalf.value.copy(VAN_BOX.half);
    this.place(0);
    const at = this.model.root.localToWorld(CUSTOMER_AT.clone());
    this.customer.placeAt(at.x, groundHeight(at.x, at.z), at.z, this.body.yaw - Math.PI / 2);
    this.customer.root.visible = true;
    this.path = null;
    Object.assign(this.customerBody, { x: at.x, z: at.z });
    this.car.grid.remove(this.customerBody);
    this.car.grid.add(this.customerBody);
  }

  place(turn) {
    const { x, z, yaw } = poseAt(this.along, this.direction, this.offCentre);
    const heading = yaw + turn;
    const heightAt = (ahead) => driveHeight(x + Math.sin(heading) * ahead, z + Math.cos(heading) * ahead);
    const [front, back] = [heightAt(1.55), heightAt(-1.45)];
    const { root } = this.model;
    root.position.set(x, (front + back) / 2, z);
    root.rotation.set(-Math.atan2(front - back, 3), heading, 0, 'YXZ');
    root.updateMatrixWorld(true);
    Object.assign(this.body, { x, z, yaw: heading });
    this.car.grid.remove(this.body);
    this.car.grid.add(this.body);
    shared.uVanInverse.value.copy(root.matrixWorld).multiply(new THREE.Matrix4().setPosition(VAN_BOX.centre)).invert();
  }

  parked(dt) {
    const isRunning = Math.random() < dt * 5;
    if (isRunning && this.distance < 60) this.puffExhaust();
    this.model.body.position.y = 0.002 * Math.sin(this.clock * 52);
    this.keeper.wanted = this.keeperPose();
    this.keeper.update(dt);
    const { game } = this;
    if (this.hasServed) {
      if (this.clock > this.leavesAt && !game.isTalking) this.leave();
      return;
    }
    if (this.isServing) {
      if (this.distance > LEFT_BEHIND) this.stopServing();
      else if (this.clock > this.asksAt && !this.choice.isOpen) this.takeOrder();
      return;
    }
    const hasParcelFirst = game.target?.marker.house === this.house;
    if (this.distance < HEARS_WITHIN && this.isCarStill && !hasParcelFirst && !game.isTalking && !this.choice.isOpen) this.serve();
    else if (this.distance > LEAVES_SIGHT_AT && game.delivered.has(this.house.id)) this.goAway();
  }

  keeperPose() {
    const { x, z } = this.body;
    const toCar = Math.atan2(this.car.x - x, this.car.z - z) - (this.body.yaw + Math.PI / 2);
    const look = this.distance < 30 ? clamp(wrapAngle(toCar), -0.9, 0.9) : 0.2 * Math.sin(this.clock * 0.6);
    const onCounter = { forward: 0.62, out: 0.16, bend: 0.75 };
    const wave = Math.sin(this.clock * 8);
    const isWaving = this.distance < 26 && this.distance > HEARS_WITHIN && !this.hasServed;
    const shrug = this.shrugsUntil > this.clock ? { forward: 0.55, out: 0.75, bend: 1.5 } : onCounter;
    return { ...AT_EASE, lean: 0.08, turn: look, nod: 0.05, tilt: this.shrugsUntil > this.clock ? 0.14 : 0, arms: [isWaving ? { forward: 1.5, out: 0.5 + 0.25 * wave, bend: 0.8 } : shrug, shrug] };
  }

  serve() {
    this.isServing = true;
    this.asksAt = this.clock + 3.4;
    this.surprises.found.add('shop van');
    this.passenger.perform('perk');
    this.sayAsKeeper(HELLO[this.visit], 3.4);
  }

  sayAsKeeper(lines, seconds) {
    this.sound.mumble(6, 112);
    this.game.say(...keeperSays(lines), seconds);
  }

  takeOrder() {
    this.choice.ask(ORDERS, (index) => {
      const isLastKohuke = index === KOHUKE && this.visit === VISITS - 1;
      const isOnTheTab = isLastKohuke && !this.purse.pay(KOHUKE_COSTS);
      this.sayAsKeeper(isOnTheTab ? ON_THE_TAB : ANSWERS[this.visit][index], 4.4);
      if (isLastKohuke) {
        this.surprises.found.add('last kohuke');
        this.treats.receive();
      }
      if (index === SAUSAGE || isLastKohuke) this.passenger.perform('joy');
      else this.shrugsUntil = this.clock + 2.6;
      this.finishServing(4.8);
    });
  }

  finishServing(seconds) {
    this.isServing = false;
    this.hasServed = true;
    this.leavesAt = this.clock + seconds;
  }

  stopServing() {
    this.choice.close();
    this.finishServing(1);
  }

  hearHorn() {
    if (this.state !== 'parked' || this.hasServed || this.distance > HORN_HEARD_WITHIN) return false;
    if (this.game.isTalking && this.isServing) return false;
    const lines = HONKED[this.honks];
    if (this.honks === COUNTING) {
      this.sound.mumble(6, 215);
      this.game.say(...customerSays(lines), 4);
    } else this.sayAsKeeper(lines, 3.6);
    this.honks++;
    if (this.honks < HONKED.length) return true;
    this.surprises.found.add('shop van');
    this.choice.close();
    this.finishServing(3.6);
    return true;
  }

  leave() {
    this.state = 'leaving';
    this.sayAsKeeper(DEPARTURE, 4);
    this.sound.thump(1.6);
    this.sound.creak(0.2);
    this.startsAt = this.clock + 1.7;
    this.sendCustomerHome();
  }

  leaving(dt) {
    this.openness = damp(this.openness, 0, 3.2, dt);
    if (this.clock < this.startsAt) return;
    this.keeper.root.visible = this.openness > 0.3;
    this.headlamps = damp(this.headlamps, 1, 5, dt);
    const isBlocked = this.isCarAhead();
    if (isBlocked) this.grumble();
    const wanted = isBlocked ? 0 : CRUISES;
    this.speed = clamp(wanted, this.speed - BRAKES * dt, this.speed + PULLS_AWAY * dt);
    const metres = this.speed * dt;
    this.travelled += metres;
    this.along += (this.direction * metres) / onMainRoad(this.along).length;
    const merged = smoothstep(STRAIGHT_FOR, STRAIGHT_FOR + MERGES_OVER, this.travelled);
    const before = this.offCentre;
    this.offCentre = lerp(PARKED_OFF_CENTRE, LANE_OFF_CENTRE, merged);
    this.turn = damp(this.turn ?? 0, metres > 1e-4 ? Math.atan2(before - this.offCentre, metres) : 0, 6, dt);
    if (metres > 0) this.place(this.turn);
    this.model.roll(metres);
    this.model.body.position.y = 0.006 * Math.sin(this.travelled * 2.1) * clamp(this.speed / 4, 0, 1);
    if (Math.random() < dt * (this.speed < 5 ? 14 : 4)) this.puffExhaust();
    if (this.distance > LEAVES_SIGHT_AT) this.goAway();
  }

  isCarAhead() {
    const { x, z, yaw } = this.body;
    const dx = this.car.x - x;
    const dz = this.car.z - z;
    const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const aside = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw));
    return ahead > 0 && ahead < 2.5 + KEEPS_CLEAR + this.speed * 0.9 && aside < 2.0;
  }

  grumble() {
    if (this.hasGrumbled || this.speed > 1 || this.game.isTalking) return;
    this.hasGrumbled = true;
    this.sound.horn({ strength: 0.8, far: true });
    this.sound.horn({ delay: 0.35, strength: 0.8, far: true });
    this.sayAsKeeper(BLOCKED, 4);
  }

  puffExhaust() {
    const { x, y, z } = this.model.root.localToWorld(new THREE.Vector3(-0.6, 0.38, -2.65));
    const { yaw } = this.body;
    this.puffs.emit({ x, y, z }, { x: -Math.sin(yaw) * 0.7, y: 0.25, z: -Math.cos(yaw) * 0.7 }, { size: 0.10, growth: 0.55, life: 1.5, alpha: 0.16, gravity: -0.25 });
  }

  light(dt) {
    const { root } = this.model;
    const flicker = 1 + 0.02 * Math.sin(this.clock * 31) * Math.sin(this.clock * 7);
    this.model.show(this);
    shared.uVanLampPosition.value.copy(this.openness > 0.12 ? HATCH_LAMP : HEADLAMP_AT).applyMatrix4(root.matrixWorld);
    if (this.openness > 0.12) shared.uVanLampColor.value.copy(HATCH_COLOR).multiplyScalar(((this.openness - 0.12) / 0.88) * flicker);
    else shared.uVanLampColor.value.copy(HEADLAMP_COLOR).multiplyScalar(this.headlamps);
    const lampAt = this.openness > 0.12 ? HATCH_LAMP.clone().setX(1.5) : HEADLAMP_AT.clone().setZ(2.6);
    this.glow.position.copy(lampAt).applyMatrix4(root.matrixWorld);
    this.glow.color.copy(shared.uVanLampColor.value).multiplyScalar(0.35);
  }

  sendCustomerHome() {
    const { gate, yard } = this.house;
    const lead = 0.42;
    this.path = [{ x: lerp(gate.x, yard.x, lead), z: lerp(gate.z, yard.z, lead) }, { x: yard.x, z: yard.z }];
  }

  moveCustomer(dt) {
    const { customer } = this;
    if (!customer.root.visible) return;
    const { x, z } = customer.root.position;
    if (!this.path || this.travelled < STRAIGHT_FOR * 0.8) {
      const isCounting = this.honks > COUNTING - 1;
      customer.wanted = { ...AT_EASE, nod: isCounting ? 0.42 : 0.10, turn: this.honks && !isCounting ? 0.8 : 0.12 * Math.sin(this.clock * 0.9), arms: [{ forward: 0.75, out: 0.02, bend: 1.15 }, { forward: 0.80 + (isCounting ? 0.08 * Math.sin(this.clock * 5) : 0), out: 0.02, bend: 1.2 }] };
      customer.update(dt);
      return;
    }
    const [next] = this.path;
    const left = Math.hypot(next.x - x, next.z - z);
    if (left < 0.4) this.path.shift();
    if (!this.path.length) {
      customer.root.visible = false;
      this.car.grid.remove(this.customerBody);
      this.path = [];
      return;
    }
    const heading = customer.root.rotation.y + wrapAngle(Math.atan2(next.x - x, next.z - z) - customer.root.rotation.y) * (1 - Math.exp(-4 * dt));
    const step = CUSTOMER_WALKS * dt;
    const nx = x + Math.sin(heading) * step;
    const nz = z + Math.cos(heading) * step;
    customer.placeAt(nx, groundHeight(nx, nz), nz, heading);
    customer.wanted = AT_EASE;
    customer.update(dt, CUSTOMER_WALKS);
    this.car.grid.remove(this.customerBody);
    Object.assign(this.customerBody, { x: nx, z: nz });
    this.car.grid.add(this.customerBody);
  }
}
