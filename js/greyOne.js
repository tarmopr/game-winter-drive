import * as THREE from 'three';
import { Animal } from './animals.js';
import { makeFlare } from './flare.js';
import { GREY_ONE, HIS_NAME, POLITE_NAMES } from './forestWords.js';
import { forestDensity, groundHeight, isClearOfHouses, nearestRoad, roadEdge, roads } from './layout.js';
import { v3 } from './sculpt.js';
import { clamp, damp, wrapAngle } from './util.js';

const COMES = { after: 5, slowest: 3, fastest: 14.5, outOf: [13, 11, 9], ahead: [20, 23, 26, 29], needs: 0.6 };
const RESTS = { first: 45, afterwards: 240, onceFound: 600 };
const FOREST_AHEAD = 95;
const WALKS_ALONG = 170;
const DEEP = 0.4;
const BESIDE_ROAD = 1.3;
const RUNS = { ahead: 4, drifts: 3, eager: 0.9, fastest: 19, looksAhead: 4, slowest: 1.6 };
const TELLS_AFTER = 7;
const LEFT_BEHIND = { faster: 17, for: 2.5, by: 16 };
const WAITED_FOR = 2.2;
const SITS_DOWN = { ahead: 25, forestLeft: 48, pace: 12 };
const TAKES_LEAVE_WITHIN = 24;
const THANKED_WITHIN = 13;
const STAYS_FOR = 40;
const HALF_TURNED = 0.75;
const ABOVE_THE_ANSWERS = 0.15;
const STANDS_STILL = 0.6;
const LINE_STAYS = 5.2;
const MOONBEAM = { color: new THREE.Color(12, 13.5, 16.5), height: 2.4, nearer: 1.8, comesIn: 1.6, onTheRun: 1.6 };
const HOWLS = { for: 5.2, headUp: -0.95 };
const PAIRS = 7;
const SEEN_PAST = 1.1;
const EYES = { apart: 0.075, size: 0.20, color: new THREE.Color(2.3, 2.5, 0.9), opensAfter: 2.4, each: 0.32, stay: 5.4 };
const PICTURE_HEIGHT = 1.75;

const [mainRoad] = roads;
const count = mainRoad.samples.length;
const sampleAt = (index) => mainRoad.samples[(Math.round(index) + count) % count];

// A point beside the road: which way it is followed, and how far out on which side of it.
function beside(index, direction, out) {
  const from = sampleAt(index);
  const to = sampleAt(index + direction);
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const [tx, tz] = [(to.x - from.x) / length, (to.z - from.z) / length];
  return { x: from.x - tz * out, z: from.z + tx * out, tx, tz };
}

// For either side of the road, as seen by somebody who drives the way the samples run: where he could vanish between the trees.
const deepForest = new Map([1, -1].map((side) => [side, mainRoad.samples.map((_, index) => [9, 17].every((out) => {
  const { x, z } = beside(index, 1, out * side);
  return isClearOfHouses(x, z, 12) && forestDensity(x, z) > DEEP;
}))]));

// Metres from one place on the closed road to another, the shorter way round. Less than nothing if it lies behind.
const metresTo = (from, to, direction) => {
  const apart = ((to - from) * direction % count + count) % count;
  return apart > count / 2 ? apart - count : apart;
};

const forestAhead = (index, direction, side) => {
  const isDeep = deepForest.get(side * direction);
  let metres = 0;
  while (metres < count && isDeep[(index + metres * direction + count * 2) % count]) metres++;
  return metres;
};

// He walks people home through the forest. It is wiser not to say who he is.
export class GreyOne {
  constructor(scene, village) {
    const { physics, game, sound, surprises, passenger, wildlife, limelight, choice } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, passenger, wildlife, limelight, choice });
    this.animal = Object.assign(new Animal('wolf'), { x: 0, z: 0, y: 0, heading: 0, speed: 0, gaze: 0 });
    this.animal.root.visible = false;
    scene.add(this.animal.root);
    this.eyes = Array.from({ length: PAIRS }, () => [makeFlare(), makeFlare()]);
    this.eyes.flat().forEach((eye) => { eye.visible = false; scene.add(eye); });
    this.clock = 0;
    this.names = 0;
    this.reset();
  }

  reset() {
    if (this.isAsking) this.stopAsking();
    this.leave();
    this.rest = RESTS.first;
  }

  save() {
    return null;
  }

  get isHere() {
    return this.state !== null;
  }

  get speed() {
    return Math.hypot(this.car.vx, this.car.vz);
  }

  get distance() {
    return Math.hypot(this.animal.x - this.car.x, this.animal.z - this.car.z);
  }

  leave() {
    this.state = null;
    this.calmFor = 0;
    this.light = 0;
    this.howlingFor = null;
    this.animal.root.visible = false;
    this.rest = this.surprises.found.has('seen home') ? RESTS.onceFound : RESTS.afterwards;
    this.showEyes(-1);
  }

  update(dt) {
    this.clock += dt;
    if (!this.state) {
      this.lookForTraveller(dt);
      return;
    }
    this.since += dt;
    this[this.state](dt);
    if (!this.state) return;
    this.moonlight(dt);
    this.pose(dt);
  }

  get isBusyElsewhere() {
    const { game, chauffeur, stroll } = this.village;
    const { eksitaja, moose, shopVan } = this.village.stories;
    return !this.village.mode.brings('greyOne') || game.state !== 'driving' || Boolean(game.race) || chauffeur.isDriving || stroll.isGoing || Boolean(eksitaja.stretch) || moose.isHere || shopVan.isHere;
  }

  lookForTraveller(dt) {
    this.rest -= dt;
    const { speed } = this;
    const hit = nearestRoad(this.car.x, this.car.z);
    const isOnWay = hit.road === mainRoad && hit.distance < mainRoad.halfWidth && speed > COMES.slowest && speed < COMES.fastest && this.car.speed > 0;
    this.calmFor = isOnWay ? this.calmFor + dt : 0;
    if (this.rest > 0 || this.calmFor < COMES.after || this.isBusyElsewhere) return;
    const direction = Math.sin(this.car.yaw) * hit.tx + Math.cos(this.car.yaw) * hit.tz > 0 ? 1 : -1;
    const sides = [1, -1].filter((side) => forestAhead(hit.index, direction, side) > FOREST_AHEAD);
    if (!sides.length) return;
    const side = this.clearest(sides, hit.index, direction);
    const from = this.wayIn(hit.index, direction, side);
    if (from) this.appear(from, hit.index, direction, side);
  }

  // Somewhere between the trees from where nothing stands between him and the road.
  wayIn(index, direction, side) {
    const places = COMES.ahead.flatMap((ahead) => COMES.outOf.map((out) => ({ ahead, out })));
    const isFree = ({ ahead, out }) => {
      for (let still = out; still > mainRoad.halfWidth + BESIDE_ROAD; still -= 0.5) {
        const { x, z } = beside(index + direction * (ahead + (out - still) * 0.7), direction, side * still);
        if (!this.wildlife.isOpen(x, z, COMES.needs)) return false;
      }
      return true;
    };
    const place = places.find(isFree);
    return place && beside(index + direction * place.ahead, direction, side * place.out);
  }

  appear(at, index, direction, side) {
    Object.assign(this, { state: 'along', direction, side, cameAt: index, since: 0, tooFast: 0, stoodFor: 0, hasTold: false, hasExplained: false, hasTakenLeave: false, hasRemarked: false, isThanked: false });
    Object.assign(this.animal, { x: at.x, z: at.z, y: groundHeight(at.x, at.z), heading: Math.atan2(at.tx, at.tz), speed: 6, gaze: 0, seated: 0, bow: 0 });
    this.animal.root.visible = true;
  }

  // On the side of the road where fewer things stand in his way.
  clearest(sides, index, direction) {
    const blocked = (side) => {
      let blocks = 0;
      for (let ahead = 10; ahead < FOREST_AHEAD; ahead += 2) {
        const { x, z } = beside(index + ahead * direction, direction, side * (mainRoad.halfWidth + BESIDE_ROAD));
        if (!this.wildlife.isOpen(x, z, 0.4)) blocks++;
      }
      return blocks;
    };
    return sides.reduce((best, side) => (blocked(side) < blocked(best) ? side : best));
  }

  get index() {
    return nearestRoad(this.animal.x, this.animal.z, ['main']).index;
  }

  runTo(index, pace, dt) {
    const goal = beside(index, this.direction, this.side * (mainRoad.halfWidth + BESIDE_ROAD));
    this.wildlife.steer(this.animal, Math.atan2(goal.x - this.animal.x, goal.z - this.animal.z), pace, dt);
    this.wildlife.move(this.animal, dt);
  }

  tell(line) {
    this.game.say(...line, LINE_STAYS);
  }

  along(dt) {
    const { speed } = this;
    const { index } = this;
    const lead = metresTo(nearestRoad(this.car.x, this.car.z, ['main']).index, index, this.direction);
    const pace = clamp(speed + (RUNS.ahead + Math.sin(this.since * 0.55) * RUNS.drifts - lead) * RUNS.eager, RUNS.slowest, RUNS.fastest);
    this.runTo(index + this.direction * RUNS.looksAhead, pace, dt);
    this.animal.wantsToSee = Math.sin(this.clock * 0.9) > 0.45;
    if (!this.surprises.found.has('seen home')) this.tellOfHim();
    this.tooFast = speed > LEFT_BEHIND.faster ? this.tooFast + dt : 0;
    this.stoodFor = speed < STANDS_STILL ? this.stoodFor + dt : 0;
    if (this.tooFast > LEFT_BEHIND.for || lead < -LEFT_BEHIND.by) this.turnAway(GREY_ONE.leftBehind);
    else if (this.stoodFor > WAITED_FOR) this.sitDownAt(index);
    else if (forestAhead(index, this.direction, this.side) < SITS_DOWN.forestLeft || metresTo(this.cameAt, index, this.direction) > WALKS_ALONG) this.sitDownAt(index + this.direction * SITS_DOWN.ahead);
    else if (this.isLost) this.turnAway();
  }

  tellOfHim() {
    if (this.game.isTalking || this.since < 1.5) return;
    if (!this.hasTold) {
      this.hasTold = true;
      this.toldAt = this.since;
      this.passenger.perform('startle');
      this.tell(GREY_ONE.joins);
    } else if (!this.hasExplained && this.since > this.toldAt + TELLS_AFTER) {
      this.hasExplained = true;
      this.tell(GREY_ONE.escorts);
    }
  }

  // The car has turned off, or stands somewhere else altogether.
  get isLost() {
    return nearestRoad(this.car.x, this.car.z, ['main']).distance > 12 || this.distance > 60;
  }

  sitDownAt(index) {
    this.state = 'sits';
    this.seat = index;
    this.since = 0;
  }

  sits(dt) {
    const { animal, wildlife } = this;
    const { index } = this;
    const left = metresTo(index, this.seat, this.direction);
    if (left > 1 && this.since < 5) {
      this.runTo(index + this.direction * Math.min(left, RUNS.looksAhead), Math.max(SITS_DOWN.pace * clamp(left / 6, 0.3, 1), this.speed), dt);
      return;
    }
    const toCar = Math.atan2(this.car.x - animal.x, this.car.z - animal.z);
    const halfTurned = toCar + this.side * HALF_TURNED;
    const hasBegunToSit = animal.seated > 0.05;
    if (!hasBegunToSit) wildlife.walk(animal, halfTurned, 0, dt);
    animal.speed = damp(animal.speed, 0, 8, dt);
    if (hasBegunToSit || Math.abs(wrapAngle(halfTurned - animal.heading)) < 0.3) animal.seated = damp(animal.seated, 1, 3.2, dt);
    if (this.howlingFor !== null) {
      this.howl(dt);
      return;
    }
    if (animal.seated > 0.75 && this.distance < TAKES_LEAVE_WITHIN) this.takeLeave();
    if (this.isAsking && this.speed > STANDS_STILL) this.stopAsking();
    const mayGo = this.isThanked || this.distance > THANKED_WITHIN;
    if (this.since > STAYS_FOR && mayGo || this.distance > 45 && this.since > 8) this.turnAway();
  }

  takeLeave() {
    if (this.hasTakenLeave) return;
    this.hasTakenLeave = true;
    if (!this.surprises.found.has('seen home')) this.tell(GREY_ONE.sits);
    this.surprises.found.add('seen home');
  }

  get deed() {
    const mayThank = this.state === 'sits' && this.animal.seated > 0.75 && !this.isThanked && this.howlingFor === null && this.distance < THANKED_WITHIN && this.speed < STANDS_STILL && !this.game.isTalking;
    return mayThank ? { says: GREY_ONE.thank, does: () => this.askHisName() } : null;
  }

  askHisName() {
    const polite = [0, 1].map((i) => POLITE_NAMES[(this.names + i) % POLITE_NAMES.length]);
    this.names += 2;
    this.isAsking = true;
    this.game.say(...GREY_ONE.howAddressed, 60);
    this.choice.ask([...polite.map(({ says }) => says), HIS_NAME], (index) => {
      this.isAsking = false;
      this.isThanked = true;
      this.game.messageUntil = 0;
      if (polite[index]) this.nod(polite[index]);
      else this.startHowling();
    });
  }

  stopAsking() {
    this.isAsking = false;
    this.choice.close();
    this.game.messageUntil = 0;
  }

  nod({ answer }) {
    this.nodsUntil = this.clock + 0.9;
    this.tell(answer);
    this.passenger.perform('perk');
    this.since = STAYS_FOR - 7;
  }

  startHowling() {
    this.howlingFor = 0;
    this.sound.farHowl(0.3);
    [1.05, 0.88, 1.17].forEach((pitch, i) => this.sound.farHowl(2.6 + i * 0.9, pitch));
    this.passenger.perform('startle');
    this.placeEyes();
  }

  // Between the trees behind him, a pair to each.
  placeEyes() {
    const { x, z } = this.animal;
    const away = Math.atan2(x - this.car.x, z - this.car.z);
    this.pairs = [];
    for (let attempt = 0; attempt < 200 && this.pairs.length < PAIRS; attempt++) {
      const turn = away + ((attempt * 0.618) % 1 - 0.5) * 2.4;
      const out = 4 + ((attempt * 0.37) % 1) * 13;
      const at = { x: x + Math.sin(turn) * out, z: z + Math.cos(turn) * out };
      const isApart = this.pairs.every((pair) => Math.hypot(pair.x - at.x, pair.z - at.z) > 2);
      if (isApart && roadEdge(at.x, at.z) > 2 && this.isInSight(at)) this.pairs.push({ ...at, y: groundHeight(at.x, at.z) + 0.62 + (attempt % 4) * 0.12 });
    }
  }

  isInSight({ x, z }) {
    const { car } = this;
    const metres = Math.hypot(x - car.x, z - car.z);
    for (let along = 3; along <= metres; along += 0.7) {
      const share = along / metres;
      if (!this.wildlife.isOpen(car.x + (x - car.x) * share, car.z + (z - car.z) * share, SEEN_PAST)) return false;
    }
    return true;
  }

  howl(dt) {
    this.howlingFor += dt;
    const t = this.howlingFor;
    this.showEyes(t);
    if (t > EYES.opensAfter + PAIRS * EYES.each && !this.surprises.found.has('said the word')) this.surprises.found.add('said the word');
    if (t > EYES.opensAfter + 1.2 && !this.hasRemarked) {
      this.hasRemarked = true;
      this.tell(GREY_ONE.eyes);
    }
    if (t > EYES.opensAfter + EYES.stay + PAIRS * EYES.each + 0.5) this.turnAway();
  }

  // One pair after another opens, blinks now and then, and shuts for good.
  showEyes(t) {
    this.eyes.forEach((pair, i) => {
      const place = this.pairs?.[i];
      const from = EYES.opensAfter + i * EYES.each;
      const isOpen = Boolean(place) && t > from && t < from + EYES.stay;
      const lid = isOpen ? clamp((t - from) / 0.12, 0, 1) * (Math.sin(t * 1.7 + i * 2.4) > 0.985 ? 0.1 : 1) : 0;
      pair.forEach((eye, side) => {
        eye.visible = lid > 0;
        if (!eye.visible) return;
        const across = Math.atan2(place.x - this.car.x, place.z - this.car.z) + Math.PI / 2;
        const aside = (side ? 1 : -1) * EYES.apart;
        eye.position.set(place.x + Math.sin(across) * aside, place.y, place.z + Math.cos(across) * aside);
        eye.scale.set(EYES.size, EYES.size * lid, 1);
        eye.material.color.copy(EYES.color);
      });
    });
  }

  turnAway(line) {
    if (this.isAsking) this.stopAsking();
    if (line && !this.game.isTalking && this.since > 3) this.tell(line);
    const { x, z } = nearestRoad(this.animal.x, this.animal.z);
    this.away = Math.atan2(this.animal.x - x, this.animal.z - z);
    this.state = 'goes';
    this.howlingFor = null;
    this.since = 0;
  }

  goes(dt) {
    const { animal, wildlife } = this;
    animal.seated = clamp(animal.seated - dt * 2.4, 0, 1);
    if (animal.seated > 0) return;
    wildlife.steer(animal, this.away, 6.5, dt);
    wildlife.move(animal, dt);
    if (roadEdge(animal.x, animal.z) > 17 || this.distance > 70 || this.since > 14) this.leave();
  }

  hearHorn() {
    if (!this.state || this.state === 'goes') return false;
    this.turnAway();
    this.tell(GREY_ONE.scared);
    return true;
  }

  moonlight(dt) {
    this.light = damp(this.light, { along: MOONBEAM.onTheRun, sits: 1, goes: 0 }[this.state], MOONBEAM.comesIn, dt);
    const { x, y, z } = this.animal;
    const nearer = MOONBEAM.nearer / Math.max(this.distance, MOONBEAM.nearer);
    const position = v3(x + (this.car.x - x) * nearer, y + MOONBEAM.height, z + (this.car.z - z) * nearer);
    this.limelight.askForLamp(this, { position, color: MOONBEAM.color.clone().multiplyScalar(this.light), distance: this.distance });
  }

  pose(dt) {
    const { animal, car } = this;
    const toCar = clamp(wrapAngle(Math.atan2(car.x - animal.x, car.z - animal.z) - animal.heading), -1.1, 1.1);
    const watches = this.state === 'sits' || (this.state === 'along' && animal.wantsToSee);
    animal.gaze = damp(animal.gaze, watches ? toCar : 0, 5, dt);
    if (animal.animate(dt, animal.speed, animal.gaze, this.distance)) this.wildlife.leavePrints(animal);
    const isHowling = this.howlingFor !== null && this.howlingFor < HOWLS.for;
    const nods = this.clock < this.nodsUntil ? 0.35 : 0;
    animal.bow = damp(animal.bow, isHowling ? HOWLS.headUp : nods, 5, dt);
    animal.neck.rotation.x += animal.bow;
    animal.y = damp(animal.y, groundHeight(animal.x, animal.z) - 0.05 * clamp(roadEdge(animal.x, animal.z), 0, 1), 16, dt);
    animal.root.position.set(animal.x, animal.y, animal.z);
    animal.root.rotation.y = animal.heading;
  }

  get attraction() {
    if (this.state !== 'sits' || this.animal.seated < 0.3 || this.distance > THANKED_WITHIN) return null;
    const { x, y, z } = this.animal;
    const aim = this.isAsking ? ABOVE_THE_ANSWERS : 0.75;
    return Object.assign(v3(x, y + aim, z), { size: this.howlingFor === null ? 1 : 2.4 });
  }

  get spectacle() {
    if (!this.state) return [];
    const { x, z } = this.animal;
    return [{ x, z, height: 0.7, distance: this.distance, seen: this.distance < 40, isHushed: true }];
  }

  placeOf(find) {
    if (!['seen home', 'said the word'].includes(find)) return null;
    const { x, y, z } = this.animal;
    return Object.assign(v3(x, y + 0.62, z), { height: find === 'seen home' ? PICTURE_HEIGHT : 3.4 });
  }
}
