import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { Figure, blend, ellipsoid, mix3, step01, taperedCapsule, v3 } from './sculpt.js';
import { makeRandom, valueNoise } from './util.js';

const [OLD_WOOD, WORN_WOOD, PALE, STEEL, RUST, LEATHER, STRAW, BRASS, BARK, CONE, PAPER, STRING, RAG] = [[0.17, 0.105, 0.060], [0.36, 0.235, 0.130], [0.44, 0.33, 0.20], [0.20, 0.205, 0.215], [0.24, 0.090, 0.038], [0.085, 0.042, 0.022], [0.56, 0.42, 0.16], [0.52, 0.36, 0.11], [0.12, 0.080, 0.055], [0.22, 0.120, 0.060], [0.66, 0.63, 0.55], [0.50, 0.42, 0.28], [0.50, 0.035, 0.030]];
const NEEDLES = [[0.030, 0.095, 0.045], [0.045, 0.130, 0.055], [0.022, 0.075, 0.040]];
const REACHES_ACROSS = 0.10;
const TILT = 0.075;
const SETTLES = 0.004;
const CLEARS_BOARD = 0.03;
const BLADE_AT = 0.20;
const RATTLES = { from: 1.2, fades: 3.2, tilts: 0.045, hops: 0.030 };
const STILL = 0.02;

const mottled = (from, to, size) => (p) => mix3(from, to, valueNoise(p.x * size + 40, p.y * size + p.z * size + 40)).map((c) => c * (0.8 + 0.35 * valueNoise(p.x * 90 + 9, p.z * 90 + p.y * 40 + 9)));

// Kalju's father carved it, and never said what for.
function lumpOfWood() {
  const shape = blend(0.045,
    ellipsoid(0, 0.090, 0, 0.135, 0.088, 0.100),
    ellipsoid(-0.095, 0.085, 0.030, 0.065, 0.070, 0.070),
    taperedCapsule(v3(0.080, 0.100, -0.010), v3(0.175, 0.215, 0.030), 0.042, 0.026),
    taperedCapsule(v3(-0.050, 0.120, 0), v3(-0.120, 0.205, -0.060), 0.034, 0.022));
  const hollow = ellipsoid(0.012, 0.115, 0.095, 0.036, 0.030, 0.050);
  const surface = (p) => Math.max(shape(p) - 0.006 * valueNoise(p.x * 32 + 40, p.y * 32 + p.z * 32 + 40), -hollow(p));
  const rings = (p) => 0.75 + 0.30 * Math.sin(Math.hypot(p.x * 0.6, p.y - 0.09, p.z) * 190 + 3 * valueNoise(p.x * 14 + 9, p.y * 14 + p.z * 14 + 9));
  const colour = (p) => mix3(OLD_WOOD, WORN_WOOD, step01(0.10, 0.19, p.y)).map((c) => c * rings(p) * (hollow(p) < 0.006 ? 0.35 : 1));
  return new Figure().sculpt(v3(0, 0.095, 0), surface, colour, { across: 84, down: 62, reach: 0.34 })
    .add(new THREE.TorusGeometry(0.034, 0.0022, 5, 18).rotateY(-0.9).rotateZ(-0.35).translate(0.140, 0.172, 0.014), STRING)
    .add(new THREE.CylinderGeometry(0.0018, 0.0018, 0.050, 4).translate(0.148, 0.117, 0.040), STRING)
    .add(new THREE.BoxGeometry(0.044, 0.062, 0.002).rotateX(-0.20).rotateY(0.3).translate(0.149, 0.062, 0.052), PAPER);
}

// Off a car of Ants's. He has not noticed yet which one.
function wheelRim() {
  const outline = [[0.060, 0.072], [0.064, 0.060], [0.125, 0.050], [0.140, 0.058], [0.158, 0.060], [0.166, 0.030], [0.190, 0.022], [0.200, 0.004], [0.206, 0.002], [0.208, 0.012], [0.196, 0.030], [0.176, 0.042], [0.172, 0.100], [0.196, 0.112], [0.208, 0.130], [0.204, 0.138], [0.196, 0.132], [0.186, 0.118], [0.162, 0.108], [0.150, 0.082], [0.136, 0.078], [0.122, 0.070], [0.062, 0.082], [0.060, 0.072]];
  const figure = new Figure().add(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), 46), (p) => mix3(STEEL, RUST, step01(0.42, 0.68, valueNoise(p.x * 17 + 30, p.y * 17 + p.z * 17 + 30))));
  for (let i = 0; i < 8; i++) figure.add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.004, 12), [0.012, 0.011, 0.011], new THREE.Matrix4().setPosition(Math.cos(i * 0.785) * 0.148, 0.0815, Math.sin(i * 0.785) * 0.148));
  for (let i = 0; i < 4; i++) figure.add(new THREE.CylinderGeometry(0.009, 0.009, 0.005, 10), [0.012, 0.011, 0.011], new THREE.Matrix4().setPosition(Math.cos(i * 1.571 + 0.4) * 0.092, 0.0775, Math.sin(i * 1.571 + 0.4) * 0.092));
  return figure;
}

// For raking embers out of a bread oven. It sticks out behind the car, so somebody has tied a rag to it.
function ovenRake() {
  const wood = mottled(OLD_WOOD, WORN_WOOD, 12);
  const board = new THREE.Shape().moveTo(-0.150, 0).lineTo(0.150, 0).absarc(0, 0, 0.150, 0, Math.PI, false);
  const blade = new THREE.ExtrudeGeometry(board, { depth: 0.022, bevelEnabled: false, curveSegments: 18 });
  blade.setIndex([...Array(blade.attributes.position.count).keys()]);
  const pole = (z) => 0.022 + (0.20 - z) * TILT;
  const figure = new Figure().add(new THREE.CylinderGeometry(0.014, 0.017, 1.62, 10, 20).rotateX(Math.PI / 2 - TILT).translate(0, pole(-0.61), -0.61), wood);
  figure.add(blade, (p) => mix3(wood(p), [0.020, 0.016, 0.014], step01(0.02, 0.13, p.y) * 0.85), new THREE.Matrix4().makeRotationX(-TILT).setPosition(0, 0.0, 0.185));
  const rag = new THREE.BoxGeometry(0.13, 0.19, 0.006, 8, 10, 1);
  const { position } = rag.attributes;
  for (let i = 0; i < position.count; i++) position.setZ(i, position.getZ(i) + 0.014 * Math.sin(position.getX(i) * 50 + position.getY(i) * 22) * (0.095 - position.getY(i)) * 5);
  rag.computeVertexNormals();
  return figure.add(rag, RAG, new THREE.Matrix4().makeRotationY(0.25).setPosition(0.02, pole(-1.36) - 0.088, -1.36));
}

// Lying on its side. The padding is stuffed with straw, the wood round it is as old as the last horse that wore it.
function horseCollar() {
  const oval = (grow) => (turn) => {
    const narrows = 1 - 0.22 * Math.max(0, Math.sin(turn));
    return v3(Math.cos(turn) * (0.155 + grow) * narrows, 0, Math.sin(turn) * (0.225 + grow));
  };
  const loop = (grow, y, from = 0, to = Math.PI * 2, steps = 44) => new THREE.CatmullRomCurve3(Array.from({ length: steps }, (_, i) => oval(grow)(from + ((to - from) * i) / (to - from > 6.2 ? steps : steps - 1)).setY(y)), to - from > 6.2);
  const figure = new Figure().add(new THREE.TubeGeometry(loop(0, 0.048), 90, 0.046, 16, true), (p) => mottled(LEATHER, [0.13, 0.066, 0.034], 30)(p).map((c) => c * (Math.abs(Math.sin(Math.atan2(p.z, p.x) * 17)) > 0.97 ? 0.5 : 1)));
  for (const [from, to] of [[-1.30, 1.34], [1.80, 4.44]]) figure.add(new THREE.TubeGeometry(loop(0.050, 0.064, from, to, 24), 44, 0.019, 9, false), mottled(WORN_WOOD, OLD_WOOD, 14));
  for (const [turn, lift] of [[0.35, 0.084], [Math.PI - 0.35, 0.084]]) {
    const at = oval(0.072)(turn).setY(lift);
    figure.add(new THREE.TorusGeometry(0.024, 0.0055, 7, 18).rotateX(Math.PI / 2 + 0.3), BRASS, new THREE.Matrix4().setPosition(at));
  }
  const top = oval(0.05)(Math.PI / 2);
  figure.add(new THREE.BoxGeometry(0.115, 0.010, 0.024), LEATHER, new THREE.Matrix4().setPosition(0, 0.088, top.z)).add(new THREE.BoxGeometry(0.030, 0.014, 0.034), BRASS, new THREE.Matrix4().setPosition(0.012, 0.090, top.z));
  const random = makeRandom(5);
  for (let i = 0; i < 16; i++) figure.add(new THREE.CylinderGeometry(0.0016, 0.0020, random.range(0.05, 0.09), 4).rotateZ(random.range(0.9, 2.2)).rotateY(random.range(-0.6, 0.6)), STRAW, new THREE.Matrix4().setPosition(0.165 + random.range(-0.01, 0.02), 0.045 + random.range(-0.015, 0.02), -0.060 + random.range(-0.03, 0.03)));
  return figure;
}

// Uno bent it while you were asking.
function ringOfTwigs() {
  const random = makeRandom(9);
  const figure = new Figure();
  const at = (turn, out = 0, up = 0) => v3(Math.cos(turn) * (0.165 + out), 0.040 + up, Math.sin(turn) * (0.165 + out));
  for (const phase of [0, 2.1, 4.2]) {
    const strand = new THREE.CatmullRomCurve3(Array.from({ length: 36 }, (_, i) => { const turn = (i / 36) * Math.PI * 2; return at(turn, 0.013 * Math.cos(turn * 5 + phase), 0.013 * Math.sin(turn * 5 + phase)); }), true);
    figure.add(new THREE.TubeGeometry(strand, 72, 0.0062, 6, true), BARK);
  }
  const needles = [[], [], []];
  const [axis, turned, up] = [v3(0, 0, 0), new THREE.Quaternion(), v3(0, 1, 0)];
  const [position, normal, index] = needles;
  const tints = [];
  for (let i = 0; i < 900; i++) {
    const turn = random.range(0, Math.PI * 2);
    const round = random.range(0, Math.PI * 2);
    axis.set(Math.cos(turn) * Math.cos(round) - Math.sin(turn) * 1.3, Math.sin(round) * 0.9 + 0.1, Math.sin(turn) * Math.cos(round) + Math.cos(turn) * 1.3).normalize();
    const needle = new THREE.CylinderGeometry(0.0007, 0.0018, random.range(0.022, 0.036), 4, 1, true).translate(0, 0.013, 0).applyQuaternion(turned.setFromUnitVectors(up, axis));
    const from = at(turn, 0.016 * Math.cos(round), 0.016 * Math.sin(round));
    needle.translate(from.x, from.y, from.z);
    const base = position.length / 3;
    position.push(...needle.attributes.position.array);
    normal.push(...needle.attributes.normal.array);
    for (const corner of needle.index.array) index.push(base + corner);
    tints.push(...Array(needle.attributes.position.count).fill(random.pick(NEEDLES)));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  let next = 0;
  figure.addBundle(geometry, () => tints[next++], index.length / 900);
  for (const turn of [0.5, 0.95]) {
    const { x, y, z } = at(turn, 0.022, 0.020);
    figure.sculpt(v3(x, y, z), (p) => ellipsoid(x, y, z, 0.017, 0.017, 0.046)(p) - 0.004 * Math.abs(Math.sin(p.z * 190) * Math.sin(Math.atan2(p.x - x, p.y - y) * 5)), CONE, { across: 26, down: 30, reach: 0.1 });
  }
  return figure;
}

// From the bottom of the pile to its top, and how high each of them lies. What is round below sinks into a ring. byWall: how it is put down where somebody is to find it.
const PILE = [
  { id: 'rake', figure: ovenRake, high: 0.046, byWall: { up: 0.17, leans: 1.42 } },
  { id: 'rim', figure: wheelRim, high: 0.128, turn: 0.4, isRing: true, byWall: { up: 0.15, leans: 1.25 } },
  { id: 'collar', figure: horseCollar, high: 0.088, turn: 1.45, isRing: true, byWall: { up: 0.23, leans: 1.30 } },
  { id: 'twigs', figure: ringOfTwigs, high: 0.062, turn: 0.9, isRing: true, byWall: { up: 0.15, leans: 1.25 } },
  { id: 'lump', figure: lumpOfWood, high: 0, turn: 0.5, sinks: 0.055, byWall: { up: -0.025, leans: 0 } },
];
// What the neighbours lend when they are asked for something that there is no such thing as. It lies on the car or beside the pot, and one of them may wait at a door.
export class OddTools {
  constructor(scene, car) {
    Object.assign(this, { car, ids: [], shaken: 0, isOnCar: true });
    this.outdoors = villageMaterial({ vertexColors: true, roughness: 0.8 }, { wrap: 0.35, ambient: 1.4, isVan: true });
    this.root = new THREE.Group();
    this.atDoor = new THREE.Group();
    scene.add(this.atDoor);
    this.models = Object.fromEntries(PILE.map(({ id, figure }) => [id, figure().build(car.materials.figure)]));
    car.whenChanged(({ shape }) => {
      this.shape = shape;
      if (this.isOnCar) this.carry(this.ids);
    });
  }

  // On the one car that carries its goods in front, whatever is long sticks out over the bow.
  carry(ids) {
    const { shape, root, car } = this;
    const { goodsAt, tailboard, aside = 0 } = shape;
    const height = Math.max(shape.topAt(goodsAt + REACHES_ACROSS), shape.topAt(goodsAt - REACHES_ACROSS)) - SETTLES;
    this.isOnCar = true;
    this.pile(ids, car.materials.figure);
    car.body.add(root);
    root.position.set(aside, height, goodsAt);
    root.rotation.y = goodsAt > 0 ? Math.PI : 0;
    if (tailboard) this.leanOver(tailboard.y - height, goodsAt - tailboard.z);
  }

  // Out of a box the long handle leans over the board at the back.
  leanOver(high, behind) {
    const { rake } = this.models;
    const rises = (high + CLEARS_BOARD) / (BLADE_AT + behind) - TILT;
    Object.assign(rake.userData, { leans: Math.asin(rises), lies: BLADE_AT * rises });
    this.settle();
  }

  layDown(ids, parent, { x, y, z, turn }) {
    this.isOnCar = false;
    this.pile(ids, this.outdoors);
    parent.add(this.root);
    this.root.position.set(x, y, z);
    this.root.rotation.y = turn;
  }

  // One on top of the other.
  pile(ids, material) {
    this.ids = ids;
    this.shaken = 0;
    let height = 0;
    let isOnRing = false;
    for (const { id, high, turn = 0, sinks = 0, isRing = false } of PILE.filter((thing) => ids.includes(thing.id))) {
      const model = this.models[id];
      model.material = material;
      model.position.set(0, 0, 0);
      model.rotation.set(0, turn, 0);
      model.userData = { lies: height - (isOnRing ? sinks : 0), leans: 0 };
      height += high;
      isOnRing ||= isRing;
    }
    this.root.clear();
    for (const id of ids) this.root.add(this.models[id]);
    this.root.visible = ids.length > 0;
    this.settle();
  }

  settle() {
    for (const { position, rotation, userData: { lies, leans } } of this.root.children) {
      position.y = lies;
      rotation.x = leans;
      rotation.z = 0;
    }
  }

  // Leans against the wall until somebody takes it along.
  putBy(id, { x, y, z, heading }) {
    const { up, leans } = PILE.find((thing) => thing.id === id).byWall;
    const model = this.models[id];
    model.material = this.outdoors;
    model.position.set(0, up, 0);
    model.rotation.set(leans, 0, 0);
    this.atDoor.add(model);
    this.atDoor.position.set(x, y, z);
    this.atDoor.rotation.y = heading;
  }

  putAway() {
    this.atDoor.clear();
    this.carry([]);
  }

  rattle(strength) {
    this.shaken = Math.min(1, Math.max(this.shaken, strength / RATTLES.from * 0.4));
  }

  update(dt, clock) {
    if (this.shaken < STILL) return;
    this.shaken -= RATTLES.fades * this.shaken * dt;
    this.settle();
    if (this.shaken < STILL) return;
    for (const [i, { position, rotation }] of this.root.children.entries()) {
      position.y += RATTLES.hops * this.shaken * Math.abs(Math.sin(clock * 21 + i)) * (1 + i * 0.3);
      rotation.x += RATTLES.tilts * this.shaken * Math.sin(clock * 27 + i * 2);
      rotation.z = RATTLES.tilts * this.shaken * Math.cos(clock * 23 + i * 3);
    }
  }
}
