import * as THREE from 'three';
import { CarOffer } from './carOffer.js';
import { distanceToObstacle } from './colliders.js';
import { HOSTS } from './hosts.js';
import { groundHeight, houses, roads } from './layout.js';
import { villageMaterial } from './lighting.js';
import { ADVICE, AT_EVIS, CHATTER, COUNTS, CROWS_ON_THE_WAY, DONE, DOWN_AGAIN, EVI_AGREES, EVI_LISTENS, EVI_WAVES, HEARD_HORN, HELLO, NEW_BOWL, NEWS, OFFER, PUSH, SWAP, UPRIGHT, UPRIGHT_AGAIN, WHILE_DOWN } from './kustasWords.js';
import { Rooster } from './rooster.js';
import { PUSH_LASTS, ShopOnItsSide } from './shopOnItsSide.js';
import { nearby } from './tailor.js';
import { Talk } from './talk.js';
import { clamp, lerp, smoothstep } from './util.js';

const [HELPED, FIND] = ['right way up', 'good swap'];
const EVIS = 'mae';
const AT_WINDOW = new THREE.Vector3();
const KUSTA = { name: 'Kusta', pitch: 138 };
// Past a long bend, on the side to which a car leaves the road. It came from the other direction, and turned round on the way.
const BEND = { at: 931, out: 9.0, turned: Math.PI + 0.42 };
const TALKS_WITHIN = 13;
const STOOD_FOR = 0.8;
const SAYS_MORE_AFTER = 20;
const TALKS_AGAIN_BEYOND = 30;
const LEFT_BEHIND = 70;
const HEARS_HORN_WITHIN = 30;
const SEEN_WITHIN = 30;
const LINE_STAYS = 5;
const KEEPS_OFF_CAR = 0.6;
const ON_RACK = { x: -0.42, y: 1.475, z: 0.20, heading: 0 };
const FLIES = { for: 2.0, over: 1.5 };
const DOORSTEP = 7.5;
const LEAVES_ROOM = 4.5;
// He comes from the house to the own roof, seen from beyond the car. It is a long way first, and a short one in the end.
const LANDING = { lasts: 4.5, beside: 4.2, ahead: 2.6, up: 1.9, aims: 1.95, size: 1.15, flight: { size: 2.1, towards: 0.30 }, closesIn: 1.2 };
const CROWS_EVERY = [14, 30];
const TELLS_EVERY = 3;
const SEEN_FROM = [[5.6, 1.62, 3.5], [5.9, 1.66, 2.0], [5.3, 1.66, -1.9], [4.4, 1.62, 4.6], [6.4, 1.70, 0.4]].map((at) => new THREE.Vector3(...at));
// The lines stand above, the answers below.
const LOOKS = { down: { x: 1.9, y: 1.25, z: 0.05, size: 1.75 }, rising: { x: 1.2, y: 0.95, z: 0, size: 2.1 }, upright: { x: 1.1, y: 1.35, z: -0.1, size: 1.85 }, flight: { x: 2.3, y: 1.6, z: 2.6, size: 2.1 }, swapped: { x: 2.2, y: 1.5, z: 2.5, size: 1.6 } };

const quoted = ([estonian, english]) => [`${KUSTA.name}: „${estonian}“`, `“${english}”`];
const between = ([least, most]) => least + Math.random() * (most - least);
const evis = houses.find(({ id }) => id === EVIS);

function besideRoad({ at, out, turned }) {
  const { samples } = roads[0];
  const [here, next] = [samples[at], samples[at + 2]];
  const yaw = Math.atan2(next.x - here.x, next.z - here.z);
  return { x: here.x + Math.cos(yaw) * out, z: here.z - Math.sin(yaw) * out, yaw: yaw + turned };
}

const BERTH = besideRoad(BEND);

// A bowl for a helping hand, a clock for the bowl, a rooster for the clock, and for the rooster a van with three wheels.
export class KustasShop {
  constructor(scene, village) {
    const { physics, game, sound, surprises, album, passenger, purse } = village;
    Object.assign(this, { village, player: physics, game, sound, surprises, album, passenger, purse });
    this.shop = nearby(BERTH, () => new ShopOnItsSide(scene, village));
    this.onRack = nearby(evis, () => new Rooster(village.car.rack, village.car.materials.figure));
    this.flying = nearby(evis, () => new Rooster(scene, villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.3, ambient: 1.3 })));
    this.talk = new Talk(village);
    this.voice = { ...KUSTA, person: this.shop.person };
    this.offer = new CarOffer(village, { id: 'kolmas', lines: OFFER, quoted, says: (line) => this.say(line), berth: () => this.shop.berth, leave: () => this.shop.partWithVan() });
    this.seat = { ...ON_RACK, flapping: 0 };
    this.clock = 0;
    surprises.news.push((id) => (this.isDone ? NEWS[id] ?? null : null));
    this.reset();
  }

  get isDone() {
    return this.album.found.has(FIND);
  }

  // stage: 'down', 'rising', 'upright' or 'swapped'.
  reset() {
    this.offer.withdraw();
    this.talk.stop();
    this.takeAway();
    this.flight = null;
    this.flying.visible = false;
    Object.assign(this, { stage: 'down', hasMet: false, told: 0, stoodFor: 0, talksAt: 0, hasHeardHorn: false, counted: 0, pushedAt: 0, crowed: 0, arrival: null });
    this.takeAboard(false);
    if (this.isDone) return;
    this.shop.stand(BERTH);
    this.isThere = true;
  }

  save() {
    return { hasMet: this.hasMet, isUpright: ['rising', 'upright'].includes(this.stage), isRoosterAboard: this.isRoosterAboard || Boolean(this.flight) };
  }

  restore({ hasMet, isUpright, isRoosterAboard }) {
    if (this.isDone) return;
    this.hasMet = hasMet;
    this.takeAboard(isRoosterAboard);
    if (!isUpright) return;
    this.stage = 'upright';
    this.shop.standUpright();
  }

  takeAway() {
    if (this.isThere) this.shop.leave();
    this.isThere = false;
  }

  takeAboard(isAboard) {
    this.isRoosterAboard = isAboard;
    this.onRack.visible = isAboard;
    this.crowsAt = this.clock + between(CROWS_EVERY);
  }

  get distance() {
    return Math.hypot(this.player.x - BERTH.x, this.player.z - BERTH.z);
  }

  // Nobody else sets up beside him.
  isWithin(reach, x, z) {
    return this.isThere && Math.hypot(BERTH.x - x, BERTH.z - z) < reach;
  }

  get isCarStill() {
    return Math.hypot(this.player.vx, this.player.vz) < 0.5;
  }

  get isAtHand() {
    return this.isThere && this.distance < TALKS_WITHIN && this.isCarStill;
  }

  get isAtEvis() {
    const { surprises } = this;
    return surprises.host?.id === EVIS && !surprises.noteOnDoorOf(surprises.host) && this.isCarStill;
  }

  get maySpeak() {
    const { game, choice, isAtTheWheel } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !game.isTalking && !choice.isOpen && isAtTheWheel && !game.race;
  }

  update(dt) {
    this.clock += dt;
    this.talk.update();
    if (this.flight) this.fly(dt);
    if (this.isRoosterAboard) this.ride(dt);
    if (!this.isExpectingRooster) this.arrival = null;
    if (!this.isThere) return;
    const { distance } = this;
    if (distance > TALKS_AGAIN_BEYOND) Object.assign(this, { talksAt: 0, hasHeardHorn: false });
    this.shop.live(dt, distance, this.isAtHand && (this.talk.isGoing || this.offer.isOpen) ? this.viewpoint : null);
    this.stoodFor = this.isAtHand ? this.stoodFor + dt : 0;
    if (this.stage === 'rising') this.countAlong();
    else if (this.stage === 'swapped') this.partWithIt(dt, distance);
    else this.greet();
  }

  greet() {
    if (this.stoodFor < STOOD_FOR || this.clock < this.talksAt || !this.maySpeak || this.talk.isGoing || this.flight) return;
    this.talksAt = this.clock + SAYS_MORE_AFTER;
    if (this.stage === 'upright') this.giveAdvice();
    else this.tell(this.hasMet ? [WHILE_DOWN[this.told++ % WHILE_DOWN.length]] : this.album.found.has(HELPED) ? DOWN_AGAIN : HELLO);
    this.hasMet = true;
  }

  // What to do with what one has just now, and every other time something about the world.
  giveAdvice() {
    if (this.isRoosterAboard) return;
    if (this.told++ % 2) {
      this.tell([CHATTER[Math.floor(this.told / 2 - 1) % CHATTER.length]]);
      return;
    }
    const isLeftWithNothing = !this.album.found.has('rooster') && !this.purse.count('bowl') && !this.purse.count('alarm');
    if (isLeftWithNothing) this.tell([NEW_BOWL], () => this.giveBowl());
    else this.tell([this.advice]);
  }

  get advice() {
    if (this.album.found.has('rooster')) return ADVICE.rooster;
    return this.purse.count('alarm') ? ADVICE.alarm : ADVICE.bowl;
  }

  giveBowl() {
    this.purse.add('bowl');
    this.handOverBowl();
  }

  handOverBowl() {
    this.sound.bowlRings();
    this.purse.tell('A clay bowl, for helping');
  }

  get deed() {
    if ((!this.maySpeak && !this.talk.isGoing) || this.flight || this.offer.isOpen) return null;
    if (this.isAtHand && this.stage === 'down' && this.hasMet) return { says: PUSH, does: () => this.push() };
    if (this.isAtHand && this.stage === 'upright' && this.isRoosterAboard) return { says: SWAP, does: () => this.swap() };
    const isWanted = !this.isDone && !this.isRoosterAboard && this.album.found.has('rooster') && this.album.found.has(HELPED);
    return isWanted && this.isAtEvis ? { says: AT_EVIS, does: () => this.askEvi() } : null;
  }

  push() {
    this.talk.stop();
    Object.assign(this, { stage: 'rising', pushedAt: this.clock, counted: 0 });
    this.shop.push();
    this.sound.bowlRings(0.7);
  }

  countAlong() {
    const since = this.clock - this.pushedAt;
    const count = COUNTS[this.counted];
    if (count && since > count.after) {
      this.counted++;
      this.sound.mumble(3, KUSTA.pitch);
      this.sound.creak(0.35);
      this.game.say(...quoted(count.says), 2);
    }
    if (since < PUSH_LASTS) return;
    this.sound.thump(1.6);
    this.passenger.perform('joy');
    this.stage = 'upright';
    this.talksAt = this.clock + SAYS_MORE_AFTER;
    this.game.messageUntil = 0;
    const isFirstTime = !this.album.found.has(HELPED);
    this.surprises.found.add(HELPED);
    if (!isFirstTime) {
      this.tell(UPRIGHT_AGAIN);
      return;
    }
    this.purse.add('bowl');
    this.tell(UPRIGHT, () => this.handOverBowl());
  }

  askEvi() {
    const voice = { name: HOSTS[EVIS].name, pitch: HOSTS[EVIS].pitch };
    this.arrival = { from: this.edgeOfYard, landedAt: null };
    this.talk.tell([{ by: voice, says: EVI_LISTENS }, { by: voice, says: EVI_AGREES, does: () => this.flyToRack(voice) }]);
  }

  // Between the house and the car, so that nobody has to look for him.
  get edgeOfYard() {
    const [dx, dz] = [this.player.x - evis.x, this.player.z - evis.z];
    const away = Math.hypot(dx, dz);
    const out = Math.min(DOORSTEP, away - LEAVES_ROOM) / away;
    const [x, z] = [evis.x + dx * out, evis.z + dz * out];
    return new THREE.Vector3(x, groundHeight(x, z), z);
  }

  flyToRack(voice) {
    const { arrival } = this;
    this.takeOff({ from: arrival.from, to: () => this.perchOnRack }, () => {
      arrival.landedAt = this.clock;
      this.takeAboard(true);
      this.crow();
      this.talk.tell([{ by: voice, says: EVI_WAVES }]);
    });
  }

  get perchOnRack() {
    const { rack } = this.village.car;
    return rack.localToWorld(AT_WINDOW.set(ON_RACK.x, ON_RACK.y, ON_RACK.z)).clone();
  }

  swap() {
    this.talk.stop();
    const from = this.perchOnRack;
    this.takeAboard(false);
    this.takeOff({ from, to: () => this.shop.root.localToWorld(this.shop.perch.clone()) }, () => this.closeDeal());
  }

  closeDeal() {
    this.stage = 'swapped';
    this.offer.holdBackNews();
    this.shop.goTo('byKicksled');
    this.shop.rooster.visible = true;
    this.shop.rooster.crow();
    this.sound.crow();
    this.passenger.perform('joy');
    this.surprises.found.add(FIND);
    this.tell(DONE, () => (this.isAtHand ? this.offer.make() : this.offer.sendToGarage()));
  }

  takeOff(way, lands) {
    this.flight = { ...way, lands, gone: 0 };
    this.sound.squawk();
    this.flying.visible = true;
    this.fly(0);
  }

  fly(dt) {
    const { flight, flying } = this;
    flight.gone = clamp(flight.gone + dt / FLIES.for, 0, 1);
    const to = flight.to();
    const share = smoothstep(0, 1, flight.gone);
    const { x, y, z } = AT_WINDOW.lerpVectors(flight.from, to, share);
    flying.sit(dt, { x, y: y + FLIES.over * Math.sin(Math.PI * share), z, heading: Math.atan2(to.x - flight.from.x, to.z - flight.from.z), flapping: 1 });
    if (flight.gone < 1) return;
    this.flight = null;
    flying.visible = false;
    flight.lands();
  }

  ride(dt) {
    this.answerHorn();
    const pace = Math.abs(this.player.speed);
    this.seat.flapping = clamp((pace - 12) / 10, 0, 0.5) * (0.5 + 0.5 * Math.sin(this.clock * 7));
    this.onRack.sit(dt, this.seat);
    if (this.clock < this.crowsAt) return;
    this.crow();
    const timesTold = this.crowed++ / TELLS_EVERY;
    if (Number.isInteger(timesTold) && this.maySpeak && !this.talk.isGoing) this.game.say(...CROWS_ON_THE_WAY[timesTold % CROWS_ON_THE_WAY.length], LINE_STAYS);
  }

  // Whoever has a rooster on the roof gets an answer to every honk, whatever the village says to it.
  answerHorn() {
    const { lastHonk } = this.village.horn;
    if (lastHonk && lastHonk !== this.answered) this.crowsAt = Math.min(this.crowsAt, this.clock + 0.5);
    this.answered = lastHonk;
  }

  crow() {
    this.onRack.crow();
    this.sound.crow();
    this.crowsAt = this.clock + between(CROWS_EVERY);
  }

  partWithIt(dt, distance) {
    this.shop.rooster.sit(dt, this.shop.perch);
    if (this.village.car.car.id === this.offer.id) this.shop.partWithVan();
    if (this.offer.isOpen && !this.isCarStill) this.offer.driveOff();
    if (!this.offer.isOpen && !this.talk.isGoing && distance > LEFT_BEHIND) this.takeAway();
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map((says) => ({ by: this.voice, says })), onEnd);
  }

  say(line) {
    this.sound.mumble(3 + Math.round(line[0].length / 10), KUSTA.pitch);
    this.game.say(...quoted(line), LINE_STAYS);
  }

  hearHorn() {
    if (!this.isThere || this.stage === 'rising' || this.stage === 'swapped' || this.hasHeardHorn || !this.maySpeak || this.distance > HEARS_HORN_WITHIN) return false;
    this.hasHeardHorn = true;
    this.say(HEARD_HORN);
    return true;
  }

  get isWatched() {
    if (!this.isThere) return false;
    return this.stage === 'rising' || (this.isAtHand && (this.talk.speaker === this.voice || this.offer.isOpen || (Boolean(this.flight) && this.stage === 'upright')));
  }

  // From behind the own car nobody would see anything.
  get viewpoint() {
    const { x, z, yaw } = this.player;
    if (!this.isWatched) return AT_WINDOW.set(x, groundHeight(x, z) + 1.4, z);
    const car = { box: true, x, z, yaw, hx: 0.95, hz: 2.0 };
    const places = SEEN_FROM.map((at) => this.shop.root.localToWorld(at.clone()));
    return places.find((at) => distanceToObstacle(car, at.x, at.z) > KEEPS_OFF_CAR) ?? places.at(-1);
  }

  // From the side away from the house, where there is room.
  get landing() {
    const { x, z, yaw } = this.player;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const side = Math.sign((x - evis.x) * cos - (z - evis.z) * sin) || 1;
    const { from, landedAt } = this.arrival;
    const isFar = 1 - smoothstep(0, LANDING.closesIn, this.clock - (landedAt ?? this.clock));
    const beside = (across, up, ahead) => { const at = { x: x + cos * across + sin * ahead, z: z - sin * across + cos * ahead }; return new THREE.Vector3(at.x, groundHeight(at.x, at.z) + up, at.z); };
    const { flight } = LANDING;
    const middle = beside(0, LANDING.aims, 0).lerp(AT_WINDOW.copy(from).setY(from.y + 1), flight.towards * isFar);
    return Object.assign(middle, { size: lerp(LANDING.size, flight.size, isFar), viewpoint: beside(side * LANDING.beside, LANDING.up, LANDING.ahead) });
  }

  get isExpectingRooster() {
    const { arrival, talk, flight } = this;
    if (!arrival) return false;
    return arrival.landedAt === null ? talk.isGoing || Boolean(flight) : this.clock < arrival.landedAt + LANDING.lasts;
  }

  get attraction() {
    if (this.isExpectingRooster && this.isCarStill) return this.landing;
    if (!this.isWatched) return null;
    const { x, y, z, size } = LOOKS[this.flight ? 'flight' : this.stage];
    return Object.assign(this.shop.root.localToWorld(new THREE.Vector3(x, y, z)), { size, viewpoint: this.viewpoint });
  }

  get spectacle() {
    if (!this.isThere) return [];
    const { distance } = this;
    return [{ x: BERTH.x, z: BERTH.z, distance, seen: distance < SEEN_WITHIN, isHushed: this.talk.isGoing }];
  }
}
