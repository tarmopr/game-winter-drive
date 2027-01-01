import * as THREE from 'three';
import { busStop } from './props.js';
import { BusModel, AXLES, BUS_BODY, BUS_BOX, DOORSTEP, HEADLAMPS_AT } from './busModel.js';
import { LOST_OFF_CENTRE, lostBus } from './lostBus.js';
import { Snowdrift } from './snowdrift.js';
import { RoadVehicle, LANE_OFF_CENTRE, alongMainRoadAt, poseAt, roadBetween } from './traffic.js';
import { recall, remember } from './storage.js';
import { clamp, damp, lerp, smoothstep, wrapAngle } from './util.js';

const CRUISES = 9;
const LEAVES_SIGHT_AT = 145;
const APPEARS_BEYOND = 110;
const COMES_FROM = 130;
const CLEAR_OF_TRAFFIC = 16;
const COMES_EVERY = [70, 130];
const COMES_AFTER_START = [20, 45];
const STOP_OFF_CENTRE = 2.55;
const SLOWS_WITHIN = 26;
const PULLS_IN_OVER = [3, 18];
const STAYS = 7.5;
const DOOR_CLOSES_AT = 5.6;
const SEEN_AT_STOP = 45;
const STRAIGHT_FOR = 7;
const MERGES_OVER = 17;
const NOTICED_WITHIN = 13;
const HEARS_WITHIN = 30;
const HEARD_WITHIN = 70;
const TOUCHES_WITHIN = 7;
const GREETS_FOR = 2.6;
const LOSES_PATIENCE_AFTER = 2.5;
const DRIFT_BODY = { hx: 1.9, hz: 4.5 };
const COUGHS_AT = [0.5, 2.3];
const STARTS_AT = 4.1;
const SNOW_SLIDES_FOR = 2.4;
const DOOR_OPENS_AT = 7;
const SETS_OFF_AFTER = 5.2;
const BUS_FILLS = 2.6;
const GLOWS_AT = 3.7;
const BRAKES_FROM = 0.6;
const WAITS_WITHIN = 24;
const WAITING_AFTER = 5;
const HAS_WAITED_AFTER = 10;
const COMES_FOR_WAITER = [6, 9];
const STOPS_BEHIND_WITHIN = 24;
const LAMP_COLOR = new THREE.Color(6.4, 5.4, 3.9);

const IS_IT_A_DRIFT = ['Suur lumehang. Sellel on tagatuli.', 'A large snowdrift. It has a tail light.'];
const DRIFT_ANSWERS = ['Hang vastas. Väga vaikselt.', 'The snowdrift answered. Very quietly.'];
const HAS_COME = ['Buss tuli.', 'The bus has come.'];
const NEXT_STOP = ['Arvo: „Järgmine peatus: Härmaküla. Hoidke kinni.“', '“Next stop: Härmaküla. Hold on.”'];
const ON_TIME = ['Buss tuli õigel ajal. Kolmkümmend aastat hiljem.', 'The bus was on time. Thirty years later.'];
const RAISE_FINGER = ['Tõstan ühe sõrme', 'Lift one finger'];
const KNOCK_ON_DRIFT = ['Koputan hangele', 'Knock on the snowdrift'];
const LIFTS_FINGER = ['Arvo tõstis ühe sõrme roolilt. Vana sõprus.', 'Arvo lifted one finger off the wheel. An old friendship.'];
const BLOCKED = ['Arvo: „Buss ei oota.“ … Buss ootab.', '“The bus does not wait.” … The bus is waiting.'];
const TOUCHED = ['Arvo: „Viis meetrit. Palun.“', '“Five metres. Please.”'];

const WAITS_FOR_BUS = ['Muri istub ja ootab ka. Peatuses ei küsita, millal.', 'Muri sits and waits too. At a bus stop you do not ask when.'];
const HANDS_OVER = [
  ['Arvo: „Sa ootasid. Ma tean, mis tunne see on.“', '“You waited. I know what that is like.”'],
  ['Arvo: „Siin on varuvõti. Kolmkümmend aastat taskus. Üle ei ole ma veel jõudnud anda.“', '“Here is the spare key. Thirty years in my pocket. I never got round to handing it over.”'],
];

const between = ([least, most]) => lerp(least, most, Math.random());

// The last bus of 1994. It sleeps in a snowdrift until its driver comes back, and then runs every evening.
export class Bus extends RoadVehicle {
  constructor(scene, village) {
    super(village, new BusModel(village.environment), { box: BUS_BOX, body: BUS_BODY, axles: AXLES, nose: BUS_BODY.hz, exhaust: new THREE.Vector3(0.7, 0.43, -3.5) });
    this.choice = village.choice;
    this.chase = village.chase;
    this.memory = { isRunning: false, isKnown: false, asked: 0, told: [], hasStopped: false, wasOnTime: false, hasGreeted: false, hasGivenKey: false, ...recall('bus') };
    this.stopAlong = alongMainRoadAt(busStop.queue) - busStop.direction * DOORSTEP.z;
    this.landmark = { x: lostBus.x, z: lostBus.z, isShown: false };
    village.game.landmarks.push(this.landmark);
    this.direction = lostBus.direction;
    scene.add(this.model.root);
    this.park();
    this.drift = new Snowdrift(scene, village.materials, this.model.root);
    this.reset();
  }

  reset() {
    this.greetsUntil = this.hasGrumbled = this.hasKnocked = this.hasWondered = this.hasComplained = this.hasSatDown = false;
    this.lamps = this.openness = this.brakes = 0;
    this.last = null;
    this.waitedFor = 0;
    this.handover = [];
    this.hasServed = false;
    this.isDriven = false;
    this.drift.settle(this.memory.isRunning ? 0 : 1);
    if (this.memory.isRunning) this.goAway(COMES_AFTER_START);
    else this.fallAsleep();
  }

  save() {
    return null;
  }

  keepInMind(news) {
    Object.assign(this.memory, news);
    remember('bus', this.memory);
  }

  park() {
    Object.assign(this, { along: lostBus.along, offCentre: LOST_OFF_CENTRE, turn: 0 });
    this.place();
  }

  fallAsleep() {
    this.state = 'asleep';
    this.model.root.visible = true;
    Object.assign(this.body, DRIFT_BODY);
    this.park();
  }

  // There is only one bus, and now somebody else is driving it. And it does not queue behind a tractor or a horse, or take part in a race.
  makeRoom() {
    const { borrowedBus, tractor } = this.village.stories;
    if (this.isOnTheRoad && (borrowedBus.isOut || tractor.isOut || this.game.race || this.game.isByHorse)) this.goAway();
  }

  goAway(returnsIn = COMES_EVERY) {
    this.state = 'away';
    this.handover = [];
    this.returnsAt = this.clock + between(returnsIn);
    Object.assign(this.body, BUS_BODY);
    this.hide();
    this.sound.hearBus(0, 0);
  }

  get isOnTheRoad() {
    return this.isHere && this.state !== 'asleep';
  }

  get isServing() {
    return this.state === 'atStop';
  }

  get spectacle() {
    return this.isOnTheRoad ? super.spectacle : [];
  }

  get attraction() {
    if (this.handover.length || this.isHandingOver) return Object.assign(this.model.root.localToWorld(new THREE.Vector3(0.5, 1.8, 2.4)), { size: BUS_FILLS });
    if (this.state === 'waking') return Object.assign(this.model.root.localToWorld(new THREE.Vector3(0, 1.4, 1)), { size: BUS_FILLS });
    return this.isWonderedAt ? this.model.root.localToWorld(new THREE.Vector3(0.6, 1.2, -3)) : null;
  }

  get isWonderedAt() {
    return this.state === 'asleep' && this.distance < NOTICED_WITHIN && this.clock < this.wondersUntil;
  }

  // A place seen from the bus: to its left, and ahead.
  beside(left, ahead) {
    const { x, z } = this.model.root.localToWorld(new THREE.Vector3(left, 0, ahead));
    return { x, z };
  }

  update(dt) {
    this.clock += dt;
    this.makeRoom();
    if (this.isHere) this.distance = Math.hypot(this.body.x - this.car.x, this.body.z - this.car.z);
    this.noticeWaiting(dt);
    this[this.state](dt);
    this.showOnMap();
    if (!this.isHere) return;
    this.moveOnSprings(dt);
    this.model.live(dt, { isGreeting: this.clock < this.greetsUntil, car: this.model.root.worldToLocal(new THREE.Vector3(this.car.x, 0, this.car.z)) });
    this.model.show({ lamps: this.lamps, brakes: this.brakes, openness: this.openness, isFull: this.memory.hasStopped, isDriven: this.isDriven, elsewhere: [...this.village.evenings.aboard, ...this.village.stories.traffic.out, ...this.village.stories.calendar.out, ...this.village.stories.sausages.out] });
    this.light();
    if (this.isOnTheRoad) this.sound.hearBus(this.lamps * clamp(1 - this.distance / HEARD_WITHIN, 0, 1), this.speed);
  }

  moveOnSprings(dt) {
    if (dt <= 0) return;
    const { yaw } = this.body;
    const last = this.last ?? { yaw, speed: this.speed };
    this.last = { yaw, speed: this.speed };
    const acceleration = (this.speed - last.speed) / dt;
    this.brakes = damp(this.brakes, acceleration < -BRAKES_FROM || (this.isDriven && this.speed < 0.1) ? this.lamps : 0, 12, dt);
    this.model.sway(dt, { speed: this.speed, yawRate: wrapAngle(yaw - last.yaw) / dt, acceleration });
  }

  place(turn) {
    super.place(turn);
    this.model.follow();
  }

  // Somebody who stands still at the stop for no other reason.
  noticeWaiting(dt) {
    const { queue } = busStop;
    const isWaiting = this.memory.isRunning && !this.memory.hasGivenKey && !this.isRoadTaken && this.isCarStill && Math.hypot(this.car.x - queue.x, this.car.z - queue.z) < WAITS_WITHIN;
    this.waitedFor = isWaiting ? this.waitedFor + dt : 0;
    if (this.state !== 'away' || this.waitedFor < WAITING_AFTER || this.hasSatDown || this.game.isTalking) return;
    this.hasSatDown = true;
    this.returnsAt = Math.min(this.returnsAt, this.clock + between(COMES_FOR_WAITER));
    this.game.say(...WAITS_FOR_BUS, 5);
  }

  showOnMap() {
    const { x, z } = this.body;
    Object.assign(this.landmark, { x, z, isShown: this.isHere && (this.memory.isKnown || this.isOnTheRoad) });
  }

  light() {
    if (this.state === 'asleep') return;
    this.castShadow();
    this.shine(HEADLAMPS_AT, LAMP_COLOR.clone().multiplyScalar(this.lamps));
    this.model.root.localToWorld(this.glow.position.copy(HEADLAMPS_AT).setZ(GLOWS_AT));
    this.glow.color.copy(LAMP_COLOR).multiplyScalar(0.35 * this.lamps);
  }

  asleep() {
    if (this.hasWondered || this.distance > NOTICED_WITHIN || !this.isCarStill || this.game.isTalking || this.choice.isOpen) return;
    this.hasWondered = true;
    this.wondersUntil = this.clock + 5;
    this.game.say(...IS_IT_A_DRIFT, 5);
  }

  get deed() {
    if (!this.isCarStill || this.distance > NOTICED_WITHIN) return null;
    if (this.state === 'asleep') return this.hasKnocked ? null : { says: KNOCK_ON_DRIFT, does: () => this.answerFromUnderSnow() };
    return this.isDriven && this.isHere && this.clock > this.greetsUntil ? { says: RAISE_FINGER, does: () => this.greetBack() } : null;
  }

  hearHorn() {
    if (this.state === 'asleep') return this.answerFromUnderSnow();
    if (!this.isDriven || !this.isHere || this.distance > HEARS_WITHIN) return false;
    this.greetBack();
    return true;
  }

  greetBack() {
    this.greetsUntil = this.clock + GREETS_FOR;
    this.sound.busHorn({ delay: 0.6, strength: 0.6 });
    for (const find of ['hello', 'nod']) this.surprises.found.add(find);
    if (!this.memory.hasGreeted && !this.game.isTalking) {
      this.keepInMind({ hasGreeted: true });
      this.game.say(...LIFTS_FINGER, 4.8);
    }
  }

  answerFromUnderSnow() {
    if (this.distance > HEARS_WITHIN) return false;
    this.sound.busHorn({ delay: 1.1, strength: 0.16 });
    this.hasWondered = this.hasKnocked = true;
    this.wondersUntil = this.clock + 4.5;
    this.game.say(...DRIFT_ANSWERS, 4.5);
    return true;
  }

  wake() {
    this.keepInMind({ isRunning: true });
    this.state = 'waking';
    this.wokeAt = this.clock;
    this.isDriven = false;
  }

  get isReadyForDriver() {
    return this.state === 'waking' && this.openness > 0.9;
  }

  waking(dt) {
    this.model.passengers.admitNext();
    const before = this.clock - this.wokeAt - dt;
    const since = before + dt;
    const reaches = (moment) => before < moment && since >= moment;
    for (const moment of COUGHS_AT) {
      if (reaches(moment)) this.sound.busCoughs();
      if (since > moment && since < moment + 1.3) this.tremble(dt);
    }
    if (reaches(STARTS_AT)) this.shakeSnowOff();
    const coughs = COUGHS_AT.some((moment) => since > moment && since < moment + 1.2);
    const wanted = since > STARTS_AT ? 1 : coughs ? 0.25 + 0.2 * Math.sin(since * 23) : 0;
    this.lamps = damp(this.lamps, wanted, 9, dt);
    if (since > STARTS_AT) this.slideSnow(1 - smoothstep(STARTS_AT + 0.2, STARTS_AT + SNOW_SLIDES_FOR, since), dt);
    if (reaches(DOOR_OPENS_AT)) this.sound.airDoor();
    this.openness = damp(this.openness, since > DOOR_OPENS_AT ? 1 : 0, 5, dt);
  }

  tremble(dt) {
    this.model.body.position.y = 0.012 * Math.sin(this.clock * 48);
    if (Math.random() < dt * 16) this.puffExhaust();
  }

  shakeSnowOff() {
    this.sound.thump(3);
    this.chase.shake = 0.5;
    this.passenger.perform('perk');
    Object.assign(this.body, BUS_BODY);
    this.place();
  }

  slideSnow(left, dt) {
    this.tremble(dt);
    this.drift.settle(left);
    if (left <= 0 || Math.random() > dt * 60) return;
    const side = Math.random() < 0.5 ? 1 : -1;
    const at = this.model.root.localToWorld(new THREE.Vector3(side * 1.4, 0.6 + 2.1 * left, (Math.random() - 0.5) * 6.4));
    this.puffs.emit(at, { x: (Math.random() - 0.5) * 1.4, y: 0.5, z: (Math.random() - 0.5) * 1.4 }, { size: 0.35, growth: 0.9, life: 1.5, alpha: 0.34, gravity: 1.2 });
  }

  // The driver has climbed in.
  setOff() {
    Object.assign(this, { state: 'departing', isDriven: true, departsAt: this.clock + SETS_OFF_AFTER, travelled: 0, blockedFor: 0 });
    this.sound.airDoor();
    this.sound.busHorn({ delay: 1 });
    this.surprises.found.add('bus');
    this.passenger.perform('joy');
    this.game.say(...HAS_COME, 4.2);
  }

  departing(dt) {
    this.openness = damp(this.openness, 0, 5, dt);
    this.tremble(dt);
    if (this.clock < this.departsAt) return;
    this.state = 'leaving';
    this.game.say(...NEXT_STOP, 4.6);
  }

  leaving(dt) {
    const metres = this.driveOn(dt, CRUISES);
    this.travelled += metres;
    const merged = smoothstep(STRAIGHT_FOR, STRAIGHT_FOR + MERGES_OVER, this.travelled);
    this.steerTo(lerp(LOST_OFF_CENTRE, LANE_OFF_CENTRE, merged), metres, dt);
    if (merged === 1) this.state = 'driving';
  }

  // Waits for whoever stands in the road, and says so once.
  driveOn(dt, wanted) {
    const isBlocked = this.isAhead(this.car);
    this.blockedFor = isBlocked && this.speed < 0.5 ? this.blockedFor + dt : 0;
    if (this.blockedFor > LOSES_PATIENCE_AFTER && !this.hasGrumbled && !this.game.isTalking) {
      this.hasGrumbled = true;
      this.sound.busHorn();
      this.game.say(...BLOCKED, 5);
    }
    this.model.body.position.y = 0.010 * Math.sin(this.clock * 7) * clamp(this.speed / 5, 0.15, 1);
    return this.advance(dt, this.isHeldUp ? 0 : wanted);
  }

  driving(dt) {
    const left = roadBetween(this.along, this.stopAlong, this.direction);
    const since = roadBetween(this.stopAlong, this.along, this.direction);
    const wanted = left < SLOWS_WITHIN ? clamp(left * 0.42, 0.5, CRUISES) : CRUISES;
    const metres = this.driveOn(dt, wanted);
    const pulledIn = 1 - smoothstep(...PULLS_IN_OVER, Math.min(left, since));
    this.steerTo(lerp(LANE_OFF_CENTRE - this.goRoundSlowOnes(dt), STOP_OFF_CENTRE, pulledIn), metres, dt);
    if (since > SLOWS_WITHIN && left > SLOWS_WITHIN) this.hasServed = false;
    const isStoppedByWaiter = this.waitedFor > 0 && this.blockedFor > 0.6 && left < STOPS_BEHIND_WITHIN;
    if (!this.hasServed && (left < 0.4 || isStoppedByWaiter)) this.halt();
    else if (this.distance > LEAVES_SIGHT_AT) this.goAway();
  }

  halt() {
    Object.assign(this, { state: 'atStop', stoppedAt: this.clock, speed: 0, hasServed: true });
    this.sound.airDoor();
    if (this.waitedFor > HAS_WAITED_AFTER) {
      this.handover = [...HANDS_OVER];
      this.greetsUntil = this.clock + STAYS;
    }
    if (this.memory.wasOnTime || this.distance > SEEN_AT_STOP || this.game.isTalking) return;
    this.keepInMind({ wasOnTime: true });
    this.game.say(...ON_TIME, 5.5);
  }

  // The key changes hands with the last word.
  handOverKey() {
    if (!this.handover.length || this.game.isTalking || this.clock < this.stoppedAt + 1) return;
    this.sound.mumble(5, 118);
    this.game.say(...this.handover.shift(), 5.2);
    this.stoppedAt = this.clock;
    if (this.handover.length) return;
    this.keepInMind({ hasGivenKey: true });
    this.surprises.found.add('spare key');
  }

  get isHandingOver() {
    return this.state === 'atStop' && this.memory.hasGivenKey && this.clock < this.greetsUntil;
  }

  atStop(dt) {
    if (this.distance > SEEN_AT_STOP) this.handover = [];
    this.handOverKey();
    const since = this.clock - this.stoppedAt;
    this.openness = damp(this.openness, since < DOOR_CLOSES_AT ? 1 : 0, 5, dt);
    this.tremble(dt);
    if (since < STAYS) return;
    this.keepInMind({ hasStopped: true });
    this.openness = 0;
    this.along += this.direction * 0.5;
    this.state = 'driving';
  }

  away() {
    if (this.memory.isRunning) this.model.passengers.admitNext();
    if (this.clock < this.returnsAt || this.isRoadTaken) return;
    const from = alongMainRoadAt(this.car);
    for (let behind = COMES_FROM; behind < COMES_FROM * 2; behind += 10) {
      const along = from - this.direction * behind;
      const { x, z } = poseAt(along, this.direction, LANE_OFF_CENTRE);
      const isAtStop = Math.min(roadBetween(along, this.stopAlong, this.direction), roadBetween(this.stopAlong, along, this.direction)) < SLOWS_WITHIN;
      if (isAtStop || Math.hypot(x - this.car.x, z - this.car.z) < APPEARS_BEYOND || this.village.stories.traffic.isWithin(CLEAR_OF_TRAFFIC, x, z)) continue;
      this.appear(along);
      return;
    }
    this.returnsAt = this.clock + 5;
  }

  get isRoadTaken() {
    const { stories, evenings, game } = this.village;
    return stories.borrowedBus.isOut || stories.tractor.isOut || !['driving', 'finished'].includes(game.state) || stories.moose.isHere || stories.shopVan.isHere || Boolean(evenings.stage) || game.isRoadTaken;
  }

  appear(along) {
    Object.assign(this, { state: 'driving', along, offCentre: LANE_OFF_CENTRE, turn: 0, speed: CRUISES, lamps: 1, openness: 0, isDriven: true, blockedFor: 0 });
    this.model.root.visible = true;
    this.place();
  }

  hit(impact) {
    if (!this.isDriven || !this.isHere || impact < 1.2 || this.distance > TOUCHES_WITHIN || this.hasComplained || this.game.isTalking) return;
    this.hasComplained = true;
    this.game.say(...TOUCHED, 4);
  }
}
