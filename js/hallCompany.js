import * as THREE from 'three';
import { Company } from './company.js';
import { DanceFloor } from './danceFloor.js';
import { HALL_PEOPLE } from './hallPeople.js';
import { keyRing, readingGlasses } from './hallTrinkets.js';
import { QuizStand } from './quizStand.js';
import { SongStand } from './songStand.js';
import { Troupe } from './troupe.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

const AT_DRUM = { x: 0.02, z: -2.16 };
const TURNS_FOR = 2.5;
const CRANKS_WITH = 1;
const KEYS_HANG_AT = [0.105, 0.075, 0.150];
const HANDS_FOLDED = [{ forward: 0.44, out: 0.10, bend: 1.28, inward: 1.05 }, { forward: 0.48, out: 0.10, bend: 1.36, inward: 1.10 }];
const IN_LAP = [{ forward: 0.42, out: 0.06, bend: 1.05, inward: 0.55 }, { forward: 0.42, out: 0.06, bend: 1.05, inward: 0.55 }];
const APPLAUSE = { claps: 7, seconds: 0.36, open: 0.24, shut: 0.012, up: 0.13 };
const FEET_ON_FLOOR = 1.42;

const CAMERA_ARRIVES = 0.5;

function rubberStamp() {
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a4a22, roughness: 0.35 });
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.020, 18, 12).translate(0, 0.074, 0), wood);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.022, 0.050, 16).translate(0, 0.036, 0), wood);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 24).translate(0, 0.006, 0), new THREE.MeshStandardMaterial({ color: 0x5a1a16, roughness: 0.8 }));
  return new THREE.Group().add(knob, neck, foot);
}

// Milvi runs the evening, Rein stamps whatever comes past him, and the front row has opinions.
export class HallCompany extends Company {
  constructor(room) {
    super(room, HALL_PEOPLE);
    this.sound = room.village.sound;
    const { milvi, rein, tiiu, evi } = this.guests;
    this.host = milvi;
    this.hostStands = milvi.root.position.clone();
    milvi.resting = HANDS_FOLDED;
    this.dressUp(milvi.person);
    for (const guest of [tiiu, evi]) {
      guest.pose = { sit: 1, lean: 0.04, knees: FEET_ON_FLOOR };
      guest.resting = IN_LAP;
    }
    this.stamp = { root: rubberStamp(), standsAt: room.stampsAt.clone().add(v3(0.16, -0.022, 0.02)) };
    room.add(this.stamp.root, ...this.stamp.standsAt.toArray());
    room.castShadowsOf(this.stamp.root);
    const { x, z } = rein.root.position;
    rein.pose = { sit: 1, lean: 0.12, knees: FEET_ON_FLOOR };
    rein.resting = [v3(x + 0.16, room.stampsAt.y + 0.03, z + 0.42), v3(x - 0.18, room.stampsAt.y + 0.03, z + 0.42)];
    this.usually = new Map(Object.values(this.guests).map((guest) => [guest, { place: guest.root.position.clone(), wantedHeading: guest.heading, pose: guest.pose, resting: guest.resting }]));
    this.troupe = new Troupe(this, room);
    this.floor = new DanceFloor(this, room);
    this.songStand = new SongStand(this, room);
    this.quizStand = new QuizStand(this, room);
    this.stands = [this.floor, this.songStand, this.quizStand];
  }

  dressUp({ head, body }) {
    const keys = keyRing(this.room.materials);
    keys.position.set(...KEYS_HANG_AT);
    keys.rotation.y = 0.35;
    head.add(readingGlasses());
    body.add(keys);
    this.room.castShadowsOf(keys);
  }

  // Whoever is out on the road, or in the sauna, is not sitting here.
  setAbsent(id, isAbsent) {
    this.guests[id].root.visible = !isAbsent;
  }

  isHere(id) {
    return this.guests[id].root.visible;
  }

  watchedBy(guest) {
    for (const stand of this.stands) if (stand.isOpen) return stand.watchedBy(guest);
    return this.troupe.isOnStage ? this.troupe.watchedBy(guest) : super.watchedBy(guest);
  }

  idlyWatches(guest) {
    return guest === this.host ? this.you : super.idlyWatches(guest) ?? this.headOf(this.host);
  }

  // Back to where everybody was when the evening began, whatever they were in the middle of.
  settleDown() {
    for (const [guest, { place, ...usual }] of this.usually) {
      Object.assign(guest, { busy: null, speed: 0, holding: null, hands: [null, null], ...usual });
      guest.root.position.copy(place);
    }
    this.stamp.root.position.copy(this.stamp.standsAt);
    this.stamp.root.rotation.set(0, 0, 0);
    this.room.drum.rest();
  }

  turnDrum(onLaidOut) {
    this.host.do(this.turning(onLaidOut));
  }

  *turning(onLaidOut) {
    const { host, room: { drum, tickets }, sound } = this;
    tickets.clear();
    yield* host.walkTo(AT_DRUM.x, AT_DRUM.z);
    host.put(CRANKS_WITH, () => drum.grip);
    yield* host.wait(0.35);
    drum.turn();
    sound.raffleDrum(TURNS_FOR);
    yield* host.wait(TURNS_FOR);
    drum.rest();
    while (drum.isTurning) yield;
    host.put(CRANKS_WITH, drum.hatch);
    yield* host.wait(0.45);
    sound.riffle();
    yield* host.wait(0.45);
    host.put(CRANKS_WITH, tickets.root.position.clone().add(v3(0, 0.09, -0.03)));
    yield* host.wait(0.45);
    tickets.layOut();
    host.put(CRANKS_WITH, null);
    onLaidOut();
    yield* host.walkTo(this.hostStands.x, this.hostStands.z);
  }

  stampIt() {
    if (this.isHere('rein')) this.guests.rein.do(this.stamping());
  }

  *stamping() {
    const { guests: { rein }, stamp, room, sound } = this;
    yield* rein.wait(CAMERA_ARRIVES);
    yield* rein.take(stamp);
    const { index } = rein.holding;
    const over = (up) => room.stampsAt.clone().add(v3(0.047, up, 0));
    rein.put(index, over(0.22));
    yield* rein.wait(0.40);
    rein.put(index, over(0.075));
    yield* rein.wait(0.12);
    sound.stampThud();
    room.stampMark.visible = true;
    yield* rein.wait(0.35);
    yield* rein.give(stamp, stamp.standsAt);
  }

  applaud() {
    for (const id of ['tiiu', 'evi']) if (this.isHere(id)) this.guests[id].do(this.clapping(this.guests[id]));
    this.sound.applause();
  }

  *clapping(guest) {
    const hands = (apart) => [0, 1].map((i) => () => guest.inFront().add(v3(Math.cos(guest.heading) * (i ? -apart : apart), APPLAUSE.up, Math.sin(guest.heading) * (i ? apart : -apart))));
    const [open, shut] = [hands(APPLAUSE.open), hands(APPLAUSE.shut)];
    yield* guest.wait(Math.random() * 0.15);
    for (let clap = 0; clap < APPLAUSE.claps; clap++) for (const pose of [open, shut]) {
      pose.forEach((goal, i) => guest.put(i, goal));
      yield* guest.wait(APPLAUSE.seconds / 2);
    }
    guest.put(0, null);
    guest.put(1, null);
  }
}
