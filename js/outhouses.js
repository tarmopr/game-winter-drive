import * as THREE from 'three';
import { GlowSpots } from './glowSpots.js';
import { groundHeight } from './layout.js';
import { OuthouseVisit } from './outhouseVisit.js';
import { HEART, HEART_UP } from './yards.js';
import { FROM, OCCUPIED, POP_IN, ROLL_CALL, STILL_HATCHING, STILL_OCCUPIED, WINKS_BACK } from './yardWords.js';

const WITH_ROOM = 'poldu';
const GLOWS = 0.62;
const BEFORE_DOOR = 0.026;
const SOMEBODY = { pitch: 124, goesOn: STILL_OCCUPIED };
const SITS_AT = { mae: { pitch: 420, goesOn: STILL_HATCHING, clucks: [0.2] } };

const heart = () => new THREE.ShapeGeometry(new THREE.Shape(HEART.map(([x, y]) => new THREE.Vector2(x, y))));
const heartOn = ({ x, z, yaw, door }) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, groundHeight(x, z), z).multiply(new THREE.Matrix4().makeTranslation(0, HEART_UP, door.out + BEFORE_DOOR));

// Every heart in the village has a light behind it, except one. Which of the three at Põllu that is changes with the evening.
export class Outhouses {
  constructor(scene, village, spots, yards) {
    Object.assign(this, { village, yards, spots });
    this.doors = spots.flatMap(({ things }) => things);
    this.hearts = new GlowSpots(scene, heart(), this.doors.map((door) => ({ matrix: heartOn(door), x: door.x, z: door.z })), GLOWS);
    this.row = spots.find(({ house: { id } }) => id === WITH_ROOM);
    this.visit = new OuthouseVisit(scene, village, this.row.things, (door) => this.indexOf(door), this.hearts);
  }

  indexOf(door) {
    return this.doors.indexOf(door);
  }

  reset() {
    for (const spot of this.spots) spot.hasWinked = false;
    this.leaveFree(Math.floor(Math.random() * this.row.things.length));
  }

  leaveFree(free) {
    this.free = free;
  }

  get freeDoor() {
    return this.row.things[this.free];
  }

  isTaken(door) {
    return !door.piece.isBroken && (door !== this.freeDoor || this.visit.isSitting);
  }

  hearHorn(spot) {
    const { house, honks } = spot;
    spot.things.forEach((door) => this.isTaken(door) && this.hearts.blink(this.indexOf(door), 1));
    if (spot === this.row) return this.callTheRoll(honks);
    const { pitch, goesOn, clucks = [] } = SITS_AT[house.id] ?? SOMEBODY;
    const lines = [OCCUPIED[house.id], ...goesOn];
    if (honks > lines.length) return false;
    for (const delay of clucks) this.village.sound.cluck(delay);
    this.yards.tell({ name: FROM.outhouse[0], pitch }, lines[honks - 1]);
    return true;
  }

  callTheRoll(honks) {
    if (honks > 2) return false;
    this.village.sound.mumble(3, SOMEBODY.pitch);
    this.yards.narrate(ROLL_CALL(this.row.things.filter(({ piece }) => !piece.isBroken).map((door) => !this.isTaken(door))));
    return true;
  }

  seeLamps(spot) {
    for (const door of spot.things) if (this.isTaken(door)) this.hearts.blink(this.indexOf(door));
    if (spot.hasWinked || this.village.game.isTalking) return;
    spot.hasWinked = true;
    this.yards.narrate(WINKS_BACK);
  }

  deedAt(spot) {
    return spot === this.row && spot.things.every(({ piece }) => !piece.isBroken) ? { says: POP_IN, does: () => this.visit.begin(this.free) } : null;
  }

  get attraction() {
    return null;
  }

  update(dt) {
    for (let i = 0; i < this.doors.length; i++) this.hearts.set(i, this.isTaken(this.doors[i]) ? 1 : 0);
    for (const { thing, angle } of this.visit.doors) if (angle) this.hearts.snuff(this.indexOf(thing));
    this.hearts.update(dt, this.village.physics);
    this.visit.update(dt);
  }
}
