import * as THREE from 'three';
import { DRIVERS } from './drivers.js';
import { FrontDoor } from './frontDoor.js';
import { Hosts } from './hosts.js';
import { houses } from './layout.js';
import { NeighbourCar } from './neighbourCar.js';
import { soon } from './tailor.js';
import { Traveller } from './traveller.js';
import { clamp, lerp } from './util.js';
import { Visitor } from './visitor.js';

const FIRST_TRACK_SLOT = 40;
const AT_ONCE = 3;
const ON_QUIET_ROADS = 1;
const [AT_HOME_FOR, FIRST_LEAVES_AFTER, VISITS_FOR] = [[35, 110], [8, 75], [50, 130]];
const ALREADY_UNDER_WAY = [16, 30];
const REHEARSES_IN = 0.1;
const YARD_IS_TAKEN_WITHIN = 13;
const STARTS_UP_FOR = 2.2;
const TALKS_WITHIN = 48;
const TALKS_ON_FOOT_WITHIN = 9;
const OFF_THE_WAY = 4.6;
const STOOD_FOR = 0.8;
const BRAKES_GENTLY = 1.3;
const HAS_STOPPED = 0.15;
const WAITS_FOR_TURN = 8;
const LINE_STAYS = 5.4;
const LEAVES_AFTER_LINE = 0.6;
const TALKS_AGAIN_AFTER = 75;
const GREETS_WITHIN = 13;
const GREETS_FOR = 1.8;
const HEARS_HORN_WITHIN = 26;
const HAILED_FOR = 9;
const LOSES_PATIENCE_AFTER = 7;
const GETS_THERE_SOMEHOW = { after: 25, beyond: 90 };
const TOUCHES_WITHIN = 4.6;
const HEARD_WITHIN = 60;
const SEEN_WITHIN = 34;
const FACE_FILLS = 0.52;

const IN_THE_WAY = ['Sa seisad mul ees. Mul on aega, ma lihtsalt mainin.', 'You are in my way. I have time, I am only mentioning it.'];
const TOUCHED = ['Pole hullu. See mõlk oli seal juba enne.', 'No harm done. That dent was there before.'];

const between = ([least, most]) => lerp(least, most, Math.random());
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const homeOf = new Map(houses.map((house) => [house.id, house]));

// One neighbour with a car: at home, on the way, or on a visit.
class Neighbour {
  constructor(traffic, who, trackSlots) {
    const { village } = traffic;
    Object.assign(this, { who, village, traffic });
    this.traveller = new Traveller(village, { cruises: who.cruises, stance: who.car.dynamics.stance });
    this.car = new NeighbourCar(village.scene, village, who, trackSlots);
    this.visitor = new Visitor(traffic, who, this.car);
    this.reset();
  }

  reset() {
    Object.assign(this, { trips: 0, told: 0, driven: 0, talksAgainAt: 0, greetsUntil: 0, hailedUntil: 0, isTalking: false, hasGreeted: false, hasMentionedIt: false, hasComplained: false, hasTold: false });
    this.stayAt(this.who.home, between(FIRST_LEAVES_AFTER));
  }

  stayAt(id, seconds) {
    this.goesTo = this.startsAt = null;
    this.traveller.parkAt(id);
    this.rests = seconds;
    this.car.place(this.traveller.body);
    this.visitor.beInside();
  }

  get isAtHome() {
    return this.traveller.isParked && this.traveller.at === this.who.home;
  }

  get isDriving() {
    return !this.traveller.isParked;
  }

  // In the garage of the player, whose car it is tonight.
  get isLentOut() {
    return !this.who.hasSpareCars && this.isAtHome && this.village.car.car.id === this.who.car.id;
  }

  get place() {
    return this.traveller.body;
  }

  get distance() {
    if (this.visitor.isOnFoot) return this.visitor.distance;
    const { physics } = this.village;
    return Math.hypot(physics.x - this.place.x, physics.z - this.place.z);
  }

  // Busy with a trip, from the front door at one end to the one at the other.
  get isUnderWay() {
    return this.isDriving || this.startsAt !== null || !this.visitor.isInside;
  }

  setOff(to) {
    this.goesTo = to;
    this.traffic.hosts.expectVisitorAt(to);
    this.visitor.comeOut(this.traveller.at);
  }

  // As if somebody had already come out of the house.
  setOffFromCar(to) {
    this.visitor.beInCar();
    this.setOff(to);
  }

  // Wherever they are tonight, they come out on the road. Only for when nobody can see it.
  beUnderWay() {
    if (this.isDriving) return;
    const { home, errands: [to] } = this.who;
    this.stayAt(home, 0);
    this.setOffFromCar(to);
    this.driven = 0;
    this.traveller.setOff(to);
  }

  update(dt) {
    const { traveller, who } = this;
    if (this.visitor.isInside) this.rests -= dt;
    this.visitor.update(dt);
    if (this.goesTo && traveller.isParked && this.visitor.isInCar && !this.village.game.race) this.startUp(dt);
    if (this.goesTo) this.car.model.prepareDoor();
    this.driven += Math.abs(traveller.update(dt));
    if (traveller.blockedFor > GETS_THERE_SOMEHOW.after && this.distance > GETS_THERE_SOMEHOW.beyond) traveller.parkAt(traveller.to);
    if (traveller.isParked && this.goesTo === traveller.at && this.driven > 0) this.arrive();
    if (this.isLentOut) {
      if (!this.visitor.isInside) this.visitor.beInside();
      traveller.takeAway();
      this.car.hide();
      this.isAway = true;
      return;
    }
    if (this.isAway) {
      this.isAway = false;
      traveller.settle();
    }
    const isManned = this.visitor.isInCar;
    this.visitor.isTalking = this.isTalking && !isManned;
    this.car.live(dt, traveller, { isManned, hasLampsOn: isManned && !this.isDark, isGreeting: !this.isTalking && this.greetsUntil > this.village.time, isTalking: this.isTalking, areEyesShut: this.isTalking && this.saysWith === 'eyes shut' });
  }

  startUp(dt) {
    if (this.startsAt === null) Object.assign(this, { startsAt: STARTS_UP_FOR, driven: 0, hasMentionedIt: false });
    this.startsAt -= dt;
    if (this.startsAt > 0) return;
    this.startsAt = null;
    this.traveller.setOff(this.goesTo);
  }

  arrive() {
    this.goesTo = null;
    this.driven = 0;
    this.trips++;
    this.car.place(this.traveller.body);
    this.visitor.goIn(this.traveller.at);
    this.rests = between(this.isAtHome ? AT_HOME_FOR : VISITS_FOR);
    if (this.isAtHome && !this.car.isDrawn) this.car.paint(this.paintOfTrip);
  }

  get paintOfTrip() {
    const { paints } = this.who.car;
    return paints[this.trips % paints.length];
  }

  // Lamps off near home, and in a yard where one only waits.
  get isDark() {
    if (this.traveller.isParked && this.startsAt === null) return true;
    const { setsOutDark = 0, home } = this.who;
    const metresHome = this.traveller.to === home && this.traveller.track ? this.traveller.track.length - this.traveller.metres : Infinity;
    return Math.min(this.traveller.at === home ? this.driven : Infinity, metresHome) < setsOutDark;
  }

  nextLine() {
    const { lines, toOwner, car } = this.who;
    if (!this.hasTold && this.village.car.car.id === car.id) {
      this.hasTold = true;
      return toOwner;
    }
    return lines[this.told++ % lines.length];
  }
}

// The neighbours who drive. Each has a home, a car and errands, and the village knows at any time where they are, whether anybody sees them or not.
export class VillageTraffic {
  constructor(scene, village) {
    Object.assign(this, { village, player: village.physics, game: village.game, sound: village.sound, choice: village.choice });
    this.hosts = new Hosts(scene);
    this.doors = new Map();
    this.neighbours = DRIVERS.map((who, i) => soon(() => new Neighbour(this, who, [FIRST_TRACK_SLOT + 2 * i, FIRST_TRACK_SLOT + 2 * i + 1])));
    const travellers = this.neighbours.map(({ traveller }) => traveller);
    travellers.forEach((traveller, i) => Object.assign(traveller, { others: travellers.filter((other) => other !== traveller), goFirst: travellers.slice(0, i) }));
    village.surprises.notes.push((id) => this.noteOnDoorOf(id));
    this.stoodFor = 0;
    this.reset();
  }

  reset() {
    this.talking = null;
    for (const neighbour of this.neighbours) neighbour.reset();
    this.letOneBeUnderWay();
    for (const { car, traveller } of this.neighbours) car.live(0, traveller, { isManned: false, hasLampsOn: false, isGreeting: false, isTalking: false, areEyesShut: false });
  }

  // The pub has a door already, for everybody who goes there on foot.
  doorOf(id) {
    const house = homeOf.get(id);
    if (house.type === 'pub') return this.village.stories.pastor.pubDoor;
    if (!this.doors.has(id)) this.doors.set(id, new FrontDoor(this.village, house));
    return this.doors.get(id);
  }

  letOneBeUnderWay() {
    const free = this.neighbours.filter((neighbour) => this.mayLeave(neighbour));
    if (!free.length) return;
    const early = pickOne(free);
    const to = this.errandFor(early);
    if (!to) return;
    early.setOffFromCar(to);
    const seconds = between(ALREADY_UNDER_WAY);
    for (let passed = 0; passed < seconds; passed += REHEARSES_IN) early.update(REHEARSES_IN);
  }

  save() {
    return Object.fromEntries(this.neighbours.map(({ who, traveller, trips, told }) => [who.id, { at: traveller.to ?? traveller.at, trips, told }]));
  }

  restore(saved) {
    for (const neighbour of this.neighbours) {
      const { at, trips, told } = saved[neighbour.who.id] ?? {};
      if (!at) continue;
      Object.assign(neighbour, { trips, told, driven: 0 });
      neighbour.stayAt(at, between(FIRST_LEAVES_AFTER));
    }
  }

  // Whoever is expected at the own gate tonight, or sits in the player's car, does not drive off.
  isNeededAt(home) {
    const { evenings, errands, game } = this.village;
    const { evening, aboard, carriesPeople } = evenings;
    const isStop = evening.stops.some(({ id }) => id === home);
    return aboard.includes(home) || (isStop && carriesPeople) || game.expects(home) || errands.current?.to === home;
  }

  isVisited(home) {
    return this.neighbours.some(({ who, traveller, goesTo }) => who.home !== home && (traveller.at === home || traveller.to === home || goesTo === home));
  }

  mayLeave(neighbour) {
    const { home } = neighbour.who;
    return !neighbour.isLentOut && !(neighbour.isAtHome && (this.isNeededAt(home) || this.village.stories.sausages.out.includes(home)));
  }

  isExpectingParcel(id) {
    const { evenings, game } = this.village;
    return evenings.aboard.includes(id) || game.expects(id);
  }

  // Nobody drives into a yard, or out of one, while somebody else stands in the drive.
  isYardFree(id, except) {
    const { yard, gate } = homeOf.get(id);
    const isIn = ({ x, z }) => Math.min(Math.hypot(x - yard.x, z - yard.z), Math.hypot(x - gate.x, z - gate.z)) < YARD_IS_TAKEN_WITHIN;
    return !isIn(this.player) && this.neighbours.every((other) => other === except || (!isIn(other.place) && other.goesTo !== id));
  }

  errandFor(neighbour) {
    const { who, trips } = neighbour;
    const { surprises } = this.village;
    if (!neighbour.isAtHome) return who.home;
    const errands = who.errands.filter((id) => id === who.home || (!this.isExpectingParcel(id) && !surprises.noteOnDoorOf({ id }) && this.isYardFree(id, neighbour)));
    return errands.length ? errands[Math.floor(trips / 2) % errands.length] : null;
  }

  sendOff(neighbour) {
    const to = this.errandFor(neighbour);
    if (to) neighbour.setOff(to);
    return Boolean(to);
  }

  update(dt) {
    this.stoodFor = Math.hypot(this.player.vx, this.player.vz) < 0.5 ? this.stoodFor + dt : 0;
    for (const neighbour of this.neighbours) neighbour.update(dt);
    for (const door of this.doors.values()) door.update(dt);
    this.letOut();
    this.talk(dt);
    this.greetInPassing();
    this.mentionWaiting();
    this.makeNoise();
  }

  // Whoever is under way gets there while nobody looks.
  clearRoadFor(racer) {
    for (const { traveller } of this.neighbours) if (!traveller.isParked && traveller !== racer.traveller) traveller.parkAt(traveller.to);
  }

  letOut() {
    if (this.village.game.isRoadTaken) return;
    const underWay = this.neighbours.filter(({ isUnderWay }) => isUnderWay).length;
    if (underWay >= (this.village.mode.has('traffic') ? AT_ONCE : ON_QUIET_ROADS)) return;
    // Whoever has waited longest goes first, or the last on the list would never get out. Who has nowhere to go keeps nobody waiting.
    const ready = this.neighbours
      .filter((neighbour) => neighbour.rests <= 0 && neighbour.visitor.isInside && !neighbour.goesTo && neighbour !== this.talking?.neighbour && this.mayLeave(neighbour) && this.isYardFree(neighbour.traveller.at, neighbour))
      .sort((one, other) => one.rests - other.rests);
    ready.some((neighbour) => this.sendOff(neighbour));
  }

  get hasTime() {
    const { game, isAtTheWheel } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !this.choice.isOpen && isAtTheWheel;
  }

  get mayTalk() {
    return this.hasTime && !this.game.isTalking;
  }

  // It is the custom to stop window to window beside somebody who stands on the road, and on foot one stops as well.
  talk(dt) {
    if (this.talking) {
      this.goOnTalking(dt);
      return;
    }
    if (this.stoodFor < STOOD_FOR || !this.hasTime || this.village.attraction || this.game.race) return;
    for (const neighbour of this.neighbours) if (this.pullsUp(neighbour)) return;
  }

  pullsUp(neighbour) {
    const { traveller } = neighbour;
    const { time } = this.village;
    const isWilling = time > neighbour.talksAgainAt || time < neighbour.hailedUntil;
    if (!isWilling || traveller.isBacking || neighbour.startsAt !== null || neighbour.distance > TALKS_WITHIN) return false;
    if (traveller.isParked) {
      if (!neighbour.visitor.isOnFoot || neighbour.visitor.host || neighbour.distance > TALKS_ON_FOOT_WITHIN) return false;
    } else {
      const { ahead, off } = traveller.metresTo(this.player, TALKS_WITHIN);
      if (off > OFF_THE_WAY || ahead < traveller.speed ** 2 / (2 * BRAKES_GENTLY)) return false;
      traveller.stopsAt = traveller.metres + ahead;
    }
    this.talking = { neighbour, saidAt: null, waitedFor: 0, hasDared: false };
    return true;
  }

  goOnTalking(dt) {
    const { neighbour, saidAt } = this.talking;
    const { traveller } = neighbour;
    const { time } = this.village;
    const isStanding = traveller.speed < HAS_STOPPED;
    if (isStanding) this.talking.waitedFor += dt;
    if (saidAt === null && isStanding && neighbour.distance < GREETS_WITHIN && this.mayTalk) {
      this.speak(neighbour);
      this.talking.saidAt = time;
      return;
    }
    const { races } = this.village.stories;
    const isDone = this.talking.hasDared ? races.asking === neighbour || !this.game.isTalking : saidAt === null ? this.stoodFor === 0 || !this.hasTime || this.talking.waitedFor > WAITS_FOR_TURN : time > saidAt + LINE_STAYS + LEAVES_AFTER_LINE || neighbour.distance > GREETS_WITHIN;
    const isRacing = this.game.race !== null;
    const isNear = neighbour.distance < GREETS_WITHIN;
    if (races.isAsking(neighbour) && isNear) return;
    if (!isDone && !isRacing) return;
    if (saidAt !== null && isNear && !isRacing && !this.talking.hasDared && races.mayDare(neighbour)) {
      this.talking.hasDared = true;
      races.dare(neighbour);
      return;
    }
    races.stopAsking();
    if (!isRacing) traveller.stopsAt = null;
    neighbour.isTalking = false;
    neighbour.talksAgainAt = time + TALKS_AGAIN_AFTER;
    neighbour.hailedUntil = 0;
    this.talking = null;
  }

  speak(neighbour) {
    const { who } = neighbour;
    neighbour.isTalking = true;
    this.village.surprises.found.add(who.find);
    const [estonian, english, saysWith] = neighbour.nextLine();
    neighbour.saysWith = saysWith;
    this.say(who, [estonian, english]);
  }

  say({ name, pitch }, [estonian, english], stays = LINE_STAYS) {
    this.sound.mumble(3 + Math.round(estonian.length / 9), pitch);
    this.game.say(`${name}: „${estonian}“`, `“${english}”`, stays);
  }

  // One finger off the wheel, like everybody here.
  greetInPassing() {
    const { time } = this.village;
    for (const neighbour of this.neighbours) {
      const isNear = neighbour.isDriving && neighbour.distance < GREETS_WITHIN;
      if (isNear && !neighbour.hasGreeted) neighbour.greetsUntil = time + GREETS_FOR;
      neighbour.hasGreeted = isNear;
    }
  }

  mentionWaiting() {
    if (this.talking || !this.mayTalk) return;
    const waiting = this.neighbours.find(({ traveller, distance, hasMentionedIt }) => traveller.blockedFor > LOSES_PATIENCE_AFTER && distance < GREETS_WITHIN && !hasMentionedIt);
    if (!waiting) return;
    waiting.hasMentionedIt = true;
    waiting.greetsUntil = this.village.time + LINE_STAYS;
    this.say(waiting.who, IN_THE_WAY);
  }

  get nearest() {
    return this.neighbours.filter(({ isDriving, startsAt }) => isDriving || startsAt !== null).reduce((best, one) => (one.distance < (best?.distance ?? Infinity) ? one : best), null);
  }

  makeNoise() {
    const { nearest } = this;
    const nearness = nearest ? clamp(1 - nearest.distance / HEARD_WITHIN, 0, 1) : 0;
    this.sound.hearNeighbour(nearness, nearest?.traveller.speed ?? 0, nearest?.who.car.voice);
  }

  // Whoever drives by answers, and stops if you do.
  hearHorn() {
    const { time } = this.village;
    const nearest = this.neighbours.filter(({ isDriving, distance }) => isDriving && distance < HEARS_HORN_WITHIN).sort((a, b) => a.distance - b.distance)[0];
    if (!nearest) return false;
    nearest.greetsUntil = time + GREETS_FOR;
    nearest.hailedUntil = time + HAILED_FOR;
    this.sound.horn({ voice: nearest.who.car.voice, delay: 0.5, strength: 0.6 });
    return true;
  }

  hit(impact) {
    if (impact < 1.2 || !this.mayTalk) return;
    const touched = this.neighbours.find(({ distance, isDriving, isAtHome, hasComplained }) => distance < TOUCHES_WITHIN && (isDriving || !isAtHome) && !hasComplained);
    if (!touched) return;
    touched.hasComplained = true;
    this.say(touched.who, TOUCHED);
  }

  // Not at home. Their houses say so themselves.
  get out() {
    return this.neighbours.filter(({ isAtHome, startsAt, goesTo }) => !isAtHome || startsAt !== null || goesTo !== null).map(({ who }) => who.home);
  }

  noteOnDoorOf(id) {
    const { who } = this.neighbours.find((neighbour) => neighbour.who.home === id && neighbour.who.note && !neighbour.isAtHome) ?? {};
    return who ? [`Silt uksel: „${who.note[0]}“`, `A note on the door: “${who.note[1]}”`] : null;
  }

  isWithin(reach, x, z) {
    return this.neighbours.some(({ isAtHome, place }) => !isAtHome && Math.hypot(place.x - x, place.z - z) < reach);
  }

  get attraction() {
    const talking = this.talking?.neighbour;
    if (talking?.isTalking) return Object.assign(talking.car.face, talking.visitor.isInCar ? { size: FACE_FILLS, viewpoint: talking.car.seenFrom } : {});
    const greeting = this.neighbours.find(({ visitor }) => visitor.isGreeting && visitor.isNear);
    return greeting ? new THREE.Vector3().copy(greeting.visitor.stage) : null;
  }

  get spectacle() {
    return this.neighbours.filter(({ isDriving, isLentOut, car }) => car.isDrawn && !isLentOut && isDriving).map((neighbour) => {
      const { x, z } = neighbour.place;
      const { distance } = neighbour;
      return { x, z, distance, seen: distance < SEEN_WITHIN, isHushed: neighbour.isTalking };
    });
  }

  get everything() {
    return this.neighbours.map(({ car }) => car.root);
  }
}
