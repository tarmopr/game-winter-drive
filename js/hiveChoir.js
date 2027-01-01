import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { HIVES } from './yardWords.js';

const FIND = 'hive choir';
const HUMS_EVERY = 2.3;
const NOTICED_AFTER = 1.6;
const CHORD_SECONDS = 0.62;
const BASE = 98;
// From the bass up, in semitones over the same low G. One chord each time.
const PARTS = [
  [0, 5, 7, 0, 9, 5, 7, 0],
  [16, 17, 14, 16, 16, 17, 14, 16],
  [19, 21, 19, 19, 21, 21, 19, 19],
  [24, 24, 23, 24, 28, 29, 26, 24],
];
const APPLAUSE_AFTER = 1.2;
const BREATH = { size: 0.08, growth: 0.26, life: 1.5, alpha: 0.34, gravity: -0.22 };
const BREATHS = 6;
const HEARS_OUT = 2.6;
const LOOKED_AT = { up: 0.9, size: 1.5 };
const PORTRAIT = { out: 5.6, aside: 2.6, up: 1.6, at: 0.75, height: 3.0, flash: 6 };

const noteOf = (semitones) => BASE * 2 ** (semitones / 12);

// Bees sit out the winter in a ball and shiver to keep warm. Whoever greets them politely hears that it has parts.
export class HiveChoir {
  constructor(scene, village, spots, yards) {
    Object.assign(this, { village, spots, yards, sound: village.sound, clock: 0 });
  }

  reset() {
    Object.assign(this, { singing: null, greetedAt: -Infinity });
    for (const spot of this.spots) Object.assign(spot, { joined: 0, isOffended: false, hasHummed: false, hasSung: false, humsAt: 0 });
  }

  hearHorn(spot) {
    if (spot.isOffended) return false;
    Object.assign(spot, { isOffended: true, joined: 0 });
    this.singing = null;
    this.yards.narrate(HIVES.offended);
    return true;
  }

  deedAt(spot) {
    if (spot.isOffended) return { says: HIVES.sorry, does: () => this.forgive(spot) };
    const isListening = this.singing || this.clock - this.greetedAt < HEARS_OUT;
    return isListening ? null : { says: HIVES.greet, does: () => this.greet(spot) };
  }

  forgive(spot) {
    spot.isOffended = false;
    spot.humsAt = this.clock + 0.9;
    this.yards.narrate(HIVES.forgives);
  }

  greet(spot) {
    this.greetedAt = this.clock;
    spot.hasHummed = true;
    spot.joined = Math.min(spot.joined + 1, spot.things.length);
    if (spot.joined < spot.things.length) {
      this.yards.narrate(HIVES.joins[spot.joined - 1]);
      this.hum(spot);
      return;
    }
    this.yards.narrate(HIVES.sings);
    this.singing = { spot, chord: 0, at: this.clock + 0.8 };
  }

  hum(spot) {
    spot.humsAt = this.clock + HUMS_EVERY;
    for (let voice = 0; voice < Math.max(1, spot.joined); voice++) this.sound.beeHum(noteOf(PARTS[voice][0]), HUMS_EVERY, spot.joined ? 1 : 0.6);
  }

  sing() {
    const { singing } = this;
    const { spot, chord } = singing;
    if (chord < PARTS[0].length) {
      const isLast = chord === PARTS[0].length - 1;
      if (isLast) this.yards.discover(FIND, this.yards.portraitOf(spot.things[1], PORTRAIT));
      spot.things.forEach((hive, voice) => {
        this.sound.beeHum(noteOf(PARTS[voice][chord]), CHORD_SECONDS * (isLast ? 3 : 1.05), 1.5);
        this.breathe(hive);
      });
      Object.assign(singing, { chord: chord + 1, at: singing.at + CHORD_SECONDS * (isLast ? 3 : 1) });
      return;
    }
    if (chord === PARTS[0].length) {
      Object.assign(singing, { chord: chord + 1, at: singing.at + APPLAUSE_AFTER });
      return;
    }
    this.singing = null;
    spot.joined = 0;
    const { house } = spot;
    if (spot.hasSung || this.yards.isOut(house)) return;
    spot.hasSung = true;
    this.yards.tell(this.yards.ownerOf(house), HIVES.applause[house.id]);
  }

  breathe({ x, z, yaw }) {
    const from = { x: x + Math.sin(yaw) * 0.5, y: groundHeight(x, z) + 0.34, z: z + Math.cos(yaw) * 0.5 };
    for (let i = 0; i < BREATHS; i++) this.village.puffs.emit(from, { x: Math.sin(yaw) * 0.3 + (Math.random() - 0.5) * 0.2, y: 0.18 + Math.random() * 0.2, z: Math.cos(yaw) * 0.3 + (Math.random() - 0.5) * 0.2 }, BREATH);
  }

  get attraction() {
    if (!this.singing) return null;
    const { things } = this.singing.spot;
    const at = things.reduce((sum, { x, z }) => sum.add(new THREE.Vector3(x, groundHeight(x, z), z)), new THREE.Vector3()).divideScalar(things.length);
    at.y += LOOKED_AT.up;
    return Object.assign(at, { size: LOOKED_AT.size });
  }

  update(dt, near, stoodFor) {
    this.clock += dt;
    if (this.singing && near !== this.singing.spot) this.singing = null;
    if (this.singing) {
      if (this.clock > this.singing.at) this.sing();
      return;
    }
    if (!near || near.isOffended || stoodFor < NOTICED_AFTER) return;
    if (this.clock > near.humsAt) this.hum(near);
    if (near.hasHummed || this.village.game.isTalking || !this.yards.mayAnswer) return;
    near.hasHummed = true;
    this.yards.narrate(HIVES.hums);
  }
}
