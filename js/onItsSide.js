import * as THREE from 'three';
import { distanceToObstacle } from './colliders.js';
import { groundHeight } from './layout.js';
import { wrapAngle } from './util.js';

const FIND = 'on its side';
const LINE_STAYS = 3.6;
// In seconds on the ground. It starts to heave a little later.
const COUNTS_AFTER = 0.7;
// Nobody has to look at it through a spruce, and the picture does not go through the car to get there.
const SLIDES_SLOWER_THAN = 4;
const SEEN_FROM = { away: 5.4, up: 1.9, aims: 0.7, size: 1.5, needsRoom: 2.2, directions: 16, staysNear: 0.45, looksAt: [0.35, 0.65, 1] };
const COMMENTS = [
  ['Muri, kallutame! Üks, kaks … kolm!', 'Lean, Muri! One, two … three!'],
  ['Külili. Muri istub nüüd akna peal ja leiab, et nii ongi parem.', 'On its side. Muri is sitting on the window now, and prefers it.'],
  ['Parkimiskoht leitud. Valetpidi.', 'Found a place to park. Wrong way up.'],
];

// For whoever finds out how wide a car stands on its wheels. It gets up again by itself.
export class OnItsSide {
  constructor({ physics, game, surprises, passenger, chase, camera }) {
    Object.assign(this, { physics, game, surprises, passenger, chase, camera });
    this.reset();
  }

  reset() {
    Object.assign(this, { falls: 0, wasDown: false, hasCounted: false, seenFrom: null });
  }

  save() {
    return { falls: this.falls };
  }

  restore({ falls }) {
    this.falls = falls;
  }

  update() {
    const { tipping: { isDown, hasLanded, liesFor }, vx, vz } = this.physics;
    if (!isDown) {
      Object.assign(this, { wasDown: false, hasCounted: false, seenFrom: null });
      return;
    }
    if (hasLanded && !this.wasDown) this.land();
    if (!this.seenFrom && Math.hypot(vx, vz) < SLIDES_SLOWER_THAN) this.seenFrom = this.openSide();
    if (liesFor > COUNTS_AFTER && !this.hasCounted) this.comment();
  }

  land() {
    this.wasDown = true;
    this.surprises.found.add(FIND);
    this.passenger.bark();
  }

  comment() {
    this.hasCounted = true;
    if (!this.game.isTalking) this.game.say(...COMMENTS[this.falls % COMMENTS.length], LINE_STAYS);
    this.falls++;
  }

  // The direction with the least in between, and not too far round from where the camera is already.
  openSide() {
    const { physics: { x, z, grid }, camera: { position } } = this;
    const { away, needsRoom, directions, staysNear, looksAt } = SEEN_FROM;
    const now = Math.atan2(position.x - x, position.z - z);
    const ways = Array.from({ length: directions }, (_, i) => {
      const turn = (i / directions) * Math.PI * 2;
      const ahead = { x: Math.sin(turn) * away, z: Math.cos(turn) * away };
      const room = Math.min(...looksAt.map((share) => this.roomAt(grid, x + ahead.x * share, z + ahead.z * share)));
      return { ahead, worth: Math.min(room, needsRoom) - staysNear * Math.abs(wrapAngle(turn - now)) };
    });
    return ways.reduce((best, way) => (way.worth > best.worth ? way : best)).ahead;
  }

  roomAt(grid, x, z) {
    return grid.near(x, z).reduce((least, o) => Math.min(least, distanceToObstacle(o, x, z)), Infinity);
  }

  // Whoever sits at the wheel sees it all from in there.
  get attraction() {
    if (!this.seenFrom || this.chase.isInside) return null;
    const { x, z } = this.physics;
    const [eyeX, eyeZ] = [x + this.seenFrom.x, z + this.seenFrom.z];
    return Object.assign(new THREE.Vector3(x, groundHeight(x, z) + SEEN_FROM.aims, z), { size: SEEN_FROM.size, viewpoint: new THREE.Vector3(eyeX, groundHeight(eyeX, eyeZ) + SEEN_FROM.up, eyeZ) });
  }
}
