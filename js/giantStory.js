import * as THREE from 'three';
import { Giant } from './giant.js';
import { COCK_AT_MAE, COCK_HAS_CROWED, HEARS_COCK, HUSH, LESSONS, LIES_AGAIN, SEES_SIGN, SOMEBODY_COMES, STRINGS, TAKEN_FOR_COCK, TRY_ANYWAY, WILL_NOT_BUDGE } from './giantWords.js';
import { GIANTS_STONE } from './layout.js';
import { recall, remember } from './storage.js';
import { nearby } from './tailor.js';
import { during, wait } from './takingTime.js';
import { Talk } from './talk.js';
import { lerp, smoothstep } from './util.js';

const [LIFTED, CROWED] = ['stone carrier', 'early cock'];
const STORED_AS = 'giant';
const WITHIN = { tries: 17, seesSign: 24, oldPrints: 26, hearsHorn: 60, watches: 60, readsSign: 75, goesOn: 110 };
const STANDS_STILL = 0.8;
// Everything as seen from the stone, looking towards the road.
const COMES_FROM = { x: -38, z: -46 };
const STANDS_AT = { x: 0, z: -3.9 };
const KEEPS_CLEAR = 1;
const RUNS_TO = { x: 16, z: -66 };
const PACE = { comes: 6.4, runs: 13.5 };
const OLD_PRINTS = [[12.4, -17.5, 0.28], [8.2, -13.0, 0.28], [8.6, -8.0, 0.35], [5.0, -4.2, 0.35]];
const ASIDE = 1.15;
// A sole, from the heel to the toes: how far ahead, and how wide.
const SOLE = [[-1.10, 0.42], [-0.96, 0.66], [-0.80, 0.78], [-0.62, 0.82], [-0.42, 0.78], [-0.22, 0.74], [-0.02, 0.78], [0.18, 0.90], [0.38, 1.02], [0.58, 1.08], [0.78, 1.06], [0.96, 0.92], [1.12, 0.68], [1.24, 0.38]];
const STRIP = 0.24;
const SQUATS_FOR = 1.5;
const LIFTS_FOR = 2.3;
const TEARS_FOR = 0.55;
const TIPS = 0.5;
const HOPS_FOR = 0.5;
const COCK_WAITS = 6.5;
const READS_COCK = 3.5;
const FALLS_WITH = 9.8;
const SHAKES = { within: 95, step: 0.16, stone: 0.85 };
const SHED = { steps: { reach: 9, trees: 2 }, stone: { reach: 45, trees: 9 } };
const LOOK = { at: [0, 11.2, -3], size: 6.2, from: [8.5, 4.4, 33] };
const FOLLOWS_HIM = 0.6;
const LOOK_AT_STONE = { at: [0, 2.6, -1], size: 2.2, from: [5.5, 2.2, 15.5] };
const PICTURES = { [LIFTED]: { at: [0, 9.0, -3], height: 20, from: [7, 2.4, 25] }, [CROWED]: { at: [0, 9.6, -3], height: 20, from: [-7, 2.4, 25] } };
const MOONBEAM = { from: [9, 15, 14], color: new THREE.Color(1500, 1560, 1700) };

const near = new THREE.Vector3();
const aside = new THREE.Vector3();

// Somebody who shows how it is done, until a cock crows.
export class GiantStory {
  constructor(scene, village) {
    const { physics, game, sound, surprises, passenger, puffs, giantsStone } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, passenger, puffs, stone: giantsStone });
    this.giant = nearby(GIANTS_STONE, () => new Giant(scene));
    this.speaker = { name: 'Hiiglane', pitch: 46, person: this.giant.person };
    this.talk = new Talk(village);
    this.memory = { visits: 0, ...recall(STORED_AS) };
    this.moonbeam = { position: this.stone.at(...MOONBEAM.from), color: new THREE.Color(), distance: 0 };
    this.reset();
  }

  reset() {
    this.leaveAsItWas();
    Object.assign(this, { isOver: false, hasGivenUp: false, hasSeenSign: false, hasPrints: false });
  }

  save() {
    return { isOver: this.isOver };
  }

  restore({ isOver }) {
    this.isOver = isOver;
  }

  leaveAsItWas() {
    this.talk.stop();
    this.giant.reset();
    if (!this.stone.isLying) this.putStoneBack();
    Object.assign(this, { act: null, cock: null, isListening: false, hasHushed: false, light: 0 });
  }

  get distance() {
    return Math.hypot(this.car.x - GIANTS_STONE.x, this.car.z - GIANTS_STONE.z);
  }

  get speed() {
    return Math.hypot(this.car.vx, this.car.vz);
  }

  update(dt) {
    const { distance } = this;
    if (this.act && distance > WITHIN.goesOn) this.leaveAsItWas();
    this.stone.showWords(distance < WITHIN.readsSign);
    this.leaveOldPrints(distance);
    this.noticeSign(distance);
    if (!this.act) return;
    this.talk.update();
    if (this.act.next(dt).done) this.leaveAsItWas();
    if (this.giant.root.visible) this.moveGiant(dt, distance);
  }

  // The wind has not quite filled in the last ones.
  leaveOldPrints(distance) {
    if (distance > WITHIN.goesOn) this.hasPrints = false;
    if (this.hasPrints || distance > WITHIN.oldPrints) return;
    this.hasPrints = true;
    for (const [x, z, turn] of OLD_PRINTS) this.press(this.stone.at(x, 0, z), GIANTS_STONE.yaw - turn);
  }

  press({ x, z }, heading) {
    for (const [ahead, wide] of SOLE) this.village.tracks.stampPrint(x + Math.sin(heading) * ahead, z + Math.cos(heading) * ahead, heading, STRIP, wide);
  }

  noticeSign(distance) {
    if (this.hasSeenSign || this.isOver || this.act || distance > WITHIN.seesSign || this.speed > STANDS_STILL || this.game.isTalking) return;
    this.hasSeenSign = true;
    this.game.say(...SEES_SIGN, 5);
  }

  moveGiant(dt, distance) {
    const { giant, village } = this;
    if (giant.update(dt, this.stone.carried)) this.treadHeavily();
    this.light = Math.min(1, this.light + dt / 3);
    this.moonbeam.color.copy(MOONBEAM.color).multiplyScalar(this.light);
    village.limelight.askForLamp(this, Object.assign(this.moonbeam, { distance }));
  }

  treadHeavily() {
    const { root, heading, person } = this.giant;
    const side = Math.sin(person.phase * Math.PI * 2) > 0 ? 1 : -1;
    const foot = near.set(root.position.x + Math.cos(heading) * side * ASIDE, root.position.y, root.position.z - Math.sin(heading) * side * ASIDE);
    this.press(foot, heading);
    this.quake(SHAKES.step);
    this.throwUpSnow(foot, 10, 1.6);
    this.shedSnow(foot, SHED.steps);
  }

  quake(strength) {
    const felt = strength * (1 - this.distance / SHAKES.within);
    if (felt <= 0) return;
    this.village.chase.shake = Math.max(this.village.chase.shake, felt);
    this.sound.groundShakes(felt / SHAKES.stone);
  }

  throwUpSnow({ x, y, z }, puffs, reach) {
    for (let i = 0; i < puffs; i++) {
      const turn = Math.random() * Math.PI * 2;
      const out = reach * (0.6 + Math.random());
      this.puffs.emit({ x: x + Math.cos(turn) * reach * 0.5, y: y + 0.2, z: z + Math.sin(turn) * reach * 0.5 }, { x: Math.cos(turn) * out, y: 1.2 + Math.random() * reach, z: Math.sin(turn) * out }, { size: 0.5 + 0.35 * reach * Math.random(), growth: 1.1, life: 1.2 + Math.random(), alpha: 0.34, gravity: 2.4 });
    }
  }

  shedSnow({ x, z }, { reach, trees }) {
    const around = this.car.grid.near(x, z).filter((one) => one.kind === 'tree' && Math.hypot(one.x - x, one.z - z) < reach);
    for (const tree of around.slice(0, trees)) this.village.horn.dropSnow(tree);
  }

  get deed() {
    const isAtHand = !this.act && this.distance < WITHIN.tries && this.speed < STANDS_STILL && this.isOutOfHisWay;
    return isAtHand && !this.hasGivenUp ? { says: TRY_ANYWAY, does: () => this.tryIt() } : null;
  }

  // He puts his feet down behind the stone.
  get isOutOfHisWay() {
    return this.stone.place.worldToLocal(near.set(this.car.x, this.stone.place.position.y, this.car.z)).z > KEEPS_CLEAR;
  }

  tryIt() {
    this.passenger.perform('perk');
    this.sound.creak();
    if (this.isOver) {
      this.hasGivenUp = true;
      this.game.say(...COCK_HAS_CROWED, 5);
      return;
    }
    this.act = this.lesson(LESSONS[Math.min(this.memory.visits, LESSONS.length - 1)]);
  }

  // While he has the stone, a horn is as good as a cock.
  hearHorn() {
    if (!this.act || this.distance > WITHIN.hearsHorn) return false;
    if (this.isListening) this.cock ??= 'horn';
    else this.hushes();
    return true;
  }

  hushes() {
    if (this.hasHushed || this.isOver || !this.giant.root.visible || this.talk.isGoing) return;
    this.hasHushed = true;
    this.talk.tell([{ by: this.speaker, says: HUSH }]);
  }

  *lesson({ arrives, holds }) {
    this.game.say(...WILL_NOT_BUDGE, 4);
    yield* wait(3.6);
    yield* this.comes();
    yield* this.says([arrives]);
    yield* this.lifts();
    yield* this.untilCock(holds);
    yield* this.drops();
    yield* this.runs();
  }

  *comes() {
    for (const strength of [0.3, 0.45, 0.65]) {
      this.quake(SHAKES.step * strength);
      yield* wait(0.85);
    }
    this.passenger.perform('startle');
    this.game.say(...SOMEBODY_COMES, 5);
    const { giant } = this;
    const goal = this.stone.at(STANDS_AT.x, 0, STANDS_AT.z);
    giant.appearAt(this.stone.at(COMES_FROM.x, 0, COMES_FROM.z), goal);
    while (!giant.walkTo(goal, PACE.comes, yield));
    for (let left = 1.2; left > 0;) {
      const dt = yield;
      left -= dt;
      giant.turnTo(GIANTS_STONE.yaw, 4, dt);
    }
  }

  *says(lines) {
    this.talk.tell(lines.map((says) => ({ by: this.speaker, says })));
    while (this.talk.isGoing) yield;
  }

  *lifts() {
    const { giant, stone } = this;
    yield* during(SQUATS_FOR, (share) => Object.assign(giant, { squat: share, grip: share }));
    this.sound.bigGrumble();
    stone.pickUp();
    this.surprises.found.add(LIFTED);
    this.village.bakedShadows.changedAt(stone.place.position, 7);
    this.throwUpSnow(stone.place.position, 24, 2.2);
    yield* during(LIFTS_FOR, (share) => {
      giant.squat = 1 - smoothstep(0.15, 0.9, share);
      giant.load.fill(smoothstep(0.45, 0.85, share));
      this.carry(smoothstep(0, 0.9, share));
    });
    Object.assign(giant, { holdsUp: 1, grip: 0, load: [1, 1] });
    this.carry(1);
  }

  // From where it lies into his lap. share: how far it has come.
  carry(share) {
    const { carried, place } = this.stone;
    const { lap, heading } = this.giant;
    carried.position.lerpVectors(place.position, lap, share);
    carried.rotation.set(0.10 * share, lerp(GIANTS_STONE.yaw, heading, share), 0);
  }

  get towardsLooseSide() {
    const { heading } = this.giant;
    return aside.set(-Math.cos(heading) * 0.9, -0.8, Math.sin(heading) * 0.9);
  }

  *untilCock(holds) {
    this.isListening = true;
    this.talk.tell(holds.map((says) => ({ by: this.speaker, says })));
    for (let quietFor = 0; !this.cock;) {
      const dt = yield;
      this.carry(1);
      quietFor = this.talk.isGoing ? 0 : quietFor + dt;
      if (quietFor > COCK_WAITS) this.cock = 'rooster';
    }
    this.isListening = false;
    this.talk.stop();
    this.sound.crow();
    if (this.cock === 'rooster') this.game.say(...COCK_AT_MAE, READS_COCK);
    for (let left = this.cock === 'rooster' ? READS_COCK : 0.5; left > 0; left -= yield) this.carry(1);
  }

  // The strings go first.
  *drops() {
    const { giant, stone } = this;
    this.talk.tell([{ by: this.speaker, says: HEARS_COCK }]);
    Object.assign(giant, { holdsUp: 0, covers: 1 });
    this.sound.stringsSnap();
    yield* during(TEARS_FOR, (share) => {
      giant.snapped = 0.45 * share;
      giant.load = [1, 1 - share * share];
      giant.torn = 0.4 * share;
      this.carry(1);
      stone.carried.position.addScaledVector(this.towardsLooseSide, share * share);
      stone.carried.rotation.z = TIPS * share * share;
    });
    const from = stone.carried.position.clone();
    const { y: ground } = stone.place.position;
    const seconds = Math.sqrt((2 * (from.y - ground)) / FALLS_WITH);
    yield* during(seconds, (share) => {
      giant.snapped = lerp(0.45, 1, share);
      giant.load = [1 - smoothstep(0, 0.5, share), 0];
      giant.torn = lerp(0.4, 1, share);
      stone.carried.rotation.z = TIPS * (1 - share);
      stone.carried.position.lerpVectors(from, stone.place.position, share).setY(Math.max(ground, from.y - 0.5 * FALLS_WITH * (share * seconds) ** 2));
    });
    this.putStoneBack();
    this.quake(SHAKES.stone);
    this.throwUpSnow(stone.place.position, 90, 5.2);
    this.shedSnow(this.giant.root.position, SHED.stone);
    this.passenger.perform('startle');
    if (this.cock === 'horn') this.surprises.found.add(CROWED);
    yield* during(HOPS_FOR, (share) => { giant.squat = 0.16 * Math.sin(Math.PI * share); });
    yield* wait(1.3);
  }

  putStoneBack() {
    this.stone.putBack();
    this.village.bakedShadows?.changedAt(this.stone.place.position, 7);
  }

  *runs() {
    const { giant } = this;
    giant.covers = 0;
    this.isOver = true;
    this.memory.visits++;
    remember(STORED_AS, this.memory);
    this.talk.tell([{ by: this.speaker, says: STRINGS }]);
    const goal = this.stone.at(RUNS_TO.x, 0, RUNS_TO.z);
    while (!giant.walkTo(goal, PACE.runs, yield));
    giant.root.visible = false;
    this.game.say(...(this.cock === 'horn' ? TAKEN_FOR_COCK : LIES_AGAIN), 5);
    yield* wait(2.5);
  }

  get attraction() {
    if (!this.act || this.distance > WITHIN.watches) return null;
    const { root } = this.giant;
    const { at, size, from } = root.visible ? LOOK : LOOK_AT_STONE;
    const seen = this.stone.at(...at);
    if (root.visible) seen.lerp(aside.copy(root.position).setY(seen.y), FOLLOWS_HIM);
    return Object.assign(seen, { size, viewpoint: this.stone.at(...from) });
  }

  placeOf(find) {
    const picture = PICTURES[find];
    if (!picture) return null;
    return Object.assign(this.stone.at(...picture.at), { height: picture.height, viewpoint: this.stone.at(...picture.from) });
  }
}
