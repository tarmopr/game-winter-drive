import * as THREE from 'three';
import { distanceToObstacle } from './colliders.js';
import { WALKING_TREES } from './forestWords.js';
import { groundHeight, obstacles, roads } from './layout.js';
import { villageMaterial } from './lighting.js';
import { busStop } from './props.js';
import { Figure, blend, ellipsoid, mix3, step01, taperedCapsule, v3 } from './sculpt.js';
import { damp, valueNoise } from './util.js';

// Where they have got to: from deep in the forest to its edge, past the pub, and to the bus.
const STOPS_AT = [640, 478, 372];
const OUT = [6.4, 7.2, 5.6, 8];
// Behind the line that Arvo walks along.
const BUS_QUEUE = { behind: 1.5, along: [[-1.9, -3.3, -4.7], [1.7, 3.2, 4.7], [-2.6, -4.0, -5.4], [2.6, 4.0, 5.4]] };
const APART = 1.75;
const NEEDS_ROOM = 1.0;
const SIZES = [0.60, 0.50, 0.36];
const SLIM = 0.82;
const STANDS_ON = 0.36;
const SOLES_IN_SNOW = 0.045;
const TRUNK_BELOW_GROUND = 0.46;
const NEAR = 16;
const TIES_WITHIN = 10;
const STANDS_STILL = 0.6;
const DRIVES_PAST = 9;
const LINE_STAYS = 5.5;
const LOOKED_AT_FOR = 6.5;
const MOVES_ON = { beyond: 65, after: 18 };
const UNSEEN_BEYOND = 130;
const SHUFFLES = { within: 34, unseenFor: 1.6, atMost: 3, step: 0.55 };
const CAUGHT_FOR = 1.3;
const HOPS_FOR = 1.6;
const MOONBEAM = { color: new THREE.Color(8.0, 8.8, 10.5), comesIn: 1.8 };

const LEATHER = [0.150, 0.088, 0.045];
const SOLE = [0.060, 0.036, 0.020];
const WOOL = [0.40, 0.37, 0.30];
const LACE = [0.52, 0.045, 0.030];
const [mainRoad] = roads;

const isFree = ({ x, z }) => obstacles.every((o) => o.kind === 'brush' || distanceToObstacle(o, x, z) > NEEDS_ROOM);

function besideRoad(index, side, out, along) {
  const { samples } = mainRoad;
  const [from, to] = [samples[index % samples.length], samples[(index + 1) % samples.length]];
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const [tx, tz] = [(to.x - from.x) / length, (to.z - from.z) / length];
  return { x: from.x - tz * side * out + tx * along, z: from.z + tx * side * out + tz * along, facing: Math.atan2(tz * side, -tx * side) };
}

// Three free places in a row, close to where they are wanted.
function standNear(wanted) {
  for (let shift = 0; shift < 40; shift++) {
    for (const index of [wanted + shift, wanted - shift]) {
      for (const side of [1, -1]) {
        for (const out of OUT) {
          const row = [-1, 0, 1].map((place) => besideRoad(index, side, out + 0.25 * Math.abs(place), place * APART));
          if (row.every(isFree)) return row;
        }
      }
    }
  }
  return null;
}

function busQueue() {
  const { queue, tx, tz, facing } = busStop;
  const { behind } = BUS_QUEUE;
  const rows = BUS_QUEUE.along.map((places) => places.map((along) => ({ x: queue.x + tx * along - Math.sin(facing) * behind, z: queue.z + tz * along - Math.cos(facing) * behind, facing })));
  return rows.find((row) => row.every(isFree)) ?? rows[0];
}

// A pastel: one piece of leather gathered round the foot, tied on with a red lace over a woollen sock.
function shoes(isTied) {
  const figure = new Figure();
  for (const s of [-1, 1]) {
    const x = s * 0.115;
    const leather = blend(0.03, ellipsoid(x, 0.045, 0.045, 0.062, 0.048, 0.135), ellipsoid(x, 0.070, -0.045, 0.054, 0.055, 0.060));
    const gathers = (p) => 0.004 * Math.sin(Math.atan2(p.x - x, p.z - 0.05) * 22) * step01(0.05, 0.085, p.y);
    figure.sculpt(v3(x, 0.05, 0.03), (p) => Math.max(leather(p) + gathers(p), 0.004 - p.y), (p) => mix3(SOLE, LEATHER, step01(0.010, 0.030, p.y)).map((c) => c * (1 + 0.18 * valueNoise(p.x * 60, p.z * 60))), { across: 52, down: 40 });
    figure.sculpt(v3(x * 0.8, 0.22, -0.035), taperedCapsule(v3(x, 0.09, -0.04), v3(x * 0.42, 0.40, -0.02), 0.046, 0.050), (p) => WOOL.map((c) => c * (0.86 + 0.14 * Math.sin(p.y * 190))), { across: 36, down: 40 });
    for (const y of [0.125, 0.160, 0.195]) figure.add(new THREE.TorusGeometry(0.050, 0.0058, 8, 30).rotateX(Math.PI / 2 + (y === 0.160 ? 0.35 : -0.3)).translate(x * (1.06 - y * 0.75), y, -0.038), LACE);
    if (isTied || s < 0) addBow(figure, x);
    else addLooseEnds(figure, x);
  }
  return figure;
}

const lace = (figure, points) => figure.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => v3(...p))), 36, 0.0062, 7), LACE);

function addBow(figure, x) {
  const [y, z] = [0.130, 0.022];
  for (const s of [-1, 1]) {
    lace(figure, [[x, y, z], [x + s * 0.035, y + 0.028, z + 0.012], [x + s * 0.062, y + 0.004, z + 0.016], [x + s * 0.030, y - 0.008, z + 0.012], [x, y, z]]);
    lace(figure, [[x, y, z], [x + s * 0.018, y - 0.030, z + 0.030], [x + s * 0.034, y - 0.062, z + 0.050]]);
  }
}

function addLooseEnds(figure, x) {
  lace(figure, [[x, 0.125, 0.015], [x + 0.050, 0.085, 0.080], [x + 0.080, 0.018, 0.150], [x + 0.030, 0.012, 0.235], [x + 0.110, 0.012, 0.300], [x + 0.060, 0.012, 0.370]]);
  lace(figure, [[x, 0.125, 0.010], [x + 0.075, 0.070, 0.030], [x + 0.130, 0.014, 0.050], [x + 0.200, 0.012, 0.010], [x + 0.230, 0.012, 0.090], [x + 0.310, 0.012, 0.070]]);
}

// Three small spruces who are on their way somewhere, and stand still as soon as anybody looks.
export class WalkingTrees {
  constructor(scene, village) {
    const { physics, game, sound, surprises, puffs, passenger, wildlife, limelight, vegetation, camera } = village;
    Object.assign(this, { village, car: physics, game, sound, surprises, puffs, passenger, wildlife, limelight, camera });
    this.stands = [...STOPS_AT.map(standNear).filter(Boolean), busQueue()];
    const cloth = villageMaterial({ vertexColors: true, roughness: 0.9 }, { wrap: 0.25 });
    this.laced = [true, false].map((isTied) => shoes(isTied).build(cloth));
    const plain = this.laced[0].geometry;
    this.trees = SIZES.map((size, i) => {
      const root = new THREE.Group();
      const tree = new THREE.InstancedMesh(vegetation.models.shodSpruce[0], vegetation.material, 1);
      tree.setMatrixAt(0, new THREE.Matrix4().makeRotationY(i * 2.1).scale(v3(size * SLIM, size, size * SLIM)));
      const isSmallest = i === SIZES.length - 1;
      root.add(tree, ...(isSmallest ? this.laced : [new THREE.Mesh(plain, cloth)]));
      scene.add(root);
      return { root, tree, size, place: { x: 0, z: 0, facing: 0 }, body: { x: 0, z: 0, r: 0.3, kind: 'soft' }, phase: i * 1.7 };
    });
    this.clock = 0;
    this.frustum = new THREE.Frustum();
    this.reset();
  }

  reset() {
    this.isTied = false;
    this.hasRemarked = false;
    this.hasCaught = false;
    this.hopsUntil = 0;
    this.light = 0;
    this.standAt(0);
  }

  save() {
    return { stop: this.stop, isTied: this.isTied };
  }

  restore({ stop, isTied }) {
    this.isTied = isTied;
    this.standAt(stop);
  }

  get isAtBusStop() {
    return this.stop === this.stands.length - 1;
  }

  standAt(stop) {
    this.stop = stop;
    this.arrivedAt = this.clock;
    this.shuffled = 0;
    this.unseenFor = 0;
    this.caughtAt = -Infinity;
    const [tied, loose] = this.laced;
    tied.visible = this.isTied;
    loose.visible = !this.isTied;
    this.trees.forEach((tree, i) => this.put(tree, this.stands[stop][i]));
  }

  put(tree, place) {
    const { grid } = this.car;
    tree.place = { ...place };
    tree.root.position.set(place.x, groundHeight(place.x, place.z) - SOLES_IN_SNOW, place.z);
    tree.root.rotation.y = place.facing;
    grid.remove(tree.body);
    Object.assign(tree.body, { x: place.x, z: place.z });
    grid.add(tree.body);
  }

  get middle() {
    const [{ x, z }] = [this.trees[1].place];
    return { x, z };
  }

  get smallest() {
    return this.trees.at(-1);
  }

  get distance() {
    const { x, z } = this.middle;
    return Math.hypot(this.car.x - x, this.car.z - z);
  }

  get speed() {
    return Math.hypot(this.car.vx, this.car.vz);
  }

  get isSeen() {
    if (this.distance > UNSEEN_BEYOND) return false;
    const { camera } = this;
    this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    return this.trees.some(({ root }) => this.frustum.intersectsSphere(new THREE.Sphere(root.position.clone().add(v3(0, 1.3, 0)), 1.6)));
  }

  update(dt) {
    this.clock += dt;
    if (this.village.game.state === 'title') return;
    const { isSeen, distance } = this;
    this.unseenFor = isSeen ? 0 : this.unseenFor + dt;
    if (isSeen) this.look(distance);
    else if (this.isTied && !this.isAtBusStop) this.walk(distance);
    this.move();
    this.shine(dt, distance);
  }

  // Seen while it goes on: nothing moves, but a little snow is still falling off somebody.
  look(distance) {
    if (this.isCaughtOut) this.catchOut(distance);
    if (this.game.isTalking || distance > NEAR || this.speed > DRIVES_PAST) return;
    if (this.isAtBusStop) this.meetAtBusStop();
    else if (!this.hasRemarked && (this.isTied ? this.stop > 0 : true)) this.remark(this.isTied ? WALKING_TREES.onTheWay : WALKING_TREES.stand);
  }

  remark(line) {
    this.hasRemarked = true;
    this.game.say(...line, LINE_STAYS);
    this.passenger.perform('perk');
  }

  meetAtBusStop() {
    if (this.hasMet === this.arrivedAt) return;
    this.hasMet = this.arrivedAt;
    this.metAt = this.clock;
    this.game.say(...(this.village.stories.busStop.isWaiting ? WALKING_TREES.withArvo : WALKING_TREES.withoutArvo), LINE_STAYS);
    this.surprises.found.add('walking trees');
    this.passenger.perform('startle');
  }

  catchOut(distance) {
    this.isCaughtOut = false;
    if (distance > SHUFFLES.within + 8) return;
    this.caughtAt = this.clock;
    this.sound.whisper(0);
    for (const { root, size } of this.trees) {
      const { x, y, z } = root.position;
      for (let i = 0; i < 9; i++) this.puffs.emit({ x: x + (Math.random() - 0.5) * size * 2, y: y + 0.5 + Math.random() * size * 3.5, z: z + (Math.random() - 0.5) * size * 2 }, { x: 0, y: -0.2, z: 0 }, { size: 0.08, growth: 0.5, life: 0.9, alpha: 0.3, gravity: 3 });
    }
    if (this.hasCaught || this.game.isTalking) return;
    this.hasCaught = true;
    this.game.say(...WALKING_TREES.nearer, LINE_STAYS);
  }

  walk(distance) {
    if (distance > MOVES_ON.beyond) {
      if (this.clock - this.arrivedAt < MOVES_ON.after) return;
      this.hasRemarked = false;
      this.standAt(this.stop + 1);
      return;
    }
    if (distance > SHUFFLES.within || this.shuffled >= SHUFFLES.atMost || this.unseenFor < SHUFFLES.unseenFor) return;
    this.shuffled++;
    this.unseenFor = 0;
    this.isCaughtOut = true;
    this.trees.forEach((tree) => this.shuffle(tree));
  }

  // Two steps on along the road, with the marks to show for it.
  shuffle(tree) {
    const { x, z, facing } = tree.place;
    const next = this.stands[this.stop + 1][0];
    const [ax, az] = [Math.cos(facing), -Math.sin(facing)];
    const onwards = (next.x - x) * ax + (next.z - z) * az > 0 ? 1 : -1;
    const step = SHUFFLES.step * (1.3 + 0.5 * Math.sin(tree.phase * 5 + this.shuffled));
    const to = { x: x + ax * onwards * step, z: z + az * onwards * step, facing };
    if (this.car.grid.near(to.x, to.z).some((o) => o.kind !== 'soft' && o.kind !== 'brush' && distanceToObstacle(o, to.x, to.z) < 0.6)) return;
    const heading = Math.atan2(ax * onwards, az * onwards);
    for (const share of [0, 0.33, 0.66]) {
      for (const s of [-1, 1]) this.wildlife.tracks.stampPrint(x + (to.x - x) * share + Math.cos(heading) * s * 0.12, z + (to.z - z) * share - Math.sin(heading) * s * 0.12, heading, 0.27, 0.12);
    }
    this.put(tree, to);
  }

  move() {
    const caught = Math.min(CAUGHT_FOR, this.clock - this.caughtAt);
    const sways = 0.055 * (1 - caught / CAUGHT_FOR);
    const hops = this.clock < this.hopsUntil;
    for (const { root, tree, size, place, phase } of this.trees) {
      root.rotation.z = sways * Math.sin(caught * 15 + phase);
      const hop = hops ? Math.abs(Math.sin((this.hopsUntil - this.clock) * 7.8 + phase * 0.4)) * 0.16 : 0;
      root.position.y = groundHeight(place.x, place.z) - SOLES_IN_SNOW + hop;
      tree.position.y = STANDS_ON + TRUNK_BELOW_GROUND * size + hop * 0.35;
    }
  }

  shine(dt, distance) {
    this.light = damp(this.light, distance < TIES_WITHIN + 2 && this.speed < STANDS_STILL ? 1 : 0, MOONBEAM.comesIn, dt);
    if (this.light < 0.01) return;
    const { x, y, z } = this.smallest.root.position;
    const { facing } = this.smallest.place;
    this.limelight.askForLamp(this, { position: v3(x + Math.sin(facing) * 2.2, y + 1.5, z + Math.cos(facing) * 2.2), color: MOONBEAM.color.clone().multiplyScalar(this.light), distance });
  }

  get mayTie() {
    return !this.isTied && this.distance < TIES_WITHIN && this.speed < STANDS_STILL;
  }

  get deed() {
    return this.mayTie && !this.game.isTalking ? { says: WALKING_TREES.tie, does: () => this.tie() } : null;
  }

  tie() {
    this.isTied = true;
    const [tied, loose] = this.laced;
    tied.visible = true;
    loose.visible = false;
    this.arrivedAt = this.clock;
    this.tiedAt = this.clock;
    this.hopsUntil = this.clock + HOPS_FOR;
    this.sound.card();
    this.sound.giggle(0.5);
    this.game.say(...WALKING_TREES.tied, LINE_STAYS);
    this.surprises.found.add('shoelace');
    this.passenger.perform('joy');
  }

  fromTheFront({ place }, away, height, aside = 0) {
    const { x, z, facing } = place;
    const at = v3(x + Math.sin(facing) * away + Math.cos(facing) * aside, 0, z + Math.cos(facing) * away - Math.sin(facing) * aside);
    at.y = groundHeight(at.x, at.z) + height;
    return at;
  }

  get attraction() {
    if (this.clock - this.metAt < LOOKED_AT_FOR && this.speed < STANDS_STILL) return this.waitingForBus;
    if (!this.mayTie && !(this.clock - this.tiedAt < 5 && this.distance < TIES_WITHIN)) return null;
    const { x, y, z } = this.smallest.root.position;
    return Object.assign(v3(x, y + (this.isTied ? 0.62 : 0.42), z), { size: this.isTied ? 1.05 : 0.5, viewpoint: this.fromTheFront(this.smallest, 3.0, 0.75, 0.5) });
  }

  get waitingForBus() {
    const { x, z } = this.middle;
    return Object.assign(v3(x, groundHeight(x, z) + 1.1, z), { size: 2.6, viewpoint: this.fromTheFront(this.trees[1], 5.6, 2.2, -0.8) });
  }

  get spectacle() {
    const { distance } = this;
    return distance < 24 ? [{ ...this.middle, distance, height: 1.2, seen: distance < 18, isHushed: true }] : [];
  }

  placeOf(find) {
    if (find === 'shoelace') return Object.assign(this.smallest.root.position.clone().add(v3(0, 0.42, 0)), { height: 1.25, viewpoint: this.fromTheFront(this.smallest, 2.7, 0.6, 0.6) });
    if (find !== 'walking trees') return null;
    const { x, z } = this.middle;
    return Object.assign(v3(x, groundHeight(x, z) + 1.25, z), { height: 3.9, viewpoint: this.fromTheFront(this.trees[1], 5.6, 2.9, -0.8) });
  }
}
