import { UNSEEN } from './lighting.js';
import { groundHeight } from './layout.js';
import { PIECES, PLACES, SPOTS } from './sightlinesRecord.js';

const EYE_WITHIN = 4.5;
const EYE_BELOW = 4.8;
// Places lie close together along the roads, like tiles. A traveller stands on one and may reach over the ones next to it.
const STANDS_WITHIN = 2;

const bitsOf = (packed) => Uint8Array.from(atob(packed), (letter) => letter.charCodeAt(0));

// Whatever glows is always drawn: a lamp between two trees is easily missed when the record is written, and easily seen when it is not there.
export const mayBeLeftOut = ({ name, layers }) => Boolean(name) && !layers.isEnabled(1);

function squaredDistance(place, x, z) {
  const dx = place.x - x;
  const dz = place.z - z;
  return dx * dx + dz * dz;
}

function nearest(places, x, z, within) {
  let best = -1;
  let shortest = within * within;
  for (let i = 0; i < places.length; i++) {
    const distance = squaredDistance(places[i], x, z);
    if (distance >= shortest) continue;
    best = i;
    shortest = distance;
  }
  return best;
}

// Leaves out what houses and forest hide from the road. `npm run sightlines` in tests/ writes down what that is.
// Whatever is not in the record is always drawn, and so is everything when the eye is off the road or high above it.
export class Sightlines {
  constructor(scene) {
    const pieces = new Map();
    for (const { children } of scene.children) {
      for (const piece of children) if (mayBeLeftOut(piece)) pieces.set(piece.name, [...(pieces.get(piece.name) ?? []), piece]);
    }
    this.pieces = PIECES.map((name) => pieces.get(name) ?? []);
    this.places = PLACES.map(([x, z]) => ({ x, z }));
    let hidden = new Uint8Array(Math.ceil((PIECES.length + PLACES.length) / 8));
    this.spots = SPOTS.map(([x, z, changes]) => {
      const changed = bitsOf(changes);
      hidden = hidden.map((bits, i) => bits ^ changed[i]);
      return { x, z, hidden };
    });
    this.spot = null;
    this.travellers = [];
  }

  // Whoever moves about, or stands somewhere else every evening, and how far it reaches from its middle.
  follow(root, reach) {
    this.travellers.push({ root, reach });
  }

  look({ x, y, z }) {
    const spot = y - groundHeight(x, z) < EYE_BELOW ? this.spots[nearest(this.spots, x, z, EYE_WITHIN)] : null;
    if (spot === this.spot) return;
    this.spot = spot;
    this.pieces.forEach((meshes, i) => {
      const layer = this.isHidden(i) ? UNSEEN : 0;
      for (const piece of meshes) piece.layers.set(layer);
    });
  }

  isHidden(i) {
    return Boolean(this.spot && this.spot.hidden[i >> 3] & (1 << (i & 7)));
  }

  // Travellers behind something are away only while the picture is drawn. They do not know it.
  draw(picture) {
    const away = this.spot ? this.travellers.filter(({ root, reach }) => root.visible && this.isAreaHidden(root.position, reach)) : [];
    for (const { root } of away) root.visible = false;
    try {
      picture();
    } finally {
      for (const { root } of away) root.visible = true;
    }
  }

  isAreaHidden({ x, z }, reach) {
    const { places } = this;
    if (nearest(places, x, z, STANDS_WITHIN) < 0) return false;
    const touches = (reach + STANDS_WITHIN) ** 2;
    for (let i = 0; i < places.length; i++) if (squaredDistance(places[i], x, z) <= touches && !this.isHidden(PIECES.length + i)) return false;
    return true;
  }
}
