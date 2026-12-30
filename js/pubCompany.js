import * as THREE from 'three';
import { Company } from './company.js';
import { DrinkGlass, BeerMat } from './beer.js';
import { isStrong } from './drinks.js';
import { PUB_PEOPLE } from './pubPeople.js';
import { blacken } from './portraits.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const HOME = { x: 0.95, z: -2.50 };
const HANDS_OVER_AT = v3(0.86, 0, -1.80);
const YOURS_STANDS_AT = v3(0.88, 0, -1.60);
const BESIDE_TAP = 0.16;
const BEHIND_TAP = 0.45;
const SIPS_EVERY = [9, 24];
const FILLS_IN = 2.7;
const SPOUT = 0.205;
// A beard hides a moustache, so its owner gets the nose done.
const SOOT_GOES = { kalju: 'ownMoustache', leida: 'moustache', pastor: 'nose' };
const USUAL = { urmo: 'kvass', pastor: 'kvass', kalju: 'vaikus', leida: 'morss', uno: 'udu' };

const CROSSED = [{ forward: 0.50, out: 0.17, bend: 1.62, inward: 1.32 }, { forward: 0.60, out: 0.15, bend: 1.80, inward: 1.38 }];
const IN_LAP = [{ forward: 0.42, out: 0.06, bend: 1.05, inward: 0.55 }, { forward: 0.42, out: 0.06, bend: 1.05, inward: 0.55 }];

const between = ([least, most]) => least + Math.random() * (most - least);

// The evening at the Church Pub goes on by itself: guests sip, Urmo pours, and everybody looks at whoever is talking.
export class PubCompany extends Company {
  constructor(room, { tap, barTop, table, uno }) {
    super(room, PUB_PEOPLE);
    Object.assign(this, { tap, barTop, sound: room.village.sound });
    this.glasses = {};
    this.soot = new Map();
    this.yours = null;
    this.yourTask = null;
    this.yourPlace = v3(0, 0, 0);
    for (const id of ['kalju', 'pastor', 'leida']) this.sitDown(id, table);
    this.sitInCorner(uno);
    this.barman = this.guests.urmo;
    this.barman.resting = CROSSED;
    this.glasses.urmo = this.place(USUAL.urmo, v3(1.30, barTop, -1.88));
    this.stream = room.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0028, 1, 8).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0xc87a1c, roughness: 0.1 })));
    this.stream.visible = false;
    this.mat = new BeerMat();
    room.add(this.mat.root);
  }

  place(id, at, level = 0.9) {
    const glass = new DrinkGlass(id);
    glass.level = level;
    this.room.add(glass.root, at.x, at.y, at.z);
    this.room.castShadowsOf(glass.root);
    glass.standsAt = at.clone();
    return glass;
  }

  sitDown(id, { top }) {
    const guest = this.guests[id];
    const { x, z } = guest.root.position;
    const [ahead, aside] = [v3(Math.sin(guest.heading), 0, Math.cos(guest.heading)), v3(Math.cos(guest.heading), 0, -Math.sin(guest.heading))];
    const onTable = (forward, sideways, up) => v3(x, top + up, z).addScaledVector(ahead, forward).addScaledVector(aside, sideways);
    guest.resting = [onTable(0.37, 0.105, 0.035), onTable(0.40, -0.095, 0.035)];
    guest.pose = { sit: 1, lean: 0.10 };
    this.glasses[id] = this.place(USUAL[id], onTable(0.46, 0.245, 0), 0.55 + Math.random() * 0.4);
    guest.sipsAt = between([2, 14]);
  }

  sitInCorner({ glassAt }) {
    const { uno } = this.guests;
    uno.pose = { sit: 1, lean: 0.06 };
    uno.resting = IN_LAP;
    this.glasses.uno = this.place(USUAL.uno, glassAt, 0.4);
  }

  // Whoever was left with the Black Pig looks like it for the rest of the evening.
  blacken(id) {
    if (this.soot.has(id)) return;
    const { face } = this.guests[id].person;
    this.soot.set(id, blacken(face.geometry, SOOT_GOES[id]));
  }

  washFaces() {
    for (const wash of this.soot.values()) wash();
    this.soot.clear();
  }

  // Whoever is out driving is not sitting here.
  setAbsent(id, isAbsent) {
    this.guests[id].root.visible = this.glasses[id].root.visible = !isAbsent;
  }

  idlyWatches(guest) {
    return guest === this.barman ? this.you : super.idlyWatches(guest);
  }

  update(dt) {
    for (const [id, guest] of Object.entries(this.guests)) this.sipNowAndThen(id, guest, dt);
    super.update(dt);
    if (this.yourTask?.next(dt).done) this.yourTask = null;
  }

  sipNowAndThen(id, guest, dt) {
    if (guest.sipsAt === undefined || guest.isBusy) return;
    guest.sipsAt -= dt;
    const glass = this.glasses[id];
    if (guest.sipsAt > 0 || guest === this.speaker || glass.level < 0.1) return;
    guest.sipsAt = between(SIPS_EVERY);
    guest.do(guest.sip(glass));
  }

  // Your glass goes where you go, and its mat under it.
  bringYourGlass(place) {
    this.bringYourMat(place);
    this.yours?.root.position.copy(this.yourPlace);
  }

  bringYourMat(place) {
    this.mat.root.position.copy(place);
    this.yourPlace = place.clone().add(v3(0, this.mat.height, 0));
  }

  backToBar() {
    this.bringYourGlass(YOURS_STANDS_AT.clone().setY(this.barTop + 0.001));
  }

  serve(drink, onServed) {
    this.yours?.root.removeFromParent();
    this.barman.do(this.pour(drink, onServed));
  }

  *pour(drink, onServed) {
    const { barman, barTop, sound } = this;
    const tap = this.tap.clone().setX(this.tap.x - (isStrong(drink) ? 0 : 0.13));
    barman.resting = [{ forward: 0.15, out: 0.10, bend: 0.5 }, { forward: 0.15, out: 0.10, bend: 0.5 }];
    barman.put(1, v3(HOME.x - 0.18, barTop - 0.13, HOME.z + 0.38));
    yield* barman.wait(0.45);
    const glass = this.yours = this.place(drink.id, v3(0, 0, 0), 0);
    sound.glass();
    barman.hold(glass, 1);
    barman.put(1, () => barman.root.position.clone().add(v3(-0.17, 1.22, 0.36)));
    yield* barman.walkTo(tap.x + BESIDE_TAP, tap.z - BEHIND_TAP);

    yield* barman.give(glass, tap);
    barman.put(0, tap.clone().add(v3(0.03, 0.41, 0.09)));
    yield* barman.wait(0.4);
    sound.pourTea();
    this.stream.visible = true;
    this.stream.material.color.set(drink.look.liquid);
    for (let filled = 0; filled < 1; filled += (yield) / FILLS_IN) {
      glass.level = filled;
      this.stream.position.set(tap.x, tap.y + SPOUT, tap.z);
      this.stream.scale.y = Math.max(0.01, SPOUT - glass.surface);
    }
    glass.level = 1;
    this.stream.visible = false;
    barman.put(0, null);

    yield* barman.take(glass);
    barman.put(1, () => barman.root.position.clone().add(v3(-0.15, 1.27, 0.40)));
    yield* barman.walkTo(HOME.x, HOME.z + 0.14);
    barman.pose = { lean: 0.16 };
    yield* barman.give(glass, HANDS_OVER_AT.clone().setY(barTop + 0.001));
    barman.pose = {};
    sound.slideGlass();
    this.mat.show(drink);
    this.bringYourMat(YOURS_STANDS_AT.clone().setY(barTop + 0.001));
    yield* this.slide(glass, this.yourPlace);
    yield* barman.walkTo(HOME.x, HOME.z);
    barman.resting = CROSSED;
    onServed();
  }

  *slide(glass, to) {
    const from = glass.root.position.clone();
    for (let t = 0; t < 1; t += (yield) / 0.55) glass.root.position.lerpVectors(from, to, 1 - (1 - Math.min(1, t)) ** 3);
    glass.root.position.copy(to);
  }

  // The same for everybody. Nobody has seen how he does it.
  refill(drink) {
    for (const [id, { root, standsAt }] of Object.entries(this.glasses)) {
      const isShown = root.visible;
      root.removeFromParent();
      this.glasses[id] = this.place(drink.id, standsAt, 1);
      this.glasses[id].root.visible = isShown;
    }
  }

  ring() {
    this.barman.do(this.pullCord());
  }

  *pullCord() {
    const { barman, room, sound } = this;
    barman.put(0, room.bellCord.clone());
    yield* barman.wait(0.55);
    room.pulledBy = () => barman.palm(0);
    for (let stroke = 0; stroke < 3; stroke++) {
      barman.put(0, room.bellCord.clone().add(v3(0, -0.07, 0.02)));
      sound.barBell();
      room.swingBell();
      yield* barman.wait(0.2);
      barman.put(0, room.bellCord.clone());
      yield* barman.wait(0.22);
    }
    room.pulledBy = null;
    barman.put(0, null);
  }

  // Everybody lifts what they have.
  toast() {
    for (const [id, guest] of Object.entries(this.guests)) {
      if (!guest.root.visible || guest.isBusy) continue;
      guest.sipsAt &&= between(SIPS_EVERY);
      this.glasses[id].level = Math.max(this.glasses[id].level, 0.45);
      guest.do(guest.toast(this.glasses[id]));
    }
    this.sound.glass();
    this.sound.glass(0.12);
  }

  drink(share, onSwallow = () => {}) {
    if (!this.yours || this.yours.level < 0.02 || this.yourTask) return;
    this.yourTask = this.drinkYours(this.yours, { share, onSwallow, from: this.yourPlace });
  }
}
