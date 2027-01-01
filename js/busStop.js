import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { busStop } from './props.js';
import { villageMaterial } from './lighting.js';
import { isClearAt } from './colliders.js';
import { Villager, AT_EASE } from './villager.js';
import { BusRide } from './busRide.js';
import { ARVO } from './busPeople.js';
import { clamp, damp, wrapAngle } from './util.js';

const CLOSE_ENOUGH = 5;
const CAR_REACH = 1.9;
const NOTICES_WITHIN = 16;
const FORGETS_BEYOND = 26;
const GIVES_UP_PLACE_AT = 13;
const LONGEST_WALK = 30;
const SIDESTEP = { calm: 1.1, pressed: 2.9 };
const MOMENTS = { introduced: 1.2, glances: 8, nods: 15 };
const ASKS_AFTER = 3;
const DRIVES_OFF_AT = 2.5;
const SHOES = 0.62;
const BUMPER = 0.14;
const HANDS_IN_POCKETS = [{ forward: -0.05, out: 0.13, bend: 0.55 }, { forward: -0.05, out: 0.13, bend: 0.55 }];
const MOMENT_LINES = {
  introduced: ['Bussipeatuses seisab mees. Viimane buss käis 1994.', 'A man stands at the bus stop. The last bus was in 1994.'],
  glances: ['Vaatas korraks su rehve. Täna väga jutukas.', 'A quick look at your tyres, not the usual boots. Chatty today.'],
  nods: ['Noogutus! Siinkandis on see sõprus.', 'A nod! Around here, that is friendship.'],
  crowded: ['Viis meetrit. Palun.', 'Five metres. Please.'],
  walks: ['Siis juba parem jala.', 'Rather walk, then.'],
};
const SAY_HELLO = ['Ütlen tere', 'Say hello'];
const HELLO = [
  ['„Tere.“ Selle nädala jutud on nüüd räägitud.', '“Hello.” That is all the talking done for this week.'],
  ['Mütsi alt kostis ohe.', 'There was a sigh from under the hat.'],
];
const QUESTIONS = [
  { answer: ['Millal buss tuleb?', 'When is the bus coming?'], reply: ['„Tuleb.“', '“It is coming.”'] },
  { answer: ['Kindel?', 'Are you sure?'], reply: ['„Viimane käis 1994. Ilus buss.“', '“The last one was in 1994. A beautiful bus.”'] },
  { answer: ['Kuhu see jäi?', 'What happened to it?'], reply: null },
];
const STORY = [
  ['„Juht tuli maha, vaatas sõiduplaani ja jäi ootama.“', '“The driver got off, looked at the timetable and stayed to wait.”'],
  ['„… Mina olen Arvo. Bussijuht.“', '“… I am Arvo. The bus driver.”'],
  ['Arvo: „Buss on lõunas lume all. Ma ei tahtnud tüli teha.“', '“The bus is down south, under the snow. I did not want to be any trouble.”'],
];
const LIFT = ['Viin su ära?', 'Can I give you a lift?'];
const NO_LIFT = ['„Ei, aitäh. Buss tuleb kohe.“', '“No, thank you. The bus will be here any minute.”'];
const KOHUKE = ['Võta kohuke', 'Have a kohuke'];
const THANKS = [['„…“', '“…”'], ['„Aitäh. Keegi pole kolmkümmend aastat midagi pakkunud.“', '“Thank you. Nobody has offered me anything in thirty years.”']];
const TO_THE_BUS = ['Lähme bussi juurde', 'Let us go and find your bus'];
const NOT_BY_HORSE = ['Hobusega bussile järele? Buss solvuks.', 'Fetch a bus with a horse? The bus would take offence.'];
const CAR_IS_FULL = ['Arvo: „Autos on rahvast. Ma ootan. Seda ma oskan.“', '“Your car has people in it. I will wait. I know how.”'];
const SILENCE = ['Vaikime koos', 'Share the silence'];

const isFree = (x, z) => isClearAt(x, z, 0.45);

// The man who waits for the bus. It turns out that the bus waits for him.
export class BusStop {
  constructor(scene, village) {
    const { physics, game, sound, surprises, wildlife, choice, purse } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, wildlife, choice, purse });
    this.person = new Villager(villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.3, ambient: 1.25 }), ARVO);
    scene.add(this.person.root);
    this.ride = new BusRide(village, this.person, ARVO);
    this.furthest = this.walkable();
    this.body = { x: 0, z: 0, r: 0.35, kind: 'soft' };
    this.reset();
  }

  reset() {
    if (this.isAsking) this.choice.close();
    this.distance = Infinity;
    this.along = 0;
    this.speed = 0;
    this.heading = busStop.facing;
    this.company = 0;
    this.seenTonight = new Set();
    this.greetings = 0;
    this.script = [];
    this.isAsking = this.hasTalked = this.hasRefusedLift = false;
    this.ride.reset();
    this.car.grid.remove(this.body);
    this.person.root.visible = this.isHere;
  }

  save() {
    return { isAboard: this.isAboard || this.ride.isUnwell };
  }

  restore({ isAboard }) {
    if (isAboard && this.isHere) this.ride.sitDown();
  }

  get bus() {
    return this.village.bus;
  }

  // Once the bus runs, nobody has to wait for it here.
  get isHere() {
    return !this.bus.memory.isRunning;
  }

  get isAboard() {
    return this.ride.isAboard;
  }

  spot(along) {
    const { queue, tx, tz } = busStop;
    return { x: queue.x + tx * along, z: queue.z + tz * along };
  }

  walkable() {
    let along = 0;
    while (along < LONGEST_WALK && isFree(this.spot(along + 0.5).x, this.spot(along + 0.5).z)) along += 0.5;
    return along;
  }

  get place() {
    return this.spot(this.along);
  }

  get isWaiting() {
    return this.isHere && !this.ride.isOn;
  }

  get attraction() {
    if (this.ride.isOn) return this.ride.attraction;
    if (!this.isWaiting || this.distance > NOTICES_WITHIN || this.company < MOMENTS.introduced) return null;
    const { x, z } = this.place;
    return new THREE.Vector3(x, groundHeight(x, z) + (this.isAsking ? 0.85 : 1.25), z);
  }

  get spectacle() {
    const { x, z } = this.place;
    return this.isWaiting && this.distance < 14 ? [{ x, z, distance: this.distance, seen: true, isHushed: true }] : [];
  }

  update(dt) {
    if (this.ride.isOn) {
      this.car.grid.remove(this.body);
      this.ride.update(dt);
      if (!this.ride.isOn && this.isHere) this.walkBack();
      return;
    }
    if (!this.isHere) return;
    const { x, z } = this.place;
    const { car } = this;
    this.distance = Math.hypot(car.x - x, car.z - z);
    if (this.distance > FORGETS_BEYOND) this.hasTalked = this.hasRefusedLift = false;
    if (this.isAsking && this.isLeftAlone) this.stopAsking();
    if (this.distance > 120) return;
    this.keepDistance(dt);
    this.keepCompany(dt);
    this.talk();
    this.pose(dt);
  }

  // Left standing halfway to the car, he takes his place again.
  walkBack() {
    const { queue, tx, tz } = busStop;
    const { x, z } = this.person.root.position;
    this.along = clamp((x - queue.x) * tx + (z - queue.z) * tz, 0, this.furthest);
    this.heading = this.person.root.rotation.y;
    this.hasTalked = false;
    this.company = 0;
  }

  // Five metres from any other person, measured to the nearest door of the car.
  keepDistance(dt) {
    const { queue, tx, tz } = busStop;
    const carAlong = (this.car.x - queue.x) * tx + (this.car.z - queue.z) * tz;
    const aside = Math.abs((this.car.x - queue.x) * -tz + (this.car.z - queue.z) * tx);
    const wide = CLOSE_ENOUGH + CAR_REACH;
    const isCrowded = this.distance < wide;
    const clearance = Math.sqrt(Math.max(0, wide ** 2 - aside ** 2));
    const goal = clamp(carAlong + clearance > 0 && carAlong < this.along + 2 ? Math.max(0, carAlong + clearance) : 0, 0, this.furthest);
    const hurry = this.distance < wide - 1.5 ? SIDESTEP.pressed : SIDESTEP.calm;
    const wantsToMove = Math.abs(goal - this.along) > 0.15 && (goal > this.along || !isCrowded);
    this.speed = damp(this.speed, wantsToMove ? Math.sign(goal - this.along) * Math.min(hurry, Math.abs(goal - this.along) * 2 + 0.3) : 0, 7, dt);
    this.along = clamp(this.along + this.speed * dt, 0, this.furthest);
    if (isCrowded && this.speed > 0.4) this.happens('crowded');
    if (this.along > GIVES_UP_PLACE_AT) this.happens('walks');
  }

  keepCompany(dt) {
    const isQuiet = this.distance < NOTICES_WITHIN && Math.hypot(this.car.vx, this.car.vz) < 0.5 && Math.abs(this.speed) < 0.2;
    const isBusy = this.choice.isOpen || this.script.length;
    if (!isQuiet) this.company = 0;
    else if (!isBusy) this.company += dt;
    if (isBusy) return;
    for (const [moment, after] of Object.entries(MOMENTS)) if (this.company > after) this.happens(moment);
  }

  // He does it every evening; it is only remarked on the first time.
  happens(moment) {
    if (this.seenTonight.has(moment) || this.game.isTalking) return;
    this.seenTonight.add(moment);
    this.toldAt = this.game.clock;
    this.gesture = moment;
    if (moment === 'nods') this.surprises.found.add('nod');
    const { told } = this.bus.memory;
    if (told.includes(moment)) return;
    this.bus.keepInMind({ told: [...told, moment] });
    this.game.say(...MOMENT_LINES[moment], 5);
  }

  talk() {
    if (this.distance > NOTICES_WITHIN) this.script = [];
    if (this.game.isTalking || this.choice.isOpen) return;
    if (this.script.length) this.sayNext();
    else if (!this.hasTalked && this.company > ASKS_AFTER) this.ask();
  }

  get isLeftAlone() {
    return this.distance > NOTICES_WITHIN || Math.hypot(this.car.vx, this.car.vz) > DRIVES_OFF_AT;
  }

  stopAsking() {
    this.choice.close();
    this.isAsking = false;
  }

  tell(lines, onEnd = () => {}) {
    this.script = lines.map((line, i) => ({ line, onEnd: i === lines.length - 1 ? onEnd : null }));
    this.sayNext();
  }

  sayNext() {
    const { line, onEnd } = this.script.shift();
    this.gesture = 'speaks';
    this.toldAt = this.game.clock;
    this.sound.mumble(3, 118);
    this.game.say(...line, Math.max(2.4, 1.6 + line[0].length * 0.062));
    onEnd?.();
  }

  ask() {
    const { isKnown } = this.bus.memory;
    const options = isKnown ? [this.toTheBus, this.silence] : [this.question, ...(this.hasRefusedLift ? [] : [this.lift]), ...(this.purse.count('kohuke') ? [this.kohuke] : []), this.silence];
    this.isAsking = true;
    this.choice.ask(options.map(({ answer }) => answer), (index) => {
      this.isAsking = false;
      options[index].pick();
    });
  }

  get question() {
    const { asked } = this.bus.memory;
    const { answer, reply } = QUESTIONS[asked];
    return { answer, pick: () => (reply ? this.tell([reply], () => this.bus.keepInMind({ asked: asked + 1 })) : this.confess()) };
  }

  get lift() {
    return { answer: LIFT, pick: () => {
      this.hasRefusedLift = true;
      this.tell([NO_LIFT]);
    } };
  }

  get kohuke() {
    return { answer: KOHUKE, pick: () => {
      this.purse.take('kohuke');
      this.sound.wrapper();
      this.confess(THANKS);
    } };
  }

  get silence() {
    return { answer: SILENCE, pick: () => { this.hasTalked = true; } };
  }

  get toTheBus() {
    return { answer: TO_THE_BUS, pick: () => {
      this.hasTalked = true;
      if (this.game.isByHorse) this.tell([NOT_BY_HORSE]);
      else if (this.village.isCarFull) this.tell([CAR_IS_FULL]);
      else this.ride.begin();
    } };
  }

  confess(before = []) {
    this.tell([...before, ...STORY], () => this.bus.keepInMind({ isKnown: true }));
  }

  hearHorn() {
    if (!this.isWaiting || this.distance > NOTICES_WITHIN) return false;
    this.answerWith('startled');
    return true;
  }

  get deed() {
    if (!this.isWaiting || this.isLeftAlone || this.greetings) return null;
    return { says: SAY_HELLO, does: () => this.answerWith('nods') };
  }

  answerWith(gesture) {
    this.surprises.found.add('hello');
    this.company = Math.min(this.company, MOMENTS.introduced);
    this.gesture = gesture;
    this.toldAt = this.game.clock;
    if (this.greetings === 0) this.sound.mumble(2, 118);
    else this.sound.sigh();
    this.game.say(...HELLO[Math.min(this.greetings++, HELLO.length - 1)], 4.8);
  }

  pose(dt) {
    const { person, car } = this;
    const { x, z } = this.place;
    const walking = Math.abs(this.speed) > 0.25;
    const alongRoad = Math.atan2(busStop.tx, busStop.tz) + (this.speed < 0 ? Math.PI : 0);
    this.heading += clamp(wrapAngle((walking ? alongRoad : busStop.facing) - this.heading), -4 * dt, 4 * dt);
    const toCar = clamp(wrapAngle(Math.atan2(car.x - x, car.z - z) - this.heading), -1.1, 1.1);
    const since = this.game.clock - (this.toldAt ?? -99);
    const isGlancing = this.gesture === 'glances' && since < 1.6;
    const isNodding = this.gesture === 'nods' && since > 0.5 && since < 1.7;
    const isStartled = this.gesture === 'startled' && since < 0.9;
    const isSpeaking = this.gesture === 'speaks' && since < 2.2;
    const nod = isNodding ? 0.10 + 0.28 * Math.sin((since - 0.5) * 5.2) : isGlancing ? 0.38 : isStartled ? -0.05 : isSpeaking ? 0.10 + 0.05 * Math.sin(since * 9) : this.isAsking ? BUMPER : SHOES;
    person.wanted = { ...AT_EASE, lean: 0.05, nod, turn: isNodding || isGlancing || isStartled || isSpeaking ? toCar : 0, arms: HANDS_IN_POCKETS };
    if (person.update(dt, Math.abs(this.speed))) this.wildlife.tracks.stampPrint(x, z, this.heading, 0.26, 0.10);
    person.placeAt(x, groundHeight(x, z) + 0.02, z, this.heading);
    car.grid.remove(this.body);
    car.grid.add(Object.assign(this.body, { x, z }));
  }
}
