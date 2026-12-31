import * as THREE from 'three';
import { OPEN_WATER, SIGN_AT } from './bog.js';
import { bogDistance, nearestPool } from './bogLand.js';
import { ANSWERS, BERRIES, NOTHING_LEFT, OPEN_WATER_SEEN, SIGN, SWAYS, TAKE_ALONG, TAKE_THAT_FIRST } from './bogWords.js';
import { CranberryPatch } from './cranberries.js';
import { groundHeight } from './layout.js';
import { BIG_ONE_BURSTS, OpenWater } from './openWater.js';
import { quakeUniforms } from './quake.js';
import { v3 } from './sculpt.js';
import { slopeAt, snowShape, snowShapeMaterial } from './snowShape.js';
import { OUTDOORS, ThingModels } from './thingModels.js';
import { damp, smoothstep } from './util.js';

// Rings in the moss: metres of height for each tonne at full strength, the speed that takes, and the most there can be.
const QUAKE = { perTonne: 0.055, fullAt: 8, most: 0.10, comesIn: 1.6, runs: 4.2, fromHorn: 0.05, hornFades: 1.4 };
const FELT_FROM = 0.016;
const FELT_FOR = 3.2;
const HEARD_EVERY = 1.5;
const STANDS_STILL = 0.6;
const HEARS_HORN_WITHIN = 16;
const NEAR_WATER = 14;
const NEAR_BERRIES = 5.5;
const NEAR_SIGN = 8;
const FORGETS_BEYOND = 90;
const LINE_STAYS = 5.5;
const FLIGHT = { seconds: 1.35, height: 1.5, lands: 3.1, turns: 9 };
const REACH = 7;
const PICKED_UP_IN = 0.55;
const SHOWN_FOR = 3.2;
const THING_SIZE = 1.3;
const LIES = { wellington: { sinks: 0.045 }, jug: { sinks: 0.03 } };
const DENT = { radius: 0.72, hollow: 0.36, rim: 0.045 };
const dent = (x, y) => {
  const [out, turn] = [Math.hypot(x, y), Math.atan2(y, x)];
  const lobe = DENT.hollow * (1 + 0.14 * Math.sin(turn * 2 + 1) + 0.08 * Math.sin(turn * 5));
  return DENT.rim * (1 + 0.4 * Math.sin(turn * 3)) * Math.exp(-(((out - lobe - 0.10) / 0.13) ** 2)) + 0.03;
};
const GLOW = { color: new THREE.Color(7.4, 7.9, 8.8), above: 1.7, onThing: 0.45, onFlight: 1.1 };
const BACK_OFF = 1.9;
const DIG = { shown: 3.0, picked: 1.7 };

// The bog under the wheels: it sways, it feeds whoever digs, and it gives back what it has been keeping.
export class BogStory {
  constructor(scene, village) {
    const { bog, physics, game, sound, surprises, purse, puffs, passenger, limelight } = village;
    Object.assign(this, { village, bog, car: physics, game, sound, surprises, purse, puffs, passenger, limelight });
    this.water = new OpenWater(scene, village);
    this.patch = new CranberryPatch(scene);
    this.models = new ThingModels(OUTDOORS);
    this.gift = new THREE.Group();
    this.gift.scale.setScalar(THING_SIZE);
    this.dent = new THREE.Mesh(new THREE.BufferGeometry(), snowShapeMaterial(DENT.radius, { color: new THREE.Color(0.50, 0.53, 0.58) }));
    this.dent.visible = false;
    scene.add(this.gift, this.dent);
    this.clock = 0;
    this.reset();
  }

  reset() {
    this.water.settle();
    quakeUniforms.uQuake.value.w = 0;
    Object.assign(this, { given: 0, lying: null, flight: null, waiting: null, feltFor: 0, rings: 0, fromHorn: 0, heardAt: 0, dugAt: -Infinity, landedAt: -Infinity, hasDug: false, told: new Set() });
    this.patch.cover();
    this.gift.clear();
    this.dent.visible = false;
  }

  save() {
    return { given: this.given, hasDug: this.hasDug, lying: this.lying };
  }

  restore({ given, hasDug, lying }) {
    Object.assign(this, { given, hasDug });
    if (hasDug) this.patch.pickClean();
    if (lying) this.layDown(lying.id, lying.at);
  }

  get speed() {
    return Math.hypot(this.car.vx, this.car.vz);
  }

  awayFrom({ x, z }) {
    return Math.hypot(this.car.x - x, this.car.z - z);
  }

  get maySpeak() {
    const { game, choice, chauffeur, stroll } = this.village;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !game.isTalking && !choice.isOpen && !chauffeur.isDriving && !stroll.isGoing;
  }

  update(dt) {
    this.clock += dt;
    this.bog.showFrom(this.village.camera.position);
    this.quake(dt);
    const distance = this.awayFrom(OPEN_WATER);
    this.water.update(dt, distance);
    this.answer(dt, distance);
    this.fly(dt);
    if (this.hasDug && this.clock - this.dugAt > DIG.picked) this.patch.pickClean();
    if (distance > FORGETS_BEYOND) return;
    this.remark(distance);
    this.shine(distance);
  }

  // The heavier the car and the faster it goes, the higher the rings. On the ice of a pool nothing sways.
  quake(dt) {
    const { x, z, dynamics, towed } = this.car;
    const wave = quakeUniforms.uQuake.value;
    const isOnMoss = bogDistance(x, z) < 0 && nearestPool(x, z).distance > 0;
    const weight = ((dynamics.mass + towed) / 1000) * QUAKE.perTonne;
    this.fromHorn = damp(this.fromHorn, 0, QUAKE.hornFades, dt);
    const height = isOnMoss ? Math.min(QUAKE.most, weight * smoothstep(0, QUAKE.fullAt, this.speed)) : 0;
    this.rings = damp(this.rings, height, QUAKE.comesIn, dt);
    const { heave } = this.village.stories.ball;
    const from = heave ?? { x, z, height: Math.min(QUAKE.most, this.rings + this.fromHorn) };
    wave.set(from.x, from.z, (wave.z + QUAKE.runs * dt) % (Math.PI * 2), from.height);
    this.feltFor = wave.w > FELT_FROM && isOnMoss ? this.feltFor + dt : 0;
    if (!this.feltFor) return;
    if (this.clock - this.heardAt > HEARD_EVERY) {
      this.heardAt = this.clock;
      this.sound.bogSways(wave.w / QUAKE.most);
    }
    if (this.feltFor < FELT_FOR) return;
    this.surprises.found.add('quaking bog');
    if (this.tellOnce(SWAYS)) this.passenger.perform('startle');
  }

  tell(line) {
    this.game.say(...line, LINE_STAYS);
  }

  // Returns true when it has been said now.
  tellOnce(line) {
    if (this.told.has(line) || !this.maySpeak) return false;
    this.told.add(line);
    this.tell(line);
    return true;
  }

  remark(distance) {
    if (this.awayFrom(SIGN_AT) < NEAR_SIGN) this.tellOnce(SIGN);
    if (this.speed > STANDS_STILL) return;
    if (!this.hasDug && this.awayFrom(this.patch) < NEAR_BERRIES) this.tellOnce(BERRIES.seen);
    else if (distance < NEAR_WATER && !this.given) this.tellOnce(OPEN_WATER_SEEN);
  }

  get deed() {
    if (this.speed > STANDS_STILL || this.isAnswering) return null;
    if (this.lying && this.awayFrom(this.lying.at) < REACH) return { says: TAKE_ALONG, does: () => this.pickUp() };
    if (!this.hasDug && this.awayFrom(this.patch) < NEAR_BERRIES) return { says: BERRIES.dig, does: () => this.dig() };
    return null;
  }

  dig() {
    this.hasDug = true;
    this.dugAt = this.clock;
    this.patch.open();
    const { x, y, z } = this.patch.root.position;
    for (let i = 0; i < 16; i++) this.puffs.emit({ x, y: y + 0.2, z }, { x: (Math.random() - 0.5) * 2, y: 0.8 + Math.random(), z: (Math.random() - 0.5) * 2 }, { size: 0.06, growth: 0.5, life: 0.7, alpha: 0.3, gravity: 3 });
    this.sound.scratch();
    this.purse.add('cranberries');
    this.tell(BERRIES.dug);
    this.passenger.perform('joy');
    this.surprises.found.add('bog berries');
  }

  get isAnswering() {
    return Boolean(this.waiting || this.flight);
  }

  hearHorn() {
    if (bogDistance(this.car.x, this.car.z) < 0) this.fromHorn = QUAKE.fromHorn;
    if (this.awayFrom(OPEN_WATER) > HEARS_HORN_WITHIN || this.speed > 2 || this.village.choice.isOpen) return false;
    if (this.isAnswering || this.water.isStirred) return true;
    this.water.stir();
    this.waiting = { ...(this.lying ? TAKE_THAT_FIRST : ANSWERS[this.given] ?? NOTHING_LEFT), in: BIG_ONE_BURSTS };
    return true;
  }

  answer(dt) {
    if (!this.waiting) return;
    this.waiting.in -= dt;
    if (this.waiting.in > 0) return;
    const { gives, line } = this.waiting;
    this.waiting = null;
    this.sound.bogBurps();
    this.passenger.perform('startle');
    if (this.lying) {
      this.tell(line);
      return;
    }
    this.given++;
    if (gives) this.throwOut(gives, line);
    else this.tell(line);
  }

  // It comes down in the snow between the car and the water.
  throwOut(id, line) {
    const away = this.awayFrom(OPEN_WATER);
    const share = FLIGHT.lands / away;
    const [x, z] = [this.car.x + (OPEN_WATER.x - this.car.x) * share, this.car.z + (OPEN_WATER.z - this.car.z) * share];
    this.show(id);
    this.flight = {
      from: v3(OPEN_WATER.x, OPEN_WATER.y, OPEN_WATER.z), to: this.restingPlace(id, { x, z }), at: 0, seconds: FLIGHT.seconds, height: FLIGHT.height, turns: FLIGHT.turns,
      lands: () => {
        this.layDown(id, { x, z });
        this.landedAt = this.clock;
        this.sound.thump(0.9);
        this.snowFrom(this.gift.position);
        this.tell(line);
        this.surprises.found.add('bog gives back');
      },
    };
  }

  show(id) {
    this.gift.clear();
    this.gift.add(this.models.of(id));
  }

  restingPlace(id, { x, z }) {
    return v3(x, groundHeight(x, z) - LIES[id].sinks, z);
  }

  layDown(id, at) {
    this.lying = { id, at };
    this.show(id);
    this.gift.position.copy(this.restingPlace(id, at));
    const { viewpoint } = this.lookAt(this.gift.position, 1);
    this.gift.rotation.set(0, Math.atan2(viewpoint.x - at.x, viewpoint.z - at.z), 0);
    this.dent.position.set(at.x, groundHeight(at.x, at.z), at.z);
    this.dent.geometry.dispose();
    this.dent.geometry = snowShape(DENT.radius, slopeAt(at), dent);
    this.dent.visible = true;
  }

  snowFrom({ x, y, z }) {
    for (let i = 0; i < 14; i++) this.puffs.emit({ x, y: y + 0.05, z }, { x: (Math.random() - 0.5) * 2.4, y: 0.6 + Math.random(), z: (Math.random() - 0.5) * 2.4 }, { size: 0.08, growth: 0.7, life: 0.7, alpha: 0.32, gravity: 3 });
  }

  pickUp() {
    const { id } = this.lying;
    const { x, y, z } = this.car;
    this.lying = null;
    this.flight = {
      from: this.gift.position.clone(), to: v3(x, y + 0.9, z), at: 0, seconds: PICKED_UP_IN, height: 0.7, turns: 3,
      lands: () => {
        this.gift.clear();
        this.purse.add(id);
        this.sound.carDoor(0.6);
        this.passenger.perform('joy');
      },
    };
  }

  fly(dt) {
    const { flight, gift } = this;
    if (!flight) return;
    flight.at += dt / flight.seconds;
    const t = Math.min(1, flight.at);
    gift.position.lerpVectors(flight.from, flight.to, t);
    gift.position.y += Math.sin(t * Math.PI) * flight.height;
    gift.rotation.set(t * flight.turns, gift.rotation.y, t * flight.turns * 0.4);
    if (t < 1) return;
    this.flight = null;
    flight.lands();
  }

  // What lies in the snow, for as long as it is being looked at.
  get shownThing() {
    if (this.clock - this.dugAt < DIG.shown) return this.patch.root.position;
    return this.lying && this.clock - this.landedAt < SHOWN_FOR ? this.gift.position : null;
  }

  get isShown() {
    return this.water.isStirred || Boolean(this.flight) || this.clock - this.landedAt < SHOWN_FOR;
  }

  shine(distance) {
    const { shownThing } = this;
    if (this.flight) this.limelight.askForLamp(this, { position: this.gift.position.clone().lerp(this.besideWater, 0.45), color: GLOW.color.clone().multiplyScalar(GLOW.onFlight), distance });
    else if (shownThing) {
      const { viewpoint } = this.lookAt(shownThing, 1);
      this.limelight.askForLamp(this, { position: shownThing.clone().lerp(viewpoint, 0.6).setY(shownThing.y + 1.1), color: GLOW.color.clone().multiplyScalar(GLOW.onThing), distance });
    } else if (this.isShown) this.limelight.askForLamp(this, { position: v3(OPEN_WATER.x, 0, OPEN_WATER.z).lerp(this.besideWater, 0.4).setY(OPEN_WATER.y + GLOW.above), color: GLOW.color, distance });
  }

  // From beside the car, a little above the fence.
  get besideWater() {
    const { x, z } = this.car;
    const at = v3(x, 0, z).lerp(v3(OPEN_WATER.x, 0, OPEN_WATER.z), 0.34);
    return at.setY(groundHeight(at.x, at.z) + 2.7);
  }

  get attraction() {
    const { shownThing } = this;
    if (shownThing) return this.lookAt(shownThing, this.lying ? 0.62 : 0.9);
    if (!this.isShown || this.awayFrom(OPEN_WATER) > HEARS_HORN_WITHIN) return null;
    return Object.assign(v3(OPEN_WATER.x, OPEN_WATER.y + 0.55, OPEN_WATER.z), { size: 2.7, viewpoint: this.besideWater });
  }

  // From the side on which the car is not in the way.
  lookAt({ x, y, z }, size) {
    const away = v3(x - this.car.x, 0, z - this.car.z).normalize();
    const back = BACK_OFF * size;
    const viewpoint = v3(x - away.z * back, 0, z + away.x * back);
    return Object.assign(v3(x, y + 0.12, z), { size, viewpoint: viewpoint.setY(Math.max(y, groundHeight(viewpoint.x, viewpoint.z)) + back * 0.68) });
  }

  get spectacle() {
    const distance = this.awayFrom(OPEN_WATER);
    return this.isShown && distance < HEARS_HORN_WITHIN ? [{ x: OPEN_WATER.x, z: OPEN_WATER.z, distance, height: 0.6, seen: true, isHushed: true }] : [];
  }

  placeOf(find) {
    if (find === 'bog berries') return Object.assign(this.lookAt(this.patch.root.position, 0.9), { height: 1.3 });
    if (find === 'bog gives back') return Object.assign(this.lookAt(this.gift.position, 0.62), { height: 1.2 });
    return null;
  }
}
