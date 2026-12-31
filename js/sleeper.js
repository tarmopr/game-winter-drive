import * as THREE from 'three';
import { DOOR } from './bearDen.js';
import { FOR_THE_BEAR, SLEEPER } from './forestWords.js';
import { v3 } from './sculpt.js';
import { OUTDOORS, ThingModels } from './thingModels.js';
import { damp, smoothstep } from './util.js';

const HEARS_WITHIN = 32;
const NEAR = 14;
const HEARD_SNORING_WITHIN = 15;
const FORGETS_BEYOND = 90;
const STANDS_STILL = 0.8;
const BREATH = { every: 4.4, seen: 55 };
const LINE_STAYS = 5.5;
const MOONBEAM = { from: v3(-1.3, 2.3, 3.6), color: new THREE.Color(11, 12, 14), comesIn: 2.5 };
const LOOK = { at: v3(-0.05, 0.46, 1.0), size: 1.1 };
const LOOK_AT_SIGN = { at: v3(0.22, 0.62, 1.2), size: 1.25 };
const SEEN_FROM = v3(-0.75, 1.45, 5.0);
const PICTURE = { at: v3(0.1, 0.72, 0.9), height: 2.4 };
const ITEM_IN_PAW = { at: [0, 0.09, 0.09], scale: 1.5 };

// Rises from 0 to 1 and falls back again: when it starts, is up, begins to sink and is down.
const during = (t, start, up, sink, down) => smoothstep(start, up, t) * (1 - smoothstep(sink, down, t));
const wave = (t, perSecond) => Math.sin(t * perSecond * Math.PI * 2);

// Each move of somebody who has no intention of getting up: how it looks at a moment, what is heard and said, and when.
const MOVES = {
  turnsOver: {
    lasts: 8.4,
    pose: (t) => ({
      heave: 0.30 * during(t, 0.4, 1.2, 2.4, 3.4),
      from: -0.7 + 1.5 * smoothstep(0.8, 2.8, t),
      nose: -1.6 * during(t, 0.4, 1.2, 6.8, 8.2),
      reach: during(t, 2.4, 3.1, 6.6, 7.4),
      up: -0.42 + 0.5 * Math.abs(wave(t - 3.2, 1.25)) * during(t, 3.1, 3.3, 5.7, 5.9),
      aside: 0.42 * wave(t - 3.2, 0.36) * during(t, 3.0, 3.6, 5.6, 6.2),
      wrist: 0.35,
    }),
    cues: [[0.3, 'grumbles'], [2.6, 'tellsOfTurning'], [3.2, 'isSeen'], [3.6, 'pats'], [4.0, 'pats'], [4.4, 'pats'], [4.8, 'pats'], [5.2, 'pats'], [5.6, 'pats']],
  },
  putsSignOut: {
    lasts: 7.6,
    pose: (t) => ({
      heave: 0.12 * during(t, 0.2, 0.8, 1.4, 2.2),
      nose: -1.6 * during(t, 0.2, 0.8, 5.9, 7.2),
      reach: 1.25 * during(t, 0.9, 2.1, 5.4, 6.4),
      up: 0.30 + 0.34 * Math.max(0, wave(t - 2.4, 0.95)) * during(t, 2.3, 2.4, 4.4, 4.5) + 0.1 * during(t, 4.8, 5.1, 5.5, 6),
      aside: 0.62 * smoothstep(0.9, 2.1, t),
      wrist: -0.25,
      board: smoothstep(0.9, 2.1, t),
      lifted: 0.24 * (1 - (smoothstep(2.9, 3.0, t) + smoothstep(3.95, 4.05, t)) / 2),
    }),
    cues: [[0.2, 'grumbles'], [2.96, 'hammers'], [3.2, 'showsSign'], [4.0, 'hammers']],
  },
  pointsAtSign: {
    lasts: 4.6,
    pose: (t) => ({
      heave: 0.10 * during(t, 0.1, 0.5, 0.9, 1.5),
      nose: -1.6 * during(t, 0.1, 0.6, 3.2, 4.4),
      reach: 1.15 * during(t, 0.5, 1.1, 3.2, 3.9),
      up: 0.42 + 0.14 * wave(t, 1.6) * during(t, 1.1, 1.2, 2.8, 3.0),
      aside: 0.55,
      wrist: -0.2,
    }),
    cues: [[0.1, 'grumbles'], [0.9, 'tellsOfPointing']],
  },
  takesPresent: {
    lasts: 7.4,
    pose: (t) => ({
      nose: -1.6 * during(t, 0.1, 0.6, 6.0, 7.2),
      reach: Math.max(during(t, 0.2, 1.0, 2.0, 2.8), during(t, 3.4, 4.1, 5.8, 6.5)),
      up: t < 3.1 ? -0.10 : 1.15,
      roll: t < 3.1 ? 0 : 0.34 * wave(t - 4, 1.1) * during(t, 3.9, 4.2, 5.5, 5.8),
      wrist: t < 3.1 ? 0.25 : 0.1,
    }),
    cues: [[2.8, 'putsAway']],
  },
};

// The bear. He is asleep, and means to stay so.
export class Sleeper {
  constructor({ den, physics, game, sound, surprises, puffs, passenger, limelight, choice, camera }) {
    Object.assign(this, { den, car: physics, game, sound, surprises, puffs, passenger, limelight, choice, camera });
    this.models = new ThingModels(OUTDOORS);
    this.clock = 0;
    this.reset();
  }

  reset() {
    this.putsAway();
    this.move = null;
    this.waiting = null;
    this.wakings = 0;
    this.hasSign = false;
    this.hasNoticed = false;
    this.light = 0;
  }

  save() {
    return { wakings: this.wakings, hasSign: this.hasSign };
  }

  restore({ wakings, hasSign }) {
    Object.assign(this, { wakings, hasSign });
  }

  get distance() {
    const { x, z } = this.den.root.position;
    return Math.hypot(this.car.x - x, this.car.z - z);
  }

  get speed() {
    return Math.hypot(this.car.vx, this.car.vz);
  }

  update(dt, headlights) {
    this.clock += dt;
    this.den.showFrom(this.camera.position);
    const { distance } = this;
    if (distance > FORGETS_BEYOND) {
      this.move = this.waiting = null;
      return;
    }
    if (this.waiting && !this.game.isTalking) this.begin(this.waiting);
    if (this.move) this.goOn(dt);
    this.breathe(distance);
    this.notice(distance);
    const asleep = { breath: Math.sin((this.clock / BREATH.every) * Math.PI * 2), board: this.hasSign ? 1 : 0 };
    this.den.pose({ ...asleep, ...this.move && MOVES[this.move].pose(this.at) });
    this.shine(dt, distance);
  }

  shine(dt, distance) {
    this.light = damp(this.light, this.isShown ? 1 : 0, MOONBEAM.comesIn, dt);
    if (this.light > 0.01) this.limelight.askForLamp(this, { position: this.den.at(MOONBEAM.from), color: MOONBEAM.color.clone().multiplyScalar(this.light), distance });
  }

  // Out goes the breath, and once in a while a snore with it.
  breathe(distance) {
    const breaths = Math.floor(this.clock / BREATH.every);
    if (breaths === this.breaths || this.move) return;
    this.breaths = breaths;
    if (distance > BREATH.seen) return;
    const door = this.den.at(DOOR);
    const out = this.den.at(v3(DOOR.x, DOOR.y + 0.05, DOOR.z + 1)).sub(door);
    for (let i = 0; i < 7; i++) this.puffs.emit({ x: door.x, y: door.y, z: door.z }, { x: out.x * (0.35 + Math.random() * 0.35), y: 0.12 + Math.random() * 0.2, z: out.z * (0.35 + Math.random() * 0.35) }, { size: 0.09, growth: 0.36, life: 1.6 + Math.random(), alpha: 0.13, gravity: -0.12 });
    if (distance < HEARD_SNORING_WITHIN) this.sound.bigSnore(1 - distance / HEARD_SNORING_WITHIN);
  }

  notice(distance) {
    if (this.hasNoticed || distance > NEAR || this.speed > STANDS_STILL || this.game.isTalking || this.wakings) return;
    this.hasNoticed = true;
    this.passenger.perform('perk');
    this.game.say(...SLEEPER.breathes, LINE_STAYS);
  }

  // Close by the horn is his alone. From further off the neighbours have their say first.
  hearHorn() {
    const { distance } = this;
    if (distance > HEARS_WITHIN || this.choice.isOpen) return false;
    if (!this.move && !this.waiting) this.waiting = this.nextMove;
    return distance < NEAR;
  }

  get nextMove() {
    if (this.hasSign) return 'pointsAtSign';
    return this.wakings ? 'putsSignOut' : 'turnsOver';
  }

  begin(move) {
    this.waiting = null;
    this.move = move;
    this.at = 0;
    this.cues = [...MOVES[move].cues];
  }

  goOn(dt) {
    this.at += dt;
    while (this.cues.length && this.at > this.cues[0][0]) this[this.cues.shift()[1]]();
    if (this.at > MOVES[this.move].lasts) this.move = null;
  }

  grumbles() {
    this.sound.bigGrumble();
    this.wakings++;
  }

  tell(line) {
    this.game.say(...line, LINE_STAYS);
  }

  tellsOfTurning() {
    this.tell(SLEEPER.turns);
    this.passenger.perform('startle');
  }

  tellsOfPointing() {
    this.tell(SLEEPER.points);
  }

  isSeen() {
    this.surprises.found.add('bear');
  }

  // Feels about for an alarm clock.
  pats() {
    this.sound.thump(0.5);
    this.snowFrom(this.den.paw.localToWorld(v3(0, -0.05, 0.12)));
  }

  hammers() {
    this.sound.knock();
    this.snowFrom(this.den.board.getWorldPosition(v3()));
  }

  snowFrom({ x, y, z }) {
    for (let i = 0; i < 8; i++) this.puffs.emit({ x, y, z }, { x: (Math.random() - 0.5) * 1.4, y: 0.5 + Math.random() * 0.8, z: (Math.random() - 0.5) * 1.4 }, { size: 0.05, growth: 0.5, life: 0.6, alpha: 0.3, gravity: 3 });
  }

  showsSign() {
    this.hasSign = true;
    this.tell(SLEEPER.sign);
    this.surprises.found.add('polite bear');
    this.passenger.perform('joy');
  }

  get taker() {
    if (this.move || this.waiting || this.distance > NEAR || this.speed > STANDS_STILL) return null;
    return { ...FOR_THE_BEAR, id: 'bear', pitch: 0, voice: (line) => line, receives: (id) => this.receive(id) };
  }

  receive(id) {
    this.putsAway();
    this.item = this.models.of(id);
    this.item.position.set(...ITEM_IN_PAW.at);
    this.item.scale.setScalar(ITEM_IN_PAW.scale);
    this.den.paw.add(this.item);
    this.begin('takesPresent');
  }

  putsAway() {
    this.item?.removeFromParent();
    this.item = null;
  }

  get isShown() {
    return this.distance < HEARS_WITHIN && Boolean(this.move);
  }

  get attraction() {
    if (this.distance > NEAR || !(this.move || this.game.isTalking)) return null;
    const { at, size } = this.hasSign || this.move === 'putsSignOut' ? LOOK_AT_SIGN : LOOK;
    return Object.assign(this.den.at(at), { size, viewpoint: this.den.at(SEEN_FROM) });
  }

  get spectacle() {
    const { distance } = this;
    const { x, z } = this.den.root.position;
    return distance < NEAR ? [{ x, z, distance, height: 0.6, seen: true, isHushed: true }] : [];
  }

  placeOf(find) {
    if (!['bear', 'polite bear'].includes(find)) return null;
    return Object.assign(this.den.at(PICTURE.at), { height: PICTURE.height, viewpoint: this.den.at(SEEN_FROM) });
  }
}
