import * as THREE from 'three';
import { ContactShadows } from './contactShadows.js';
import { tongueOfFire } from './flames.js';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { PUB_PEOPLE } from './pubPeople.js';
import { SausageGuests } from './sausageGuests.js';
import { ringOfSausage, straightSausage } from './sausages.js';
import { Figure, v3 } from './sculpt.js';
import { bigShawl, shawlEnd } from './shawl.js';
import { clamp, makeRandom, smoothstep, valueNoise, wrapAngle } from './util.js';
import { AT_EASE, Villager } from './villager.js';
import { houseDress } from './wardrobe.js';

// Everything as seen from the drive: Leida behind her pot, and the table on the right hand.
const SUNK = 0.25;
const STANDS = v3(-0.52, 0, -0.52);
const POT = { x: 0, z: 0, rim: 0.80, radius: 0.265, water: 0.735 };
const POLES = { apex: v3(0, 1.86, 0), out: 0.86, turns: [0.52, 2.62, 4.55], radius: 0.026 };
const TABLE = { x: 1.42, z: -0.38, top: 0.76, half: v3(0.66, 0.018, 0.29) };
const BOARD = { x: TABLE.x + 0.05, z: TABLE.z + 0.02, top: TABLE.top + 0.040 };
const BOWL = { x: TABLE.x + 0.51, z: TABLE.z + 0.03 };
const TOWEL = { x: TABLE.x - 0.45, z: TABLE.z + 0.14 };
const PADDLE = { length: 0.80, grip: 0.10 };
const STIRS = { round: 0.10, every: 2.6 };
const STONES = 11;
// Under the fire the snow has melted down to the ground.
const SHADES = [{ width: 1.9, length: 1.9, x: 0, z: 0 }, { width: 0.70, length: 0.62, x: STANDS.x, z: STANDS.z }, { width: 1.7, length: 1.0, x: TABLE.x, z: TABLE.z }];
const STRAIGHT_ONES = 5;
const OVER_THE_EDGE = [0, -0.13, 0.02, 0, 0.03];
const SIZE = 0.93;
const EYES = 1.42;
const OVER_POT = v3(0.05, POT.rim, 0.05);
const NECK_TURNS = 1.1;
const DRAWN_WITHIN = 110;
const SHINES_WITHIN = 70;
const MOVES_WITHIN = 60;
const FIRE = { at: v3(0.10, 0.66, 0.42), light: new THREE.Color(1.0, 0.46, 0.15), strength: 10, glow: 0.24, follows: 3 };

const [IRON, SOOT, EARTH, BROTH, WOOD, PALE_WOOD, BIRCH, CHAR, ASH, STONE, LINEN, RED, ENAMEL, ENAMEL_RIM, JAM, CHECK] = [[0.050, 0.047, 0.046], [0.020, 0.018, 0.018], [0.060, 0.046, 0.036], [0.190, 0.072, 0.040], [0.26, 0.17, 0.095], [0.46, 0.33, 0.19], [0.50, 0.48, 0.44], [0.035, 0.026, 0.022], [0.17, 0.155, 0.145], [0.26, 0.255, 0.25], [0.62, 0.60, 0.55], [0.42, 0.055, 0.045], [0.56, 0.53, 0.46], [0.03, 0.07, 0.22], [0.36, 0.030, 0.035], [0.12, 0.20, 0.38]];
const [FROTH, FAT] = [[0.50, 0.33, 0.22], [0.42, 0.20, 0.07]];
const EMBERS = [2.4, 0.52, 0.07];
const SHAWL = [[0.13, 0.17, 0.25], [0.46, 0.43, 0.35]];

const grained = (tint) => (p) => tint.map((c) => c * (0.72 + 0.5 * valueNoise(p.x * 34 + 9, p.y * 5 + p.z * 34 + 9)));
const rough = (tint, size = 20) => (p) => tint.map((c) => c * (0.6 + 0.7 * valueNoise(p.x * size + 9, p.y * size + p.z * size + 9)));

function rod(figure, from, to, radius, tint, sides = 10, rings = 1) {
  const along = to.clone().sub(from);
  const turned = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), along.clone().normalize()));
  figure.add(new THREE.CylinderGeometry(radius * 0.86, radius, along.length(), sides, rings), tint, turned.setPosition(from.clone().lerp(to, 0.5)));
  return figure;
}

const birchBark = (seed) => (p) => (valueNoise(p.x * 30 + p.z * 30 + 40, p.y * 55 + seed) > 0.70 ? CHAR : BIRCH.map((c) => c * (0.62 + 0.55 * valueNoise(p.x * 30 + p.z * 30 + 40, p.y * 9 + seed)) * (p.y < 0.45 ? 0.45 + p.y : 1)));

// Black, round-bellied, on a chain from three poles.
function potOnPoles(figure) {
  const { radius, rim } = POT;
  const outline = [[0, -0.345], [0.10, -0.338], [0.185, -0.300], [0.248, -0.225], [0.272, -0.140], [0.262, -0.060], [0.246, -0.022], [0.268, -0.004], [0.276, 0.006], [0.262, 0.010], [0.236, -0.020], [0.246, -0.090]];
  const belly = new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, rim + y)), 44);
  figure.add(belly, (p) => rough(p.y < rim - 0.16 ? SOOT : IRON, 26)(p));
  for (const y of [-0.075, -0.088]) figure.add(new THREE.TorusGeometry(0.266, 0.0055, 6, 44).rotateX(Math.PI / 2).translate(0, rim + y, 0), IRON);
  for (let i = 0; i < 3; i++) rod(figure, v3(Math.cos(i * 2.09 + 0.5) * 0.15, rim - 0.30, Math.sin(i * 2.09 + 0.5) * 0.15), v3(Math.cos(i * 2.09 + 0.5) * 0.185, rim - 0.42, Math.sin(i * 2.09 + 0.5) * 0.185), 0.020, SOOT);
  for (const s of [-1, 1]) figure.add(new THREE.TorusGeometry(0.030, 0.008, 8, 16).rotateY(Math.PI / 2), IRON, new THREE.Matrix4().setPosition(s * (radius + 0.008), rim - 0.022, 0));
  figure.add(new THREE.TorusGeometry(radius + 0.008, 0.0075, 8, 40, Math.PI), IRON, new THREE.Matrix4().setPosition(0, rim - 0.012, 0));
  const { apex, out, turns, radius: thick } = POLES;
  const hook = rim + radius + 0.012;
  const links = Math.round((apex.y - 0.05 - hook) / 0.036);
  for (let i = 0; i < links; i++) figure.add(new THREE.TorusGeometry(0.017, 0.0048, 6, 12).scale(0.72, 1.25, 1), IRON, new THREE.Matrix4().makeRotationY((i % 2) * Math.PI / 2).setPosition(0, hook + 0.018 + i * 0.036, 0));
  for (const [i, turn] of turns.entries()) {
    const foot = v3(Math.cos(turn) * out, -SUNK, Math.sin(turn) * out);
    const top = apex.clone().add(v3(-Math.cos(turn) * 0.09, 0.13 + i * 0.04, -Math.sin(turn) * 0.09));
    rod(figure, foot, top, thick, birchBark(i * 7), 12, 90);
  }
  return figure.add(new THREE.TorusGeometry(0.052, 0.013, 8, 18).rotateX(Math.PI / 2 + 0.3).translate(0, apex.y, 0), [0.30, 0.23, 0.13]);
}

// Froth round the rim of the broth, and eyes of fat.
function froth(figure, random) {
  for (let i = 0; i < 60; i++) {
    const [turn, out, size] = [random.range(0, 6.3), 0.236 - 0.030 * random() ** 2, random.range(0.008, 0.019)];
    figure.add(new THREE.SphereGeometry(size, 8, 5).scale(1, 0.35, 1), FROTH.map((c) => c * random.range(0.75, 1.1)), new THREE.Matrix4().setPosition(Math.cos(turn) * out, POT.water, Math.sin(turn) * out));
  }
  for (let i = 0; i < 22; i++) {
    const [turn, out] = [random.range(0, 6.3), 0.19 * Math.sqrt(random())];
    figure.add(new THREE.CircleGeometry(random.range(0.006, 0.017), 12).rotateX(-Math.PI / 2), FAT, new THREE.Matrix4().setPosition(Math.cos(turn) * out, POT.water + 0.002, Math.sin(turn) * out));
  }
  return figure;
}

// Stones in a ring, and logs that have burnt through in the middle.
function hearth(figure, random) {
  figure.add(new THREE.CircleGeometry(0.56, 30).rotateX(-Math.PI / 2).translate(0, 0.016, 0), (p) => rough(Math.hypot(p.x, p.z) < 0.3 ? ASH : EARTH, 30)(p));
  for (let i = 0; i < STONES; i++) {
    const turn = (i / STONES) * Math.PI * 2 + random.range(-0.08, 0.08);
    const size = random.range(0.085, 0.125);
    const [x, z] = [Math.cos(turn) * 0.50, Math.sin(turn) * 0.50];
    const bump = random.range(0, 30);
    figure.sculpt(v3(x, size * 0.45, z), (p) => Math.hypot((p.x - x) * 0.92, (p.y - size * 0.40) * 1.3, p.z - z) - size - 0.020 * valueNoise(p.x * 13 + bump, p.y * 13 + p.z * 13 + bump), (p) => rough(STONE.map((c) => c * (Math.hypot(p.x, p.z) < 0.46 ? 0.35 : 1)), 24)(p), { across: 20, down: 14, reach: 0.3 });
  }
  for (const [turn, low, high] of [[0.3, 0.06, 0.13], [1.35, 0.05, 0.17], [2.4, 0.07, 0.12], [3.5, 0.06, 0.16], [5.1, 0.05, 0.14]]) {
    const ends = [0.42, -0.14].map((out, i) => v3(Math.cos(turn) * out, i ? high : low, Math.sin(turn) * out));
    rod(figure, ...ends, 0.042, (p) => (Math.hypot(p.x, p.z) < 0.30 ? rough(CHAR, 50)(p) : grained(WOOD)(p)), 9, 12);
  }
  return figure;
}

function emberBed(random) {
  const figure = new Figure();
  for (let i = 0; i < 130; i++) {
    const [turn, out, size] = [random.range(0, 6.3), 0.25 * random() ** 0.7, random.range(0.008, 0.019)];
    const heat = random.range(0.15, 1.2) * (1.15 - out * 2.6);
    figure.add(new THREE.SphereGeometry(size, 6, 4).scale(1.2, 0.7, 1).rotateY(turn * 3), EMBERS.map((c) => c * heat), new THREE.Matrix4().setPosition(Math.cos(turn) * out, 0.045 + 0.05 * (1 - out * 4) + random() * 0.02, Math.sin(turn) * out));
  }
  return figure;
}

// Trestles, a cloth that was ironed for Christmas, a board, and a bowl of lingonberry jam.
function tableLaid(figure) {
  const { x, z, top, half } = TABLE;
  for (let i = -1; i <= 1; i++) figure.add(new THREE.BoxGeometry(half.x * 2, 0.030, 0.185), grained(PALE_WOOD), new THREE.Matrix4().setPosition(x, top - 0.022, z + i * 0.192));
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) rod(figure, v3(x + s * 0.50, -SUNK, z + t * (0.27 + 0.08)), v3(x + s * 0.50, top - 0.04, z + t * 0.10), 0.021, grained(WOOD), 8);
    rod(figure, v3(x + s * 0.50, 0.30, z - 0.22), v3(x + s * 0.50, 0.30, z + 0.22), 0.015, grained(WOOD), 7);
  }
  const cloth = new THREE.BoxGeometry(half.x * 2 - 0.10, 0.006, half.z * 2 + 0.010, 44, 1, 30).translate(x, top - 0.002, z);
  figure.add(cloth, (p) => (Math.abs(Math.abs(p.x - x) - 0.52) < 0.014 ? RED : LINEN));
  for (const s of [-1, 1]) {
    const falls = new THREE.PlaneGeometry(half.x * 2 - 0.10, 0.25, 60, 10);
    const { position } = falls.attributes;
    for (let i = 0; i < position.count; i++) {
      const [along, down] = [position.getX(i), 0.125 - position.getY(i)];
      position.setXYZ(i, x + along, top + 0.001 - down, z + s * (half.z + 0.006 + down * (0.06 + 0.07 * Math.sin(along * 21 + s))));
    }
    if (s < 0) falls.index.array.reverse();
    falls.computeVertexNormals();
    figure.add(falls, (p) => (Math.abs(Math.abs(p.x - x) - 0.52) < 0.014 || Math.abs(p.y - top + 0.205) < 0.010 ? RED : LINEN));
  }
  figure.add(new THREE.BoxGeometry(0.64, 0.022, 0.36), grained([0.36, 0.22, 0.11]), new THREE.Matrix4().setPosition(BOARD.x, BOARD.top - 0.022, BOARD.z));
  const towel = new THREE.PlaneGeometry(0.25, 0.19, 26, 20).rotateX(-Math.PI / 2);
  const { position: lies } = towel.attributes;
  for (let i = 0; i < lies.count; i++) {
    const [u, w] = [lies.getX(i), lies.getZ(i)];
    const over = Math.hypot(u, w - 0.075);
    lies.setXYZ(i, TOWEL.x + u, top + 0.004 + 0.047 * smoothstep(0.185, 0.118, over) + 0.003 * Math.sin(u * 60 + w * 25), TOWEL.z + w - 0.02);
  }
  towel.computeVertexNormals();
  figure.add(towel, (p) => (Math.sin((p.x - TOWEL.x) * 95) > 0.72 ? CHECK : LINEN));
  const side = [[0, 0.004], [0.062, 0.004], [0.070, 0.012], [0.112, 0.070], [0.118, 0.073], [0.110, 0.071], [0.088, 0.050], [0, 0.050]];
  figure.add(new THREE.LatheGeometry(side.map(([r, y]) => new THREE.Vector2(r, y)), 30).translate(BOWL.x, top, BOWL.z), (p) => (Math.hypot(p.x - BOWL.x, p.z - BOWL.z) < 0.090 && p.y > top + 0.048 ? JAM : p.y > top + 0.066 ? ENAMEL_RIM : ENAMEL));
  const random = makeRandom(8);
  for (let i = 0; i < 26; i++) {
    const [turn, out] = [i * 2.4, 0.070 * Math.sqrt(i / 26)];
    figure.add(new THREE.SphereGeometry(random.range(0.007, 0.010), 8, 6), JAM.map((c) => c * random.range(0.9, 1.7)), new THREE.Matrix4().setPosition(BOWL.x + Math.cos(turn) * out, top + 0.053, BOWL.z + Math.sin(turn) * out));
  }
  return figure;
}

const row = (i) => BOARD.z - 0.130 + i * 0.065;

// What came out of the pot so far, and what still stands in it like firewood.
function straightOnes() {
  const figure = new Figure();
  for (let i = 0; i < STRAIGHT_ONES; i++) straightSausage(figure, v3(BOARD.x - 0.20 + OVER_THE_EDGE[i], BOARD.top + 0.010, row(i)), v3(BOARD.x + 0.17 + OVER_THE_EDGE[i], BOARD.top + 0.010, row(i)));
  for (const [x, z, lean] of [[0.10, 0.10, 0.06], [0.16, 0.02, 0.10], [0.05, 0.17, -0.02]]) straightSausage(figure, v3(x, POT.water - 0.16, z), v3(x + lean, POT.water + 0.17, z + 0.03));
  return figure;
}

// One that came out right by itself. It lies under a towel at the end of the table, but not quite.
function hiddenRing() {
  const { x, z } = TOWEL;
  return ringOfSausage(new Figure(), v3(x + 0.015, TABLE.top + 0.022, z + 0.055), 4.2);
}

function crookedOnes() {
  const figure = new Figure();
  for (const [x, z, y, turn] of [[-0.19, -0.075, 0, 0.4], [0.02, -0.080, 0, 2.2], [0.20, -0.060, 0, 4.1], [-0.16, 0.095, 0, 5.2], [0.06, 0.090, 0, 1.1], [0.22, 0.110, 0, 3.0], [-0.08, 0.000, 0.034, 3.6], [0.13, 0.015, 0.034, 0.2], [0.02, 0.020, 0.068, 5.0]]) ringOfSausage(figure, v3(BOARD.x + x, BOARD.top + 0.010 + y, BOARD.z + z), turn);
  ringOfSausage(figure, v3(0.10, POT.water + 0.004, 0.10), 1.0, { lean: 0.10 });
  return ringOfSausage(figure, v3(-0.11, POT.water + 0.002, -0.06), 4.0, { lean: -0.10 });
}

// A flat stick, worn thin by many Christmases. Its origin is where she holds it.
function paddle() {
  const { length, grip } = PADDLE;
  return new Figure()
    .add(new THREE.CylinderGeometry(0.012, 0.014, length - 0.20, 10).rotateX(Math.PI / 2).translate(0, 0, (length - 0.20) / 2 - grip), grained(PALE_WOOD))
    .add(new THREE.BoxGeometry(0.070, 0.016, 0.22).translate(0, 0, length - grip - 0.10), grained(PALE_WOOD));
}

// Leida's yard on the evening when the sausages are boiled.
export class SausageFire {
  constructor(village) {
    this.village = village;
    this.root = new THREE.Group();
    const random = makeRandom(27);
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.35, ambient: 1.3, isVan: true });
    const hard = villageMaterial({ vertexColors: true, roughness: 0.66 }, { wrap: 0.3, ambient: 1.5, isVan: true });
    const shiny = villageMaterial({ vertexColors: true, roughness: 0.30 }, { wrap: 0.3, ambient: 1.6, isVan: true });
    this.leida = new Villager(wool, { ...PUB_PEOPLE.leida.outfit, wear: houseDress, looks: { ...PUB_PEOPLE.leida.outfit.looks, cut: 'bald', coldNose: 0.2 }, hat: 'kerchief', hatColor: [0.60, 0.56, 0.48], hatBand: [0.34, 0.07, 0.07], trousers: [0.12, 0.09, 0.08] });
    this.leida.body.add(bigShawl(SHAWL).build(wool));
    for (const { side, shoulder } of this.leida.arms) shoulder.add(shawlEnd(side, SHAWL).build(wool));
    this.leida.root.scale.setScalar(SIZE);
    this.leida.placeAt(STANDS.x, 0, STANDS.z, 0.62);
    this.leida.wanted = { ...AT_EASE, lean: 0.10, arms: [...AT_EASE.arms] };
    this.paddle = paddle().build(hard);
    this.broth = new THREE.Mesh(new THREE.CircleGeometry(0.244, 34).rotateX(-Math.PI / 2), villageMaterial({ color: new THREE.Color(...BROTH), roughness: 0.16 }, { ambient: 1.4, isVan: true }));
    this.broth.position.y = POT.water;
    this.things = tableLaid(froth(hearth(potOnPoles(new Figure()), random), random)).build(hard);
    this.straight = straightOnes().build(shiny);
    this.crooked = crookedOnes().build(shiny);
    this.hidden = hiddenRing().build(shiny);
    this.embers = emberBed(random).build(new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.embers.layers.set(1);
    this.tongues = [[0.95, 0.62, 0], [0.85, 0.52, 0.8], [0.90, 0.58, 1.6], [0.80, 0.50, 2.4]].map(([width, height, turn], i) => {
      const tongue = tongueOfFire(width, height, 0.21 + i * 0.57);
      tongue.position.y = 0.03;
      tongue.rotation.y = turn;
      return tongue;
    });
    this.guests = new SausageGuests(wool, shiny);
    this.root.add(this.leida.root, this.guests.root, this.paddle, this.broth, this.things, this.straight, this.crooked, this.hidden, this.embers, new ContactShadows(SHADES).mesh, ...this.tongues);
    this.glow = { position: v3(0, -99, 0), color: new THREE.Color(0, 0, 0) };
    village.post.lamps.push(this.glow);
    this.light = { position: v3(0, 0, 0), color: new THREE.Color(), distance: 0 };
    Object.assign(this, { clock: 0, driver: v3(0, 0, 0), dips: v3(0, 0, 0), holds: v3(0, 0, 0), lower: v3(0, 0, 0), upper: v3(0, 0, 0) });
    this.shinesFrom = FIRE.at.clone();
    this.oneMore = new THREE.Group().add(ringOfSausage(new Figure(), v3(0, 0, 0), 2.2, { radius: 0.062 }).build(shiny).rotateX(Math.PI / 2));
    this.bend(false);
  }

  // Whether they have come out as they should.
  bend(isBent) {
    this.straight.visible = !isBent;
    this.crooked.visible = isBent;
  }

  // Everybody's boots on the ground.
  settle() {
    this.root.updateWorldMatrix(true, false);
    const at = this.root.localToWorld(STANDS.clone());
    this.leida.root.position.y = groundHeight(at.x, at.z) - at.y;
    this.guests.settle();
  }

  // listener: where the driver is, or null while nobody is worth looking at. lights: where its light is needed most, or null.
  live(dt, { distance, listener, lights }) {
    this.root.visible = distance < DRAWN_WITHIN;
    this.clock += dt;
    if (!this.root.visible) {
      this.darken();
      return;
    }
    this.root.updateMatrixWorld(true);
    const seen = listener && this.root.worldToLocal(this.driver.copy(listener));
    if (distance < MOVES_WITHIN) {
      this.stir(dt, seen);
      this.guests.live(dt, seen);
    }
    this.shinesFrom.lerp(lights ?? FIRE.at, 1 - Math.exp(-FIRE.follows * dt));
    this.shine(distance);
  }

  stir(dt, listener) {
    const { leida, paddle: stick, root, dips, holds, lower, upper } = this;
    const turn = (this.clock / STIRS.every) * Math.PI * 2;
    dips.set(0.02 + Math.cos(turn) * STIRS.round, POT.water - 0.16, 0.02 + Math.sin(turn) * STIRS.round);
    holds.set(-0.235 + Math.cos(turn) * 0.045, 1.15, -0.26 + Math.sin(turn) * 0.035);
    stick.position.copy(holds);
    lower.copy(holds).lerp(dips, 0.20);
    stick.lookAt(root.localToWorld(dips));
    root.localToWorld(lower);
    root.localToWorld(upper.copy(holds));
    const { x, y, z } = listener ?? OVER_POT;
    const dx = x - STANDS.x;
    const dz = z - STANDS.z;
    const { wanted } = leida;
    wanted.turn = clamp(wrapAngle(Math.atan2(dx, dz) - leida.root.rotation.y), -NECK_TURNS, NECK_TURNS);
    wanted.nod = clamp((EYES - y) / Math.hypot(dx, dz), -0.3, 0.6) * 0.75;
    wanted.arms[0] = leida.reachFor(0, lower, 0.35);
    wanted.arms[1] = leida.reachFor(1, upper, 0.4);
    leida.update(dt);
  }

  shine(distance) {
    const { clock, glow, light, village: { limelight } } = this;
    const flicker = 1 + 0.10 * Math.sin(clock * 11.3) + 0.07 * Math.sin(clock * 17.9 + 1) + 0.05 * Math.sin(clock * 5.1);
    light.color.copy(FIRE.light).multiplyScalar(FIRE.strength * flicker);
    light.distance = distance;
    this.root.localToWorld(light.position.copy(this.shinesFrom));
    glow.color.copy(light.color).multiplyScalar(FIRE.glow);
    this.root.localToWorld(glow.position.copy(FIRE.at));
    if (distance < SHINES_WITHIN) limelight.askForLamp(this, light);
  }

  darken() {
    this.root.visible = false;
    this.glow.color.setScalar(0);
    this.glow.position.set(0, -99, 0);
  }

  steamAt(target) {
    return this.root.localToWorld(target.set(0, POT.rim - 0.02, 0));
  }
}
