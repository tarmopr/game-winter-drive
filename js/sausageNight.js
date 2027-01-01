import * as THREE from 'three';
import { distanceToObstacle } from './colliders.js';
import { Doorway } from './doorway.js';
import { HOSTS } from './hosts.js';
import { groundHeight, houses } from './layout.js';
import { OddTools } from './oddTools.js';
import { ChimneySmoke } from './particles.js';
import { Question } from './question.js';
import { SausageErrand } from './sausageErrand.js';
import { SausageFire } from './sausageFire.js';
import { ALL_ABOARD, ALSO_THERE, ANSWERS, ASK_NEXT, AT_LAST_DOOR, AT_THE_POT, DEEDS, LEIDA, LENDERS, ONE_IS_NOT_ENOUGH, PASSED_ON, RING_ABOARD } from './sausageWords.js';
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
const IN_THE_YARD = 35;
const ENOUGH = 3;
const GUESTS = 3;
const STILL_BELOW = 0.5;
const LINE_STAYS = 5.5;
const STEAMS = { within: 75, every: 0.34 };
const SMOKES_FROM = [0, 1.5, 0];
const SMOKE_SEEN_WITHIN = 160;
const CRACKLES = { within: 16, every: 2.7 };
// What stands in the way of a car, as seen from the pot.
const SOLID = [{ x: -0.1, z: -0.1, r: 0.95, kind: 'pole' }, { box: true, x: 1.55, z: -0.72, hx: 1.20, hz: 0.62, kind: 'pole' }];
const LAID_DOWN = { x: 1.26, y: 0.01, z: 0.34, turn: 2.3 };
// Leaning against the wall on the side of the door where nobody has to climb over it.
const BY_DOOR = { out: 0.34, aside: -1.12 };
const LOOKS = {
  alone: { roomy: { at: [0.55, 1.24, -0.45], size: 2.45 }, upright: { at: [0.10, 1.10, -0.45], size: 2.1 } },
  postman: { roomy: { at: [2.25, 1.22, -0.45], size: 1.9 }, upright: { at: [2.45, 1.15, -0.45], size: 2.0 } },
  inCompany: { roomy: { at: [0.95, 1.20, -0.40], size: 3.0 }, upright: { at: [0.50, 0.95, -0.40], size: 2.9 } },
};
const BESIDE_POSTMAN = new THREE.Vector3(2.05, 1.20, 0.75);
const TABLE_SHOWN = { at: [1.34, 0.90, -0.34], from: [1.16, 1.86, 1.20], size: 0.30 };
const ABOUT_SAUSAGES = [LEIDA.straight, LEIDA.eat];
const GAVE_TO_POSTMAN = ['oja', 'poldu'];
const KNOWN = { ...LENDERS, ...ALSO_THERE };
// As seen from the door with the thing beside it.
const DOOR_SEEN_FROM = { out: 3.1, aside: -2.3, up: 1.35 };
const DOOR_SHOWN = { up: 0.42, size: 0.32 };
// Somebody has left the lamp on.
const PORCH_LAMP = { out: 1.5, aside: -0.9, up: 1.9, color: new THREE.Color(5.0, 3.2, 1.7) };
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
    // Seen over the roofs from the road, like the smoke of any other fire.
    this.smoke = new ChimneySmoke(scene, [this.inYard(...SMOKES_FROM)]);
    this.smoke.mesh.visible = false;
    this.tools = soon(() => new OddTools(scene, village.car));
    this.errand = new SausageErrand(village, { tools: this.tools, pot: this });
    this.talk = new Talk(village);
    this.question = new Question(village);
    this.leida = { name: HOSTS[HOME].name, pitch: HOSTS[HOME].pitch, person: this.fire.leida };
    this.solids = SOLID.map((solid) => ({ ...solid, ...this.inYard(solid.x, 0, solid.z), yaw: PLACE.heading }));
    this.views = SEEN_FROM.map((at) => this.inYard(...at));
    this.looks = Object.fromEntries(Object.entries(LOOKS).map(([when, shapes]) => [when, this.looksAt(shapes)]));
    this.atTable = Object.assign(this.inYard(...TABLE_SHOWN.at), { size: TABLE_SHOWN.size, viewpoint: this.inYard(...TABLE_SHOWN.from) });
    this.atDoor = this.porchLamp = null;
    this.driver = new THREE.Vector3();
    this.steam = new THREE.Vector3();
    surprises.notes.push((id) => this.noteAt(id));
    this.clock = 0;
    this.reset();
  }

  inYard(x, y, z) {
    return this.root.localToWorld(new THREE.Vector3(x, y, z));
  }

  placeBeside({ x, z, turn }) {
    const at = this.inYard(x, 0, z);
    return { x: at.x, z: at.z, heading: PLACE.heading + turn };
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
    this.hush();
    Object.assign(this, { stage, promised: null, lent: [], last: null, guests: null, isLaidDown: false, hasGreeted: false, askedAt: null, steamsAt: 0, cracklesAt: 0, passedOn: 0 });
    this.errand.end();
    this.fire.guests.gather([]);
    this.fire.darken();
    this.smoke.mesh.visible = false;
    this.tools.putAway();
    for (const solid of this.solids) this.car.grid.remove(solid);
  }

  save() {
    const { stage, lent, last, guests, isLaidDown, knowsBetter } = this;
    return { stage, lent, last, guests, isLaidDown, knowsBetter, errand: this.errand.save() };
  }

  restore({ stage, lent, last, guests, isLaidDown, knowsBetter, errand }) {
    if (['away', 'gone'].includes(stage)) {
      this.stage = stage;
      return;
    }
    this.setUp(knowsBetter);
    if (stage === 'over') this.fire.hidden.visible = false;
    Object.assign(this, { stage, lent, last: null, isLaidDown });
    if (guests) this.gather(guests.filter((id) => this.mayLeave(id)));
    if (last && this.mayLeave(last)) this.putBy(last);
    if (isLaidDown) this.tools.layDown(this.toolsAboard, this.root, LAID_DOWN);
    else this.tools.carry(this.toolsAboard);
    this.errand.restore(errand);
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
    return !this.album.found.has(BENDER) || this.comesTonight || this.errand.isFirst;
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
    if (knowsBetter) this.errand.begin();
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
    this.fire.live(dt, { distance, listener: distance < STEAMS.within ? this.listener : null, lights: this.isShown && this.isAboutPostman ? BESIDE_POSTMAN : null });
    this.smoke.mesh.visible = distance < SMOKE_SEEN_WITHIN;
    this.smell(distance);
    this.errand.update(dt, distance);
    if (this.errand.isBack && !this.guests) this.gather(this.company);
    if (this.isAtLastDoor) this.village.limelight.askForLamp(this, this.porchLamp);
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
    this.keepPromise();
    this.hush();
    this.hasGreeted = false;
  }

  hush() {
    this.question.withdraw();
    this.talk.stop();
  }

  get mayAct() {
    return this.isCarStill && this.village.stories.yards.mayAnswer && !this.game.isByHorse;
  }

  smell(distance) {
    if (distance < STEAMS.within && this.clock > this.steamsAt) {
      this.steamsAt = this.clock + STEAMS.every;
      this.puffs.emit(this.fire.steamAt(this.steam), { x: 0.16, y: 0.62, z: 0.08 }, { size: 0.24, growth: 0.46, life: 4.2, alpha: 0.19, gravity: -0.07 });
    }
    if (distance > CRACKLES.within || this.clock < this.cracklesAt) return;
    this.cracklesAt = this.clock + CRACKLES.every * (0.6 + Math.random());
    this.sound.crackle();
  }

  tell(lines, onEnd) {
    this.talk.tell(lines.map((line) => {
      const { by = this.leida, says = line, does } = line;
      return { by, says, does: () => { this.isAtTable = ABOUT_SAUSAGES.includes(says); does?.(); } };
    }), onEnd);
  }

  greet() {
    this.hasGreeted = true;
    this.passenger.perform('perk');
    if (this.stage === 'over') return;
    if (this.errand.isOut) this.tell(LEIDA.hasSent);
    else if (this.errand.isBack) this.welcomeBoth();
    else if (this.knowsBetter) this.welcomeBack();
    else if (this.stage === 'gathered') this.finish();
    else if (this.stage === 'seeking') this.askAgain();
    else this.invite();
  }

  welcomeBack() {
    const [first, second] = pick(LEIDA.knows);
    this.promise([first], second);
  }

  welcomeBoth() {
    this.promise([...this.errand.confession, LEIDA.everyYear], LEIDA.ringForBoth);
  }

  promise(lines, last, ...finds) {
    this.promised = finds;
    this.tell([...lines, { by: this.leida, says: last, does: () => this.keepPromise() }]);
  }

  // Handed over with her last words, or at once to somebody who is driving off already.
  keepPromise() {
    if (!this.promised) return;
    const finds = this.promised;
    this.promised = null;
    this.stage = 'over';
    if (this.errand.isBack) this.errand.takeRing();
    this.fire.hidden.visible = false;
    if (this.lent.length) this.layDown();
    this.sound.sweetLands();
    this.passenger.perform('joy');
    this.purse.add('bloodSausage');
    this.purse.tell(RING_ABOARD);
    for (const find of finds) this.surprises.found.add(find);
  }

  invite() {
    if (this.errands.isBusy) {
      this.tell([LEIDA.hello, LEIDA.straight, LEIDA.isLaden]);
      return;
    }
    const asks = LEIDA.asks(LENDERS[this.nextLender]);
    this.tell([LEIDA.hello, LEIDA.straight, asks], () => this.ask(asks, [
      { says: ANSWERS.fetch, does: () => this.setOut() },
      { says: ANSWERS.what, does: () => this.explain() },
    ]));
  }

  explain() {
    this.tell([LEIDA.explains], () => this.ask(LEIDA.explains, [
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
    this.last = null;
    this.tools.atDoor.clear();
    this.promise([hasBeenFooled ? LEIDA.whatIsThat : LEIDA.whoTold], LEIDA.oneForYou, TOLD_SO, ...(hasBeenFooled ? [BENDER] : []));
  }

  finish() {
    if (!this.guests) this.gather(this.company);
    const speakers = this.guests.slice(0, 2).map((id) => ({ by: { ...KNOWN[id], person: this.fire.guests.people[id].person }, says: KNOWN[id].sent }));
    const [next, ...rest] = [...speakers, { says: LEIDA.eat }];
    const first = this.isLaidDown ? [] : [LEIDA.lookAtThat];
    this.tell([...first, { ...next, does: () => this.layDown() }, ...rest], () => this.ask(LEIDA.eat, [
      { says: ANSWERS.wellBent, does: () => this.promise([], LEIDA.praised, BENDER) },
      { says: ANSWERS.noSuchThing, does: () => this.promise([], LEIDA.hush, BENDER, TOLD_SO) },
    ]));
  }

  layDown() {
    if (this.isLaidDown) return;
    this.isLaidDown = true;
    this.clatter(1.4);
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

  // The well in Rein's yard has to wait while there is a bender to be had.
  get isAtDoor() {
    return Boolean(this.deed) || (this.stage === 'seeking' && this.last !== null && this.awayFrom(this.last) < IN_THE_YARD);
  }

  get isLookingAtYou() {
    return this.errand.isStaring;
  }

  get deed() {
    if (this.isLookingAtYou) return this.errand.deed;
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
    if (isLender && !this.last && !this.lent.includes(host.id)) {
      this.borrowFrom(host.id, by);
      return;
    }
    const next = LENDERS[this.nextLender ?? this.lenders[0]];
    const says = this.lent.includes(host.id) ? ONE_IS_NOT_ENOUGH(next) : PASSED_ON[this.passedOn++ % PASSED_ON.length](next);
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
    this.putBy(this.nearest(free));
  }

  putBy(id) {
    this.last = id;
    const house = houses.find((one) => one.id === id);
    const beside = new Doorway(house);
    const at = beside.before(BY_DOOR.out, BY_DOOR.aside);
    const from = beside.before(DOOR_SEEN_FROM.out, DOOR_SEEN_FROM.aside);
    const lamp = beside.before(PORCH_LAMP.out, PORCH_LAMP.aside);
    const ground = groundHeight(at.x, at.z);
    this.porchLamp = { position: new THREE.Vector3(lamp.x, ground + PORCH_LAMP.up, lamp.z), color: PORCH_LAMP.color, distance: 1 };
    this.atDoor = Object.assign(new THREE.Vector3(at.x, ground + DOOR_SHOWN.up, at.z), { size: DOOR_SHOWN.size, viewpoint: new THREE.Vector3(from.x, ground + DOOR_SEEN_FROM.up, from.z) });
    this.tools.putBy(LENDERS[id].tool, { ...at, y: ground, heading: Math.atan2(house.front.x, house.front.z) });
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
    if (this.errand.isBack) return [...GAVE_TO_POSTMAN, ...Object.keys(KNOWN).filter((id) => !GAVE_TO_POSTMAN.includes(id))].filter(isComing).slice(0, GUESTS - 1);
    return [...[...this.lent].reverse(), ...this.lenders, ...Object.keys(ALSO_THERE)].filter(isComing).slice(0, GUESTS);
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
    if (this.errand.hearHorn()) return true;
    if (!this.isThere || this.distance > HEARS_WITHIN || this.isShown || this.game.isTalking) return false;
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

  // Somebody has stopped where the last one leans.
  get isAtLastDoor() {
    return this.stage === 'seeking' && this.last !== null && this.surprises.host?.id === this.last && this.mayAct;
  }

  get attraction() {
    if (this.isAtLastDoor) return this.atDoor;
    if (!this.isShown) return null;
    if (this.isAtTable && this.talk.isGoing) return this.atTable;
    const look = this.looks[this.isAboutPostman ? 'postman' : this.guests ? 'inCompany' : 'alone'][this.village.camera.aspect < 1 ? 'upright' : 'roomy'];
    return Object.assign(look, { viewpoint: this.viewpoint });
  }

  get isAboutPostman() {
    return this.errand.isSpeaking(this.talk) || (this.errand.isBack && this.stage === 'over');
  }

  placeOf(find) {
    const ofErrand = this.errand.placeOf(find);
    if (ofErrand) return ofErrand;
    if (![BENDER, TOLD_SO].includes(find) || !this.isThere) return null;
    return Object.assign(this.inYard(...PICTURED.at), { viewpoint: this.viewpoint, height: PICTURED.height });
  }

  get spectacle() {
    if (!this.isThere) return [];
    const { distance } = this;
    return [{ x: PLACE.x, z: PLACE.z, distance, seen: distance < 34, isHushed: distance < HEARS_WITHIN }];
  }
}
