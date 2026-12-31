import * as THREE from 'three';
import { distanceToObstacle } from './colliders.js';
import { driveHeight } from './layout.js';
import { LAP, Lap, RaceCourse } from './raceCourse.js';
import { RaceSign } from './raceSign.js';
import { RACING_LINE, RacingManner } from './racing.js';
import { BARKS, CUT_ACROSS, LEFT_ALONE, LET_ME_BY, NOT_NOW, RACE_IT, RIVALS, ROAD_IS_CLEARED, SAME_CAR } from './rivals.js';
import { trackRound } from './roadNet.js';
import { poseAt } from './traffic.js';
import { WashingLine } from './washingLine.js';
import { lerp } from './util.js';

const RUNS_OUT = 110;
const FROM_A_SIDE_ROAD = 1;
const DARE_STAYS = 60;
const [LINE_STAYS, BARK_STAYS] = [5.2, 1.6];
const SPEAKS_AFTER_FINISH = 0.7;
const BARKS_AFTER = [4.6, 6.4];
const GIVES_UP_OFF_ROAD = { metres: 20, seconds: 5 };
const GIVES_UP_STANDING = 14;
const LOSES_PATIENCE = { within: 22, seconds: 2 };
const CHATS_AGAIN_AFTER = 40;
const KEEPS_ANIMALS_AWAY = 12;
const TAKES_LINE_DOWN_BEYOND = 110;
const ADMIRED_FOR = 2.2;
const LINE_UP = { from: { ahead: -16, up: 3.4 }, shows: { ahead: -2, up: 1.6 }, size: 1.4 };
const FINISH = { from: [-2.6, 2.6, 0].map((aside) => ({ ahead: 25, aside, up: 1.5 })), shows: { ahead: 11, up: 2.2 }, needsRoom: 2.4 };
const OFFER = [RACE_IT, NOT_NOW];
const HELD = { throttle: 0, brake: 0, handbrake: true };

const onRoad = ({ line, direction }, { ahead, aside = 0, up }) => {
  const { x, z } = poseAt(line + ahead * direction, direction, aside);
  return new THREE.Vector3(x, driveHeight(x, z) + up, z);
};
const isOnlyOne = ({ car, hasSpareCars }, { id }) => car.id === id && !hasSpareCars;

const says = ({ name }, [estonian, english]) => [`${name}: „${estonian}“`, `“${english}”`];

// One lap round the village against a neighbour, whoever has stopped for a chat. It can be lost, and nothing comes of that but another try.
export class Races {
  constructor(scene, village) {
    const { physics, game, sound, surprises, choice, passenger, wildlife } = village;
    Object.assign(this, { village, player: physics, game, sound, surprises, choice, passenger, wildlife });
    this.line = new WashingLine(scene, village);
    this.sign = new RaceSign();
    this.reset();
  }

  reset() {
    this.stopAsking();
    this.race = this.lastWord = null;
    this.game.race = null;
    this.lapsLost = {};
    this.hasExplained = new Set();
    this.admired = null;
    this.line.takeDown();
    this.sign.hide();
  }

  save() {
    return null;
  }

  get isOn() {
    return this.race !== null;
  }

  // Whose car is out on a lap, and so not in the garage.
  isTaken(car) {
    return this.isOn && isOnlyOne(this.race.neighbour.who, car);
  }

  mayDare({ who, traveller }) {
    const { mode } = this.village;
    return Boolean(RIVALS[who.id]) && mode.has('races') && !mode.isDoneWith([RIVALS[who.id].find]) && !traveller.isParked && this.canBegin;
  }

  // Whether the road could be cleared for a lap.
  get canBegin() {
    const { stories, chauffeur } = this.village;
    return !this.isOn && !stories.borrowedBus.isOut && !stories.tractor.isOut && !stories.moose.isHere && !this.game.isRoadTaken && !chauffeur.isDriving;
  }

  // Asks whether the player would like to race.
  dare(neighbour) {
    const { who } = neighbour;
    const { dares, daresAgain, find } = RIVALS[who.id];
    if (isOnlyOne(who, this.village.car.car)) {
      if (this.hasExplained.has(who.id)) return;
      this.hasExplained.add(who.id);
      this.speak(who, SAME_CAR, LINE_STAYS);
      return;
    }
    const line = this.village.album.found.has(find) ? daresAgain : dares;
    neighbour.saysWith = line[2];
    this.speak(who, line, DARE_STAYS);
    this.asking = neighbour;
    this.choice.ask(OFFER, (index) => {
      this.game.messageUntil = 0;
      if (index === 0) this.lineUp(neighbour);
      else this.asking = null;
    });
  }

  // Somebody else may have closed the question, and then nobody waits for an answer.
  isAsking(neighbour) {
    return this.asking === neighbour && (this.choice.answers === OFFER || this.village.indoors.isMoving);
  }

  stopAsking() {
    if (!this.asking) return;
    this.asking = null;
    if (this.choice.answers === OFFER) this.choice.close();
    this.game.messageUntil = 0;
  }

  speak(who, line, seconds) {
    this.sound.mumble(3 + Math.round(line[0].length / 9), who.pitch);
    this.game.say(...says(who, line), seconds);
  }

  // The neighbour stays beside the car until the curtain is closed.
  lineUp(neighbour) {
    this.village.indoors.behindCurtain(ROAD_IS_CLEARED, () => this.begin(neighbour));
  }

  begin(neighbour) {
    const { village, player } = this;
    const { traveller, who } = neighbour;
    this.asking = null;
    neighbour.beUnderWay();
    const { eagerness } = RIVALS[who.id];
    const { to, body } = traveller;
    village.stories.traffic.clearRoadFor(neighbour);
    this.wildlife.sendAway();
    traveller.takeAway();
    const course = new RaceCourse(player.grid, body, traveller.directionOnMainRoad || FROM_A_SIDE_ROAD);
    const manner = new RacingManner(who.car.dynamics, eagerness, this.lapsLost[who.id] ?? 0);
    traveller.race(trackRound(course.startsFrom, course.direction, LAP + RUNS_OUT, RACING_LINE), manner);
    traveller.stopsAt = 0;
    const { x, z, yaw } = course.startBeside;
    village.placeCar(x, z, yaw);
    village.stories.postman.rideOnUnseen();
    this.line.putUp(course.posts);
    this.race = { neighbour, course, manner, goesTo: to, own: new Lap(course), theirs: new Lap(course), clock: 0, barksAt: lerp(...BARKS_AFTER, Math.random()), hasBarked: false, hasSpoken: false, strayedFor: 0, stoodFor: 0, heldUpFor: 0 };
    this.game.race = this.race;
    this.sign.begin(neighbour);
    this.passenger.settle();
  }

  // Nobody moves before the dog has barked.
  hold(input) {
    return this.isLiningUp ? { ...input, ...HELD } : input;
  }

  get isLiningUp() {
    return this.isOn && !this.race.hasBarked;
  }

  update(dt) {
    this.line.update(dt);
    if (this.lastWord && this.village.time > this.lastWord.at) this.sayLastWord();
    if (!this.race) {
      if (this.line.isUp && this.line.distance > TAKES_LINE_DOWN_BEYOND) this.line.takeDown();
      return;
    }
    const { race } = this;
    this.wildlife.wait = Math.max(this.wildlife.wait, KEEPS_ANIMALS_AWAY);
    if (this.village.indoors.isMoving) return;
    race.clock += dt;
    if (!race.hasBarked) {
      this.waitForBark();
      return;
    }
    this.compare(dt);
  }

  waitForBark() {
    const { race } = this;
    const { who } = race.neighbour;
    if (!race.hasSpoken) {
      race.hasSpoken = true;
      this.speak(who, RIVALS[who.id].ready, BARKS_AFTER[0]);
    }
    if (race.clock < race.barksAt) return;
    race.hasBarked = true;
    race.setsOffAt = race.clock + RIVALS[who.id].wakesAfter;
    this.passenger.perform('joy');
    this.sound.bark();
    this.sign.go();
    this.game.say(...BARKS, BARK_STAYS);
  }

  compare(dt) {
    const { race, player } = this;
    const { neighbour: { traveller }, own, theirs, manner } = race;
    if (race.clock > race.setsOffAt) traveller.stopsAt = null;
    own.follow(player);
    theirs.follow(traveller.body);
    const lead = own.metres - theirs.metres;
    manner.keepAhead(-lead);
    this.sign.show(race.neighbour, own.metres / LAP, theirs.metres / LAP, lead);
    if (own.isDone || theirs.isDone) this.finish(own.metres >= theirs.metres);
    else {
      this.askForRoom(dt, lead);
      this.watchForLeaving(dt);
    }
  }

  // Nobody can pass a car in the middle of the road. One can only mention it.
  askForRoom(dt, lead) {
    const { race, village } = this;
    const { traveller, who } = race.neighbour;
    const { within, seconds } = LOSES_PATIENCE;
    const isHeldUp = lead > 0 && lead < within && traveller.isHeldUp;
    race.heldUpFor = isHeldUp ? race.heldUpFor + dt : 0;
    if (race.heldUpFor < seconds || race.hasAsked || this.game.isTalking) return;
    race.hasAsked = true;
    this.sound.horn({ voice: who.car.voice, strength: 0.8 });
    this.sound.horn({ voice: who.car.voice, delay: 0.3, strength: 0.8 });
    race.neighbour.greetsUntil = village.time + LINE_STAYS;
    this.speak(who, LET_ME_BY, LINE_STAYS);
  }

  finish(hasWon) {
    const { neighbour: { who }, course } = this.race;
    const { find, beaten, wins } = RIVALS[who.id];
    this.end();
    this.lastWord = { who, line: hasWon ? beaten : wins, at: this.village.time + SPEAKS_AFTER_FINISH };
    this.passenger.perform(hasWon ? 'joy' : 'grumble');
    if (!hasWon) {
      this.lapsLost[who.id] = (this.lapsLost[who.id] ?? 0) + 1;
      return;
    }
    this.admired = { until: this.village.time + ADMIRED_FOR, course };
    this.sound.chime();
    this.surprises.found.add(find);
  }

  // Not across the word on the sheet.
  sayLastWord() {
    const { who, line } = this.lastWord;
    this.lastWord = null;
    this.speak(who, line, LINE_STAYS);
  }

  watchForLeaving(dt) {
    const { race, player } = this;
    race.strayedFor = race.own.off > GIVES_UP_OFF_ROAD.metres ? race.strayedFor + dt : 0;
    race.stoodFor = Math.hypot(player.vx, player.vz) < 0.5 ? race.stoodFor + dt : 0;
    if (race.strayedFor > GIVES_UP_OFF_ROAD.seconds) this.callOff(CUT_ACROSS);
    else if (race.stoodFor > GIVES_UP_STANDING) this.callOff(LEFT_ALONE);
  }

  callOff(line) {
    const { neighbour: { who } } = this.race;
    this.end();
    this.speak(who, line, LINE_STAYS);
  }

  end() {
    const { neighbour, neighbour: { traveller }, course, goesTo } = this.race;
    neighbour.talksAgainAt = this.village.time + CHATS_AGAIN_AFTER;
    traveller.stopsAt = null;
    traveller.goOnTo(goesTo, course.direction);
    this.race = null;
    this.game.race = null;
    this.sign.hide();
  }

  // Both cars and the washing line until the bark, and for the album the winner coming out from under it.
  get attraction() {
    if (this.isLiningUp) return this.village.chase.isInside ? null : this.lineUpShot;
    if (!this.admired || this.village.time > this.admired.until) return null;
    return this.finishShot;
  }

  get lineUpShot() {
    const { course } = this.race;
    return Object.assign(onRoad(course, LINE_UP.shows), { size: LINE_UP.size, viewpoint: onRoad(course, LINE_UP.from) });
  }

  // From whichever side of the road nothing stands in the way.
  get finishShot() {
    const { course } = this.admired;
    const from = FINISH.from.map((spot) => onRoad(course, spot));
    const isClear = ({ x, z }) => this.player.grid.near(x, z).every((one) => distanceToObstacle(one, x, z) > FINISH.needsRoom);
    return Object.assign(onRoad(course, FINISH.shows), { viewpoint: from.find(isClear) ?? from.at(-1) });
  }
}
