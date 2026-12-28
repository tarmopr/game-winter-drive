import * as THREE from 'three';
import { iceRoad, nearestOnRoad, lakeDistance, groundHeight, ICE_ROAD_HALF_WIDTH } from './layout.js';
import { terrainUniforms, MAX_CRACKS } from './terrain.js';
import { Pike } from './pike.js';
import { damp, clamp, smoothstep, wrapAngle } from './util.js';

// The real rule: at 25 to 40 km/h the wave under the ice travels with the car and builds up.
const FORBIDDEN_FROM = 25 / 3.6;
const FORBIDDEN_TO = 40 / 3.6;
const RECOVERS = 0.7;
const GROANS_AT = 2.4;
const CRACKS_AT = 3.4;
const WAKES_PIKE_AT = 5;
const GROAN_EVERY = 1.6;
const CRACK_EVERY = 0.75;
const CRACK_SECONDS = 38;
const CRACK_RUNS = 1.1;
const SHORE_ZONE = 14;
const NEAR_LAKE = 12;
const PIKE_REST = 14;
const RISE_SECONDS = 0.55;
const TALK_SECONDS = 6;
const HOLE_FREEZES = 7;
const DUCKS_WITHIN = 2.6;
const AUDIENCE_WITHIN = 22;
const EYE_LEVEL = 0.95;
const ARRIVAL_WAITS = 7;

const RULES = ['Jäätee! Turvavöö lahti, kiirus 10–25 või 40–70 km/h.', 'Ice road! Seat belts off. Drive 10–25 or 40–70 km/h, never in between.'];
const GROAN = ['Jää oigab. Kas aeglasemalt või kiiremini!', 'The ice is groaning. Go slower or faster, just not this!'];
const PIKE_LINES = [
  ['Alla kahekümne viie või üle neljakümne! Kas ma pean selle jää sisse kirjutama?', 'Under twenty-five or over forty! Must I write it into the ice?'],
  ['Mul on kaks tuhat last ja nad kõik magasid!', 'I have two thousand children, and they were all asleep!'],
  ['Kolm soovi? Mul endal on üks: ära sõida kolmkümmend!', "Three wishes? I have just the one: don't do thirty!"],
  ['Ma tellisin uue lae. Mitte katuseakna.', 'I ordered a new ceiling. Not a skylight.'],
];
const CROSSED_QUIETLY = ['Üle jää nagu kord ja kohus. Haug magas edasi.', 'Across by the book. The pike slept right through it.'];
const CROSSED_LOUDLY = ['Üle jää! Haug kirjutab kaebust.', 'Made it across! The pike is writing a complaint.'];

export const ICE_ROAD_SURPRISES = ['ice road', 'pike'].length;

const lastIndex = iceRoad.samples.length - 1;

export class IceRoad {
  constructor(scene, { game, sound, surprises, puffs, chase }) {
    Object.assign(this, { game, sound, surprises, puffs, chase });
    this.pike = new Pike(scene);
    this.cracks = terrainUniforms.uCracks.value.map((shown) => ({ shown, clock: Infinity }));
    this.reset();
  }

  reset() {
    this.clock = 0;
    this.strain = 0;
    this.cameFrom = null;
    this.cracked = false;
    this.toldRules = false;
    this.toldGroan = false;
    this.groanAt = 0;
    this.crackAt = 0;
    this.linesTold = 0;
    this.visit = null;
    this.arrival = null;
    this.pikeRestsUntil = 0;
    this.pike.root.visible = false;
    for (const crack of this.cracks) crack.clock = Infinity;
    this.showCracks(0);
  }

  // What the dog in the passenger seat gets to stare at.
  get spectacle() {
    if (!this.visit || this.visit.leaving) return [];
    const { x, z } = this.visit;
    return [{ x, z, distance: this.visit.distance, seen: true }];
  }

  // Where a driver standing still would be looking.
  get attraction() {
    if (!this.visit || this.visit.leaving || this.visit.distance > AUDIENCE_WITHIN) return null;
    const { x, y, z } = this.visit;
    return new THREE.Vector3(x, y + EYE_LEVEL, z);
  }

  update(dt, car) {
    this.clock += dt;
    if (this.arrival) this.announceArrival();
    this.showCracks(dt);
    if (this.visit) this.playPike(dt, car);
    if (lakeDistance(car.x, car.z) > NEAR_LAKE) {
      this.cameFrom = null;
      this.strain = 0;
      return;
    }
    const place = nearestOnRoad(iceRoad, car.x, car.z);
    this.followCrossing(car, place);
    this.feelWeight(dt, car, place);
  }

  followCrossing(car, { index, distance }) {
    if (distance > ICE_ROAD_HALF_WIDTH + 5) {
      this.cameFrom = null;
      return;
    }
    const shore = index < SHORE_ZONE ? 'west' : index > lastIndex - SHORE_ZONE ? 'east' : null;
    if (!shore) {
      if (this.cameFrom && !this.toldRules && !this.game.isTalking) this.tellRules();
      return;
    }
    if (this.cameFrom && shore !== this.cameFrom) this.arrive();
    if (shore !== this.cameFrom) {
      this.cameFrom = shore;
      this.cracked = false;
    }
  }

  tellRules() {
    this.toldRules = true;
    this.sound.beltClick();
    this.game.say(...RULES, 6.5);
  }

  arrive() {
    if (!this.cracked) this.surprises.found.add('ice road');
    this.arrival = { line: this.cracked ? CROSSED_LOUDLY : CROSSED_QUIETLY, until: this.clock + ARRIVAL_WAITS };
  }

  announceArrival() {
    const { line, until } = this.arrival;
    if (this.clock < until && this.game.isTalking) return;
    this.arrival = null;
    if (!this.game.isTalking) this.game.say(...line, 5);
  }

  feelWeight(dt, car, { index, distance, x, z }) {
    const speed = Math.hypot(car.vx, car.vz);
    const overWater = index > SHORE_ZONE && index < lastIndex - SHORE_ZONE && distance < ICE_ROAD_HALF_WIDTH + 1;
    const wavesBuildUp = overWater && speed > FORBIDDEN_FROM && speed < FORBIDDEN_TO;
    this.strain = clamp(this.strain + (wavesBuildUp ? dt : -RECOVERS * dt), 0, WAKES_PIKE_AT + 0.1);
    if (!wavesBuildUp || this.strain < GROANS_AT) return;

    if (this.clock > this.groanAt) this.groan();
    if (this.strain < CRACKS_AT) return;
    if (this.clock > this.crackAt) this.crack(car);
    if (this.strain > WAKES_PIKE_AT && !this.visit && this.clock > this.pikeRestsUntil) this.wakePike(car, speed, index);
  }

  groan() {
    this.groanAt = this.clock + GROAN_EVERY * (0.8 + Math.random() * 0.5);
    this.sound.iceGroan();
    if (this.toldGroan || this.game.isTalking) return;
    this.toldGroan = true;
    this.game.say(...GROAN, 4);
  }

  crack(car) {
    this.crackAt = this.clock + CRACK_EVERY;
    this.cracked = true;
    this.sound.iceCrack();
    this.chase.shake = Math.max(this.chase.shake, 0.45);
    const oldest = this.cracks.reduce((a, b) => (b.clock > a.clock ? b : a));
    const ahead = 3 + Math.random() * 4;
    const aside = (Math.random() - 0.5) * 4;
    oldest.clock = 0;
    oldest.shown.x = car.x + Math.sin(car.yaw) * ahead + Math.cos(car.yaw) * aside;
    oldest.shown.y = car.z + Math.cos(car.yaw) * ahead - Math.sin(car.yaw) * aside;
  }

  showCracks(dt) {
    for (const crack of this.cracks) {
      crack.clock += dt;
      crack.shown.z = clamp(crack.clock / CRACK_RUNS, 0, 1);
      crack.shown.w = 1 - smoothstep(CRACK_SECONDS * 0.6, CRACK_SECONDS, crack.clock);
    }
    // The shader only looks for cracks when the first one shows.
    const first = this.cracks[0].shown;
    if (first.w === 0 && this.cracks.some(({ shown }) => shown.w > 0)) first.w = 1e-4;
  }

  wakePike(car, speed, index) {
    const { samples } = iceRoad;
    const from = samples[index];
    const next = samples[Math.min(index + 1, lastIndex)];
    const along = Math.sin(car.yaw) * (next.x - from.x) + Math.cos(car.yaw) * (next.z - from.z) >= 0 ? 1 : -1;
    const at = index + along * Math.round(8 + speed * 1.3);
    if (at < SHORE_ZONE || at > lastIndex - SHORE_ZONE) return;

    const s = samples[at];
    const t = samples[at + 1];
    const length = Math.hypot(t.x - s.x, t.z - s.z);
    const nx = (t.z - s.z) / length;
    const nz = -(t.x - s.x) / length;
    const carSide = (car.x - from.x) * nx + (car.z - from.z) * nz;
    const out = (ICE_ROAD_HALF_WIDTH - 1.0) * (carSide > 0 ? -1 : 1);
    const x = s.x + nx * out;
    const z = s.z + nz * out;
    const y = groundHeight(x, z) + 0.03;
    this.visit = { x, y, z, clock: 0, risen: 0, distance: Math.hypot(car.x - x, car.z - z), heading: Math.atan2(car.x - x, car.z - z) };
    this.pike.surfaceAt(x, y, z);
    this.surprises.found.add('pike');
    this.sound.pikeSurfaces();
    this.splash();
    this.complain();
  }

  complain() {
    const [estonian, english] = PIKE_LINES[this.linesTold++ % PIKE_LINES.length];
    this.visit.quietAt = this.visit.clock + RISE_SECONDS + TALK_SECONDS;
    this.game.say(`Haug: „${estonian}“`, english, TALK_SECONDS);
  }

  splash() {
    const { x, y, z } = this.visit;
    for (let i = 0; i < 26; i++) {
      const turn = Math.random() * Math.PI * 2;
      const out = 0.5 + Math.random() * 1.6;
      this.puffs.emit({ x: x + Math.cos(turn) * 0.3, y, z: z + Math.sin(turn) * 0.3 }, { x: Math.cos(turn) * out, y: 1.6 + Math.random() * 2.6, z: Math.sin(turn) * out }, { size: 0.05 + Math.random() * 0.10, growth: 0.25, life: 0.6 + Math.random() * 0.5, alpha: 0.5, gravity: 8 });
    }
  }

  playPike(dt, car) {
    const { visit } = this;
    visit.clock += dt;
    visit.distance = Math.hypot(car.x - visit.x, car.z - visit.z);
    if (visit.clock > visit.quietAt && !visit.leaving) {
      const hasAudience = visit.distance < AUDIENCE_WITHIN && Math.hypot(car.vx, car.vz) < 0.8 && this.linesTold % PIKE_LINES.length;
      if (hasAudience) this.complain();
      else visit.leaving = true;
    }
    const ducking = visit.leaving || visit.distance < DUCKS_WITHIN;
    visit.risen = damp(visit.risen, ducking ? 0 : 1, ducking ? 9 : 7, dt);
    const toCar = Math.atan2(car.x - visit.x, car.z - visit.z);
    visit.heading += clamp(wrapAngle(toCar - visit.heading), -5 * dt, 5 * dt);
    visit.leftFor = visit.leaving ? (visit.leftFor ?? 0) + dt : 0;
    const talking = ducking ? 0 : smoothstep(0.3, 0.7, visit.clock);
    this.pike.pose({ clock: visit.clock, heading: visit.heading, risen: visit.risen, talking, frozen: smoothstep(HOLE_FREEZES * 0.4, HOLE_FREEZES, visit.leftFor) });
    if (visit.leftFor < HOLE_FREEZES) return;
    this.pike.root.visible = false;
    this.visit = null;
    this.pikeRestsUntil = this.clock + PIKE_REST;
  }
}
