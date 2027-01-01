import * as THREE from 'three';
import { AT_EASE } from './villager.js';
import { Jar, JarLid, apronBib, apronSkirt, badge, cap, catEars, pointingFinger, shawl, tail, whiskers } from './costumes.js';
import { Mop } from './mop.js';
import { STAGE } from './stage.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const FLOOR = STAGE.floor;
const SITS_BELOW_FLOOR = 0.35;
const FULL_HOUSE = v3(0.2, 2.35, 3.5);
const COW = v3(0.02, 2.15, -5.75);
const [EYES, SHOULDERS, CHEST] = [1.60, 1.34, 1.25];
const ONES_OWN_CHEST = v3(0, 1.22, 0.22);
const BEFORE_THE_FEET = v3(0, 0, 0.6);
const ARM = 0.68;
const POINTS_FOR = 2.6;
const POINTS_AT_YOU_FOR = 16;
// Straight at you, an arm would be nothing but a fist.
const ASIDE = 0.20;
const TURNS_BY = 0.72;
const RUSH = { step: 0.1, most: 400 };

const MARKS = {
  table: [-0.24, -5.42], cupboard: [1.12, -4.98], 'by the table': [-0.06, -4.78], aside: [-0.68, -4.42], front: [-0.60, -4.22],
  'far wing': [3.30, -3.95], 'near wing': [-3.35, -3.46], 'past the wind': [-2.20, -3.98],
  constable: [0.92, -4.48], cat: [0.30, -4.14], 'end of the row': [1.26, -4.44], 'a step forward': [1.20, -4.22],
};
const STOOL = { x: -1.76, z: -4.42, heading: 0.42 };
const BEFORE_STOOL = 0.23;
const BEGINS_AT = { evi: 'table', rein: 'far wing', milvi: 'near wing' };
const both = (arm) => [arm, arm];
const PAWS = both({ forward: 0.22, out: 0.04, bend: 1.95, inward: 0.12 });
const IN_LAP = both({ forward: 0.42, out: 0.06, bend: 1.05, inward: 0.55 });
const BEHIND_BACK = both({ forward: -0.45, out: 0.16, bend: 0.75, inward: 0.9 });
const CARRIES = { forward: 0.30, out: 0.12, bend: 1.45, inward: 0.20 };
export const RESTING = { evi: AT_EASE.arms, rein: BEHIND_BACK, milvi: PAWS, tiiu: IN_LAP };

// Where a hand goes on a head, found again in every frame, because a head moves. The elbows go out, or the arms would cross.
const ELBOWS_OUT = 0.95;
const ELBOWS_HALF_OUT = 0.5;
const ELBOW_DOWN = 0.15;
const toHead = (guest, index, x, y, z, elbow = ELBOWS_OUT) => guest.person.reachFor(index, guest.person.head.localToWorld(v3(index ? -x : x, y, z)), elbow);
const onCheeks = [0, 1].map((index) => (guest) => toHead(guest, index, 0.098, -0.105, 0.060, ELBOWS_HALF_OUT));
const rubsCheeks = [0, 1].map((index) => (guest, seconds) => toHead(guest, index, 0.098, -0.105 + 0.022 * Math.sin(seconds * 6.5), 0.060 + 0.018 * Math.cos(seconds * 6.5), ELBOWS_HALF_OUT));
const alongWhiskers = (guest, seconds) => toHead(guest, 0, 0.045 + 0.125 * ((seconds / 0.8) % 1), -0.045, 0.150 - 0.050 * ((seconds / 0.8) % 1), ELBOW_DOWN);
const holdsCap = (guest) => toHead(guest, 0, 0.075, 0.125, 0.045);
const inCollar = (guest, seconds) => toHead(guest, 0, 0.030, -0.185 + 0.012 * Math.sin(seconds * 5), 0.105);
const beckons = (guest, seconds) => ({ forward: 0.50, out: 0.10, bend: 1.05 + 0.30 * Math.sin(seconds * 6), inward: 0.25 });
const paw = (guest, seconds) => ({ forward: 0.22, out: 0.06, bend: Math.max(0.35, 1.95 - 0.55 * seconds), inward: 0.12 });
const toEar = (guest) => toHead(guest, 0, 0.150, -0.075, 0.020, ELBOW_DOWN);

// What arms and body do for a moment. An arm is a pose, or a function of the actor and the seconds.
const GESTURES = {
  'throws up her arms': { arms: both({ forward: 2.35, out: 0.55, bend: 0.45 }), pose: { lean: -0.08 }, seconds: 1.5 },
  'throws up his arms': { arms: both({ forward: 2.35, out: 0.55, bend: 0.45 }), pose: { lean: 0.06 }, seconds: 3.2 },
  'hands to cheeks': { arms: onCheeks, pose: { lean: -0.05, tilt: 0.14 }, seconds: 2.6 },
  'rubs her cheeks': { arms: rubsCheeks, pose: { lean: 0.05 }, seconds: 3.6, looks: 'ahead' },
  'strokes her whiskers': { arms: [alongWhiskers, null], pose: { tilt: -0.10 }, seconds: 2.4, looks: 'ahead' },
  shrugs: { arms: both({ forward: 0.30, out: 0.42, bend: 1.45, inward: -0.55 }), pose: { tilt: 0.12 }, seconds: 1.6 },
  'waves it off': { arms: [{ forward: 1.25, out: 0.35, bend: 0.75, inward: -0.3 }, null], pose: {}, seconds: 1.2 },
  'spreads her arms': { arms: both({ forward: 0.95, out: 0.85, bend: 0.45 }), pose: {}, seconds: 1.7 },
  'looks down': { arms: both({ forward: 0.35, out: 0.30, bend: 0.9 }), pose: { lean: 0.30 }, seconds: 2.8, looks: 'down' },
  bows: { arms: both({ forward: 0.55, out: 0.10, bend: 0.20 }), pose: { lean: 1.28, nod: 1.15 }, seconds: 2.1 },
  'bows with his cap on': { arms: [holdsCap, { forward: 0.55, out: 0.10, bend: 0.20 }], pose: { lean: 1.15, nod: 0.95 }, seconds: 2.1 },
  'waits a moment': { arms: [null, null], pose: {}, seconds: 0.5 },
  nods: { arms: both({ forward: 0.55, out: 0.05, bend: 1.55, inward: 0.9 }), pose: {}, seconds: 1.5, looks: 'down' },
  'wrists together': { arms: both({ forward: 1.05, out: -0.10, bend: 0.55, inward: 0.35 }), pose: {}, seconds: 3.0 },
  'holds out a hand': { arms: [null, { forward: 1.05, out: 0.12, bend: 0.65 }], pose: {}, seconds: 2.4 },
  'hand to ear': { arms: [toEar, null], pose: { tilt: -0.14 }, seconds: 1.8 },
  'holds his cap': { arms: [holdsCap, null], pose: { lean: 0.10 }, seconds: 2.4 },
  'ties her apron': { arms: both({ forward: -0.55, out: 0.34, bend: 1.25, inward: 0.9 }), pose: { lean: 0.10 }, seconds: 2.4 },
};

// How somebody waits for a word, until it comes.
const STUCK = {
  evi: { arms: [null, beckons], pose: { lean: 0.17, tilt: 0.10 } },
  rein: { arms: [inCollar, null], pose: { lean: 0.07 }, eyes: [[-2.4, 0.9], [2.6, 0.8]] },
  milvi: { arms: both(paw), pose: { tilt: 0.16 } },
  tiiu: { arms: [toEar, null], pose: { tilt: -0.16, lean: 0.14 } },
};

// The people of the hall as actors: what they wear, where they stand and what they do. Whoever is stuck looks at you, and nobody else does.
export class Troupe {
  constructor(company, room) {
    Object.assign(this, { company, room, stage: room.stage, isOnStage: false, stuck: null });
    this.jar = new Jar(room.materials);
    this.jar.root.position.copy(this.stage.jarStands);
    this.lid = new JarLid(room.materials);
    this.stage.set.add(this.jar.root, this.lid.root);
    room.castShadowsOf(this.jar.root);
    room.castShadowsOf(this.lid.root);
    this.villagers = { ...company.guests };
    this.mops = {};
    this.wardrobe = new Map();
    this.fingers = new Map();
  }

  // Everybody gets dressed when nobody can see them. A mop goes on for whoever is not here.
  takeStage() {
    const { company, villagers } = this;
    this.isOnStage = true;
    for (const [id, villager] of Object.entries(villagers)) {
      const actor = company.isHere(id) ? villager : this.mopFor(id);
      company.guests[id] = actor;
      this.dress(id, actor);
      Object.assign(actor, { busy: null, speed: 0, holding: null, hands: [null, null], resting: RESTING[id], pose: {} });
      this.standAt(actor, ...MARKS[BEGINS_AT[id] ?? 'front']);
    }
    this.sitDown(company.guests.tiiu);
    this.jar.root.position.copy(this.stage.jarStands);
    this.jar.root.rotation.set(0, 0, 0);
    this.lid.lieOn(this.jar.root);
  }

  mopFor(id) {
    this.mops[id] ??= new Mop(this.room, this.villagers[id].name, this.villagers.milvi);
    this.mops[id].root.visible = true;
    return this.mops[id];
  }

  get replaced() {
    return Object.keys(this.villagers).filter((id) => this.company.guests[id] === this.mops[id]);
  }

  goHome() {
    if (!this.isOnStage) return;
    this.isOnStage = false;
    this.stuck = null;
    Object.assign(this.company.guests, this.villagers);
    for (const mop of Object.values(this.mops)) mop.root.visible = false;
    for (const costume of [...this.wardrobe.values()].flat()) costume.visible = false;
  }

  dress(id, actor) {
    if (!this.wardrobe.has(actor)) this.wardrobe.set(actor, this.sew(id, actor));
    for (const costume of this.wardrobe.get(actor)) costume.visible = true;
  }

  sew(id, { person: { head, body, root } }) {
    const { materials } = this.room;
    const wears = {
      evi: () => [[body, apronBib(materials)], [root, apronSkirt(materials)]],
      rein: () => [[head, cap(materials)], [body, this.pinned(badge(materials))]],
      tiiu: () => [[body, shawl(materials)]],
      milvi: () => [[head, catEars(materials)], [head, whiskers(materials)], [body, tail(materials)]],
    }[id]();
    return wears.map(([part, costume]) => {
      part.add(costume);
      this.room.castShadowsOf(costume);
      return costume;
    });
  }

  pinned(star) {
    star.position.set(0.082, 0.40, 0.178);
    star.rotation.set(-0.15, 0.35, 0.2);
    return star;
  }

  standAt(actor, x, z) {
    actor.root.position.set(x, FLOOR, z);
    actor.wantedHeading = 0;
  }

  // A mop has nothing to sit on, so it leans.
  sitDown(actor) {
    const { x, z, heading } = STOOL;
    const { legs } = actor.person;
    actor.root.position.set(x, FLOOR - SITS_BELOW_FLOOR, legs ? z : z + BEFORE_STOOL);
    actor.wantedHeading = heading;
    actor.pose = legs ? { sit: 1, lean: 0.05, knees: 1.42 } : { lean: -0.13 };
  }

  // Whoever is stuck looks for the prompter, and everybody else goes on acting.
  watchedBy(guest) {
    const { company, stuck } = this;
    const { watches } = guest;
    if (guest.pose.nod) return null;
    if (watches) return () => watches;
    if (guest === stuck) return () => company.you;
    if (company.speaker && company.speaker !== guest) return () => company.headOf(company.speaker);
    return () => FULL_HOUSE;
  }

  // Nobody waits for somebody who reads fast.
  hurryUp() {
    this.stuck = null;
    for (const { busy } of Object.values(this.company.guests)) {
      for (let i = 0; busy && i < RUSH.most && !busy.next(RUSH.step).done; i++);
    }
    for (const guest of Object.values(this.company.guests)) guest.busy = null;
  }

  play(cue) {
    const { guests } = this.company;
    this.stuck = null;
    for (const [id, ...does] of CUES[cue]) for (const step of does) this.begin(guests[id], step);
  }

  begin(guest, step) {
    if (step === 'is stuck') {
      this.stuck = guest;
      guest.doNext(this.waitForWord(guest));
      return;
    }
    const special = { 'takes the jar': 'takeJar', 'turns the jar over': 'turnJar', 'looks at the cow': 'lookAtCow', 'points at you': 'pointAtYou' }[step];
    if (GESTURES[step]) guest.doNext(this.gesture(guest, GESTURES[step]));
    else if (MARKS[step]) guest.doNext(guest.walkTo(...MARKS[step]));
    else if (special) guest.doNext(this[special](guest));
    else guest.doNext(this.pointAt(guest, step));
  }

  *gesture(guest, { arms, pose, seconds, looks }) {
    const usually = this.strike(guest, arms, pose);
    guest.watches = { down: guest.root.position.clone().add(BEFORE_THE_FEET), ahead: this.company.you.clone() }[looks] ?? null;
    yield* usually.lasting(seconds);
    guest.watches = null;
    usually.again();
  }

  *waitForWord(guest) {
    const { arms, pose, eyes = [] } = STUCK[Object.keys(STUCK).find((id) => this.company.guests[id] === guest)];
    const usually = this.strike(guest, arms, pose);
    for (const [x, seconds] of eyes) {
      guest.watches = v3(x, FLOOR + EYES, guest.root.position.z + 1);
      yield* usually.lasting(seconds);
    }
    guest.watches = null;
    while (this.stuck === guest) yield* usually.lasting(0.05);
    usually.again();
  }

  // Takes up a pose. What comes back lets time pass in it, and ends it.
  strike(guest, arms, pose) {
    const [usual, hands] = [guest.pose, [...guest.hands]];
    let passed = 0;
    guest.pose = { ...usual, ...pose };
    arms.forEach((arm, i) => arm && !this.holdsWith(guest, i) && guest.put(i, typeof arm === 'function' ? () => arm(guest, passed) : arm));
    return {
      *lasting(seconds) {
        for (const until = passed + seconds; passed < until;) passed += yield;
      },
      again() {
        guest.pose = usual;
        arms.forEach((arm, i) => arm && guest.put(i, hands[i]));
      },
    };
  }

  // The jar stays upright whatever the other hand does.
  holdsWith({ holding }, index) {
    return holding?.index === index;
  }

  // The painted one, behind everybody.
  *lookAtCow(guest) {
    const { position } = guest.root;
    yield* guest.wait(1.1);
    guest.wantedHeading = Math.atan2(COW.x - position.x, COW.z - position.z) * TURNS_BY;
    guest.watches = COW;
    yield* guest.wait(2.6);
    guest.wantedHeading = 0;
    guest.watches = null;
    yield* guest.wait(0.4);
  }

  whereIs(target, up) {
    return this.company.guests[target].root.position.clone().add(v3(0, up, 0));
  }

  // Hands are made for holding things, so whoever points gets a finger for it.
  fingersOf(guest) {
    if (!guest.person.arms) return null;
    if (!this.fingers.has(guest)) this.fingers.set(guest, guest.person.arms.map(({ elbow }) => {
      const finger = pointingFinger(this.room.materials);
      elbow.add(finger);
      return finger;
    }));
    return this.fingers.get(guest);
  }

  // An arm at full length, and a look along it.
  *pointAt(guest, target) {
    const { position } = guest.root;
    const at = this.whereIs(target, CHEST);
    const shoulder = position.clone().add(v3(0, SHOULDERS, 0));
    const isItself = shoulder.distanceTo(at) < 0.3;
    const wanted = at.x > position.x ? 0 : 1;
    const index = this.holdsWith(guest, wanted) ? 1 - wanted : wanted;
    guest.watches = isItself ? null : this.whereIs(target, EYES);
    yield* this.reaches(guest, index, isItself ? position.clone().add(ONES_OWN_CHEST) : shoulder.addScaledVector(at.sub(shoulder).normalize(), ARM), POINTS_FOR);
  }

  // Where an arm begins, in the room.
  shoulderOf({ root, person: { arms } }, index) {
    return arms ? root.parent.worldToLocal(arms[index].shoulder.getWorldPosition(v3(0, 0, 0))) : root.position.clone().setY(FLOOR + SHOULDERS);
  }

  // With the outer arm and all of the body, so that it can be seen from where you sit.
  *pointAtYou(guest) {
    const outer = guest.root.position.x > 0 ? 0 : 1;
    const index = this.holdsWith(guest, outer) ? 1 - outer : outer;
    const shoulder = this.shoulderOf(guest, index);
    const towards = this.company.you.clone().sub(shoulder).normalize();
    towards.x += index ? -ASIDE : ASIDE;
    const usual = guest.pose;
    guest.pose = { ...usual, lean: (usual.lean ?? 0) + 0.16 };
    guest.watches = this.company.you.clone();
    if (!this.holdsWith(guest, 1 - index)) guest.put(1 - index, AT_EASE.arms[1 - index]);
    yield* this.reaches(guest, index, shoulder.addScaledVector(towards.normalize(), ARM), POINTS_AT_YOU_FOR);
    guest.pose = usual;
    if (!this.holdsWith(guest, 1 - index)) guest.put(1 - index, null);
  }

  *reaches(guest, index, goal, seconds) {
    const usual = guest.hands[index];
    guest.put(index, goal);
    this.fingersOf(guest)?.forEach((finger, i) => (finger.visible = i === index));
    yield* guest.wait(seconds);
    this.fingersOf(guest)?.forEach((finger) => (finger.visible = false));
    guest.watches = null;
    guest.put(index, usual);
  }

  *takeJar(guest) {
    if (!guest.take) return;
    guest.wantedHeading = 2.75;
    yield* guest.wait(0.45);
    guest.heading = guest.wantedHeading;
    yield* guest.take(this.jar);
    guest.wantedHeading = 0;
    const { index } = guest.holding;
    guest.put(index, CARRIES);
    yield* guest.wait(0.4);
  }

  // Upside down, with a shake or two, and then a look inside.
  *turnJar(guest) {
    const { holding } = guest;
    if (!holding) return;
    let shaken = 0;
    guest.put(holding.index, () => guest.inFront().add(v3(0, 0.10 + 0.05 * Math.sin(shaken * 13), 0.05)));
    yield* guest.wait(0.3);
    holding.wantedTilt = -2.3;
    yield* guest.wait(0.6);
    while (shaken < 1.0) shaken += yield;
    holding.wantedTilt = 0.95;
    guest.put(holding.index, () => guest.mouth().add(v3(0.02, 0.055, 0.13)));
    yield* guest.wait(1.6);
    holding.wantedTilt = 0;
    guest.put(holding.index, CARRIES);
  }
}

// Who does what at a cue: walks to a mark, makes a gesture or points at somebody.
const CUES = {
  'evi is not ready': [['evi', 'ties her apron']],
  'evi greets the hall': [['evi', 'by the table', 'spreads her arms']],
  'evi spreads her arms': [['evi', 'spreads her arms']],
  'evi fetches the jar': [['evi', 'cupboard', 'takes the jar', 'by the table']],
  'evi turns the jar over': [['evi', 'turns the jar over']],
  'evi is lost': [['evi', 'is stuck']],
  'evi looks at the floor': [['evi', 'looks down']],
  'evi calls': [['evi', 'throws up her arms']],
  'evi jumps': [['evi', 'throws up her arms']],
  'evi despairs': [['evi', 'hands to cheeks']],
  'rein enters': [['rein', 'constable']],
  'rein questions': [['rein', 'tiiu']],
  'rein thinks': [['rein', 'nods']],
  'rein listens': [['rein', 'hand to ear']],
  'rein is annoyed': [['rein', 'shrugs']],
  'rein is lost': [['rein', 'is stuck']],
  'rein nods': [['rein', 'nods']],
  'rein holds out a hand': [['rein', 'holds out a hand']],
  'rein holds his cap': [['rein', 'holds his cap']],
  'rein points at milvi': [['rein', 'milvi']],
  'rein points at tiiu': [['rein', 'tiiu']],
  'rein points at himself': [['rein', 'rein']],
  'rein arrests himself': [['rein', 'wrists together']],
  'rein calls you': [['rein', 'throws up his arms']],
  'tiiu is lost': [['tiiu', 'is stuck']],
  'tiiu shows her face': [['tiiu', 'rubs her cheeks']],
  'tiiu points at rein': [['tiiu', 'rein']],
  'tiiu waves it off': [['tiiu', 'waves it off']],
  'milvi enters': [['evi', 'aside'], ['rein', 'end of the row'], ['milvi', 'past the wind', 'cat']],
  'milvi is lost': [['milvi', 'is stuck']],
  'milvi strokes her whiskers': [['milvi', 'strokes her whiskers']],
  'milvi looks at tiiu': [['milvi', 'tiiu']],
  'milvi looks at rein': [['milvi', 'rein']],
  'everybody looks at the cow': [['milvi', 'looks at the cow', 'shrugs'], ['evi', 'looks at the cow'], ['rein', 'looks at the cow']],
  'milvi shrugs': [['milvi', 'shrugs']],
  'everybody to the front': [['rein', 'a step forward'], ['evi', 'front'], ['milvi', 'cat']],
  // Tiiu gets it wrong at first.
  'everybody points at you': [['evi', 'points at you'], ['milvi', 'waits a moment', 'points at you'], ['rein', 'waits a moment', 'waits a moment', 'points at you'], ['tiiu', 'waits a moment', 'rein', 'points at you']],
  'everybody bows': [['rein', 'bows with his cap on'], ['evi', 'waits a moment', 'bows'], ['milvi', 'bows'], ['tiiu', 'waves it off']],
};
