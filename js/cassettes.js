import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { SnowbankFind } from './lostThings.js';
import { Figure } from './sculpt.js';
import { TAPES } from './tunes.js';
import { recall, remember } from './storage.js';

const LYING = [[0, 214], [0, 578], [1, 262], [0, 905], [1, 82]];
const SHELL = [0.045, 0.043, 0.048];
const PAPER = [0.60, 0.57, 0.48];
const REEL = [0.50, 0.49, 0.46];
const BROWN_TAPE = [0.085, 0.040, 0.020];
const STAND = { rotation: [-0.30, 0.45, 0.32], y: 0.055, tag: [0.0215, 0.004, 0.0082], size: 3.4, shine: new THREE.Color(15, 10, 6), sparkle: 0.16 };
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
  constructor(scene, village) {
    const { game, sound, surprises, passenger, radio } = village;
    Object.assign(this, { game, sound, surprises, passenger, radio });
    const material = villageMaterial({ vertexColors: true, roughness: 0.4 }, { wrap: 0.2, ambient: 1.35 });
    const owned = recall('tapes');
    this.owned = new Set(Array.isArray(owned) ? owned : []);
    this.lost = new Map(TAPES.filter(({ find }) => !this.owned.has(find)).map((tape) => {
      const [road, index] = LYING[TAPES.indexOf(tape)];
      return [tape.find, new SnowbankFind(scene, village, {
        road, index, shape: cassette(tape.label).build(material), stand: STAND, onNoticed: () => this.remark(), onPickedUp: () => this.pickUp(tape), onLanded: () => this.insert(tape),
      })];
    }));
    for (const { find } of TAPES) if (this.owned.has(find)) radio.addTape(find);
  }

  save() {
    return {};
  }

  restore() {}

  reset() {}

  placeOf(find) {
    return this.lost.get(find)?.place ?? null;
  }

  get spectacle() {
    return [...this.lost.values()].filter(({ isWorthPointing }) => isWorthPointing).map(({ spectacle }) => spectacle);
  }

  update(dt, headlights) {
    for (const [find, tape] of this.lost) {
      tape.update(dt, headlights);
      if (tape.isGone) this.lost.delete(find);
    }
  }

  remark() {
    if (this.hasRemarked) return;
    this.hasRemarked = true;
    this.game.say(...TWINKLES, 3.5);
  }

  pickUp({ find, says }) {
    this.owned.add(find);
    remember('tapes', [...this.owned]);
    this.surprises.found.add(find);
    this.passenger.perform('joy');
    this.game.say(...says, 4.5);
  }

  insert({ find }) {
    this.sound.clack();
    this.radio.addTape(find);
    this.radio.playTape(find);
    if (this.owned.size === TAPES.length) this.game.say(...ALL_FOUND, 5.5);
  }
}
