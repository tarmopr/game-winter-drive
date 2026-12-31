import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { AT_EASE } from './villager.js';
import { rearDoor, seatInCar, steppingOut } from './backSeat.js';
import { DOORSTEP } from './busModel.js';
import { clamp, wrapAngle } from './util.js';

const WALKS = 1.35;
const GETS_LEFT_BEHIND = 24;
const ARRIVES_WITHIN = 15;
const SEES_BUS_WITHIN = 75;
const CHATS_EVERY = 15;
const TOO_FAST = 18.5;
const WRONG_WAY_AFTER = 70;
const EYES = 1.45;
const PAT_FROM = { left: 0.95, ahead: 4.05 };
const ROUND_THE_NOSE = [{ left: 0.6, ahead: 5.1 }, { left: -1.8, ahead: 4.6 }, { left: DOORSTEP.x - 0.15, ahead: DOORSTEP.z }];
const PATS = [0.9, 1.6];
const LOOKS_FIRST = 4.2;

const LINES = {
  boards: ['Viis meetrit siia autosse ei mahu. Saan hakkama.', 'Five metres will not fit in this car. I will manage.'],
  where: ['Lõunasse. Buss on kaardil. Mina vaatan aknast välja.', 'Down south. The bus is on the map. I will look out of the window.'],
  wrongWay: ['Vale suund. Aga see on ringtee.', 'Wrong way. But this road goes round.'],
  tooFast: ['Buss nii kiiresti ei sõida. Buss jõuab ikka.', 'A bus does not go this fast. A bus still arrives.'],
  seesBus: ['Seal. See suurem hang.', 'There. The larger snowdrift.'],
  arrives: ['Näe. Täpselt seal, kuhu jätsin.', 'Look at that. Exactly where I left it.'],
  pats: ['No tule, vanake.', 'Come on, old thing.'],
};
const REGRET = ['Kolmkümmend aastat rooli taga. Mitte ükski reisija.', 'Thirty years at the wheel. Not one passenger.'];
const CHATTER = [
  ['Tavaliselt küsin mina piletit.', 'Usually I am the one asking for tickets.'],
  ['Sina sõidad. Mina vaikin. Hea liin.', 'You drive. I say nothing. A good route.'],
  ['Ma arvasin, et keegi küsib varem.', 'I thought somebody would ask sooner.'],
];

// Arvo in the back seat, all the way from the bus stop to the bus that he left in 1994.
export class BusRide {
  constructor(village, person, outfit) {
    const { physics, car, game, sound, passenger, chase, wildlife } = village;
    Object.assign(this, { village, person, car: physics, game, sound, passenger, chase, wildlife });
    this.seated = seatInCar(car, outfit);
    this.clock = 0;
    this.reset();
  }

  reset() {
    this.state = null;
    this.seated.root.visible = false;
    this.told = new Set();
    this.chats = 0;
    this.nearest = Infinity;
  }

  get isOn() {
    return this.state !== null;
  }

  get isAboard() {
    return this.state === 'aboard';
  }

  get isUnwell() {
    return this.state === 'unwell';
  }

  get patient() {
    return this.person;
  }

  get voice() {
    return { name: 'Arvo', pitch: 118 };
  }

  get regret() {
    return REGRET;
  }

  feelSick() {
    this.state = 'unwell';
    this.seated.root.visible = false;
    this.person.root.visible = true;
  }

  stand(x, z, heading) {
    this.person.placeAt(x, groundHeight(x, z) + 0.02, z, heading);
  }

  feelBetter() {
    this.sitDown();
  }

  unwell() {}

  get bus() {
    return this.village.bus;
  }

  // Once the bus stirs, it is the one to look at.
  get attraction() {
    if (this.bus.state === 'waking') return null;
    if (['boarding', 'arriving', 'patting'].includes(this.state)) return this.person.root.position.clone().add(new THREE.Vector3(0, EYES, 0));
    return null;
  }

  begin() {
    this.state = 'boarding';
  }

  sitDown() {
    this.state = 'aboard';
    this.person.root.visible = false;
    this.seated.root.visible = true;
    this.chatAt = this.clock + CHATS_EVERY;
  }

  update(dt) {
    this.clock += dt;
    this[this.state](dt);
  }

  say(line, seconds = 4.8) {
    this.sound.mumble(5, 118);
    this.game.say(`Arvo: „${line[0]}“`, `“${line[1]}”`, seconds);
  }

  tellOnce(moment) {
    if (this.told.has(moment) || this.game.isTalking) return;
    this.told.add(moment);
    this.chatAt = this.clock + CHATS_EVERY;
    this.say(LINES[moment]);
  }

  // Returns the distance left.
  walkTo(goal, dt) {
    const { root } = this.person;
    const { x, z } = root.position;
    const left = Math.hypot(goal.x - x, goal.z - z);
    const step = Math.min(left, WALKS * dt);
    const heading = root.rotation.y + wrapAngle(Math.atan2(goal.x - x, goal.z - z) - root.rotation.y) * (1 - Math.exp(-6 * dt));
    const [nx, nz] = left > 0.01 ? [x + ((goal.x - x) / left) * step, z + ((goal.z - z) / left) * step] : [x, z];
    this.person.placeAt(nx, groundHeight(nx, nz) + 0.02, nz, heading);
    this.person.wanted = AT_EASE;
    if (this.person.update(dt, WALKS)) this.wildlife.tracks.stampPrint(nx, nz, heading, 0.26, 0.10);
    return left - step;
  }

  get isCarStill() {
    return Math.hypot(this.car.vx, this.car.vz) < 0.6;
  }

  boarding(dt) {
    const { position } = this.person.root;
    if (!this.isCarStill || Math.hypot(position.x - this.car.x, position.z - this.car.z) > GETS_LEFT_BEHIND) {
      this.state = null;
      return;
    }
    if (this.walkTo(rearDoor(this.car, position), dt) > 0.2) return;
    this.sitDown();
    this.sound.slam();
    this.chase.shake = 0.2;
    this.passenger.perform('perk');
    this.say(LINES.boards);
  }

  aboard(dt) {
    const { car, seated, bus } = this;
    const hands = { forward: 0.5, out: 0.03, bend: 1.2, inward: 0.55 };
    seated.wanted = { ...seated.ride, nod: 0.06, turn: 0.55 + 0.15 * Math.sin(this.clock * 0.3), tilt: clamp(-(car.yawRate ?? 0) * 0.10, -0.2, 0.2), arms: [hands, hands] };
    seated.update(dt);
    const left = Math.hypot(car.x - bus.body.x, car.z - bus.body.z);
    this.nearest = Math.min(this.nearest, left);
    if (left < ARRIVES_WITHIN && this.isCarStill) {
      this.getOff();
      return;
    }
    if (this.game.isTalking) return;
    if (!this.told.has('where')) this.tellOnce('where');
    else if (left < SEES_BUS_WITHIN) this.tellOnce('seesBus');
    else if (left > this.nearest + WRONG_WAY_AFTER) this.tellOnce('wrongWay');
    else if (car.speed > TOO_FAST) this.tellOnce('tooFast');
    else if (this.clock > this.chatAt && this.chats < CHATTER.length) {
      this.chatAt = this.clock + CHATS_EVERY;
      this.say(CHATTER[this.chats++]);
    }
  }

  getOff() {
    const at = steppingOut(this.car, this.bus.body);
    this.seated.root.visible = false;
    this.sound.slam();
    this.person.placeAt(at.x, groundHeight(at.x, at.z), at.z, this.car.yaw);
    this.person.root.visible = true;
    this.state = 'arriving';
    this.say(LINES.arrives);
  }

  arriving(dt) {
    if (this.walkTo(this.bus.beside(PAT_FROM.left, PAT_FROM.ahead), dt) > 0.1) return;
    this.state = 'patting';
    this.patsFrom = this.clock + (this.game.isTalking ? this.game.messageUntil - this.game.clock : 0);
  }

  // Two pats on the nose have always helped.
  patting(dt) {
    const { person, bus } = this;
    const { root } = person;
    const since = this.clock - this.patsFrom;
    root.rotation.y += wrapAngle(bus.body.yaw + Math.PI - root.rotation.y) * (1 - Math.exp(-6 * dt));
    if (since > 0) this.tellOnce('pats');
    const pat = PATS.find((at) => since > at - 0.4 && since < at + 0.25);
    const reach = { forward: 1.15, out: 0.05, bend: pat && since < pat ? 0.75 : 0.35 };
    person.wanted = { ...AT_EASE, lean: 0.10, nod: 0.12, arms: [AT_EASE.arms[0], since > 0.2 && since < LOOKS_FIRST ? reach : AT_EASE.arms[1]] };
    person.update(dt);
    for (const at of PATS) if (since >= at && since - dt < at) this.sound.thump(1.1);
    if (since < PATS.at(-1) + 0.8) return;
    if (bus.state === 'asleep') bus.wake();
    if (!bus.isReadyForDriver) return;
    this.state = 'climbing';
    this.path = ROUND_THE_NOSE.map(({ left, ahead }) => bus.beside(left, ahead));
  }

  climbing(dt) {
    if (this.walkTo(this.path[0], dt) > 0.15) return;
    this.path.shift();
    if (this.path.length) return;
    this.person.root.visible = false;
    this.state = null;
    this.bus.setOff();
  }
}
