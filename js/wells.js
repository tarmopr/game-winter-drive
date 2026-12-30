import * as THREE from 'three';
import { WELLS, groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Kit } from './kit.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';
import { recall, remember } from './storage.js';
import { damp, valueNoise } from './util.js';
import { CALLS, GIFTS, WELL_LINES } from './wellTalk.js';

const HONKS_BACK_WITHIN = 30;
const ASKS_AGAIN_BEYOND = 9;
const ASKS_AFTER = 2.6;
const ASKING_STAYS = 90;
const COIN = 10;
const PIVOT = v3(-2.5, 3.1, 0);
const SWEEP = { ahead: 3.52, behind: 3.36, upright: 0.731, dipped: 0.274 };
const ROD = 3.95;
const BUCKET_X = 0.12;
const WATER_Y = 0.34;
const NAKK = { hidden: 0.10, peeping: 0.98, out: 0.27, pitch: 168 };
const NODS = 0.10;
const LOOKED_INTO_FROM = 2.5;

const WOOD = new THREE.Color(0x4a3b2f);
const BUCKET = new THREE.Color(0x6f6250);
const SKIN = [0.22, 0.36, 0.25];
const HAIR = [0.030, 0.105, 0.055];
const ICICLE = [0.52, 0.70, 0.78];
const EYE = [0.72, 0.74, 0.55];
const PUPIL = [0.010, 0.018, 0.012];
const LIPS = [0.10, 0.19, 0.13];

const quoted = ([estonian, english]) => [`„${estonian}“`, `“${english}”`];

function movingParts(materials) {
  const sweep = new THREE.Group();
  const beam = new Kit().setFrame(0, 0, 0, 0);
  beam.cylinder('paint', v3(-SWEEP.behind, 0, 0), v3(SWEEP.ahead, 0, 0), 0.10, 0.045, 9, WOOD);
  beam.finish(sweep, materials);

  const rod = new THREE.Group();
  const kit = new Kit().setFrame(0, 0, 0, 0);
  kit.cylinder('paint', v3(0, -ROD, 0), v3(0, 0, 0), 0.02, 0.02, 6, WOOD);
  kit.cylinder('paint', v3(0, -ROD - 0.33, 0), v3(0, -ROD, 0), 0.11, 0.13, 12, BUCKET, { caps: false });
  kit.cylinder('paint', v3(0, -ROD - 0.33, 0), v3(0, -ROD - 0.05, 0), 0.10, 0.115, 12, WOOD);
  for (const y of [0.05, 0.25]) kit.cylinder('metal', v3(0, -ROD - y - 0.02, 0), v3(0, -ROD - y, 0), 0.134 - y * 0.06, 0.134 - y * 0.06, 14, WOOD, { caps: false });
  kit.finish(rod, materials);
  return { sweep, rod };
}

// A näkk: lives in the water, knows everybody's business, and wears icicles in winter.
function nakkFigure() {
  const face = blend(0.03, ellipsoid(0, 0, 0, 0.150, 0.185, 0.155), ellipsoid(0, -0.085, 0.045, 0.100, 0.085, 0.105), ellipsoid(0, -0.025, 0.160, 0.026, 0.038, 0.042));
  const strands = (p) => 0.012 * valueNoise(p.x * 60 + 40, p.y * 12 + p.z * 40 + 40);
  const mane = blend(0.05, ellipsoid(0, 0.035, -0.030, 0.180, 0.190, 0.175), taperedCapsule(v3(0.135, -0.02, -0.02), v3(0.185, -0.36, 0.03), 0.070, 0.035), taperedCapsule(v3(-0.135, -0.02, -0.02), v3(-0.185, -0.36, 0.03), 0.070, 0.035), taperedCapsule(v3(0, 0, -0.10), v3(0, -0.38, -0.13), 0.140, 0.080));
  const openFace = (p) => 0.142 - Math.hypot(p.x, (p.y + 0.045) * 0.78, Math.min(0, p.z - 0.17) * 0.9);
  const figure = new Figure()
    .sculpt(v3(0, -0.02, 0.01), face, (p) => mix3(SKIN, [0.34, 0.30, 0.22], 0.7 * step01(0.075, 0.02, Math.hypot(Math.abs(p.x) - 0.085, p.y + 0.055, p.z - 0.12))), { across: 54, down: 48 })
    .sculpt(v3(0, 0.02, -0.02), (p) => Math.max(mane(p) - strands(p), openFace(p)), (p) => mix3(HAIR, [0.09, 0.21, 0.09], valueNoise(p.x * 60 + 40, p.y * 12 + p.z * 40 + 40)), { across: 90, down: 70, reach: 0.6 })
    .sculpt(v3(0, -0.105, 0.135), ellipsoid(0, -0.105, 0.135, 0.052, 0.011, 0.018), LIPS, { across: 24, down: 10 })
    .sculpt(v3(0, -0.30, -0.02), taperedCapsule(v3(0, -0.12, -0.01), v3(0, -0.50, -0.02), 0.070, 0.095), SKIN, { across: 24, down: 24, reach: 0.5 });
  for (const s of [-1, 1]) {
    figure.sculpt(v3(s * 0.060, 0.020, 0.122), ellipsoid(s * 0.060, 0.020, 0.122, 0.038, 0.036, 0.030), EYE, { across: 22, down: 18 });
    figure.sculpt(v3(s * 0.056, 0.020, 0.147), ellipsoid(s * 0.056, 0.020, 0.147, 0.017, 0.020, 0.010), PUPIL, { across: 14, down: 12 });
    figure.sculpt(v3(s * 0.062, 0.070, 0.132), taperedCapsule(v3(s * 0.030, 0.064, 0.142), v3(s * 0.098, 0.074, 0.110), 0.010, 0.006), HAIR, { across: 12, down: 14 });
  }
  for (let i = -3; i <= 3; i++) {
    const height = 0.12 + 0.05 * Math.cos(i * 0.9) + (i % 2 ? 0 : 0.03);
    figure.add(new THREE.ConeGeometry(0.017, height, 7), ICICLE, new THREE.Matrix4().makeRotationZ(-i * 0.24).setPosition(Math.sin(i * 0.30) * 0.17, 0.175 + 0.035 * Math.cos(i * 0.5) + height * 0.35, 0.045 - Math.abs(i) * 0.022));
  }
  return figure;
}

function handsFigure() {
  const figure = new Figure();
  for (const s of [-1, 1]) {
    const fingers = [-0.045, -0.015, 0.015, 0.045].map((x) => taperedCapsule(v3(s * 0.29 + x, 0.020, -0.02), v3(s * 0.29 + x * 1.15, -0.045, 0.085), 0.0155, 0.012));
    figure.sculpt(v3(s * 0.29, 0.005, 0.02), blend(0.010, ellipsoid(s * 0.29, 0.014, -0.04, 0.062, 0.024, 0.060), ...fingers), SKIN, { across: 46, down: 40 });
  }
  return figure;
}

// Three wells, and one inhabitant who gets about underground.
export class Wells {
  constructor(scene, village) {
    const { physics, game, sound, surprises, choice, purse, materials } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, choice, purse });
    this.memory = { coins: 0, calls: 0, ...recall('wells') };
    const water = villageMaterial({ color: 0x0b1a1c, roughness: 0.05 }, { wrap: 0.2 });
    this.wells = WELLS.map(({ x, z, yaw, reach }) => {
      const root = new THREE.Group();
      root.position.set(x, groundHeight(x, z), z);
      root.rotation.y = yaw;
      const { sweep, rod } = movingParts(materials);
      sweep.position.copy(PIVOT);
      const surface = new THREE.Mesh(new THREE.CircleGeometry(0.57, 28).rotateX(-Math.PI / 2), water);
      surface.position.y = WATER_Y;
      root.add(sweep, rod, surface);
      scene.add(root);
      return { x, z, reach, root, sweep, rod, dip: 0, wantedDip: 0 };
    });
    this.nakk = this.buildNakk(scene);
    this.reset();
    for (const well of this.wells) this.swing(well);
  }

  buildNakk(scene) {
    const wet = villageMaterial({ vertexColors: true, roughness: 0.35, emissive: 0x0a1c12 }, { wrap: 0.5, ambient: 1.6 });
    const root = new THREE.Group();
    const head = nakkFigure().build(wet);
    const hands = handsFigure().build(wet);
    root.add(head, hands);
    root.visible = false;
    scene.add(root);
    return { root, head, hands, up: 0, wanted: 0 };
  }

  reset() {
    this.near = null;
    this.stoodFor = 0;
    this.askedFrom = null;
    this.isAsking = false;
    this.doing = null;
    this.honked = new Set();
    this.clock = 0;
    this.nakk.up = this.nakk.wanted = 0;
    this.nakk.root.visible = false;
    for (const well of this.wells) well.wantedDip = 0;
  }

  save() {
    return {};
  }

  restore() {}

  keepInMind(news) {
    Object.assign(this.memory, news);
    remember('wells', this.memory);
  }

  distanceTo({ x, z }) {
    return Math.hypot(this.car.x - x, this.car.z - z);
  }

  get attraction() {
    if (!this.near || !(this.isAsking || this.doing)) return null;
    const { x, y, z } = this.near.root.position;
    return Object.assign(new THREE.Vector3(x, y + (this.choice.isOpen ? 0.85 : 1.25), z), { seenFrom: y + LOOKED_INTO_FROM });
  }

  get isWelcomeToAsk() {
    const { chauffeur, stories, game, choice } = this.village;
    return !this.askedFrom && !game.isTalking && !choice.isOpen && !game.isWrappingUp && !chauffeur.isDriving && !stories.quietStops.isResting && !stories.busStop.ride.isOn;
  }

  update(dt) {
    this.clock += dt;
    this.near = this.wells.reduce((best, well) => (this.distanceTo(well) < this.distanceTo(best) ? well : best));
    const isWithin = this.distanceTo(this.near) < this.near.reach;
    const isStill = isWithin && Math.hypot(this.car.vx, this.car.vz) < 0.5;
    if (this.askedFrom && this.distanceTo(this.askedFrom) > ASKS_AGAIN_BEYOND) this.askedFrom = null;
    if (this.isAsking && (!isStill || !this.choice.isOpen)) this.stopAsking();
    this.stoodFor = isStill ? this.stoodFor + dt : 0;
    if (this.distanceTo(this.near) > HONKS_BACK_WITHIN) this.doing = null;
    if (this.doing?.next(dt).done) this.doing = null;
    if (!this.doing) this.idle(isStill);
    if (this.stoodFor > ASKS_AFTER && !this.doing && this.isWelcomeToAsk) this.ask();
    for (const well of this.wells) this.swing(well, dt);
    this.poseNakk(dt);
  }

  // There is no wind, and still the sweep nods to whoever stops.
  idle(isStill) {
    this.nakk.wanted = 0;
    const nods = isStill && !this.askedFrom;
    for (const well of this.wells) well.wantedDip = nods && well === this.near ? NODS * (1 - Math.cos(this.stoodFor * 2.6)) : 0;
    if (nods && this.stoodFor > 0.9 && !this.hasCreaked) this.sound.creak();
    this.hasCreaked = nods && this.stoodFor > 0.9;
  }

  swing(well, dt = 1) {
    well.dip = damp(well.dip, well.wantedDip, 3.2, dt);
    const angle = THREE.MathUtils.lerp(SWEEP.upright, SWEEP.dipped, well.dip);
    well.sweep.rotation.z = angle;
    well.rod.position.set(PIVOT.x + Math.cos(angle) * SWEEP.ahead, PIVOT.y + Math.sin(angle) * SWEEP.ahead, 0);
    well.rod.rotation.z = -Math.asin((well.rod.position.x - BUCKET_X) / ROD);
  }

  poseNakk(dt) {
    const { nakk, near } = this;
    nakk.up = damp(nakk.up, nakk.wanted, nakk.wanted ? 3.4 : 6, dt);
    nakk.root.visible = nakk.up > 0.03;
    if (!nakk.root.visible) return;
    const { x, y, z } = near.root.position;
    nakk.root.position.set(x, y, z);
    nakk.root.rotation.y = Math.atan2(this.car.x - x, this.car.z - z);
    nakk.head.position.set(0, THREE.MathUtils.lerp(NAKK.hidden, NAKK.peeping, nakk.up) + 0.014 * Math.sin(this.clock * 2.1), NAKK.out);
    nakk.head.rotation.set(0.04 * Math.sin(this.clock * 1.7), 0.16 * Math.sin(this.clock * 0.9), 0.10 * Math.sin(this.clock * 0.7));
    nakk.hands.visible = nakk.up > 0.5;
    nakk.hands.position.set(0, 0.955 - 0.25 * (1 - Math.min(1, (nakk.up - 0.5) * 2.5)), 0.64);
  }

  ask() {
    this.isAsking = true;
    this.askedFrom = { x: this.car.x, z: this.car.z };
    const isMidnight = this.village.midnight.clock !== null;
    const answers = [
      { text: WELL_LINES.throwCoin, does: () => this.throwCoin() },
      { text: WELL_LINES.callDown, does: () => this.callDown() },
      ...(isMidnight ? [{ text: WELL_LINES.taste, does: () => this.taste() }] : []),
      { text: WELL_LINES.leaveBe, does: () => null },
    ];
    this.game.say(...WELL_LINES.invitation, ASKING_STAYS);
    this.choice.ask(answers.map(({ text }) => text), (index) => {
      this.isAsking = false;
      this.game.messageUntil = 0;
      this.doing = answers[index].does();
    });
  }

  stopAsking() {
    this.isAsking = false;
    this.choice.close();
    this.game.messageUntil = 0;
  }

  *wait(seconds) {
    for (let left = seconds; left > 0;) left -= yield;
  }

  *peepOut() {
    this.nakk.wanted = 1;
    this.sound.dropDeep();
    this.surprises.found.add('nakk');
    yield* this.wait(1.3);
  }

  *say([estonian, english], seconds) {
    this.game.say(estonian, english, seconds);
    yield* this.wait(seconds + 0.2);
  }

  *speakAsNakk(line, seconds = 4.4) {
    this.sound.mumble(4 + Math.round(line[0].length / 9), NAKK.pitch);
    yield* this.say([`Näkk: ${quoted(line)[0]}`, `The näkk: ${quoted(line)[1]}`], seconds);
  }

  *throwCoin() {
    const { coins } = this.memory;
    this.keepInMind({ coins: coins + 1 });
    const hasCoin = this.purse.pay(COIN);
    this.near.wantedDip = 0;
    if (!hasCoin) this.game.say(...WELL_LINES.noCoin, 3);
    yield* this.wait(hasCoin ? 1.1 : 3);
    this.sound.dropDeep();
    yield* this.wait(1.4);
    yield* this.peepOut();
    if (!coins) yield* this.speakAsNakk(WELL_LINES.greeting);
    if (hasCoin) {
      const { says, gives } = GIFTS[coins % GIFTS.length];
      gives?.(this.purse);
      yield* this.speakAsNakk(says, 5);
    } else yield* this.speakAsNakk(WELL_LINES.button);
    this.nakk.wanted = 0;
    this.sound.dropDeep(0.3);
    yield* this.wait(1.2);
  }

  // Every third caller is told off in person.
  *callDown() {
    const { calls } = this.memory;
    this.keepInMind({ calls: calls + 1 });
    const { call, echo, answer, inPerson } = CALLS[calls % CALLS.length];
    this.near.wantedDip = 0.25;
    this.game.say(...quoted(call), 2);
    this.sound.mumble(4, 140);
    yield* this.wait(2.1);
    this.game.say(...quoted(echo), 2.2);
    this.sound.mumble(4, 118);
    yield* this.wait(2.6);
    if (inPerson) yield* this.peepOut();
    if (inPerson) yield* this.speakAsNakk(answer);
    else {
      this.sound.mumble(6, NAKK.pitch * 0.7);
      yield* this.say(quoted(answer), 4);
    }
    this.nakk.wanted = this.near.wantedDip = 0;
    yield* this.wait(0.8);
  }

  // On Christmas night, for an hour, a well gives something better than water.
  *taste() {
    this.near.wantedDip = 1;
    this.sound.creak();
    yield* this.wait(1.8);
    this.sound.dropDeep();
    yield* this.wait(0.8);
    this.near.wantedDip = 0;
    this.sound.creak();
    yield* this.wait(1.6);
    this.sound.swallow();
    yield* this.say(WELL_LINES.midnightKvass, 6);
  }

  get deed() {
    const isOffered = this.stoodFor > ASKS_AFTER && this.askedFrom && !this.doing && !this.isAsking;
    return isOffered ? { says: WELL_LINES.leanOver, does: () => this.ask() } : null;
  }

  hearHorn() {
    if (!this.near || this.doing || this.isAsking || this.honked.has(this.near) || this.distanceTo(this.near) > HONKS_BACK_WITHIN) return false;
    this.honked.add(this.near);
    this.doing = this.honkBack();
    return true;
  }

  *honkBack() {
    yield* this.wait(1.7);
    this.sound.horn({ far: true, strength: 1.4, lower: 2 });
    this.near.wantedDip = 0.35;
    yield* this.wait(0.9);
    this.near.wantedDip = 0;
    yield* this.say(WELL_LINES.honksBack, 4.5);
  }
}
