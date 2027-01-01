import * as THREE from 'three';
import { addBreakable } from './colliders.js';
import { CAR_PARK } from './carParkWords.js';
import { CarParkSigns } from './carParkSigns.js';
import { Doorway } from './doorway.js';
import { groundHeight, houses } from './layout.js';
import { villageMaterial } from './lighting.js';
import { ParkingStraw } from './parkingStraw.js';
import { StrawCrowd } from './strawCrowd.js';
import { STRAW_MEN } from './strawMan.js';
import { STRENGTHS } from './strengths.js';
import { Toppling } from './toppling.js';
import { makeRandom, wrapAngle } from './util.js';

const house = houses.find(({ id }) => id === 'lounatalu');
// Two rows with the apple trees between them, as seen from the house: how far along it, and how far out. They face each other.
const ROWS = [{ out: 8.5, turned: 0 }, { out: 13.5, turned: Math.PI }];
const IN_A_ROW = 7;
// Close enough for one who falls to take the next one with him.
const FIRST = { across: 0.4, apart: 1.85 };
const MIDDLE = { across: 6, out: 11 };
const ROOM = 11;
const PLACES = ROWS.length * IN_A_ROW;
// The one nearest to where a car may stand. It has always been free.
const FREE = PLACES - 1;
const SLOPPY = { turn: 0.16, lean: 0.05, aside: 0.05 };
// Straw takes other straw with it, and no fences.
const MAN = { length: 1.55, thick: 0.22, solid: 0.22, snowyAt: [0.9, 1.2, 1.5], crushesBelow: 200 };
const SIGN = { thick: 0.03, solid: 0.06, snowyAt: [0.6], crushesBelow: 0 };

const COMES_AND_GOES_BEYOND = 95;
const MINDS_WITHIN = 45;
const FACE = 1.35;
const LIES_LOW = 0.2;
const STANDS_UP_AFTER = 7;
const ROOM_TO_STAND_UP = 6.5;
const IS_TURNED = 1;
const NOTICED_WITHIN = 24;
const SEVERAL = 5;
const STILL_BELOW = 0.5;
const STANDS_FOR = 1.0;
// As seen from the house. The drive goes past its end, where the corner hides the rows.
const IN_THE_DRIVE = { across: -7.5, within: 17 };
const IN_THE_YARD = { across: 15, from: 5.5, to: 15.3 };
const SHOWN = { size: 3 };
// A honk there makes one look at the door for a moment, and that is long enough.
const LOOKS_AT_DOOR = { lasts: 2.2, up: 1.5, size: 1.4 };
const LINE_STAYS = 5;
const PICTURED = {
  fourteen: { from: { across: -5.4, out: 10.9, up: 2.7 }, at: { across: 3.2, out: 10.9, up: 0.75 }, height: 5.9, flash: 16 },
  skittles: { from: { across: -1.9, out: 11.9, up: 1.7 }, at: { across: 5.0, out: 13.4, up: 0.6 }, height: 3.6, flash: 11 },
};

const doorway = new Doorway(house);
export const CAR_PARK_AT = doorway.toWorld(MIDDLE.across, MIDDLE.out);

// Numbers go up towards the free one: first along the fence, then back along the house.
function placeOf(index) {
  const row = index < IN_A_ROW ? 1 : 0;
  const along = index % IN_A_ROW;
  return { across: FIRST.across + FIRST.apart * (row ? along : IN_A_ROW - 1 - along), ...ROWS[row] };
}

// Brought down by a car like a skittle. lay: moves the picture of it, and puts it back with null.
class Skittle extends Toppling {
  constructor({ foot, length, thick, snowyAt, crushesBelow }, lay) {
    super({ foot, length, widthAt: () => thick });
    Object.assign(this, { lay, crushesBelow });
    this.shadowReach = 0;
    this.snowyAt = snowyAt.map((up) => foot.clone().setY(foot.y + up));
  }

  // Straight onto the next one, whatever stands there.
  comeDown({ vx, vz, heading = Math.atan2(vx, vz) }, village) {
    return super.comeDown({ vx, vz, heading }, village);
  }

  letGo() {}

  // A car goes over straw without noticing.
  addLying() {}

  follow() {
    this.lay(this.topple.matrix);
  }

  putBack() {
    this.lay(null);
  }
}

// Whoever wants to be rid of Tahma-Toomas passes him on, and Rein does not. He has never had better customers.
export class CarPark {
  constructor(scene, village) {
    const { physics, game, surprises, passenger, breakables, mode, album } = village;
    Object.assign(this, { village, car: physics, game, surprises, passenger, breakables, mode, album });
    const random = makeRandom(14);
    const material = villageMaterial({ vertexColors: true, roughness: 0.96 }, { wrap: 0.5, ambient: 2.1 });
    const origin = new THREE.Vector3(CAR_PARK_AT.x, house.groundY, CAR_PARK_AT.z);
    this.men = Array.from({ length: PLACES }, (_, index) => this.manAt(index, random));
    this.crowd = new StrawCrowd(material, this.men.map(({ standing }) => standing), origin, ROOM);
    this.signs = new CarParkSigns(this.men, doorway, origin, FREE);
    this.root = new THREE.Group();
    this.root.position.copy(origin);
    this.root.add(this.crowd.root, this.signs.root);
    scene.add(this.root);
    for (const man of this.men) man.piece = this.skittle('strawMan', { ...MAN, foot: man.foot }, (topple) => this.crowd.lay(man.index, topple));
    this.signPieces = this.signs.signs.map(({ foot, length }, index) => this.skittle('parkingSign', { ...SIGN, foot, length }, (topple) => this.signs.lay(index, topple)));
    this.pieces = [...this.men.map(({ piece }) => piece), ...this.signPieces];
    this.parking = new ParkingStraw(village, doorway);
    this.rows = [this.men.slice(0, IN_A_ROW), this.men.slice(IN_A_ROW)];
    this.isDown = (man) => man.piece.isBroken || (man === this.free && !this.isFull);
    this.door = Object.assign(this.parking.above({ across: house.entrance.across, out: house.entrance.from, up: LOOKS_AT_DOOR.up }), { size: LOOKS_AT_DOOR.size });
    this.fallenTo = new THREE.Vector3();
    this.frustum = new THREE.Frustum();
    this.inView = new THREE.Matrix4();
    this.isThere = this.root.visible = false;
    this.reset();
  }

  skittle(kind, { solid, ...body }, lay) {
    const { x, z } = body.foot;
    return addBreakable({ kind, house, solids: [{ x, z, r: solid, kind: 'pole' }], body: new Skittle(body, lay) });
  }

  manAt(index, random) {
    const { across, out, turned } = placeOf(index);
    const { x, z } = doorway.toWorld(across + random.range(-SLOPPY.aside, SLOPPY.aside), out + random.range(-SLOPPY.aside, SLOPPY.aside));
    const foot = new THREE.Vector3(x, groundHeight(x, z), z);
    const heading = Math.atan2(house.front.x, house.front.z) + turned + random.range(-SLOPPY.turn, SLOPPY.turn);
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, heading, random.range(-SLOPPY.lean, SLOPPY.lean), 'YXZ'));
    return { index, x, z, foot, heading, face: foot.clone().setY(foot.y + FACE), standing: new THREE.Matrix4().compose(foot, turn, new THREE.Vector3().setScalar(random.range(0.94, 1.06))), looks: STRAW_MEN[(index * 2 + (index > 6 ? 1 : 0)) % STRAW_MEN.length] };
  }

  get free() {
    return this.men[FREE];
  }

  // Whoever has a season ticket is there the next evening as well.
  reset() {
    Object.assign(this, { still: 0, isFull: this.album.found.has('fourteen'), view: null, looksAtDoorFor: 0 });
    this.said = new Set();
    this.open(this.isWanted);
  }

  save() {
    return { fourteenth: this.isFull ? STRAW_MEN.indexOf(this.free.looks) : null };
  }

  restore({ fourteenth }) {
    if (fourteenth !== null) this.fill(STRAW_MEN[fourteenth] ?? this.free.looks);
  }

  // Nobody knows about them before the first Tahma-Toomas has been passed on.
  get isWanted() {
    return this.mode.brings('toomas') && this.album.found.has('tahma-toomas');
  }

  open(isThere) {
    this.tidyUp();
    this.isThere = this.root.visible = isThere;
    for (const piece of this.signPieces) this.place(piece, isThere);
    for (const man of this.men) {
      Object.assign(man, { hasBeenSeen: false, hasTurned: false, hasRisen: false, isLying: false, unseenFor: 0 });
      this.turnHead(man, 0);
      const isHere = isThere && (man !== this.free || this.isFull);
      this.place(man.piece, isHere);
      this.crowd.put(man.index, isHere ? man.looks : null);
    }
    this.signs.pancakes.visible = this.isFull;
    this.signs.tell(this.isFull ? 0 : 1);
  }

  tidyUp() {
    for (const piece of this.pieces) if (piece.isBroken) this.breakables.mend(piece);
  }

  // What is not there can neither be hit nor crushed.
  place(piece, isHere) {
    piece.strength = isHere ? STRENGTHS[piece.kind] : Infinity;
    for (const solid of piece.solids) {
      this.car.grid.remove(solid);
      if (isHere) this.car.grid.add(solid);
    }
  }

  fill(looks) {
    this.isFull = true;
    this.free.looks = looks;
    this.signs.pancakes.visible = true;
    this.signs.tell(0);
    if (!this.isThere) return;
    this.place(this.free.piece, true);
    this.crowd.put(FREE, looks);
  }

  turnHead(man, head) {
    man.head = head;
    this.crowd.turnHead(man.index, head);
  }

  awayFrom({ x, z }) {
    return Math.hypot(this.car.x - x, this.car.z - z);
  }

  update(dt) {
    if (this.game.state === 'title') return;
    const away = this.awayFrom(CAR_PARK_AT);
    if (away > COMES_AND_GOES_BEYOND) this.beUnseen();
    if (!this.isThere) return;
    const { stroll, stories: { toomas } } = this.village;
    const mayBringOne = toomas.hasHeardWhy && toomas.isInCar && !this.isFull;
    if (mayBringOne) this.remark(this.isInWay ? 'inTheWay' : 'rumour');
    this.still = Math.hypot(this.car.vx, this.car.vz) < STILL_BELOW ? this.still + dt : 0;
    this.looksAtDoorFor = Math.max(0, this.looksAtDoorFor - dt);
    if (away > MINDS_WITHIN || stroll.act === this.parking) return;
    // Also for whoever was called away before they looked.
    if (this.isFull) this.surprises.found.add('fourteen');
    const inSight = this.keepEyeOnThem(dt);
    if (away < NOTICED_WITHIN && inSight >= SEVERAL && !mayBringOne) this.remark(this.isFull ? 'full' : 'almostFull');
    for (const row of this.rows) if (row.every(this.isDown)) this.surprises.found.add('skittles');
    this.showTheWay();
  }

  beUnseen() {
    if (this.isThere !== this.isWanted) this.open(this.isWanted);
    else this.tidyUp();
  }

  // From the drive one sees the offer, and not what it is about.
  showTheWay() {
    if (!this.isInDrive || !this.deed) this.view = null;
    else if (!this.view) {
      const { eye, aim } = this.parking.viewOf('parks');
      this.view = Object.assign(aim, { size: SHOWN.size, viewpoint: eye });
    }
  }

  get attraction() {
    return this.looksAtDoorFor ? this.door : this.view;
  }

  // Nothing moves as long as somebody looks. Returns how many of them are in sight.
  keepEyeOnThem(dt) {
    const { camera } = this.village;
    this.frustum.setFromProjectionMatrix(this.inView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let inSight = 0;
    for (const man of this.men) {
      if (man === this.free && !this.isFull) continue;
      const isSeen = this.isInSight(man);
      const hasJustFallen = man.piece.isBroken && !man.isLying;
      man.isLying = man.piece.isBroken;
      man.unseenFor = isSeen || hasJustFallen ? 0 : man.unseenFor + dt;
      if (isSeen) inSight++;
      if (isSeen) this.isLookedAt(man);
      else if (man.piece.isBroken) this.standUp(man);
      else if (man.hasBeenSeen) this.lookAtCar(man);
    }
    return inSight;
  }

  isInSight({ face, foot, piece }) {
    const { frustum, fallenTo } = this;
    if (frustum.containsPoint(face) || frustum.containsPoint(foot)) return true;
    if (!piece.isBroken) return false;
    const { heading } = piece.body;
    return frustum.containsPoint(fallenTo.set(foot.x + Math.sin(heading) * FACE, foot.y + LIES_LOW, foot.z + Math.cos(heading) * FACE));
  }

  isLookedAt(man) {
    if (this.awayFrom(man) > NOTICED_WITHIN) return;
    if (man.hasTurned) this.remark('otherWay');
    if (man.hasRisen) this.remark('upAgain');
    man.hasBeenSeen = true;
  }

  lookAtCar(man) {
    const head = wrapAngle(Math.atan2(this.car.x - man.x, this.car.z - man.z) - man.heading);
    if (Math.abs(wrapAngle(head - man.head)) < 0.05) return;
    man.hasTurned ||= Math.abs(head) > IS_TURNED;
    this.turnHead(man, head);
  }

  standUp(man) {
    const { piece } = man;
    const sign = this.signPieces[man.index];
    if (man.unseenFor < STANDS_UP_AFTER || !piece.body.isResting || this.awayFrom(man) < ROOM_TO_STAND_UP) return;
    this.breakables.mend(piece);
    if (sign.isBroken && sign.body.isResting) this.breakables.mend(sign);
    man.hasRisen = true;
  }

  // Each once an evening, and never into somebody's words.
  remark(name) {
    if (this.said.has(name) || this.game.isTalking || !this.village.isAtTheWheel) return;
    this.said.add(name);
    this.game.say(...CAR_PARK[name], LINE_STAYS);
  }

  get isInDrive() {
    const { across, out } = doorway.toHouse(this.car);
    return across < IN_THE_DRIVE.across && Math.hypot(across, out) < IN_THE_DRIVE.within;
  }

  get isInYard() {
    const { across, out } = doorway.toHouse(this.car);
    return across >= IN_THE_DRIVE.across && across < IN_THE_YARD.across && out > IN_THE_YARD.from && out < IN_THE_YARD.to;
  }

  get isInWay() {
    return this.still > STANDS_FOR && this.isInYard && !this.parking.hasRoom;
  }

  hearHorn() {
    if (!this.isThere || !this.isInYard || this.said.has('honk') || !this.village.stories.yards.mayAnswer) return false;
    this.said.add('honk');
    this.looksAtDoorFor = LOOKS_AT_DOOR.lasts;
    this.surprises.blinkPorch(house);
    this.speakAsRein(CAR_PARK.honk);
    return true;
  }

  speakAsRein([estonian, english]) {
    this.game.say(`${house.person}: „${estonian}“`, `“${english}”`, LINE_STAYS);
  }

  get deed() {
    const { stories, isCarFull } = this.village;
    const { toomas } = stories;
    if (!this.isThere || this.isFull || !toomas.isInCar || !toomas.hasReadNote || isCarFull || this.still < STANDS_FOR) return null;
    const isNear = this.isInDrive || (this.isInYard && this.parking.hasRoom);
    if (!isNear || this.game.expects(house.id) || !stories.yards.mayAnswer) return null;
    return { says: CAR_PARK.deed, does: () => this.takeIn(toomas) };
  }

  takeIn(toomas) {
    const { free } = this;
    this.tidyUp();
    for (const man of this.men) this.turnHead(man, 0);
    toomas.comeOut();
    this.parking.to({
      place: free, load: toomas.root,
      tells: {
        isPlaced: () => {
          this.surprises.blinkPorch(house);
          this.speakAsRein(CAR_PARK.place);
        },
        isPaidFor: () => {
          this.signs.pancakes.visible = true;
        },
        isLeft: () => this.speakAsRein(CAR_PARK.season),
        isParked: () => {
          toomas.handOver();
          this.fill(toomas.figure.looks);
        },
        isStaredAt: () => {
          this.said.add('full');
          this.stareAt(this.parking.stands);
          this.game.say(...CAR_PARK.turned, LINE_STAYS);
          this.surprises.found.add('fourteen');
        },
        isBack: () => this.passenger.perform('startle'),
        changesMind: () => toomas.changeMind(),
      },
    });
  }

  stareAt({ x, z }) {
    for (const man of this.men) this.turnHead(man, wrapAngle(Math.atan2(x - man.x, z - man.z) - man.heading));
  }

  placeOf(find) {
    const pictured = PICTURED[find];
    if (!pictured) return null;
    const { from, at, height, flash } = pictured;
    const [subject, viewpoint] = [at, from].map(({ across, out, up }) => {
      const { x, z } = doorway.toWorld(across, out);
      return new THREE.Vector3(x, groundHeight(x, z) + up, z);
    });
    return Object.assign(subject, { viewpoint, height, flash });
  }
}
