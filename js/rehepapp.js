import * as THREE from 'three';
import { BarnCompany } from './barnCompany.js';
import { distanceToObstacle } from './colliders.js';
import { HOSTS } from './hosts.js';
import { inTurn } from './inTurn.js';
import { THRESHING_BARN, isOnThreshingFloor } from './layout.js';
import { ASKS_AGAIN, BACK_UP, CANNOT_BE, FALLS, GRAIN, HELLO, HOW_DID_IT_GO, KEEPS_MOOD, LANDED, LAST_SWAP, LATER, NOT_CROSS, NOT_YET, PLEDGE, PLEDGED, POURING, REWARDS, SO_FAR, SWAP, SWAPS } from './rehepappWords.js';
import { recall, remember } from './storage.js';
import { nearby } from './tailor.js';
import { Talk } from './talk.js';
import { CHAFF_HEAP, HAT_HOLE } from './threshingBarn.js';
import { clamp } from './util.js';

const [WON, HONKED] = ['hat of gold', 'both legs'];
const STORED_AS = 'swaps';
const ENOUGH_SWAPS = 3;
const GLOWS_WITHIN = 125;
const DRAWN_WITHIN = 95;
const LIVELY_WITHIN = 45;
const NOTICES_WITHIN = 13;
const HIDES_FROM = { within: 15, faster: 2.5 };
const HEARS_HORN_WITHIN = 9;
const STOOD_FOR = 0.8;
// Three men, as anybody on the road would say.
const BEATS = { every: 0.42, within: 75, loudness: 0.55, pitches: [1, 0.86, 1.12] };
const CLINKS_EVERY = 0.2;
const IN_HEAP_FOR = 4.2;
const LANDS_AFTER = 0.55;
const LINE_STAYS = 4.5;
const ASKS_FOR = 600;
const KEEPS_OFF_CAR = 0.45;
const UPWARDS = new THREE.Vector3(0, 1, 0);
const inBarn = (...at) => new THREE.Vector3(...at).applyAxisAngle(UPWARDS, THRESHING_BARN.yaw).add({ x: THRESHING_BARN.x, y: THRESHING_BARN.floor, z: THRESHING_BARN.z });
// Through the gate past the own car, or over its roof.
const SEEN_FROM = [inBarn(1.62, 1.85, -4.0), inBarn(1.62, 1.85, 4.6), inBarn(-3.4, 2.7, -2.6), inBarn(-3.4, 2.7, 2.6)];
const LOOKS = {
  talk: { at: inBarn(3.00, 1.78, 0.55), size: 1.85 },
  hat: { at: inBarn(HAT_HOLE.x + 0.35, 1.78, HAT_HOLE.z), size: 1.85 },
  heap: { at: inBarn(CHAFF_HEAP.x - 0.1, 1.15, CHAFF_HEAP.z - 0.6), size: 1.45 },
};
const OWN_CAR = { box: true, hx: 0.95, hz: 2.1 };
const DRIVER = new THREE.Vector3();

const above = { name: 'Parrelt', pitch: 74 };
const capitalised = (text) => text[0].toUpperCase() + text.slice(1);
const swapped = (gave, got) => [`${gave.name[0].toLowerCase()} ${got.of} vastu`, `${gave.it[1]} for ${got.it[0]}`];

// Rehepapp, somebody on the beam above him, and what the neighbours swap. Good things come of it only for whoever does not mind.
export class Rehepapp {
  constructor(scene, village) {
    const { physics, game, sound, surprises, album, passenger, purse, choice } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, album, passenger, purse, choice });
    this.company = nearby(THRESHING_BARN, () => new BarnCompany(scene));
    this.voices = { papp: { name: 'Rehepapp', pitch: 104, person: this.company.person }, above };
    this.talk = new Talk(village);
    this.inYard = new Talk(village);
    // stage: 'strangers', 'swapping' or 'settled'. had: whose swaps one has had, one after another.
    this.memory = { stage: 'strangers', had: [], visits: 0, ...recall(STORED_AS) };
    this.acts = { askMuri: () => this.passenger.perform('joy'), holdOutHat: () => this.company.holdOutHat() };
    this.clock = 0;
    this.reset();
  }

  reset() {
    this.breakOff();
    this.inYard.stop();
    this.company.reset();
    this.company.isMoodInSack = this.memory.stage === 'swapping';
    Object.assign(this, { hasMet: false, stoodFor: 0, hasSpoken: false, beats: 0, fellAt: null, hasLanded: false, clinksAt: 0 });
    this.company.root.visible = this.village.barnUpClose.visible = false;
  }

  save() {
    return { hasMet: this.hasMet };
  }

  restore({ hasMet }) {
    this.hasMet = hasMet;
  }

  keepInMind(news) {
    Object.assign(this.memory, news);
    remember(STORED_AS, this.memory);
  }

  // What lies in the boot in the knotted cloth.
  get bundle() {
    const swap = SWAPS[this.memory.had.at(-1)];
    return swap && { name: [`Kompsus: ${swap.name[0].toLowerCase()}`, `In the cloth: ${swap.it[0]}`], about: swap.about };
  }

  get distance() {
    return Math.hypot(this.car.x - THRESHING_BARN.x, this.car.z - THRESHING_BARN.z);
  }

  get isOnFloor() {
    return isOnThreshingFloor(this.car.x, this.car.z);
  }

  get speed() {
    return Math.hypot(this.car.vx, this.car.vz);
  }

  get mayAct() {
    const { game, choice, isAtTheWheel } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !choice.isOpen && isAtTheWheel && !game.race;
  }

  get maySpeak() {
    return this.mayAct && !this.game.isTalking;
  }

  update(dt) {
    this.clock += dt;
    if (!this.isOnFloor) this.leave();
    this.talk.update();
    this.inYard.update();
    const { distance, company } = this;
    this.village.barnUpClose.visible = distance < GLOWS_WITHIN;
    company.root.visible = distance < DRAWN_WITHIN;
    if (!company.root.visible) return;
    const isNoticed = distance < NOTICES_WITHIN;
    const hides = distance < HIDES_FROM.within && this.speed > HIDES_FROM.faster;
    company.update(dt, { isNear: distance < LIVELY_WITHIN, listener: isNoticed ? this.viewOfListener : null, hides, speaker: this.speaker });
    this.threshTogether(isNoticed);
    this.hearGold();
    this.stoodFor = this.isOnFloor && this.speed < 0.5 ? this.stoodFor + dt : 0;
    if (this.fellAt !== null) this.comeDown();
    else this.greet();
  }

  get speaker() {
    if (!this.talk.isGoing) return null;
    return this.talk.speaker === above ? 'above' : 'papp';
  }

  // He looks at whoever looks at him.
  get viewOfListener() {
    return this.isWatched ? this.viewpoint : this.atDriver;
  }

  get atDriver() {
    const { x, z } = this.car;
    return DRIVER.set(x, THRESHING_BARN.floor + 1.3, z);
  }

  // Heard from the road long before anybody is seen, and never by anybody who stands beside them.
  threshTogether(isNoticed) {
    const beats = Math.floor(this.clock / BEATS.every);
    if (beats === this.beats) return;
    this.beats = beats;
    if (isNoticed || this.distance > BEATS.within) return;
    this.sound.flailStrikes(BEATS.loudness * clamp(1 - this.distance / BEATS.within, 0, 1) ** 1.4, inTurn(BEATS.pitches, beats));
  }

  hearGold() {
    if (!this.company.gold.isFlowing || this.clock < this.clinksAt) return;
    this.clinksAt = this.clock + CLINKS_EVERY;
    this.sound.goldFalls();
  }

  greet() {
    if (this.stoodFor < STOOD_FOR || this.hasSpoken || !this.maySpeak || this.talk.isGoing) return;
    this.hasSpoken = true;
    const { stage, had } = this.memory;
    if (stage === 'strangers') this.tell(this.hasMet ? ASKS_AGAIN : HELLO);
    else if (stage === 'settled') this.chat();
    else if (had.length >= ENOUGH_SWAPS) this.giveAccount();
    else this.tell(had.length ? this.soFar : NOT_YET);
    this.hasMet = true;
  }

  chat() {
    const { visits } = this.memory;
    this.keepInMind({ visits: visits + 1 });
    this.tell(inTurn(LATER, visits));
  }

  get soFar() {
    return [{ by: 'papp', says: SO_FAR.papp(SWAPS[this.memory.had.at(-1)].name) }, SO_FAR.above, SO_FAR.answer];
  }

  get deed() {
    if (!this.mayAct) return null;
    const { stage } = this.memory;
    if (stage === 'strangers' && this.hasMet && this.stoodFor > STOOD_FOR && !this.talk.isGoing) return { says: PLEDGE, does: () => this.pledge() };
    return stage === 'swapping' && this.neighbour ? { says: SWAP, does: () => this.swapWith(this.neighbour) } : null;
  }

  // Whoever is at home here, and has not swapped yet.
  get neighbour() {
    const { host } = this.surprises;
    if (!host || !SWAPS[host.id] || this.memory.had.includes(host.id) || this.speed > 0.5) return null;
    return this.village.stories.yards.isOut(host) ? null : host;
  }

  pledge() {
    this.keepInMind({ stage: 'swapping', had: [] });
    this.company.isMoodInSack = true;
    this.sound.thump(1.2);
    this.passenger.perform('joy');
    this.purse.add('goldenGrain');
    this.purse.tell('A grain of gold');
    this.tell(PLEDGED);
  }

  swapWith(house) {
    const { had } = this.memory;
    if (!had.length) {
      this.purse.take('goldenGrain');
      this.purse.add('bundle');
    }
    this.purse.tell(capitalised(swapped(had.length ? SWAPS[had.at(-1)] : GRAIN, SWAPS[house.id])[1]));
    this.keepInMind({ had: [...had, house.id] });
    this.sound.card();
    this.surprises.blinkPorch(house);
    this.passenger.perform('joy');
    this.inYard.tell([{ by: { name: house.person, pitch: HOSTS[house.id]?.pitch ?? 150 }, says: SWAPS[house.id].offer }]);
  }

  // The last three swaps, as they really went.
  get account() {
    const chain = [GRAIN, ...this.memory.had.map((id) => SWAPS[id])].slice(-ENOUGH_SWAPS - 1);
    const steps = chain.slice(1).map((got, i) => swapped(chain[i], got));
    if (chain[0] !== GRAIN) steps[0] = [`ja lõpuks ${steps[0][0]}`, `and in the end ${steps[0][1]}`];
    const told = steps.map((step) => ({ by: 'papp', says: step.map((text) => `${capitalised(text)}.`) }));
    return [...told.slice(0, -1), CANNOT_BE, told.at(-1)];
  }

  giveAccount() {
    this.tell([HOW_DID_IT_GO, ...this.account, ...NOT_CROSS], () => this.payUp());
  }

  payUp() {
    this.company.gold.pour();
    this.tell(POURING.map((line, i) => (i === 1 ? { ...line, act: () => this.surprises.found.add(WON) } : line)), () => this.offerLastSwap());
  }

  offerLastSwap() {
    this.game.say(`${this.voices.papp.name}: „${LAST_SWAP[0]}“`, `“${LAST_SWAP[1]}”`, ASKS_FOR);
    this.choice.ask(REWARDS.map(({ text }) => text), (index) => this.settle(REWARDS[index]));
    this.isAsking = true;
  }

  settle({ thing, news, reply }) {
    this.isAsking = false;
    this.game.messageUntil = 0;
    this.company.wearHat();
    this.purse.take('bundle');
    this.purse.add(thing);
    this.purse.tell(news);
    this.sound.thump(0.8);
    this.keepInMind({ stage: 'settled', visits: 0 });
    this.tell([{ by: 'papp', says: reply }, KEEPS_MOOD]);
  }

  // Whoever drives off in the middle of it hears it again the next time.
  leave() {
    this.breakOff();
    Object.assign(this, { hasSpoken: false, stoodFor: 0 });
  }

  breakOff() {
    if (!this.talk.isGoing && !this.isAsking) return;
    this.talk.stop();
    if (this.isAsking) this.choice.close();
    this.isAsking = false;
    this.game.messageUntil = 0;
    this.company.gold.stop();
    this.company.wearHat();
  }

  // Somebody up there has weak nerves.
  hearHorn() {
    if (!this.isOnFloor && this.distance > HEARS_HORN_WITHIN) return false;
    if (!this.company.legs.isOnBeam || !this.maySpeak || this.talk.isGoing) return this.isOnFloor;
    Object.assign(this, { fellAt: this.clock, hasLanded: false });
    this.company.legs.fall();
    this.say(FALLS);
    return true;
  }

  comeDown() {
    const since = this.clock - this.fellAt;
    if (!this.hasLanded && since > LANDS_AFTER) {
      this.hasLanded = true;
      this.sound.chaffFlies();
      this.surprises.found.add(HONKED);
      if (this.isOnFloor) this.say(LANDED);
    }
    if (since < LANDS_AFTER + IN_HEAP_FOR) return;
    this.fellAt = null;
    this.company.legs.climbBack();
    this.sound.creak();
    if (this.isOnFloor && !this.game.isTalking) this.say(BACK_UP);
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map(({ by, says, does, act = this.acts[does] }) => ({ by: this.voices[by], says, does: act })), onEnd);
  }

  say({ by, says: [estonian, english] }) {
    const { name, pitch } = this.voices[by];
    this.sound.mumble(3 + Math.round(estonian.length / 9), pitch);
    this.game.say(`${name}: „${estonian}“`, `“${english}”`, LINE_STAYS);
  }

  get isInHeap() {
    return !this.company.legs.isOnBeam;
  }

  get isWatched() {
    return this.isOnFloor && (this.talk.isGoing || Boolean(this.isAsking) || this.isInHeap);
  }

  get viewpoint() {
    const { x, z, yaw } = this.car;
    Object.assign(OWN_CAR, { x, z, yaw });
    return SEEN_FROM.find((at) => distanceToObstacle(OWN_CAR, at.x, at.z) > KEEPS_OFF_CAR) ?? SEEN_FROM.at(-1);
  }

  get attraction() {
    if (!this.isWatched) return null;
    const { at: { x, y, z }, size } = LOOKS[this.isInHeap ? 'heap' : this.company.holdsOutHat ? 'hat' : 'talk'];
    return { x, y, z, size, viewpoint: this.viewpoint };
  }
}
