import * as THREE from 'three';
import { distanceToObstacle } from './colliders.js';
import { Doorway } from './doorway.js';
import { HOSTS } from './hosts.js';
import { groundHeight, houses } from './layout.js';
import { OddTools } from './oddTools.js';
import { Question } from './question.js';
import { SausageFire } from './sausageFire.js';
import { ALL_ABOARD, ANSWERS, ASK_NEXT, AT_LAST_DOOR, AT_THE_POT, DEEDS, LEIDA, LENDERS, ONE_IS_NOT_ENOUGH, PASSED_ON, RING_ABOARD } from './sausageWords.js';
import { nearby, soon } from './tailor.js';
import { Talk } from './talk.js';

const HOME = 'kuuse';
const RIDER = 'nurme';
const home = houses.find(({ id }) => id === HOME);
const doorway = new Doorway(home);
// Beside the drive, across from the apple tree.
const PLACE = { ...doorway.toWorld(6.5, 9.7), heading: Math.atan2(home.front.x, home.front.z) + 0.6 };
export const SAUSAGE_FIRE_AT = PLACE;
const [BENDER, TOLD_SO] = ['vorstipaine', 'no such thing'];
const COMES_AT = 1;
// Once the secret is out she boils her sausages on some evenings only.
const COMES_ON_ONE_IN = 3;
const COMES_UNSEEN_BEYOND = 125;
const GATHER_BEYOND = 38;
const HEARS_WITHIN = 13;
const LEFT_BEHIND = 18;
const HEARS_HORN_WITHIN = 24;
const ENOUGH = 3;
const GUESTS = 3;
const STILL_BELOW = 0.5;
const LINE_STAYS = 5.5;
const STEAMS = { within: 75, every: 0.34 };
const CRACKLES = { within: 16, every: 2.7 };
// What stands in the way of a car, as seen from the pot.
const SOLID = [{ x: -0.1, z: -0.1, r: 0.95, kind: 'pole' }, { box: true, x: 1.55, z: -0.72, hx: 1.20, hz: 0.62, kind: 'pole' }];
const LAID_DOWN = { x: 1.26, y: 0.01, z: 0.34, turn: 2.3 };
// Leaning against the wall on the side of the door where nobody has to climb over it.
const BY_DOOR = { out: 0.34, aside: -1.12 };
const LOOKS = {
  alone: { roomy: { at: [0.55, 1.24, -0.45], size: 2.45 }, upright: { at: [0.10, 1.10, -0.45], size: 2.1 } },
  inCompany: { roomy: { at: [0.95, 1.20, -0.40], size: 3.0 }, upright: { at: [0.50, 0.95, -0.40], size: 2.9 } },
};
const PICTURED = { at: [0.85, 0.95, -0.40], height: 2.5 };
const SEEN_FROM = [[0.75, 1.62, 3.30], [-0.75, 1.62, 3.20], [2.10, 1.70, 3.10], [0.75, 2.70, 3.60]];
const KEEPS_OFF_CAR = 0.4;
const OWN_CAR = { box: true, hx: 0.95, hz: 2.0 };

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const leida = ([estonian, english]) => [`Leida: „${estonian}“`, `“${english}”`];

// Her blood sausages have come out straight, and somebody has to fetch the sausage bender. Everybody in the village knows who has it.
export class SausageNight {
  constructor(scene, village) {
    const { physics, game, sound, surprises, album, passenger, purse, puffs, errands, mode } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, album, passenger, purse, puffs, errands, mode });
    this.fire = nearby(PLACE, () => new SausageFire(village));
    this.root = this.fire.root;
    this.root.position.set(PLACE.x, groundHeight(PLACE.x, PLACE.z), PLACE.z);
    this.root.rotation.y = PLACE.heading;
    scene.add(this.root);
    this.fire.settle();
    this.tools = soon(() => new OddTools(scene, village.car));
    this.talk = new Talk(village);
    this.question = new Question(village);
    this.leida = { name: HOSTS[HOME].name, pitch: HOSTS[HOME].pitch, person: this.fire.leida };
    this.solids = SOLID.map((solid) => ({ ...solid, ...this.inYard(solid.x, 0, solid.z), yaw: PLACE.heading }));
    this.views = SEEN_FROM.map((at) => this.inYard(...at));
    this.looks = Object.fromEntries(Object.entries(LOOKS).map(([when, shapes]) => [when, this.looksAt(shapes)]));
    this.driver = new THREE.Vector3();
    this.steam = new THREE.Vector3();
    surprises.notes.push((id) => this.noteAt(id));
    this.clock = 0;
    this.reset();
  }

  inYard(x, y, z) {
    return this.root.localToWorld(new THREE.Vector3(x, y, z));
  }

  looksAt(shapes) {
    return Object.fromEntries(Object.entries(shapes).map(([shape, { at, size }]) => [shape, Object.assign(this.inYard(...at), { size })]));
  }

  // stage: 'away', 'inviting', 'seeking', 'gathered', 'over' or 'gone'. lent: the houses that have lent something so far. last: where nobody is at home any more.
  reset() {
    this.leave('away');
    this.comesTonight = Math.random() * COMES_ON_ONE_IN < 1;
  }

  leave(stage) {
    this.breakOff();
    Object.assign(this, { stage, lent: [], last: null, guests: null, isLaidDown: false, hasGreeted: false, askedAt: null, steamsAt: 0, cracklesAt: 0, passedOn: 0 });
    this.fire.guests.gather([]);
    this.fire.darken();
    this.tools.putAway();
    for (const solid of this.solids) this.car.grid.remove(solid);
  }

  save() {
    const { stage, lent, last, guests, isLaidDown, knowsBetter } = this;
    return { stage, lent, last, guests, isLaidDown, knowsBetter };
  }

  restore({ stage, lent, last, guests, isLaidDown, knowsBetter }) {
    if (['away', 'gone'].includes(stage)) {
      this.stage = stage;
      return;
    }
    this.setUp(knowsBetter);
    Object.assign(this, { stage, lent, last, isLaidDown });
    if (guests) this.gather(guests);
    if (last) this.putBy(last);
    if (isLaidDown) this.layDown();
    else this.tools.carry(this.toolsAboard);
  }

  get toolsAboard() {
    return this.lent.map((id) => LENDERS[id].tool);
  }

  get isThere() {
    return !['away', 'gone'].includes(this.stage);
  }

  // There is no room for anything else where the bender lies.
  get isUnderWay() {
    return ['seeking', 'gathered'].includes(this.stage);
  }

  get distance() {
    return Math.hypot(this.car.x - PLACE.x, this.car.z - PLACE.z);
  }

  get isCarStill() {
    return Math.hypot(this.car.vx, this.car.vz) < STILL_BELOW;
  }

  get isShown() {
    return this.question.isOpen || (this.talk.isGoing && this.distance < LEFT_BEHIND);
  }

  // Whoever is not at home, because they stand beside the pot or are on the way there.
  get out() {
    return [...(this.isThere ? [HOME] : []), ...(this.last ? [this.last] : []), ...(this.guests ?? [])];
  }

  get receives() {
    return this.isThere && this.distance < HEARS_WITHIN && !this.isShown ? home : null;
  }

  isWithin(reach, x, z) {
    return this.isThere && Math.hypot(PLACE.x - x, PLACE.z - z) < reach;
  }

  isAtHome(id) {
    return !this.village.stories.yards.isOut({ id });
  }

  // Kalju is out with his horse on most evenings, and comes round by the pot.
  mayLeave(id) {
    const { traffic, kaljusRide, toomas } = this.village.stories;
    if (toomas.standsAt?.house.id === id) return false;
    return !traffic.isNeededAt(id) && !traffic.isVisited(id) && (id === RIDER ? kaljusRide.isUnseen : this.isAtHome(id));
  }

  get isExpected() {
    return !this.album.found.has(BENDER) || this.comesTonight;
  }

  get isDue() {
    const { game, village: { evenings } } = this;
    if (!['driving', 'finished'].includes(game.state) || game.isWrappingUp || game.isByHorse || game.race || evenings.carriesPeople) return false;
    return game.progress >= COMES_AT && this.isExpected && this.mode.brings('sausages') && this.distance > COMES_UNSEEN_BEYOND && this.mayLeave(HOME) && this.nextLender !== null;
  }

  setUp(knowsBetter) {
    this.stage = 'inviting';
    this.knowsBetter = knowsBetter;
    this.fire.bend(knowsBetter);
    this.fire.hidden.visible = !knowsBetter;
    for (const solid of this.solids) this.car.grid.add(solid);
  }

  update(dt) {
    this.clock += dt;
    this.talk.update();
    this.tools.update(dt, this.clock);
    if (this.game.state === 'title' || this.stage === 'gone') return;
    if (this.stage === 'away') {
      if (this.isDue) this.setUp(this.album.found.has(BENDER));
      return;
    }
    const { distance } = this;
    if (this.surprises.host?.id !== this.askedAt) this.askedAt = null;
    if (this.stage === 'gathered' && !this.guests && distance > GATHER_BEYOND) this.gather(this.company);
    this.fire.live(dt, { distance, listener: distance < STEAMS.within ? this.listener : null });
    this.smell(distance);
    this.attend(distance);
  }

  // Whoever drives off in the middle of it may come back.
  attend(distance) {
    const isLeftBehind = distance > LEFT_BEHIND || !this.isCarStill;
    if (distance > COMES_UNSEEN_BEYOND && this.stage === 'over') this.leave('gone');
    else if (isLeftBehind && this.hasGreeted) this.breakOff();
    else if (this.question.isOpen) this.question.insist();
    else if (!this.hasGreeted && distance < HEARS_WITHIN && this.mayAct && !this.game.isTalking) this.greet();
  }

  breakOff() {
    if (this.hasGreeted || this.question.isOpen) {
      this.question.withdraw();
      this.talk.stop();
    }
    this.hasGreeted = false;
  }

  get mayAct() {
    return this.isCarStill && this.village.stories.yards.mayAnswer && !this.game.isByHorse;
  }

  smell(distance) {
    if (distance < STEAMS.within && this.clock > this.steamsAt) {
      this.steamsAt = this.clock + STEAMS.every;
      this.puffs.emit(this.fire.steamAt(this.steam), { x: 0.16, y: 0.62, z: 0.08 }, { size: 0.20, growth: 0.34, life: 2.6, alpha: 0.13, gravity: -0.08 });
    }
    if (distance > CRACKLES.within || this.clock < this.cracklesAt) return;
    this.cracklesAt = this.clock + CRACKLES.every * (0.6 + Math.random());
    this.sound.crackle();
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map((line) => (Array.isArray(line) ? { by: this.leida, says: line } : line)), onEnd);
  }

  greet() {
    this.hasGreeted = true;
    this.passenger.perform('perk');
    if (this.stage === 'over') return;
    if (this.knowsBetter) this.welcomeBack();
    else if (this.stage === 'gathered') this.finish();
    else if (this.stage === 'seeking') this.askAgain();
    else this.invite();
  }

  welcomeBack() {
    this.stage = 'over';
    const [first, second] = pick(LEIDA.knows);
    this.tell([first, { by: this.leida, says: second, does: () => this.handOverRing() }]);
  }

  invite() {
    if (this.errands.isBusy) {
      this.tell([LEIDA.hello, LEIDA.straight, LEIDA.isLaden]);
      return;
    }
    const asks = LEIDA.asks(LENDERS[this.nextLender]);
    this.tell([LEIDA.hello, LEIDA.straight, asks], () => this.ask(asks, [
      { says: ANSWERS.fetch, does: () => this.setOut() },
      { says: ANSWERS.noSuchThing, does: () => this.beFoundOut() },
    ]));
  }

  setOut() {
    this.stage = 'seeking';
    this.tell([LEIDA.waits]);
  }

  askAgain() {
    const line = LEIDA.halfway[this.lent.length];
    this.tell([line], () => this.ask(line, [
      { says: ANSWERS.fetchMore, does: () => this.setOut() },
      { says: ANSWERS.noSuchThing, does: () => this.beFoundOut() },
    ]));
  }

  ask(line, answers) {
    this.question.ask(leida(line), answers.map(({ says }) => says), (index) => answers[index].does());
  }

  // Whoever has carried something about already has been fooled all the same.
  beFoundOut() {
    const hasBeenFooled = this.lent.length > 0;
    this.stage = 'over';
    this.last = null;
    this.tools.atDoor.clear();
    this.tell([hasBeenFooled ? LEIDA.whatIsThat : LEIDA.whoTold, { by: this.leida, says: LEIDA.oneForYou, does: () => this.takeHiddenRing() }], () => {
      this.surprises.found.add(TOLD_SO);
      if (hasBeenFooled) this.surprises.found.add(BENDER);
    });
  }

  takeHiddenRing() {
    this.fire.hidden.visible = false;
    if (this.lent.length) this.layDown();
    this.handOverRing();
  }

  handOverRing() {
    this.sound.sweetLands();
    this.passenger.perform('joy');
    this.purse.add('bloodSausage');
    this.purse.tell(RING_ABOARD);
  }

  finish() {
    if (!this.guests) this.gather(this.company);
    const speakers = this.guests.slice(0, 2).map((id) => ({ by: { ...LENDERS[id], person: this.fire.guests.people[id].person }, says: LENDERS[id].sent }));
    const first = { by: this.leida, says: LEIDA.lookAtThat, does: () => this.layDown() };
    this.tell([...(this.isLaidDown ? [] : [first]), ...speakers, LEIDA.eat], () => this.ask(LEIDA.eat, [
      { says: ANSWERS.wellBent, does: () => this.end(LEIDA.praised) },
      { says: ANSWERS.noSuchThing, does: () => this.end(LEIDA.hush, TOLD_SO) },
    ]));
  }

  end(line, ...finds) {
    this.stage = 'over';
    this.tell([{ by: this.leida, says: line, does: () => this.handOverRing() }], () => {
      for (const find of [BENDER, ...finds]) this.surprises.found.add(find);
    });
  }

  layDown() {
    if (!this.isLaidDown) this.clatter(1.4);
    this.isLaidDown = true;
    this.tools.layDown(this.toolsAboard, this.root, LAID_DOWN);
  }

  clatter(strength) {
    this.sound.thump(strength);
    this.sound.clank();
  }

  get lenders() {
    return Object.keys(LENDERS).filter((id) => !this.lent.includes(id));
  }

  awayFrom(id) {
    const { gate } = houses.find((house) => house.id === id);
    return Math.hypot(this.car.x - gate.x, this.car.z - gate.z);
  }

  nearest(ids) {
    return ids.reduce((best, id) => (this.awayFrom(id) < this.awayFrom(best) ? id : best));
  }

  // Who is said to have it now: whoever is nearest of those at home.
  get nextLender() {
    if (this.last) return this.last;
    const atHome = this.lenders.filter((id) => this.isAtHome(id));
    return atHome.length ? this.nearest(atHome) : null;
  }

  get deed() {
    const { host } = this.surprises;
    if (this.stage !== 'seeking' || !host?.person || !this.mayAct || this.talk.isGoing || this.askedAt === host.id) return null;
    if (host.id === this.last) return { says: DEEDS.take, does: () => this.takeLast() };
    return this.village.stories.yards.isOut(host) ? null : { says: DEEDS.ask, does: () => this.askAt(host) };
  }

  askAt(host) {
    this.askedAt = host.id;
    const isLender = Boolean(LENDERS[host.id]);
    const by = LENDERS[host.id] ?? this.village.stories.yards.ownerOf(host);
    this.surprises.blinkPorch(host);
    if (isLender && !this.lent.includes(host.id)) {
      this.borrowFrom(host.id, by);
      return;
    }
    const next = LENDERS[this.nextLender ?? this.lenders[0]];
    const says = isLender ? ONE_IS_NOT_ENOUGH(next) : PASSED_ON[this.passedOn++ % PASSED_ON.length](next);
    this.talk.tell([{ by, says }]);
  }

  borrowFrom(id, by) {
    const [first, second] = LENDERS[id].says;
    this.receive(id);
    if (this.lent.length === ENOUGH - 1) this.leaveWithoutWaiting();
    const next = LENDERS[this.nextLender ?? this.lenders[0]];
    const lines = [{ by, says: first }, { by, says: second, does: () => this.load() }];
    if (this.lent.length < ENOUGH) lines.push({ by, says: ASK_NEXT[this.lent.length - 1](next) });
    this.talk.tell(lines, () => this.lookAtAll());
  }

  receive(id) {
    this.lent.push(id);
    if (this.lent.length === ENOUGH) this.stage = 'gathered';
  }

  load() {
    this.tools.carry(this.toolsAboard);
    this.tools.rattle(3);
    this.clatter(1.2);
    this.passenger.perform('perk');
  }

  lookAtAll() {
    if (this.stage === 'gathered') this.game.say(...ALL_ABOARD, LINE_STAYS);
  }

  // The last of them cannot wait any longer for the sausages. It is somebody who lives out of sight of the pot, if there is one.
  leaveWithoutWaiting() {
    const free = this.lenders.filter((id) => this.mayLeave(id) && this.awayFrom(id) > GATHER_BEYOND);
    if (!free.length) return;
    this.last = this.nearest(free);
    this.putBy(this.last);
  }

  putBy(id) {
    const house = houses.find((one) => one.id === id);
    const at = new Doorway(house).before(BY_DOOR.out, BY_DOOR.aside);
    this.tools.putBy(LENDERS[id].tool, { ...at, y: groundHeight(at.x, at.z), heading: Math.atan2(house.front.x, house.front.z) });
  }

  takeLast() {
    this.askedAt = this.last;
    this.receive(this.last);
    this.load();
    this.lookAtAll();
  }

  // Beside the pot: whoever has lent something and is free, and then whoever else has been sent for it once.
  get company() {
    const isComing = (id) => id === this.last || this.mayLeave(id);
    return [...this.lent.filter(isComing).reverse(), ...this.lenders.filter(isComing)].slice(0, GUESTS);
  }

  gather(guests) {
    this.guests = guests;
    this.fire.guests.gather(guests);
    this.fire.settle();
    this.fire.bend(true);
  }

  noteAt(id) {
    if (this.isThere && id === HOME) return LEIDA.note;
    if (this.guests?.includes(id)) return AT_THE_POT;
    return id === this.last ? AT_LAST_DOOR : null;
  }

  hit(impact) {
    if (this.isLaidDown || !this.lent.length) return;
    this.tools.rattle(impact);
    this.sound.clank();
  }

  hearHorn() {
    if (!this.isThere || this.distance > HEARS_HORN_WITHIN || this.isShown || this.game.isTalking) return false;
    this.tell([LEIDA.honked]);
    return true;
  }

  get listener() {
    return this.isShown ? this.viewpoint : this.driver.set(this.car.x, 1.4 + this.root.position.y, this.car.z);
  }

  get viewpoint() {
    const { x, z, yaw } = this.car;
    const car = Object.assign(OWN_CAR, { x, z, yaw });
    return this.views.find((at) => distanceToObstacle(car, at.x, at.z) > KEEPS_OFF_CAR) ?? this.views.at(-1);
  }

  get attraction() {
    if (!this.isShown) return null;
    const look = this.looks[this.guests ? 'inCompany' : 'alone'][this.village.camera.aspect < 1 ? 'upright' : 'roomy'];
    return Object.assign(look, { viewpoint: this.viewpoint });
  }

  placeOf(find) {
    if (![BENDER, TOLD_SO].includes(find) || !this.isThere) return null;
    return Object.assign(this.inYard(...PICTURED.at), { viewpoint: this.viewpoint, height: PICTURED.height });
  }

  get spectacle() {
    if (!this.isThere) return [];
    const { distance } = this;
    return [{ x: PLACE.x, z: PLACE.z, distance, seen: distance < 34, isHushed: distance < HEARS_WITHIN }];
  }
}
