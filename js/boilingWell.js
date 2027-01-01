import * as THREE from 'three';
import { WITCHES_WELL } from './layout.js';
import { during, wait } from './takingTime.js';
import { Talk } from './talk.js';
import { damp, smoothstep } from './util.js';
import { ANSWERS, BOILS_OVER, CAR_TOO, HEARS_THEM, POUR, PULLS_PLUG, TOO_HOT, WAIT_YOUR_TURN } from './witchesWords.js';
import { DRY, FULL } from './witchesWell.js';

const [BOILED, WASHED] = ['boiling well', 'car in the sauna'];
const WITHIN = { pours: 15, hears: 42, glows: 70, watches: 30, goesOn: 90 };
const STANDS_STILL = 0.8;
// Three of them, and each has her own voice.
const VOICES = [{ name: 'Kaevust', pitch: 205 }, { name: 'Kaevust', pitch: 262 }, { name: 'Kaevust', pitch: 168 }];
const LISTENS_FOR = 2.2;
const FILLS_IN = 9;
const STANDS_FOR = 46;
const DRAINS_IN = 14;
const IDLE = { heat: 0.50, steam: 6 };
const WHISKS_EVERY = [0.42, 1.5];
const GIGGLES_EVERY = [5, 12];
const IN_WATER = 0.06;
const GLOW = new THREE.Color(5.2, 2.1, 0.7);
const LOOK = { at: [2.3, 0.55, 0.6], size: 2.4, from: [4.6, 2.8, 10.4] };
const LOOK_AT_FLOOD = { at: [0, 0.5, 2.4], size: 3.9, from: [5.4, 5.4, 18] };
const PICTURES = { [BOILED]: { at: [0.5, 0.5, 1.5], height: 4.5, from: [4.5, 3.0, 10.5] }, [WASHED]: { at: [0, 0.6, 6], height: 5, from: [7, 3.2, 17] } };

const between = ([least, most]) => least + Math.random() * (most - least);
const up = new THREE.Vector3();

// A sauna that has been under the meadow longer than the meadow. It boils over when somebody means well.
export class BoilingWell {
  constructor(scene, village) {
    const { physics, game, sound, surprises, passenger, puffs, witchesWell } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, passenger, puffs, well: witchesWell });
    this.talk = new Talk(village);
    this.glow = { position: witchesWell.at(0, 1.15, 0.1), color: new THREE.Color(), distance: 0 };
    this.reset();
  }

  reset() {
    this.talk.stop();
    Object.assign(this, { act: null, buckets: 0, isOver: false, hasHeard: false, stoodFor: 0, honks: 0, clock: 0, whisksIn: 1, gigglesIn: 4, steamLeft: 0 });
    Object.assign(this.well, { level: DRY, flow: 0, open: 0, heat: 0 });
    this.well.sweep.wanted = 0;
    this.well.update(0);
    this.heat = IDLE.heat;
    this.steam = IDLE.steam;
  }

  save() {
    return { isOver: this.isOver, buckets: this.buckets };
  }

  restore({ isOver, buckets }) {
    Object.assign(this, { isOver, buckets });
  }

  get distance() {
    return Math.hypot(this.car.x - WITCHES_WELL.x, this.car.z - WITCHES_WELL.z);
  }

  get speed() {
    return Math.hypot(this.car.vx, this.car.vz);
  }

  update(dt) {
    const { distance, well } = this;
    if (distance > WITHIN.goesOn) {
      if (this.act || well.level > DRY) this.dryUp();
      return;
    }
    this.clock += dt;
    this.stoodFor = distance < WITHIN.pours && this.speed < STANDS_STILL ? this.stoodFor + dt : 0;
    this.listen(dt, distance);
    this.talk.update();
    if (this.act?.next(dt).done) this.act = null;
    well.heat = damp(well.heat, this.heat * (0.86 + 0.14 * Math.sin(this.clock * 3.1) * Math.sin(this.clock * 1.3)), 3, dt);
    well.sweep.update(dt);
    well.update(this.clock);
    this.letOffSteam(dt, distance);
    if (distance < WITHIN.glows) this.shine(distance);
    if (well.level > DRY) this.washCar(dt);
  }

  shine(distance) {
    this.glow.color.copy(GLOW).multiplyScalar(this.well.heat * (0.35 + this.well.open));
    this.village.limelight.askForLamp(this, Object.assign(this.glow, { distance }));
  }

  // Left alone, it is as if nothing had been.
  dryUp() {
    this.talk.stop();
    this.act = null;
    Object.assign(this.well, { level: DRY, flow: 0, open: 0 });
    this.well.sweep.wanted = 0;
    Object.assign(this, IDLE);
    this.well.update(this.clock);
  }

  listen(dt, distance) {
    if (distance > WITHIN.hears || this.well.flow > 0.1) return;
    const nearness = 1 - distance / WITHIN.hears;
    this.whisksIn -= dt;
    if (this.whisksIn < 0) {
      this.whisksIn = between(WHISKS_EVERY) / (this.heat * 2);
      this.sound.whiskBelow(nearness);
    }
    this.gigglesIn -= dt;
    if (this.gigglesIn < 0) {
      this.gigglesIn = between(GIGGLES_EVERY);
      if (distance < WITHIN.hears * 0.6) this.sound.giggle();
    }
    if (this.hasHeard || this.stoodFor < LISTENS_FOR || this.game.isTalking) return;
    this.hasHeard = true;
    this.game.say(...HEARS_THEM, 5.5);
  }

  letOffSteam(dt, distance) {
    if (distance > WITHIN.glows) return;
    this.steamLeft += this.steam * dt;
    for (; this.steamLeft > 1; this.steamLeft--) {
      const { open, flow } = this.well;
      const spread = flow > 0.3 ? 8.5 * Math.sqrt(Math.random()) : 0.35 * Math.sqrt(Math.random());
      const turn = Math.random() * Math.PI * 2;
      const from = this.well.at(Math.cos(turn) * spread, flow > 0.3 ? 0.35 : 0.75 + 0.45 * open, Math.sin(turn) * spread);
      this.puffs.emit(from, up.set(0.14 * Math.cos(turn), 0.55 + 0.9 * open + 0.4 * Math.random(), 0.14 * Math.sin(turn)), { size: 0.5 + 0.6 * open + 0.9 * flow, growth: 0.75, life: 2.8 + 1.8 * Math.random(), alpha: 0.13 });
    }
  }

  get isInWater() {
    return this.well.depthAt(this.car) > IN_WATER;
  }

  // Warm feet, and a splash for whoever is in a hurry.
  washCar(dt) {
    if (!this.isInWater) return;
    if (this.speed > 1.5 && Math.random() < dt * 14) this.splash();
    if (this.surprises.found.has(WASHED) || this.talk.isGoing || this.well.level < FULL * 0.5) return;
    this.surprises.found.add(WASHED);
    this.passenger.perform('joy');
    this.talk.tell([{ by: VOICES[1], says: CAR_TOO }]);
  }

  splash() {
    const { x, z, yaw } = this.car;
    for (const side of [-1, 1]) {
      const [across, ahead] = [Math.cos(yaw) * side, -Math.sin(yaw) * side];
      up.set(x + across * 0.8, this.well.root.position.y + this.well.level, z + ahead * 0.8);
      this.puffs.emit(up, { x: across * (1 + this.speed * 0.25), y: 1.2 + this.speed * 0.16, z: ahead * (1 + this.speed * 0.25) }, { size: 0.28, growth: 0.9, life: 0.7, alpha: 0.30, gravity: 5 });
    }
    this.sound.slosh();
  }

  get deed() {
    const isAtHand = !this.act && !this.isOver && !this.talk.isGoing && this.distance < WITHIN.pours && this.speed < STANDS_STILL;
    return isAtHand ? { says: POUR, does: () => this.pour() } : null;
  }

  pour() {
    this.act = this.bucket();
  }

  hearHorn() {
    if (this.distance > WITHIN.pours || this.act || this.talk.isGoing || this.isOver || this.honks === WAIT_YOUR_TURN.length) return false;
    this.talk.tell([{ by: VOICES[this.honks % VOICES.length], says: WAIT_YOUR_TURN[this.honks] }]);
    this.honks++;
    return true;
  }

  *say(lines, first = 0) {
    this.talk.tell(lines.map((says, i) => ({ by: VOICES[(first + i) % VOICES.length], says })));
    while (this.talk.isGoing) yield;
  }

  *bucket() {
    const { well, sound } = this;
    const nth = this.buckets;
    sound.creak();
    well.sweep.wanted = 1;
    yield* during(1.1, (share) => { well.open = smoothstep(0, 1, share); });
    sound.dropDeep();
    sound.waterOnStones(0.35);
    yield* wait(0.5);
    this.heat = 0.62 + 0.19 * (nth + 1);
    this.steam = 16 + 9 * nth;
    yield* wait(1.0);
    well.sweep.wanted = 0;
    sound.creak();
    yield* this.say(ANSWERS[nth], nth);
    if (nth === ANSWERS.length - 1) {
      yield* this.boilOver();
      return;
    }
    yield* during(0.5, (share) => { well.open = 1 - share; });
    sound.thump(0.25);
    this.steam = IDLE.steam + 2 * (nth + 1);
    this.buckets++;
  }

  *boilOver() {
    const { well, sound } = this;
    sound.bigGrumble();
    for (let i = 0; i < 3; i++) {
      this.village.chase.shake = Math.max(this.village.chase.shake, 0.12 + 0.08 * i);
      sound.bubbleBursts(0.4 + 0.25 * i);
      yield* wait(0.55);
    }
    this.isOver = true;
    sound.whoosh();
    this.steam = 22;
    this.passenger.perform('startle');
    this.surprises.found.add(BOILED);
    this.game.say(...BOILS_OVER, 5);
    let bubblesIn = 0;
    yield* during(FILLS_IN, (share) => {
      well.flow = Math.min(1, share * 6);
      well.level = DRY + (FULL - DRY) * share ** 0.7;
      if (share < bubblesIn) return;
      bubblesIn += 0.07;
      sound.bubbleBursts(0.15 + 0.4 * Math.random());
    });
    this.steam = 14;
    yield* this.whileItRuns();
    yield* this.say(PULLS_PLUG);
    sound.drainsAway();
    this.steam = 5;
    yield* during(DRAINS_IN, (share) => {
      well.flow = Math.max(0, 1 - share * 3);
      well.level = FULL + (DRY - FULL) * smoothstep(0, 1, share);
      well.open = 1 - smoothstep(0.85, 1, share);
      this.heat = IDLE.heat;
    });
    well.level = DRY;
    this.steam = IDLE.steam;
    yield* this.say([TOO_HOT], 2);
  }

  *whileItRuns() {
    for (let left = STANDS_FOR, burstsIn = 0; left > 0;) {
      const dt = yield;
      left -= dt;
      burstsIn -= dt;
      if (burstsIn > 0) continue;
      burstsIn = 0.5 + Math.random();
      if (this.distance < WITHIN.hears) this.sound.bubbleBursts(0.12 + 0.3 * Math.random());
    }
  }

  // The flood wants a wider view than the lid does. Whoever drives about in it sees the road.
  get attraction() {
    if (!this.act && !this.talk.isGoing) return null;
    if (this.distance > WITHIN.watches || this.speed > STANDS_STILL) return null;
    const { at, size, from } = this.well.flow > 0.05 || this.well.level > 0 ? LOOK_AT_FLOOD : LOOK;
    return Object.assign(this.well.at(...at), { size, viewpoint: this.well.at(...from) });
  }

  placeOf(find) {
    const picture = PICTURES[find];
    if (!picture) return null;
    return Object.assign(this.well.at(...picture.at), { height: picture.height, viewpoint: this.well.at(...picture.from) });
  }
}
