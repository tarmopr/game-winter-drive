import * as THREE from 'three';
import { SINGERS } from './choir.js';
import { ContactShadows } from './contactShadows.js';
import { DRIVERS } from './drivers.js';
import { HALL_PEOPLE } from './hallPeople.js';
import { groundHeight } from './layout.js';
import { PUB_PEOPLE } from './pubPeople.js';
import { ringOfSausage } from './sausages.js';
import { Figure, v3 } from './sculpt.js';
import { SONG_PEOPLE } from './songPeople.js';
import { clamp, damp, wrapAngle } from './util.js';
import { AT_EASE, Villager } from './villager.js';

const clothesOf = (driver) => DRIVERS.find(({ id }) => id === driver).outfit;
const looksOf = ({ outfit: { looks } }) => ({ ...looks, coldNose: 0.3 });

// Dressed for standing in the snow for as long as there is sausage.
const WEARS = {
  nurme: { scale: [1.05, 0.97, 1.06], cloth: [0.075, 0.090, 0.100], trim: [0.045, 0.055, 0.060], hat: 'ushanka', hatColor: [0.075, 0.070, 0.065], hatBand: [0.22, 0.20, 0.17], scarf: [[0.30, 0.28, 0.24], [0.14, 0.05, 0.04]], belly: 0.055, looks: looksOf(PUB_PEOPLE.kalju) },
  poldu: { scale: [0.96, 1.03, 0.95], ...clothesOf('ants'), looks: looksOf(SONG_PEOPLE.ants) },
  lounatalu: { scale: [1.06, 1, 1.08], ...clothesOf('rein'), looks: looksOf(HALL_PEOPLE.rein) },
  oja: { scale: [0.93, 0.89, 0.93], ...SINGERS.oja, looks: looksOf(HALL_PEOPLE.tiiu) },
  metsa: { scale: [1, 1.02, 1], cloth: [0.30, 0.050, 0.040], trim: [0.060, 0.040, 0.035], hat: 'beanie', hatColor: [0.070, 0.105, 0.060], hatBand: [0.045, 0.070, 0.040], belly: 0.02, looks: { ...looksOf(PUB_PEOPLE.uno), cut: 'cropped' } },
  saare: { scale: SONG_PEOPLE.helgi.scale, ...SINGERS.saare, looks: looksOf(SONG_PEOPLE.helgi) },
  pihla: { scale: SONG_PEOPLE.sirje.scale, ...SINGERS.pihla, looks: looksOf(SONG_PEOPLE.sirje) },
};
// Where they stand, as seen from the pot, and which way they face.
const PLACES = [{ x: 0.60, z: -1.08, turn: -0.12 }, { x: 1.44, z: -1.16, turn: -0.30 }, { x: 2.52, z: -0.62, turn: -0.95 }];
const BOOTS_SHADE = { width: 0.62, length: 0.54 };
const BOOTS_SINK = 0.025;
const POT_RIM = v3(0, 0.80, 0);
const EYES = 1.52;
const NECK_TURNS = 1.1;
const LISTENS = 0.55;
const HOLDS = { forward: 0.72, out: 0.10, bend: 1.30, inward: 0.55 };
// With the sausage at the mouth.
const EATS = { forward: 1.25, out: 0.39, bend: 2.19, inward: 1 };
const KEEPS_WARM = { forward: 0.34, out: 0.16, bend: 1.45, inward: 0.95 };
const WAITS = [KEEPS_WARM, HOLDS];
const BITE = [KEEPS_WARM, EATS];
// The hole of the ring is turned to whoever looks, in front of the chest as well as at the mouth.
const RING = { held: v3(-3.14, 0.28, 0.50), bitten: v3(-2.14, 0.90, 0.63), follows: 5 };
const BITES = { every: 6.5, takes: 1.1 };

// Everybody who has ever been sent for the sausage bender, and whoever watched them go.
export class SausageGuests {
  constructor(wool, shiny) {
    this.root = new THREE.Group();
    this.clock = 0;
    this.looksAt = v3(0, 0, 0);
    this.turned = v3(0, 0, 0);
    this.people = Object.fromEntries(Object.entries(WEARS).map(([id, { scale, ...outfit }]) => {
      const person = new Villager(wool, outfit);
      person.root.scale.fromArray(scale);
      person.root.visible = false;
      const ring = ringOfSausage(new Figure(), v3(0, 0, 0), 2.2, { radius: 0.062 }).build(shiny);
      ring.position.copy(person.palmPoint(v3(0.005, -0.045, 0.040)));
      person.arms[1].elbow.add(ring);
      this.root.add(person.root);
      person.wanted = { ...AT_EASE };
      return [id, { person, ring, lifted: 0 }];
    }));
    this.shades = new ContactShadows(PLACES.map(({ x, z }) => ({ ...BOOTS_SHADE, x, z })));
    this.root.add(this.shades.mesh);
    this.gather([]);
  }

  gather(ids) {
    this.invited = ids;
    this.shades.mesh.count = ids.length;
    for (const [id, { person }] of Object.entries(this.people)) person.root.visible = ids.includes(id);
    ids.forEach((id, i) => {
      const { x, z, turn } = PLACES[i];
      this.people[id].person.placeAt(x, 0, z, turn);
    });
  }

  settle() {
    this.root.updateWorldMatrix(true, false);
    for (const id of this.invited) {
      const { position } = this.people[id].person.root;
      const at = this.root.localToWorld(position.clone().setY(0));
      position.y = groundHeight(at.x, at.z) - at.y - BOOTS_SINK;
    }
  }

  // listener: where the driver is, as seen from the pot, or null while nobody is worth looking at.
  live(dt, listener) {
    this.clock += dt;
    this.invited.forEach((id, i) => {
      const guest = this.people[id];
      const { person, ring } = guest;
      const sinceBite = (this.clock + i * 2.3) % BITES.every;
      const isTalking = Boolean(person.expression?.isTalking);
      const eats = !isTalking && sinceBite < BITES.takes;
      this.looksAt.copy(listener && (isTalking || (this.clock * 0.13 + i * 0.37) % 1 < LISTENS) ? listener : POT_RIM).sub(person.root.position);
      const turn = clamp(wrapAngle(Math.atan2(this.looksAt.x, this.looksAt.z) - person.root.rotation.y), -NECK_TURNS, NECK_TURNS);
      const nod = clamp((EYES - this.looksAt.y) / Math.hypot(this.looksAt.x, this.looksAt.z), -0.2, 0.45) * 0.7;
      person.wanted.turn = eats ? 0 : turn;
      person.wanted.nod = eats ? 0.16 : nod;
      person.wanted.arms = eats ? BITE : WAITS;
      person.update(dt);
      guest.lifted = damp(guest.lifted, eats ? 1 : 0, RING.follows, dt);
      const { x, y, z } = this.turned.lerpVectors(RING.held, RING.bitten, guest.lifted);
      ring.rotation.set(x, y, z);
    });
  }
}
