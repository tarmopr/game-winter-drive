import * as THREE from 'three';
import { LOADS } from './bedLoads.js';
import { KOLHOOSNIK } from './carKolhoosnik.js';
import { isClearView } from './colliders.js';
import { houses } from './layout.js';
import { BED } from './lorryShape.js';
import { hide, show } from './shattering.js';
import { Talk } from './talk.js';
import { yardThings } from './yards.js';

const MILK_STAND = 'milkStand';
const LORRY = KOLHOOSNIK.id;
const REACHES = { source: 12, house: 11 };
const STOOD_FOR = 0.7;
const STANDS_BELOW = 0.5;
const LINE_STAYS = 6;
const GONE_BACK = ['Koorem on jälle seal, kust ta tuli. Ootama on ta harjunud.', 'The load is back where it came from. It is used to waiting.'];
// How hard the bed has to come down to be heard, in metres a second, and how long it then is quiet.
const HEARD_FROM = 0.16;
const RATTLES = { every: 0.16, loudest: 0.8 };
const SHOWN_FOR = 4.5;
const UNLOADS_AFTER = 2.2;
// From behind and beside, seen from the lorry.
const SEEN_FROM = [[4.6, 2.7, -5.4], [-4.6, 2.7, -5.4], [5.4, 3.9, -3.2], [-5.4, 3.9, -3.2], [2.2, 3.4, -6.4], [-2.2, 3.4, -6.4], [0, 3.6, -5.0]].map((at) => new THREE.Vector3(...at));
// Eaves reach out further than the wall that one bumps into.
const NEEDS = { room: 2.0, inTheWay: 1.0 };
const LOOKS_AT = new THREE.Vector3(0, 1.35, -1.5);
const SEEN_SIZE = 2.4;
const PLACE = new THREE.Matrix4();
const [PUFF, FLIES] = [new THREE.Vector3(), new THREE.Vector3()];
const SNOW_FLIES = { puffs: 4 };

const houseOf = (id) => houses.find((house) => house.id === id);
const inFrontOf = ({ x, z, front, depth }) => ({ x: x + front.x * (depth / 2 + 3), z: z + front.z * (depth / 2 + 3) });
const thingOf = ({ kind, house }) => yardThings.find((thing) => thing.kind === kind && thing.house.id === house);

// One shape made of many: an instanced mesh would need a shader of its own, and that would be made while the player watches.
function copiesOf(geometry, things) {
  const copies = things.map(([x, y, z, heading]) => geometry.clone().applyMatrix4(PLACE.makeRotationY(heading).setPosition(x, y, z)));
  const whole = new THREE.BufferGeometry();
  for (const [name, { array, itemSize, normalized }] of Object.entries(geometry.attributes)) {
    const all = new array.constructor(array.length * copies.length);
    copies.forEach((copy, i) => all.set(copy.attributes[name].array, i * array.length));
    whole.setAttribute(name, new THREE.BufferAttribute(all, itemSize, normalized));
  }
  const { count } = geometry.attributes.position;
  return whole.setIndex(copies.flatMap((_, i) => Array.from(geometry.index.array, (corner) => corner + i * count)));
}

// What lies on the bed of the lorry, where it came from and who waits for it. There is room for one load at a time.
export class Flatbed {
  constructor(village) {
    const { car, physics, game, sound, surprises, album, purse } = village;
    Object.assign(this, { village, car, player: physics, game, sound, surprises, album, purse });
    this.talk = new Talk(village);
    this.loads = Object.entries(LOADS).map(([id, load]) => ({ id, ...load, source: thingOf(load.from), home: houseOf(load.to), laden: KOLHOOSNIK.dynamics.carrying(load) }));
    this.clock = 0;
    this.root = new THREE.Group();
    this.root.position.y = BED.floor;
    car.body.add(this.root);
    this.reset();
    car.whenChanged(() => { this.root.visible = this.isInLorry; });
  }

  reset() {
    this.talk.stop();
    this.putDown();
    Object.assign(this, { delivered: new Set(), stoodFor: 0, shownUntil: 0, quietUntil: 0, honks: 0 });
    this.showCans();
  }

  save() {
    return { aboard: this.unloadsAt === null ? this.aboard?.id ?? null : null, landings: this.landings, delivered: [...this.delivered] };
  }

  restore({ aboard, landings, delivered }) {
    this.delivered = new Set(delivered);
    const load = this.loads.find(({ id }) => id === aboard);
    if (load && this.isInLorry) Object.assign(this, { aboard: load, landings });
    this.showLoad();
    this.showCans();
  }

  get isInLorry() {
    return this.car.car.id === LORRY;
  }

  // Shapes are only made for whoever has something to carry.
  meshOf(load) {
    if (load.mesh) return load.mesh;
    const { geometry } = load.shape().build(this.car.materials.figure);
    load.mesh = new THREE.Mesh(copiesOf(geometry, load.things), this.car.materials.figure);
    this.root.add(load.mesh);
    return load.mesh;
  }

  showLoad() {
    const { aboard } = this;
    if (aboard) this.meshOf(aboard);
    for (const load of this.loads) if (load.mesh) load.mesh.visible = load === aboard;
  }

  // The cans on the stand are the same ones that stand on the lorry.
  showCans() {
    const { source: { piece, cans }, id } = this.loads.find(({ from }) => from.kind === MILK_STAND);
    const isAway = this.aboard?.id === id || this.delivered.has(id);
    if (isAway === Boolean(this.areCansAway)) return;
    this.areCansAway = isAway;
    if (!piece.isBroken) (isAway ? hide : show)(cans);
    piece.body.bits = isAway ? piece.body.bits.filter((bit) => !cans.includes(bit)) : [...piece.body.bits, ...cans];
  }

  putDown() {
    Object.assign(this, { aboard: null, landings: 0, unloadsAt: null });
    this.showLoad();
    if (this.loads.some(({ laden }) => laden === this.player.dynamics)) this.player.dynamics = this.car.car.dynamics;
  }

  get mayAct() {
    const { game, village: { choice, isAtTheWheel } } = this;
    return ['driving', 'finished'].includes(game.state) && !game.isWrappingUp && !choice.isOpen && isAtTheWheel && !game.race;
  }

  get waiting() {
    return this.loads.find(({ id, source, source: { piece } }) => !this.delivered.has(id) && !piece?.isBroken && this.isWithin(REACHES.source, source));
  }

  isWithin(reach, { x, z }) {
    return Math.hypot(this.player.x - x, this.player.z - z) < reach;
  }

  // In the yard, or on the side where the door is.
  isAtHouse(house) {
    return this.isWithin(REACHES.house, house.yard) || this.isWithin(REACHES.house, inFrontOf(house));
  }

  get isShaken() {
    return this.landings >= this.aboard.shakenAfter;
  }

  get deed() {
    if (!this.isInLorry || this.stoodFor < STOOD_FOR || !this.mayAct) return null;
    const { aboard, waiting } = this;
    if (this.unloadsAt !== null) return null;
    if (aboard) return this.isAtHouse(aboard.home) ? { says: aboard.gives, does: () => this.unload() } : null;
    return waiting ? { says: waiting.takes, does: () => this.take(waiting) } : null;
  }

  take(load) {
    Object.assign(this, { aboard: load, landings: 0 });
    this.showFor(SHOWN_FOR, load.source);
    this.showLoad();
    this.showCans();
    load.sounds(this.sound);
    const { from: { house }, loaded, loadedAgain, nobodyThere } = load;
    if (nobodyThere && this.village.stories.yards.isOut(houseOf(house))) this.game.say(...nobodyThere, LINE_STAYS);
    else this.tell(load.owner, this.album.found.has(load.find) ? loadedAgain : loaded);
  }

  unload() {
    const { aboard: load, isShaken } = this;
    const { find, keeper, calm, shaken, firstTime, pays } = load;
    const isFirst = !this.album.found.has(find);
    load.sounds(this.sound);
    this.unloadsAt = this.clock + UNLOADS_AFTER;
    this.showFor(UNLOADS_AFTER, load.home);
    this.delivered.add(load.id);
    this.surprises.found.add(find);
    this.purse.earn(...pays);
    this.tell(keeper, [...(isShaken ? shaken : calm), ...(isFirst ? firstTime : [])]);
  }

  // behind: what is to be seen behind the lorry, from its front.
  showFor(seconds, behind) {
    const { car: { root }, player } = this;
    const inFront = ({ x, z }) => (x - behind.x) * Math.sin(behind.yaw) + (z - behind.z) * Math.cos(behind.yaw);
    const places = SEEN_FROM.map((at) => root.localToWorld(at.clone())).sort((a, b) => inFront(b) - inFront(a));
    const viewpoint = places.find((from) => isClearView(player.grid, from, player, NEEDS)) ?? places.at(-1);
    this.shownUntil = this.clock + seconds;
    this.view = Object.assign(root.localToWorld(LOOKS_AT.clone()), { size: SEEN_SIZE, viewpoint });
  }

  tell(by, lines) {
    this.talk.tell(lines.map((says) => ({ by, says })));
  }

  // In the real milk lorry one need not explain oneself.
  hearHorn() {
    if (!this.isInLorry || !this.mayAct) return false;
    const load = this.loads.find(({ honked, source }) => honked && this.isWithin(REACHES.source, source));
    if (!load || this.village.stories.yards.isOut(load.source.house)) return false;
    if (this.talk.isGoing) return true;
    const { waiting, gone } = load.honked;
    const isGone = this.aboard === load || this.delivered.has(load.id);
    this.tell(load.owner, [isGone ? gone : waiting[Math.min(this.honks++, waiting.length - 1)]]);
    return true;
  }

  update(dt) {
    this.clock += dt;
    this.talk.update();
    const { player, aboard } = this;
    if (!this.isInLorry) {
      if (aboard) this.returnLoad();
      return;
    }
    if (this.unloadsAt !== null && this.clock > this.unloadsAt) this.putDown();
    else if (aboard && player.dynamics !== aboard.laden) player.dynamics = aboard.laden;
    this.stoodFor = Math.hypot(player.vx, player.vz) < STANDS_BELOW ? this.stoodFor + dt : 0;
    this.rattle(player.tail.takeThud());
    this.root.position.y = BED.floor + Math.max(0, player.tail.height) * 0.5;
  }

  // Whoever changes cars leaves it where it came from.
  returnLoad() {
    this.putDown();
    this.showCans();
    this.game.say(...GONE_BACK, LINE_STAYS);
  }

  rattle(thud) {
    if (thud < HEARD_FROM) return;
    if (this.aboard) this.landings++;
    if (this.clock < this.quietUntil) return;
    this.quietUntil = this.clock + RATTLES.every;
    this.kickUpSnow(thud);
    this.sound.bedLands(Math.min(RATTLES.loudest, thud));
    if (this.aboard?.rattles) this.aboard.sounds(this.sound);
  }

  kickUpSnow(thud) {
    const { car: { root }, player: { vx, vz } } = this;
    for (const side of [-1, 1]) for (let i = 0; i < SNOW_FLIES.puffs; i++) {
      const from = root.localToWorld(PUFF.set(side * (0.7 + 0.35 * Math.random()), 0.08, KOLHOOSNIK.dynamics.stance.axles[1] - 0.3 * Math.random()));
      FLIES.set(vx * 0.35 + (Math.random() - 0.5) * 1.2, 0.5 + 0.9 * Math.random(), vz * 0.35 + (Math.random() - 0.5) * 1.2);
      this.village.puffs.emit(from, FLIES, { size: 0.14 + 0.16 * Math.random(), growth: 0.7, life: 0.6 + 0.4 * Math.random(), alpha: Math.min(0.40, 0.9 * thud), gravity: 2.4 });
    }
  }

  get attraction() {
    return this.clock < this.shownUntil && this.aboard && this.stoodFor > 0 ? this.view : null;
  }
}
