import * as THREE from 'three';
import { NAIL_HOLES, horseshoe } from './horseshoe.js';
import { villageMaterial } from './lighting.js';
import { SnowbankFind } from './lostThings.js';
import { Figure } from './sculpt.js';

// Beside the main road between the church and the forest, where Kalju comes by once in every round.
const LIES_AT = { road: 0, index: 480 };
const IRON = [0.17, 0.155, 0.145];
const NAIL = [0.36, 0.33, 0.30];
const NAILS_LEFT = 4;
// Standing on its heels in the bank, as if somebody had hung it there.
const STAND = { rotation: [-1.20, 0.30, 0.10], y: 0.056, tag: [0, 0.008, 0.062], size: 3.2, shine: new THREE.Color(15, 11, 7), sparkle: 0.3 };
const TWINKLES = ['Hanges läigib raud.', 'There is iron shining in the snowbank.'];
const FOUND = ['Hobuseraud! Neli naela on küljes, hobust ei ole.', 'A horseshoe! Four nails still in it, and no horse.'];
const [FIND, NAILED_ON] = ['horseshoe', 'raudi shod'];

function shoeWithNails() {
  const figure = new Figure().add(horseshoe(), IRON);
  for (const { x, z } of NAIL_HOLES.slice(0, NAILS_LEFT)) figure.add(new THREE.CylinderGeometry(0.0028, 0.0012, 0.046, 6).translate(x, 0.026, z), NAIL);
  return figure;
}

// The shoe that Raudi lost. It lies there from the first evening until somebody stops for it, and stays with them until Hilja has nailed it on again.
export class LostShoe {
  constructor(scene, village) {
    Object.assign(this, { game: village.game, surprises: village.surprises, album: village.album, passenger: village.passenger });
    if (this.whereabouts !== 'lost') return;
    const material = villageMaterial({ vertexColors: true, roughness: 0.45 }, { wrap: 0.2, ambient: 1.35 });
    this.shoe = new SnowbankFind(scene, village, {
      ...LIES_AT, shape: shoeWithNails().build(material), stand: STAND, onNoticed: () => this.remark(), onPickedUp: () => this.pickUp(), onLanded: () => village.sound.nailGoesIn(),
    });
  }

  // 'lost', 'found' or 'shod'. The album remembers from one evening to the next, and learns of a find as soon as its picture is taken.
  get whereabouts() {
    const { album, surprises } = this;
    const has = (find) => album.found.has(find) || surprises.found.has(find);
    if (has(NAILED_ON)) return 'shod';
    return has(FIND) ? 'found' : 'lost';
  }

  save() {
    return {};
  }

  restore() {}

  reset() {}

  placeOf(find) {
    return (find === FIND && this.shoe?.place) || null;
  }

  get spectacle() {
    return this.shoe?.isWorthPointing ? [this.shoe.spectacle] : [];
  }

  update(dt, headlights) {
    this.shoe?.update(dt, headlights);
    if (this.shoe?.isGone) this.shoe = null;
  }

  remark() {
    if (this.hasRemarked) return;
    this.hasRemarked = true;
    this.game.say(...TWINKLES, 3.5);
  }

  pickUp() {
    this.surprises.found.add(FIND);
    this.passenger.perform('joy');
    this.game.say(...FOUND, 4.5);
  }
}
