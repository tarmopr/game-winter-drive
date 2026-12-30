import * as THREE from 'three';
import { AT_EASE, Villager } from './villager.js';
import { SINGERS } from './choir.js';
import { bakeFigures, Figure, taperedCapsule, v3 } from './sculpt.js';
import { BENCHES, CAB, placeOnBench } from './busCoach.js';
import { clamp, damp, wrapAngle } from './util.js';

export const ARVO = {
  cloth: [0.105, 0.120, 0.080], trim: [0.070, 0.078, 0.056], scarf: [[0.30, 0.215, 0.075], [0.075, 0.060, 0.045]], mitten: [0.055, 0.050, 0.050],
  hat: 'ushanka', hatColor: [0.060, 0.055, 0.050], hatBand: [0.115, 0.080, 0.052],
};
const SIZE = 0.9;
const HIPS = 0.90;
const HANDS_AT = [0.75, 2.40];
const NECK_TURNS = 1.15;
const [WINDOW, AISLE] = [0, 1];
const FOLDED = { forward: 0.42, out: 0.02, bend: 1.05, inward: 0.55 };
const SITS = { ...AT_EASE, sit: 1, knees: 1.42, arms: [FOLDED, FOLDED] };

// Nobody talks on this bus. One of them sleeps, and the curious ones turn their heads.
const PLACES = {
  arvo: { outfit: ARVO, bench: 0, seat: AISLE, pose: SITS, isCurious: true },
  lepa: { outfit: SINGERS.lepa, bench: 1, seat: WINDOW, pose: { ...SITS, nod: 0.42, tilt: -0.34, lean: 0.10 } },
  saare: { outfit: SINGERS.saare, bench: 2, seat: WINDOW, pose: SITS, isCurious: true },
  korterid: { outfit: SINGERS.korterid, bench: 5, seat: AISLE, pose: { ...SITS, nod: 0.30 } },
  oja: { outfit: SINGERS.oja, bench: 6, seat: WINDOW, pose: { ...SITS, turn: -0.75 } },
};

function sitDown(person, at, pose) {
  person.root.scale.setScalar(SIZE);
  person.root.position.set(...at);
  person.wanted = pose;
  person.update(9);
  return person;
}

// The man at the wheel. One finger is a long conversation.
export class Driver {
  constructor(material) {
    const person = new Villager(material, { ...ARVO, length: 0.06 });
    sitDown(person, [CAB.driver, CAB.cushion - HIPS * SIZE, 2.27], SITS);
    const { x, y, z, radius } = CAB.wheel;
    const arms = HANDS_AT.map((angle, i) => person.reachFor(i, v3(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * 0.54 + 0.02, z + Math.sin(angle) * radius * 0.84), 0.2));
    this.pose = { ...SITS, lean: 0.03, arms };
    const finger = new Figure().sculpt(v3(0, -0.300, 0.075), taperedCapsule(v3(0, -0.300, 0.030), v3(0, -0.312, 0.128), 0.0125, 0.0105), ARVO.mitten, { across: 14, down: 16, reach: 0.12 });
    this.finger = finger.build(material);
    person.arms[1].elbow.add(this.finger);
    Object.assign(this, { person, root: person.root });
  }

  update(dt, { isGreeting, steer }) {
    this.finger.visible = isGreeting;
    this.person.wanted = { ...this.pose, turn: steer * 0.8 + (isGreeting ? 0.35 : 0), nod: isGreeting ? 0.14 : 0.03 };
    this.person.update(dt);
  }
}

// Sits still, and is therefore drawn in one go, except for a head that may turn.
class Passenger {
  constructor(id, material) {
    const { outfit, bench, seat, pose, isCurious } = PLACES[id];
    const person = sitDown(new Villager(material, { ...outfit, length: 0.06 }), placeOnBench(BENCHES[bench], seat, SIZE), pose);
    this.root = new THREE.Group();
    this.root.position.copy(person.root.position);
    person.root.position.set(0, 0, 0);
    if (isCurious) {
      this.head = person.head;
      person.root.updateMatrixWorld(true);
      this.head.matrixWorld.decompose(this.head.position, this.head.quaternion, this.head.scale);
      this.head.removeFromParent();
      this.root.add(this.head);
    }
    this.root.add(bakeFigures(person.root, material));
  }

  // direction: of whatever there is to see, from the seat.
  look(dt, direction) {
    if (!this.head) return;
    this.head.rotation.y = damp(this.head.rotation.y, clamp(wrapAngle(direction), -NECK_TURNS, NECK_TURNS), 3, dt);
  }
}

// The regulars get on one by one, because each of them takes a moment to sculpt.
export class Passengers {
  constructor(material, root, ids) {
    Object.assign(this, { material, root, waiting: [...ids], aboard: new Map() });
  }

  admitNext() {
    const id = this.waiting.shift();
    if (!id) return;
    const passenger = new Passenger(id, this.material);
    this.aboard.set(id, passenger);
    this.root.add(passenger.root);
  }

  // elsewhere: whoever is somewhere else in the village at the moment.
  show(elsewhere) {
    for (const [id, { root }] of this.aboard) root.visible = !elsewhere.includes(id);
  }

  // sight: a place as seen from the bus.
  follow(dt, sight) {
    for (const passenger of this.aboard.values()) passenger.look(dt, Math.atan2(sight.x - passenger.root.position.x, sight.z - passenger.root.position.z));
  }
}
