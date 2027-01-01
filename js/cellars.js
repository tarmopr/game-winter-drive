import * as THREE from 'three';
import { ASTA } from './astasWords.js';
import { GlowSpots } from './glowSpots.js';
import { groundHeight } from './layout.js';
import { CELLARS, FROM, MARRIED } from './yardWords.js';

const FIND = 'one more jar';
const OF_THE_WIFE = 'lepa';
const PITCHES = { tasting: 108, husband: 104 };
const GLOWS = 0.34;
const GAP = 0.022;
const BEFORE_DOOR = 0.012;
const PORTRAIT = { out: 5.4, aside: 1.2, up: 1.3, at: 0.8, height: 2.6, flash: 6 };

// Light round a door that does not quite fit: under it, and along the side with the handle.
function crack({ wide, foot, high }) {
  const [side, bottom, top] = [wide / 2, foot, foot + high * 0.96];
  const outline = [[-side * 0.94, bottom], [side, bottom], [side, top], [side - GAP, top], [side - GAP, bottom + GAP * 1.4], [-side * 0.94, bottom + GAP * 1.4]];
  return new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))));
}

// Somebody is down there in each of them.
export class Cellars {
  constructor(scene, village, spots, yards) {
    Object.assign(this, { village, spots, yards });
    const doors = spots.map(({ things: [cellar] }) => cellar);
    const places = doors.map(({ x, z, yaw, door }) => ({ x, z, matrix: new THREE.Matrix4().makeRotationY(yaw).setPosition(x, groundHeight(x, z), z).multiply(new THREE.Matrix4().makeTranslation(0, 0, door.z + BEFORE_DOOR)) }));
    this.light = new GlowSpots(scene, crack(doors[0].door), places, GLOWS);
  }

  reset() {
    this.spots.forEach((_, i) => this.light.set(i, 1));
  }

  hearHorn(spot) {
    this.light.blink(this.spots.indexOf(spot), 1);
    return spot.house.id === OF_THE_WIFE ? this.callHusband(spot) : this.taste(spot);
  }

  taste({ house, honks, things }) {
    const lines = CELLARS[house.id];
    if (honks > lines.length) return false;
    this.village.sound.glass(0.3);
    this.yards.tell({ name: FROM.cellar[0], pitch: PITCHES.tasting }, lines[honks - 1]);
    if (honks === lines.length) this.yards.discover(FIND, this.yards.portraitOf(things[0], PORTRAIT));
    return true;
  }

  callHusband({ honks }) {
    if (honks > 1) return false;
    const { kennel } = this.yards.answerers;
    const wife = this.village.stories.astasLorry.isThere ? ASTA : { ...ASTA, name: FROM.cellar[0] };
    const reply = kennel.isTenantIn
      ? { by: { name: FROM.kennel[0], pitch: PITCHES.husband }, says: MARRIED.answers, does: () => kennel.answerWife() }
      : { by: wife, says: MARRIED.silence };
    this.yards.talk.tell([{ by: wife, says: MARRIED.asks }, reply]);
    return true;
  }

  get attraction() {
    return null;
  }

  update(dt) {
    this.light.update(dt, this.village.physics);
  }
}
