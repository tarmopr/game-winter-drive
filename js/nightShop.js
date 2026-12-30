import * as THREE from 'three';
import { houses, groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Villager, AT_EASE } from './villager.js';
import { Figure, v3, ellipsoid, taperedCapsule } from './sculpt.js';
import { valueNoise, wrapAngle, clamp, damp } from './util.js';

const SEEN_WITHIN = 70;
const SERVES_WITHIN = 13;
const LEFT_BEHIND = 18;
const ASKS_AFTER = 3.6;
const ANSWER_STAYS = 4.6;
const STANDS = { across: 1.7, out: 1.95 };
const SWEEPS_TOWARDS_DOOR = -1.0;
const WOOD = [0.30, 0.19, 0.10];
const BIRCH_TWIGS = [0.13, 0.075, 0.045];

const shop = houses.find(({ id }) => id === 'kauplus');
const keeperSays = ([estonian, english]) => [`Poe-Maire: „${estonian}“`, `“${english}”`];

const HELLO = [
  ['Silt ütleb „avatud“. Silt on optimist.', 'The sign says ‘open’. The sign is an optimist.'],
  ['Pood on kinni. Aga mul on põll veel ees.', 'The shop is closed. But I still have my apron on.'],
];
const GOODS = [
  { order: ['Kohuke, 60 senti', 'A kohuke, 60 cents (a sweet curd bar)'], cents: 60, answer: ['Viimane! Nagu iga päev.', 'The last one! As it is every day.'], isKohuke: true },
  { order: ['Vorstiots Murile, 30 senti', 'A bit of sausage for Muri, 30 cents'], cents: 30, answer: ['Muri võiks siin tööl käia. Tema vähemalt naeratab.', 'Muri could work here. At least there would be a smile.'], perform: 'joy' },
  { order: ['Kas hapukoort on?', 'Is there any sour cream?'], cents: 0, answer: ['Otsas. Küsi Vellolt. Tema küsib minult.', 'Sold out. Ask Vello. Vello asks me.'] },
];
const TOO_POOR = ['Selle raha eest võid kohukest vaadata. Vii enne naabritele pakke.', 'For that money you may look at one. Deliver something first.'];

function broom() {
  const twigs = (p) => ellipsoid(0, -0.86, 0, 0.085, 0.24, 0.075)(p) - valueNoise(p.x * 110 + 30, p.y * 9 + p.z * 110 + 30) * 0.022;
  return new Figure()
    .sculpt(v3(0, 0, 0), taperedCapsule(v3(0, 0.55, 0), v3(0, -0.72, 0), 0.013, 0.015), WOOD, { across: 10, down: 20, reach: 1 })
    .sculpt(v3(0, -0.86, 0), twigs, BIRCH_TWIGS, { across: 40, down: 24, reach: 0.5 });
}

// Poe-Maire sweeps the shop's step all night, and sells a kohuke to anyone with small change.
export class NightShop {
  constructor(scene, { physics, game, sound, surprises, passenger, choice, purse, treats, news }) {
    Object.assign(this, { car: physics, game, sound, surprises, passenger, choice, purse, treats, news });
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.35, ambient: 2.4 });
    this.keeper = new Villager(wool, { cloth: [0.10, 0.17, 0.24], trim: [0.56, 0.52, 0.46], scarf: [[0.44, 0.10, 0.08], [0.55, 0.48, 0.36]], hat: 'kerchief', hatColor: [0.46, 0.11, 0.09], hatBand: [0.55, 0.48, 0.36], hair: [0.33, 0.20, 0.10], mitten: [0.44, 0.10, 0.08], belly: 0.05, length: 0.42 });
    this.broom = broom().build(wool);
    this.keeper.root.add(this.broom);
    this.keeper.root.scale.setScalar(0.95);
    scene.add(this.keeper.root);
    const { right, front, depth } = shop;
    const out = depth / 2 + STANDS.out;
    this.x = shop.x + right.x * STANDS.across + front.x * out;
    this.z = shop.z + right.z * STANDS.across + front.z * out;
    this.heading = shop.yaw;
    this.body = { x: this.x, z: this.z, r: 0.35, kind: 'soft' };
    physics.grid.add(this.body);
    this.clock = 0;
    this.reset();
  }

  reset() {
    this.visits = 0;
    this.distance = Infinity;
    this.isServing = false;
    this.hasServed = false;
  }

  save() {
    return { visits: this.visits };
  }

  restore({ visits }) {
    this.visits = visits;
  }

  get attraction() {
    if (!this.isServing) return null;
    return new THREE.Vector3(this.x, this.keeper.root.position.y + (this.choice.isOpen ? 0.75 : 1.2), this.z);
  }

  get spectacle() {
    return this.distance < 20 ? [{ x: this.x, z: this.z, distance: this.distance, seen: true, isHushed: true }] : [];
  }

  update(dt) {
    this.clock += dt;
    this.distance = Math.hypot(this.car.x - this.x, this.car.z - this.z);
    const isNear = this.distance < SEEN_WITHIN;
    this.keeper.root.visible = isNear;
    if (!isNear) return;
    this.sweep(dt);
    if (this.distance > LEFT_BEHIND) this.stopServing();
    else if (this.isServing) this.takeOrder();
    else if (this.distance < SERVES_WITHIN && !this.hasServed && !this.game.isTalking && !this.choice.isOpen && Math.hypot(this.car.vx, this.car.vz) < 0.5) this.greet();
  }

  sweep(dt) {
    const { keeper, broom: held, clock } = this;
    const isBusy = !this.isServing;
    this.heading = damp(this.heading, shop.yaw + (isBusy ? SWEEPS_TOWARDS_DOOR : 0), 3, dt);
    const stroke = isBusy ? Math.sin(clock * 2.6) : 0;
    const toCar = wrapAngle(Math.atan2(this.car.x - this.x, this.car.z - this.z) - this.heading);
    keeper.wanted = {
      ...AT_EASE, lean: isBusy ? 0.24 : 0.03, nod: isBusy ? 0.30 : 0, turn: isBusy ? 0.1 * stroke : clamp(toCar, -1, 1),
      arms: isBusy ? [{ forward: 0.72 + 0.16 * stroke, out: -0.10, bend: 0.62 }, { forward: 0.98 + 0.16 * stroke, out: -0.16, bend: 0.95 }] : [{ forward: 0.30, out: 0.06, bend: 1.15 }, { forward: 0.62, out: -0.08, bend: 0.9 }],
    };
    keeper.update(dt);
    held.position.set(isBusy ? 0.05 * stroke : 0.19, 0.94, isBusy ? 0.40 : 0.36);
    held.rotation.set(isBusy ? -0.42 : -0.05, 0, isBusy ? 0.30 * stroke : 0.03);
    const isOnSnow = isBusy && Math.abs(stroke) > 0.98;
    if (isOnSnow && !this.wasOnSnow && this.distance < 30) this.sound.burst({ filter: 'highpass', from: 1900, to: 3300, seconds: 0.26, attack: 0.08, gain: 0.05 * clamp(1 - this.distance / 30, 0, 1) });
    this.wasOnSnow = isOnSnow;
    keeper.placeAt(this.x, groundHeight(this.x, this.z) + 0.02, this.z, this.heading);
  }

  say(lines, seconds) {
    this.sound.mumble(6, 205);
    this.game.say(...keeperSays(lines), seconds);
  }

  greet() {
    this.isServing = true;
    this.asksAt = this.clock + ASKS_AFTER;
    this.surprises.found.add('kauplus');
    this.say(HELLO[Math.min(this.visits++, HELLO.length - 1)], ASKS_AFTER);
  }

  takeOrder() {
    if (this.clock < this.asksAt || this.choice.isOpen) return;
    this.choice.ask(GOODS.map(({ order }) => order), (index) => this.serve(GOODS[index]));
  }

  serve({ cents, answer, isKohuke, perform }) {
    const isPaid = this.purse.pay(cents);
    this.say(isPaid ? answer : TOO_POOR, ANSWER_STAYS);
    if (isPaid && isKohuke) this.treats.receive();
    if (isPaid && perform) this.passenger.perform(perform);
    this.isServing = false;
    this.hasServed = true;
  }

  stopServing() {
    if (this.isServing) this.choice.close();
    this.isServing = this.hasServed = false;
  }
}
