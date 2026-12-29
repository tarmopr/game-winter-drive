import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { LostThing, snowbankAt } from './lostThings.js';
import { Figure } from './sculpt.js';
import { TAPES } from './tunes.js';
import { recall, remember } from './storage.js';

const LYING = [[0, 214], [0, 578], [1, 262], [0, 905], [1, 82]];
const SHELL = [0.045, 0.043, 0.048];
const PAPER = [0.60, 0.57, 0.48];
const REEL = [0.50, 0.49, 0.46];
const BROWN_TAPE = [0.085, 0.040, 0.020];
const STAND = { rotation: [-0.30, 0.45, 0.32], y: 0.055, tag: [0.0215, 0.004, 0.0082], size: 3.4, shine: new THREE.Color(15, 10, 6), sparkle: 0.16 };
const NOTICED_WITHIN = 24;
const MURI_POINTS_FOR = 3;
const PICKED_UP_WITHIN = 7.5;
const STANDING_STILL = 0.8;
const PICTURE_TAKES = 1.1;
const TWINKLES = ['Hanges vilgub midagi väikest.', 'Something small is twinkling in the snowbank.'];
const ALL_FOUND = ['Kõik viis kassetti! Raadio on nüüd autost rohkem väärt.', 'All five cassettes! The radio is now worth more than the car.'];

// A music cassette, with a loop of tape pulled out by the wind.
function cassette(label) {
  const figure = new Figure();
  const box = (width, height, depth, x, y, z, colour) => figure.add(new THREE.BoxGeometry(width, height, depth).translate(x, y, z), colour);
  box(0.100, 0.064, 0.011, 0, 0, 0, SHELL);
  box(0.070, 0.013, 0.015, 0, -0.0245, 0, SHELL);
  for (const face of [-1, 1]) {
    box(0.090, 0.040, 0.001, 0, 0.007, face * 0.0058, label);
    box(0.082, 0.010, 0.001, 0, 0.020, face * 0.0064, PAPER);
    box(0.040, 0.013, 0.001, 0, 0.004, face * 0.0066, BROWN_TAPE);
    for (const side of [-1, 1]) figure.add(new THREE.CylinderGeometry(0.0068, 0.0068, 0.0145, 14).rotateX(Math.PI / 2).translate(side * 0.0215, 0.004, 0), REEL);
  }
  const loose = new THREE.CatmullRomCurve3([[0.028, -0.030, 0], [0.052, -0.044, 0.014], [0.070, -0.018, 0.028], [0.058, 0.014, 0.022], [0.080, 0.024, 0.004], [0.098, -0.004, 0.012], [0.088, -0.036, 0.024]].map((p) => new THREE.Vector3(...p)));
  return figure.add(new THREE.TubeGeometry(loose, 60, 0.0011, 4), BROWN_TAPE);
}

// Tapes somebody lost on the way home. Each one found adds a song to the car radio for good.
export class Cassettes {
  constructor(scene, { physics, game, sound, surprises, passenger, radio }) {
    Object.assign(this, { car: physics, game, sound, surprises, passenger, radio });
    const material = villageMaterial({ vertexColors: true, roughness: 0.4 }, { wrap: 0.2, ambient: 1.35 });
    const owned = recall('tapes');
    this.owned = new Set(Array.isArray(owned) ? owned : []);
    this.clock = 0;
    this.lost = TAPES.filter(({ find }) => !this.owned.has(find)).map((tape) => {
      const [road, index] = LYING[TAPES.indexOf(tape)];
      const spot = snowbankAt(road, index);
      const thing = new LostThing(scene, cassette(tape.label).build(material), STAND);
      thing.lieAt(spot);
      thing.root.visible = true;
      return { ...tape, spot, thing, distance: Infinity, pointedAt: 0 };
    });
    for (const { find, tune } of TAPES) if (this.owned.has(find)) radio.addSong(tune);
  }

  save() {
    return {};
  }

  restore() {}

  reset() {}

  placeOf(find) {
    const spot = this.lost.find((tape) => tape.find === find)?.spot;
    return spot ? new THREE.Vector3(spot.x, groundHeight(spot.x, spot.z) + 0.4, spot.z) : null;
  }

  get spectacle() {
    return this.lost.filter(({ pickedUpAt, distance, pointedAt }) => !pickedUpAt && distance < NOTICED_WITHIN && pointedAt < MURI_POINTS_FOR).map(({ spot, distance }) => ({ ...spot, distance, seen: true }));
  }

  update(dt, headlights) {
    this.clock += dt;
    for (const tape of this.lost) this.watch(dt, tape, headlights);
    this.lost = this.lost.filter(({ thing }) => thing.root.visible);
  }

  watch(dt, tape, headlights) {
    const { spot, thing } = tape;
    if (thing.flight) {
      if (thing.fly(dt, this.car)) this.insert(tape);
      return;
    }
    if (tape.pickedUpAt) {
      if (this.clock > tape.pickedUpAt) thing.takeOff();
      return;
    }
    tape.distance = Math.hypot(spot.x - this.car.x, spot.z - this.car.z);
    if (tape.distance > 120) return;
    thing.twinkle(this.car, headlights, this.clock);
    if (tape.distance > NOTICED_WITHIN) return;
    tape.pointedAt += dt;
    if (!this.hasRemarked && !this.game.isTalking) {
      this.hasRemarked = true;
      this.game.say(...TWINKLES, 3.5);
    }
    const isParked = Math.hypot(this.car.vx, this.car.vz) < STANDING_STILL;
    if (tape.distance < PICKED_UP_WITHIN && isParked && !this.game.isTalking) this.pickUp(tape);
  }

  // It stays put for a moment, so that Muri's picture still has it in the snow.
  pickUp(tape) {
    tape.pickedUpAt = this.clock + PICTURE_TAKES;
    this.owned.add(tape.find);
    remember('tapes', [...this.owned]);
    this.surprises.found.add(tape.find);
    this.passenger.perform('joy');
    this.game.say(...tape.says, 4.5);
  }

  insert({ tune }) {
    this.sound.clack();
    this.radio.addSong(tune);
    this.radio.playTape(tune);
    if (this.owned.size === TAPES.length) this.game.say(...ALL_FOUND, 5.5);
  }
}
