import * as THREE from 'three';
import { Guest } from './guest.js';
import { DrinkGlass } from './beer.js';
import { PUB_PEOPLE } from './pubPeople.js';
import { smoothstep } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const HOME = { x: 0.95, z: -2.50 };
const HANDS_OVER_AT = v3(0.86, 0, -1.80);
const YOURS_STANDS_AT = v3(0.88, 0, -1.60);
const BESIDE_TAP = 0.16;
const BEHIND_TAP = 0.45;
const SIPS_EVERY = [9, 24];
const FILLS_IN = 2.7;
const DRINKS_FROM = v3(0, -0.105, -0.27);
const YOUR_TILT = 1.05;

const CROSSED = [{ forward: 0.50, out: 0.17, bend: 1.62, inward: 1.32 }, { forward: 0.60, out: 0.15, bend: 1.80, inward: 1.38 }];
const IN_LAP = [{ forward: 0.42, out: 0.06, bend: 1.05, inward: 0.55 }, { forward: 0.42, out: 0.06, bend: 1.05, inward: 0.55 }];

const between = ([least, most]) => least + Math.random() * (most - least);

// The evening at the Church Pub goes on by itself: guests sip, Urmo pours, and everybody looks at whoever is talking.
export class PubCompany {
  constructor(room, { tap, barTop, table, uno }) {
    Object.assign(this, { room, tap, barTop, sound: room.village.sound });
    this.guests = Object.fromEntries(Object.entries(room.people).map(([id, person]) => [id, new Guest(person, PUB_PEOPLE[id])]));
    this.glasses = {};
    this.speaker = null;
    this.yours = null;
    this.yourTask = null;
    this.attention = null;
    this.yourPlace = v3(0, 0, 0);
    for (const id of ['kalju', 'pastor', 'leida']) this.sitDown(id, table);
    this.sitInCorner(uno);
    this.barman = this.guests.urmo;
    this.barman.resting = CROSSED;
    this.glasses.urmo = this.place('kvass', v3(1.30, barTop, -1.88));
    this.stream = room.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0028, 1, 8).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0xc87a1c, roughness: 0.1 })));
    this.stream.visible = false;
  }

  place(kind, at, level = 0.9) {
    const glass = new DrinkGlass(kind);
    glass.level = level;
    this.room.add(glass.root, at.x, at.y, at.z);
    this.room.castShadowsOf(glass.root);
    return glass;
  }

  sitDown(id, { top }) {
    const guest = this.guests[id];
    const { x, z } = guest.root.position;
    const [ahead, aside] = [v3(Math.sin(guest.heading), 0, Math.cos(guest.heading)), v3(Math.cos(guest.heading), 0, -Math.sin(guest.heading))];
    const onTable = (forward, sideways, up) => v3(x, top + up, z).addScaledVector(ahead, forward).addScaledVector(aside, sideways);
    guest.resting = [onTable(0.37, 0.105, 0.035), onTable(0.40, -0.095, 0.035)];
    guest.pose = { sit: 1, lean: 0.10 };
    this.glasses[id] = this.place(id === 'pastor' ? 'kvass' : 'beer', onTable(0.46, 0.245, 0), 0.55 + Math.random() * 0.4);
    guest.sipsAt = between([2, 14]);
  }

  sitInCorner({ glassAt }) {
    const { uno } = this.guests;
    uno.pose = { sit: 1, lean: 0.06 };
    uno.resting = IN_LAP;
    this.glasses.uno = this.place('beer', glassAt, 0.4);
  }

  // Whoever is out driving is not sitting here.
  setAbsent(id, isAbsent) {
    this.guests[id].root.visible = this.glasses[id].root.visible = !isAbsent;
  }

  listenTo(id) {
    this.speaker = id ? this.guests[id] : null;
  }

  headOf({ root }) {
    return v3(root.position.x, root.position.y + 1.60 * root.scale.y, root.position.z);
  }

  get you() {
    return this.room.village.indoors.eye;
  }

  update(dt) {
    for (const [id, guest] of Object.entries(this.guests)) {
      const { speaker } = this;
      const isListening = speaker && speaker !== guest;
      if (speaker === guest || guest === this.barman) guest.watching = isListening && guest === this.barman ? () => this.headOf(speaker) : () => this.you;
      else if (isListening) guest.watching = () => this.headOf(speaker);
      else guest.watching = this.attention && (() => this.attention);
      this.sipNowAndThen(id, guest, dt);
      guest.update(dt);
    }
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

  // Your glass goes where you go.
  bringYourGlass(place) {
    this.yourPlace = place;
    this.yours?.root.position.copy(place);
  }

  backToBar() {
    this.bringYourGlass(YOURS_STANDS_AT.clone().setY(this.barTop + 0.001));
  }

  serve(kind, onServed) {
    this.yours?.root.removeFromParent();
    this.barman.do(this.pour(kind, onServed));
  }

  *pour(kind, onServed) {
    const { barman, barTop, sound } = this;
    const tap = this.tap.clone().setX(this.tap.x - (kind === 'kvass' ? 0.13 : 0));
    barman.resting = [{ forward: 0.15, out: 0.10, bend: 0.5 }, { forward: 0.15, out: 0.10, bend: 0.5 }];
    barman.put(1, v3(HOME.x - 0.18, barTop - 0.13, HOME.z + 0.38));
    yield* barman.wait(0.45);
    const glass = this.yours = this.place(kind, v3(0, 0, 0), 0);
    sound.glass();
    barman.hold(glass, 1);
    barman.put(1, () => barman.root.position.clone().add(v3(-0.17, 1.22, 0.36)));
    yield* barman.walkTo(tap.x + BESIDE_TAP, tap.z - BEHIND_TAP);

    yield* barman.give(glass, tap);
    barman.put(0, tap.clone().add(v3(0.03, 0.41, 0.09)));
    yield* barman.wait(0.4);
    sound.pourTea();
    this.stream.visible = true;
    this.stream.material.color.set(kind === 'kvass' ? 0x3a1608 : 0xc87a1c);
    for (let filled = 0; filled < 1; filled += (yield) / FILLS_IN) {
      glass.level = filled;
      this.stream.position.set(tap.x, tap.y + 0.205, tap.z);
      this.stream.scale.y = Math.max(0.01, 0.205 - 0.135 * filled);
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
    this.yourPlace = YOURS_STANDS_AT.clone().setY(barTop + 0.001);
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
    this.yourTask = this.lift(this.yours, share, onSwallow);
  }

  // Your own glass comes up to the camera, and goes back a little lighter.
  *lift(glass, share, onSwallow) {
    const { camera } = this.room.village;
    const stands = this.yourPlace;
    const before = glass.level;
    const move = (k, tilt) => {
      const near = this.room.root.worldToLocal(camera.localToWorld(DRINKS_FROM.clone()));
      glass.root.position.lerpVectors(stands, near, k);
      glass.root.quaternion.identity().slerp(camera.quaternion, k);
      glass.root.rotateX(tilt);
    };
    for (let t = 0; t < 1; t += (yield) / 0.9) move(smoothstep(0, 1, t), 0);
    onSwallow();
    for (let t = 0; t < 1; t += (yield) / 1.5) {
      const tilt = Math.sin(Math.min(1, t) * Math.PI);
      move(1, YOUR_TILT * Math.sqrt(tilt) * 0.75);
      glass.level = before - share * smoothstep(0.2, 0.8, t);
    }
    glass.level = Math.max(0, before - share);
    for (let t = 1; t > 0; t -= (yield) / 0.8) move(smoothstep(0, 1, t), 0);
    glass.root.position.copy(stands);
    glass.root.quaternion.identity();
  }
}
