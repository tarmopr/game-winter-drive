import * as THREE from 'three';
import { THINGS } from './things.js';
import { ThingModels, napkin, OUTDOORS } from './thingModels.js';
import { snowySpot } from './snowySpot.js';
import { groundHeight } from './layout.js';
import { wrapAngle, damp } from './util.js';
import { shared } from './lighting.js';

const TABLE = { ahead: 7.5, aside: 2.2, radius: 1.4 };
const COMES_FROM = 19;
const COMES_FROM_ANGLES = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7];
const STANDS_STILL = 0.5;
const DARK_FOR = 4;
const HINT_AFTER = 9;
const SCARED_FOR = 6;
const FORGOTTEN_BEYOND = 60;
const LINE_STAYS = 5;
const FOOD_SIZE = 1.5;
const UP = new THREE.Vector3(0, 1, 0);
// The moon comes out for the guest.
const MOONBEAM = { color: new THREE.Color(2.7, 3.3, 4.3), height: 2.2, nearer: 1.6, comesIn: 1.4 };
const CLOSE_UP = 0.62;
const NOSE_REACHES = { hare: 0.34, fox: 0.52 };
const NOSE_DOWN = { hare: 0.75, fox: 1.05 };
// How each comes closer: so many metres, then a while of listening.
const GUESTS = {
  hare: { pace: 2.6, hops: 4.2, listens: 1.5, eats: 7, find: 'hare supper' },
  fox: { pace: 2.0, hops: 6.5, listens: 1.0, eats: 1.6, find: 'fox supper' },
};

const LAID = ['Nüüd tasa. Tuled võiks kustu panna.', 'Quiet now. The lights could go out.'];
const TOO_BRIGHT = ['Kuuse all on kaks kõrva. Tuled on neile liiga eredad.', 'Two ears under the spruce. The lights are too bright for them.'];
const NO_ROOM = ['Siia ei saa katta. Kõik kohad on kinni.', 'No room to lay a table here. Every seat is taken.'];
const SCARED = ['Läks. Laud on veel kaetud.', 'Gone. The table is still laid.'];
const THANKS = {
  hare: ['Jänes. Ta ütles aitäh. Ninaga.', 'A hare. It said thank you. With its nose.'],
  fox: ['Rebane. Võttis ja läks. Nagu alati.', 'A fox. Took it and left. As always.'],
};
const THANKS_FOR = { kohuke: ['Jänes sööb kohukest. Homme tahavad kõik.', 'A hare eating a kohuke. Tomorrow they will all want one.'] };

// Something from the boot, laid out on the snow. Whoever keeps still in the dark sees who comes for it.
export class SnowSupper {
  constructor(scene, { physics, game, sound, surprises, purse, wildlife, puffs, passenger }) {
    Object.assign(this, { car: physics, game, sound, surprises, purse, wildlife, puffs, passenger });
    this.models = new ThingModels(OUTDOORS);
    this.table = new THREE.Group();
    this.table.visible = false;
    scene.add(this.table);
    this.reset();
  }

  reset() {
    this.clear();
  }

  save() {
    return {};
  }

  restore() {}

  clear() {
    this.dismissGuest();
    this.shine(0);
    this.state = null;
    this.table.visible = false;
  }

  dismissGuest() {
    if (this.guest?.state === 'visiting') this.wildlife.sendOff(this.guest);
    this.guest = null;
  }

  begin(id) {
    const spot = snowySpot(this.car, TABLE, (x, z, radius) => this.wildlife.isOpen(x, z, radius));
    if (!spot) {
      this.game.say(...NO_ROOM, LINE_STAYS);
      return;
    }
    this.dismissGuest();
    this.purse.take(id);
    this.id = id;
    this.spot = spot;
    this.state = 'waiting';
    this.dark = this.waited = 0;
    this.hasHinted = false;
    this.lay(id);
    this.game.say(...LAID, LINE_STAYS);
  }

  lay(id) {
    this.napkin ??= napkin(OUTDOORS);
    this.food = this.models.of(id);
    this.food.position.y = 0.012;
    this.food.rotation.y = 0.5;
    this.food.scale.setScalar(FOOD_SIZE);
    this.table.clear();
    this.table.add(this.napkin, this.food);
    this.table.position.set(this.spot.x, this.spot.y + 0.015, this.spot.z);
    this.table.quaternion.setFromUnitVectors(UP, this.slope()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, this.car.yaw + 0.4));
    this.table.visible = true;
  }

  slope() {
    const { x, z } = this.spot;
    const reach = 0.25;
    return new THREE.Vector3(groundHeight(x - reach, z) - groundHeight(x + reach, z), 2 * reach, groundHeight(x, z - reach) - groundHeight(x, z + reach)).normalize();
  }

  get isLaid() {
    return this.state !== null;
  }

  get kind() {
    return THINGS[this.id].guest;
  }

  get attraction() {
    if (!this.isLaid) return null;
    const { x, y, z } = this.spot;
    return Object.assign(new THREE.Vector3(x, y + 0.25, z), { size: this.guest ? CLOSE_UP : 1 });
  }

  // The village has one lamp that moves about, and Vello's van and the bus come first.
  shine(level) {
    if (level === 0 && !this.moonlight) return;
    this.moonlight = level;
    if (shared.uVanHalf.value.x > 0) return;
    const { x, y, z } = this.spot;
    const away = Math.hypot(this.car.x - x, this.car.z - z);
    const nearer = MOONBEAM.nearer / away;
    shared.uVanLampPosition.value.set(x + (this.car.x - x) * nearer, y + MOONBEAM.height, z + (this.car.z - z) * nearer);
    shared.uVanLampColor.value.copy(MOONBEAM.color).multiplyScalar(level);
  }

  // Muri keeps an eye on the table, and his paws off the horn.
  get spectacle() {
    if (!this.isLaid) return [];
    const { x, z } = this.spot;
    return [{ x, z, height: 0.2, distance: Math.hypot(this.car.x - x, this.car.z - z), seen: true, isHushed: true }];
  }

  update(dt, headlights) {
    if (!this.isLaid) return;
    const { car, spot } = this;
    this.isLit = headlights;
    this.speed = Math.hypot(car.vx, car.vz);
    if (Math.hypot(car.x - spot.x, car.z - spot.z) > FORGOTTEN_BEYOND) {
      this.clear();
      return;
    }
    this.shine(damp(this.moonlight ?? 0, this.guest ? 1 : 0, MOONBEAM.comesIn, dt));
    if (this.state === 'waiting') this.wait(dt);
    else if (this.guest.state !== 'visiting') this.lose();
  }

  wait(dt) {
    if (this.speed > STANDS_STILL) {
      this.dark = 0;
      return;
    }
    this.waited += dt;
    this.dark = this.isLit ? Math.min(this.dark, 0) : this.dark + dt;
    if (this.isLit && this.waited > HINT_AFTER && !this.hasHinted && !this.game.isTalking) {
      this.hasHinted = true;
      this.passenger.perform('perk');
      this.game.say(...TOO_BRIGHT, LINE_STAYS);
    }
    if (this.dark > DARK_FOR) this.receive();
  }

  receive() {
    const from = this.whereFrom();
    this.guest = from && this.wildlife.invite(this.kind, from, (animal, dt) => this.lead(animal, dt));
    if (!this.guest) return;
    this.state = 'coming';
    this.left = GUESTS[this.kind].hops;
    this.listening = 0;
  }

  // Out of the dark on the far side of the table.
  whereFrom() {
    const { spot, car, wildlife } = this;
    const away = Math.atan2(spot.x - car.x, spot.z - car.z) + spot.side * 0.5;
    for (const turn of COMES_FROM_ANGLES) {
      const at = { x: spot.x + Math.sin(away + turn) * COMES_FROM, z: spot.z + Math.cos(away + turn) * COMES_FROM };
      if (wildlife.isOpen(at.x, at.z, 0.9)) return { ...at, heading: Math.atan2(spot.x - at.x, spot.z - at.z) };
    }
    return null;
  }

  lead(animal, dt) {
    if (this.speed > STANDS_STILL) {
      this.wildlife.sendOff(animal);
      return;
    }
    this[this.state](animal, dt);
  }

  coming(animal, dt) {
    const { pace, hops, listens } = GUESTS[this.kind];
    const [toX, toZ] = [this.spot.x - animal.x, this.spot.z - animal.z];
    const distance = Math.hypot(toX, toZ);
    if (distance < NOSE_REACHES[this.kind] + animal.speed * 0.2) {
      this.state = 'eating';
      this.eaten = 0;
      return;
    }
    if (this.isLit || this.listening > 0) {
      this.listening -= dt;
      this.wildlife.steer(animal, animal.heading, 0, dt);
      return;
    }
    const isAtTable = distance < 1.3;
    const wanted = Math.atan2(toX, toZ);
    if (isAtTable) this.wildlife.walk(animal, wanted, Math.min(pace, 0.35 + distance), dt);
    else this.wildlife.steer(animal, wanted, pace, dt);
    this.left -= animal.speed * dt;
    if (this.left > 0 || isAtTable) return;
    this.left = hops;
    this.listening = listens;
  }

  eating(animal, dt) {
    const { kind, spot } = this;
    const { eats, find } = GUESTS[kind];
    this.eaten += dt;
    const toFood = wrapAngle(Math.atan2(spot.x - animal.x, spot.z - animal.z) - animal.heading);
    animal.heading += toFood * Math.min(1, 6 * dt);
    this.wildlife.walk(animal, animal.heading, 0, dt);
    const isDown = this.eaten < eats;
    animal.bow = THREE.MathUtils.damp(animal.bow, isDown ? NOSE_DOWN[kind] + 0.05 * Math.sin(this.eaten * 17) : 0, 6, dt);
    this.food.scale.setScalar(FOOD_SIZE * Math.max(0.001, 1 - 0.9 * Math.max(0, this.eaten / eats - 0.25) / 0.75));
    if (isDown) return;
    this.food.visible = false;
    this.surprises.found.add(kind).add(find);
    this.game.say(...(THANKS_FOR[this.id] ?? THANKS[kind]), LINE_STAYS);
    this.wildlife.sendOff(animal);
    this.state = 'eaten';
  }

  lose() {
    if (this.state === 'eaten') {
      if (!this.game.isTalking) this.clear();
      return;
    }
    this.state = 'waiting';
    this.dark = -SCARED_FOR;
    this.food.scale.setScalar(FOOD_SIZE);
    if (!this.game.isTalking) this.game.say(...SCARED, LINE_STAYS);
  }
}
