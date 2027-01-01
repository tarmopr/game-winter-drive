import * as THREE from 'three';
import { houses, SLIPPER_HOUSES } from './layout.js';
import { busStop } from './props.js';
import { villageMaterial } from './lighting.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';
import { shuffled, valueNoise } from './util.js';

const SLIPPERS_OUT = 5;
const SILL = 1.355;
const SIZE = 1.45;
const HINTS_WITHIN = 18;
const BUS_STOP_SCENE = 18;
const REACH = 12;
const LEFT_YARD = 26;
const ZOOMS_WITHIN = 15;
const FLIGHT = 1.0;
const STANDING_STILL = 0.8;
const HOLDS_BREATH = 1.1;
const ADMIRES_FOR = 5;
const FELT_COLOURS = [[0.36, 0.030, 0.028], [0.045, 0.105, 0.21], [0.055, 0.15, 0.065], [0.33, 0.17, 0.035], [0.20, 0.055, 0.17]];
const FLEECE = [0.62, 0.57, 0.48];
const TWISTS = [[0.62, 0.03, 0.03], [0.62, 0.42, 0.05], [0.05, 0.30, 0.12]];
const HINT = ['Aknalaual on suss! Tuled kustu, tuututada ei tohi.', 'A slipper on the windowsill! Lights off, and not a sound.'];
const LIT = ['Päkapikk ei sõida täistuledega.', 'An elf does not arrive with its headlights on.'];
const NOISY = ['Kardin liikus. Tule hiljem tagasi.', 'The curtain moved. Better come back later.'];
const FILLED = {
  mae: ['Evi: „Kanad, kes teist selle munes?“', 'Evi: “Hens, which one of you laid this?”'],
  tamme: ['Jaan: „Naine, päkapikk käis! … Mis mõttes ma olen 58?“', 'Jaan: “The elf has been! … What do you mean, I am 58?”'],
  saare: ['Helgi: „Kass nägi kõike. Kass ei räägi.“', 'Helgi: “The cat saw everything. The cat is not talking.”'],
  nurme: ['Kalju: „Minu ajal tõi päkapikk kartuli.“', 'Kalju: “In my day the elf brought a potato.”'],
  poldu: ['Ants: „Ohoo! Iirised. Lastele ma ei ütle.“', 'Ants: “Oho! Toffees. I shall not tell the children.”'],
  pihla: ['Sirje: „Ma ju teadsin, et ma olen hea laps.“', 'Sirje: “I knew I had been a good child.”'],
  soo: ['Urmas: „Kuidas ta siia üldse leidis?“', 'Urmas: “How did it even find this place?”'],
  vana: ['Õie: „Viimati käis ta aastal 1951.“', 'Õie: “It last came in 1951.”'],
};
const ALL_FILLED = ['Kõik sussid on täis. Päkapikud pakuvad sulle tööd.', 'Every slipper is full. The elves are offering you a job.'];

const homes = houses.filter(({ id }) => SLIPPER_HOUSES.includes(id));

function sillOf({ x, z, right, front, length, depth, driveSide, groundY }) {
  const out = driveSide * (length / 2 + 0.115);
  return { x: x + right.x * out + front.x * depth * 0.2, y: groundY + SILL, z: z + right.z * out + front.z * depth * 0.2 };
}

// Lies along the sill, so its side shows from the yard.
function slipperModel(felt, material) {
  const foot = blend(0.035, ellipsoid(0, 0.036, 0.070, 0.046, 0.040, 0.072), ellipsoid(0, 0.034, -0.050, 0.038, 0.036, 0.062), taperedCapsule(v3(0, 0.055, 0.128), v3(0, 0.098, 0.150), 0.018, 0.010));
  const opening = ellipsoid(0, 0.095, -0.045, 0.028, 0.060, 0.050);
  const cuff = (p) => Math.hypot(Math.hypot(p.x / 0.036, (p.z + 0.045) / 0.058) - 1, (p.y - 0.068) / 0.044) * 0.040 - 0.017;
  return new Figure()
    .sculpt(v3(0, 0.022, 0.02), (p) => Math.max(foot(p), -opening(p), -p.y), (p) => (p.y < 0.012 ? [0.10, 0.075, 0.05] : felt), { across: 48, down: 40 })
    .sculpt(v3(0, 0.068, -0.045), (p) => cuff(p) - valueNoise(p.x * 160 + 9, p.y * 160 + p.z * 160 + 9) * 0.004, FLEECE, { across: 64, down: 30 })
    .sculpt(v3(0, 0.104, 0.155), ellipsoid(0, 0.104, 0.155, 0.017, 0.017, 0.017), FLEECE, { across: 20, down: 14 })
    .build(material);
}

function sweetsModel(material) {
  const figure = new Figure();
  TWISTS.forEach((color, i) => {
    const at = v3([-0.016, 0.018, 0.002][i], [0.092, 0.096, 0.112][i], [-0.058, -0.040, -0.046][i]);
    figure.sculpt(at, ellipsoid(at.x, at.y, at.z, 0.015, 0.013, 0.019), (p) => mix3(color, FLEECE, step01(0.010, 0.013, Math.abs(p.z - at.z))), { across: 16, down: 14 });
    for (const s of [-1, 1]) figure.add(new THREE.ConeGeometry(0.012, 0.018, 8).rotateX(s * Math.PI / -2).translate(at.x, at.y, at.z + s * 0.025), color);
  });
  return figure.build(material);
}


export class Slippers {
  constructor(scene, { physics, game, sound, surprises, passenger, sparks, mode }) {
    Object.assign(this, { car: physics, game, sound, surprises, passenger, sparks, mode });
    this.material = villageMaterial({ vertexColors: true, roughness: 0.92 }, { wrap: 0.35, ambient: 1.5 });
    this.places = homes.map((house, i) => {
      const group = new THREE.Group();
      const sweets = sweetsModel(this.material);
      const sill = sillOf(house);
      group.add(slipperModel(FELT_COLOURS[i % FELT_COLOURS.length], this.material), sweets);
      group.position.set(sill.x, sill.y, sill.z);
      group.rotation.y = house.yaw;
      group.scale.setScalar(SIZE);
      scene.add(group);
      return { house, sill, group, sweets };
    });
    this.parcel = sweetsModel(this.material);
    this.parcel.scale.setScalar(SIZE * 1.3);
    scene.add(this.parcel);
    surprises.visitors.push(({ id }) => this.comesUnseen(id));
    this.reset();
  }

  reset() {
    this.layOut(shuffled(SLIPPER_HOUSES).slice(0, SLIPPERS_OUT), []);
    this.flight = null;
    this.parcel.visible = false;
    this.still = 0;
    this.spoiltAt = null;
    this.hasHinted = false;
    this.hasWarned = false;
    this.thanks = null;
    this.clock = 0;
    this.admiredUntil = 0;
  }

  layOut(out, filled) {
    this.out = out;
    this.filled = new Set(filled);
    for (const { house, group, sweets } of this.places) {
      group.visible = out.includes(house.id);
      sweets.visible = this.filled.has(house.id);
    }
  }

  save() {
    return { out: this.out, filled: [...this.filled] };
  }

  // An evening saved long ago may know a windowsill that has none any more.
  restore({ out, filled }) {
    this.layOut(out.filter((id) => SLIPPER_HOUSES.includes(id)), filled.filter((id) => SLIPPER_HOUSES.includes(id)));
    this.hasHinted = true;
  }

  awaits(id) {
    return this.out.includes(id) && !this.filled.has(id);
  }

  isWaiting({ house: { id } }) {
    return this.awaits(id);
  }

  distanceTo({ sill }) {
    return Math.hypot(sill.x - this.car.x, sill.z - this.car.z);
  }

  nearest() {
    return this.places.filter(({ house }) => this.out.includes(house.id)).reduce((best, place) => (this.distanceTo(place) < this.distanceTo(best) ? place : best));
  }

  get attraction() {
    const place = this.nearest();
    const isShown = this.distanceTo(place) < ZOOMS_WITHIN && (this.flight || this.still > 0 || this.clock < this.admiredUntil);
    return isShown ? new THREE.Vector3(place.sill.x, place.sill.y - 0.15, place.sill.z) : null;
  }

  get spectacle() {
    const place = this.nearest();
    return this.isWaiting(place) && this.distanceTo(place) < 16 ? [{ x: place.sill.x, z: place.sill.z, distance: this.distanceTo(place), seen: true, isHushed: true }] : [];
  }

  // A dark car in the yard is nobody's business, so the door stays shut.
  comesUnseen(id) {
    const place = this.places.find(({ house }) => house.id === id);
    return Boolean(place) && this.out.includes(id) && !this.headlights;
  }

  update(dt, headlights) {
    this.clock += dt;
    this.headlights = headlights;
    if (this.flight) this.throwSweets(dt);
    if (this.thanks && this.clock > this.thanks.at && !this.game.isTalking) {
      this.game.say(...this.thanks.lines.shift(), 5);
      if (!this.thanks.lines.length) this.thanks = null;
    }
    const place = this.nearest();
    const distance = this.distanceTo(place);
    if (this.spoiltAt && this.distanceTo(this.spoiltAt) > LEFT_YARD) this.spoiltAt = null;
    if (!this.isWaiting(place) || distance > HINTS_WITHIN) {
      this.still = 0;
      return;
    }
    const isAtBusStop = Math.hypot(this.car.x - busStop.queue.x, this.car.z - busStop.queue.z) < BUS_STOP_SCENE;
    if (!this.hasHinted && this.mode.brings('slippers') && !isAtBusStop && !this.game.isTalking) {
      this.hasHinted = true;
      this.game.say(...HINT, 5);
    }
    this.sneak(dt, place, distance);
  }

  sneak(dt, place, distance) {
    const isParked = distance < REACH && Math.hypot(this.car.vx, this.car.vz) < STANDING_STILL && !this.flight && this.spoiltAt !== place;
    if (!isParked) {
      this.still = 0;
      return;
    }
    if (this.headlights) {
      this.still = 0;
      this.litFor = (this.litFor ?? 0) + dt;
      if (this.litFor < 2 || this.hasWarned || this.game.isTalking) return;
      this.hasWarned = true;
      this.game.say(...LIT, 4.5);
      return;
    }
    this.still += dt;
    if (this.still < HOLDS_BREATH) return;
    this.still = 0;
    const { x, y, z, yaw } = this.car;
    this.flight = { place, clock: 0, from: new THREE.Vector3(x + Math.cos(yaw) * 0.75, y + 1.0, z - Math.sin(yaw) * 0.75) };
    this.parcel.visible = true;
  }

  throwSweets(dt) {
    const { flight, parcel } = this;
    const { sill } = flight.place;
    flight.clock += dt;
    const t = Math.min(1, flight.clock / FLIGHT);
    parcel.position.lerpVectors(flight.from, new THREE.Vector3(sill.x, sill.y, sill.z), t);
    parcel.position.y += Math.sin(t * Math.PI) * 1.5;
    parcel.rotation.set(t * 9, t * 4, 0);
    if (t < 1) return;
    this.flight = null;
    parcel.visible = false;
    this.fill(flight.place);
  }

  fill({ house, sill, sweets }) {
    sweets.visible = true;
    this.filled.add(house.id);
    this.admiredUntil = this.clock + ADMIRES_FOR;
    this.sound.sweetLands();
    this.passenger.perform('joy');
    this.surprises.found.add('slipper');
    for (let i = 0; i < 16; i++) {
      const turn = i * 2.4;
      this.sparks.emit({ x: sill.x, y: sill.y + 0.15, z: sill.z }, { x: Math.cos(turn) * 0.5, y: 0.5 + Math.random() * 0.8, z: Math.sin(turn) * 0.5 }, { size: 0.025 + Math.random() * 0.03, life: 0.5 + Math.random() * 0.5 });
    }
    const lines = [FILLED[house.id]];
    if (this.filled.size === this.out.length) {
      this.surprises.found.add('elf');
      lines.push(ALL_FILLED);
    }
    this.thanks = { at: this.clock + 1, lines };
  }

  hearHorn() {
    const place = this.nearest();
    if (!this.isWaiting(place) || this.distanceTo(place) > HINTS_WITHIN || this.headlights || this.flight) return false;
    this.spoiltAt = place;
    this.surprises.blinkPorch(place.house);
    this.game.say(...NOISY, 4.5);
    return true;
  }
}
