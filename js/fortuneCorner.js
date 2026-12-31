import * as THREE from 'three';
import { glowing } from './coachwork.js';
import { SINGERS } from './choir.js';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Figure, v3 } from './sculpt.js';
import { bigShawl, shawlEnd } from './shawl.js';
import { FLAME, flickerOf } from './stormLantern.js';
import { atOnce, stitch } from './tailor.js';
import { clamp, lerp, smoothstep, valueNoise, wrapAngle } from './util.js';
import { AT_EASE, Villager } from './villager.js';

// Everything as seen by Tiiu, who faces the road: her stove on the right hand, the candle and the sheet on the left.
const SUNK = 0.25;
const STANDS = v3(-0.15, 0, -0.35);
const STOVE = { x: -0.74, z: 0.02, radius: 0.185, bottom: 0.17, top: 0.66, pipe: 1.62 };
const BUCKET = { x: -0.06, z: 0.12, bottom: 0.42, rim: 0.70, water: 0.64, radius: 0.150 };
const CRATE = { height: 0.42, half: 0.20 };
const BLOCK = { x: 0.30, z: 0.25, radius: 0.165, top: 0.80 };
const WICK = v3(0.30, 1.005, 0.25);
const SHEET = { left: -0.02, right: 1.44, bottom: 0.78, top: 1.98, z: -0.95 };
// The brightest spot on the sheet, behind the tin.
const POOL = { x: 0.66, y: 1.42 };
const POLES = { height: 2.12, beyond: 0.10, radius: 0.026 };
const LADLE = { length: 0.44, bowl: 0.047 };
const HANDS = { stirs: v3(-0.44, 1.00, 0.00), pours: v3(-0.34, 1.06, 0.06), rests: v3(-0.42, 0.88, 0.02), dips: v3(-0.01, 0.625, 0.10), shows: v3(0.337, 1.043, 0.035) };
const BOWLS = { stirs: v3(STOVE.x, STOVE.top + 0.055, STOVE.z), pours: v3(-0.03, 0.88, BUCKET.z - 0.03) };
const LUMP = { size: 0.056, inHand: v3(0.030, 0.034, 0.015), thick: 0.8 };
const STITCHES_IN_A_FRAME = 2;
const SHADOW_FLOATS = 0.006;
const SHADE = 0.05;

// Seconds after she has taken the ladle off the stove.
export const POURING = { swings: 1.1, tips: 1.7, empties: 2.7, dips: 3.6, lifts: 4.9, shows: 6.3 };
const DRAWN_WITHIN = 110;
const [SHINES_WITHIN, SHADOW_WITHIN] = [60, 45];
const CANDLE_LIGHT = 3.2;
const GLOW = 0.22;
const CASTS = { centre: v3(STANDS.x, 0.75, STANDS.z), half: v3(0.20, 0.62, 0.17) };
const LOOKS = { skin: [0.54, 0.30, 0.22], hair: [0.52, 0.51, 0.49], cut: 'bald', brow: [0.44, 0.42, 0.39], browWeight: 0.6, browLift: 0.004, iris: [0.12, 0.20, 0.26], lips: [0.42, 0.13, 0.11], width: 0.94, jaw: 0.90, nose: 1.05, cheeks: 1.0, smile: 1.3, blush: 0.55, coldNose: 0.25 };
const NECK_TURNS = 1.1;
const SIZE = 0.93;

const [IRON, PIPE, EMBERS, ZINC, WATER, WOOD, LINEN, RED, STEEL] = [[0.075, 0.066, 0.062], [0.105, 0.098, 0.094], [2.6, 0.62, 0.10], [0.52, 0.49, 0.44], [0.012, 0.018, 0.022], [0.34, 0.23, 0.13], [0.66, 0.64, 0.58], [0.42, 0.055, 0.045], [0.34, 0.34, 0.35]];
const [WAX, TIN, MOLTEN] = [[0.30, 0.20, 0.095], [0.62, 0.63, 0.66], new THREE.Color(0.66, 0.60, 0.52)];
const SHAWL = [[0.33, 0.055, 0.050], [0.46, 0.39, 0.29]];

const cylinder = (figure, { x, z }, from, to, bottom, top, color, segments = 24) => figure.add(new THREE.CylinderGeometry(top, bottom, to - from, segments).translate(x, (from + to) / 2, z), color);
const grained = (p) => WOOD.map((c) => c * (0.72 + 0.5 * valueNoise(p.x * 34 + 9, p.y * 5 + p.z * 34 + 9)));

function stove(figure) {
  const { bottom, top, radius, pipe } = STOVE;
  const rust = (p) => IRON.map((c, i) => c * (1 + [1.5, 0.6, 0.2][i] * valueNoise(p.x * 22 + 9, p.y * 22 + p.z * 9 + 9)));
  cylinder(figure, STOVE, bottom, top - 0.03, radius, radius * 0.93, rust, 32);
  cylinder(figure, STOVE, top - 0.03, top, radius * 1.12, radius * 1.12, rust, 32);
  cylinder(figure, STOVE, bottom - 0.02, bottom, radius * 1.08, radius * 1.08, rust, 32);
  for (const turn of [0.5, 2.6, 4.7]) cylinder(figure, { x: STOVE.x + Math.cos(turn) * 0.13, z: STOVE.z + Math.sin(turn) * 0.13 }, -SUNK, bottom, 0.014, 0.018, IRON, 8);
  const chimney = { x: STOVE.x - 0.06, z: STOVE.z - 0.10 };
  cylinder(figure, chimney, top, pipe, 0.045, 0.045, PIPE, 16);
  cylinder(figure, chimney, pipe + 0.03, pipe + 0.09, 0.085, 0.01, PIPE, 16);
  for (const y of [0.95, 1.30]) cylinder(figure, chimney, y, y + 0.02, 0.049, 0.049, IRON, 16);
  const doorAt = (y, z) => new THREE.Matrix4().setPosition(STOVE.x, y, STOVE.z + z);
  figure.add(new THREE.BoxGeometry(0.17, 0.17, 0.03), IRON, doorAt(0.40, radius - 0.010));
  figure.add(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8).rotateX(Math.PI / 2), STEEL, new THREE.Matrix4().setPosition(STOVE.x + 0.065, 0.40, STOVE.z + radius + 0.02));
  return figure;
}

function bucketOnCrate(figure) {
  const { bottom, rim, water, radius } = BUCKET;
  const { half, height } = CRATE;
  for (let i = -2; i < 4; i++) {
    const y = 0.055 + i * 0.108;
    for (const s of [-1, 1]) {
      figure.add(new THREE.BoxGeometry(half * 2, 0.092, 0.016), grained, new THREE.Matrix4().setPosition(BUCKET.x, y, BUCKET.z + s * half * 0.92));
      figure.add(new THREE.BoxGeometry(0.016, 0.092, half * 1.84), grained, new THREE.Matrix4().setPosition(BUCKET.x + s * half, y, BUCKET.z));
    }
  }
  figure.add(new THREE.BoxGeometry(half * 2.04, 0.016, half * 1.9), grained, new THREE.Matrix4().setPosition(BUCKET.x, height - 0.012, BUCKET.z));
  const zinc = (p) => ZINC.map((c) => c * (0.75 + 0.5 * valueNoise(p.x * 40 + p.z * 40 + 40, p.y * 30 + 9)));
  const side = new THREE.LatheGeometry([[0, bottom], [radius * 0.74, bottom], [radius, rim], [radius + 0.010, rim + 0.004], [radius + 0.004, rim - 0.008], [radius - 0.006, rim], [radius * 0.90, water]].map(([x, y]) => new THREE.Vector2(x, y)), 36);
  figure.add(side.translate(BUCKET.x, 0, BUCKET.z), zinc);
  figure.add(new THREE.CircleGeometry(radius * 0.93, 32).rotateX(-Math.PI / 2).translate(BUCKET.x, water, BUCKET.z), WATER);
  for (const [turn, out, size] of [[0.6, 0.085, 0.040], [2.3, 0.075, 0.050], [4.2, 0.095, 0.034]]) figure.add(new THREE.CylinderGeometry(size, size * 0.9, 0.012, 5).translate(BUCKET.x + Math.cos(turn) * out, water + 0.003, BUCKET.z + Math.sin(turn) * out), [0.34, 0.42, 0.48]);
  return figure;
}

function candleOnBlock(figure) {
  const { x, z, top } = BLOCK;
  figure.sculpt(v3(x, top / 2, z), choppingBlock, (p) => (p.y > top - 0.006 ? rings(p) : grained(p).map((c) => c * 0.7)), { across: 60, down: 40, reach: 0.8 });
  cylinder(figure, BLOCK, top, top + 0.008, 0.062, 0.066, STEEL);
  return figure;
}

const choppingBlock = (p) => {
  const [x, z] = [p.x - BLOCK.x, p.z - BLOCK.z];
  return Math.max(Math.hypot(x, z) - BLOCK.radius - 0.007 * valueNoise(Math.atan2(x, z) * 9 + 20, p.y * 6), p.y - BLOCK.top, -SUNK - p.y);
};
const rings = (p) => WOOD.map((c) => c * (1.35 + 0.22 * Math.sin(Math.hypot(p.x - BLOCK.x, p.z - BLOCK.z) * 260)));

// What shines by itself: the fire behind the grate, and the wax round the wick.
function embersAndWax() {
  const figure = new Figure();
  for (let i = 0; i < 4; i++) figure.add(new THREE.PlaneGeometry(0.022, 0.085), (p) => EMBERS.map((c) => c * (p.y < 0.40 ? 1.15 : 0.45)), new THREE.Matrix4().setPosition(STOVE.x - 0.054 + i * 0.036, 0.400, STOVE.z + STOVE.radius + 0.007));
  const [foot, end] = [BLOCK.top + 0.008, WICK.y - 0.030];
  const shape = new THREE.LatheGeometry([[0.025, foot], [0.023, (foot + end) / 2], [0.0225, end - 0.012], [0.021, end], [0.015, end - 0.004], [0, end - 0.005]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
  figure.add(shape.translate(BLOCK.x, 0, BLOCK.z), (p) => WAX.map((c, i) => c * (0.35 + [2.6, 2.1, 1.5][i] * smoothstep(end - 0.11, end, p.y) ** 2)));
  return figure;
}

// Frozen as stiff as a board, which is just what a shadow wants.
function sheetOnPoles(figure) {
  const { left, right, bottom, top, z } = SHEET;
  const poles = [left - POLES.beyond, right + POLES.beyond];
  for (const x of poles) cylinder(figure, { x, z }, -SUNK, POLES.height, POLES.radius, POLES.radius * 0.8, grained, 10);
  figure.add(new THREE.CylinderGeometry(0.007, 0.007, poles[1] - poles[0], 6).rotateZ(Math.PI / 2).translate((poles[0] + poles[1]) / 2, top + 0.012, z), [0.30, 0.24, 0.16]);
  const cloth = new THREE.BoxGeometry(right - left, top - bottom, 0.010, 40, 14, 1).translate((left + right) / 2, (bottom + top) / 2, z);
  const { position, normal } = cloth.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y] = [position.getX(i), position.getY(i)];
    const fold = 0.16 * Math.sin(x * 9 + Math.sin(y * 3) * 0.7) + 0.10 * Math.sin(x * 23 + y * 4);
    if (Math.abs(normal.getZ(i)) > 0.5) normal.setXYZ(i, ...v3(fold * smoothstep(bottom - 0.6, top, y), 0, normal.getZ(i)).normalize().toArray());
    if (y < bottom + 0.01) position.setY(i, y + 0.018 * Math.sin(x * 11));
  }
  const hem = (p) => Math.min(p.y - bottom, top - p.y, p.x - left, right - p.x);
  const candlelit = (p) => lerp(1.16, 0.50, smoothstep(0.30, 1.0, Math.hypot(p.x - POOL.x, (p.y - POOL.y) * 1.15)));
  figure.add(cloth, (p) => LINEN.map((c, i) => c * (hem(p) < 0.03 ? 0.86 : 1) * candlelit(p) ** [0.8, 1, 1.3][i]));
  for (const [up, high] of [[0.115, 0.040], [0.162, 0.015]]) figure.add(new THREE.PlaneGeometry(right - left, high).translate((left + right) / 2, bottom + up, z + 0.007), RED);
  for (const x of [left + 0.06, (left + right) / 2, right - 0.06]) figure.add(new THREE.BoxGeometry(0.018, 0.080, 0.030).translate(x, top, z), [0.42, 0.27, 0.14]);
  return figure;
}

// Its origin is the palm, and the bowl hangs at the far end.
function handle() {
  const { length, bowl } = LADLE;
  return new Figure()
    .add(new THREE.CapsuleGeometry(0.012, 0.25, 4, 12).rotateX(Math.PI / 2).translate(0, 0, 0.045), grained)
    .add(new THREE.CylinderGeometry(0.0045, 0.0055, length - 0.17 - bowl, 8).rotateX(Math.PI / 2).translate(0, 0, 0.17 + (length - 0.17 - bowl) / 2), STEEL);
}

function ladleBowl() {
  const { bowl } = LADLE;
  const cup = new THREE.LatheGeometry([[0, -bowl * 0.72], [bowl * 0.62, -bowl * 0.58], [bowl, 0], [bowl * 0.93, 0], [bowl * 0.56, -bowl * 0.48], [0, -bowl * 0.60]].map(([x, y]) => new THREE.Vector2(x, y)), 24);
  return new Figure().add(cup, STEEL);
}

const tarnished = (p) => TIN.map((c) => c * (0.45 + 0.85 * valueNoise(p.x * 16 + 30, p.y * 16 + p.z * 13 + 30)));

// A rod with round ends, blistered and torn by the cold water.
function blisteredRod(from, to, ra, rb) {
  const along = to.clone().sub(from);
  const length = along.length();
  const profile = [];
  for (let i = 0; i <= 4; i++) profile.push([ra * Math.sin((i / 4) * Math.PI / 2), -ra * Math.cos((i / 4) * Math.PI / 2)]);
  for (let i = 1; i < 9; i++) profile.push([lerp(ra, rb, i / 9), length * i / 9]);
  for (let i = 0; i <= 4; i++) profile.push([rb * Math.cos((i / 4) * Math.PI / 2), length + rb * Math.sin((i / 4) * Math.PI / 2)]);
  const rod = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(Math.max(x, 1e-4), y)), 14);
  rod.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), along.normalize())).translate(from.x, from.y, from.z);
  const { position, normal } = rod.attributes;
  const [p, n] = [v3(0, 0, 0), v3(0, 0, 0)];
  const thickness = Math.min(ra, rb, 0.26);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const swells = thickness * (0.24 * valueNoise(p.x * 5 + 30, p.y * 5 + p.z * 4 + 30) + 0.16 * valueNoise(p.x * 15 + 30, p.y * 15 + p.z * 13 + 30));
    position.setXYZ(i, ...p.addScaledVector(n.fromBufferAttribute(normal, i), swells).toArray());
  }
  rod.computeVertexNormals();
  return rod;
}

// Where rods meet they lie equally deep, so the tin is always in one piece.
function lumpOf({ rods }) {
  const figure = new Figure();
  for (const [ax, ay, bx, by, ra, rb] of rods) {
    const [from, to] = [[ax, ay], [bx, by]].map(([x, y]) => v3(x, y, 0.15 * Math.sin(x * 2.3 + y * 1.9)));
    figure.add(blisteredRod(from, to, ra, rb), tarnished);
  }
  return figure;
}

// Where everything between the lamp and the sheet ends up on the sheet.
function shadowOnSheet(lamp, into) {
  const { x, y, z } = lamp;
  const wall = SHEET.z + 0.005 + SHADOW_FLOATS;
  const away = z - wall;
  return into.set(away, 0, -x, x * wall, 0, away, -y, y * wall, 0, 0, -wall, z * wall, 0, 0, -1, z);
}

// Tiiu by the road at New Year, with a hot stove, cold water and a sheet to read from.
export class FortuneCorner {
  constructor(village) {
    this.village = village;
    this.root = new THREE.Group();
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.35, ambient: 1.3, isVan: true });
    const hard = villageMaterial({ vertexColors: true, roughness: 0.62 }, { wrap: 0.3, ambient: 1.9 });
    this.metal = villageMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.65 }, { wrap: 0.3, ambient: 1.2, isVan: true });
    const { cloth, trim, hat, hatColor, hatBand } = SINGERS.oja;
    this.tiiu = new Villager(wool, { cloth, trim, hat, hatColor, hatBand, length: 0.20, mitten: [0.42, 0.36, 0.27], hair: [0.52, 0.51, 0.49], looks: LOOKS });
    this.tiiu.body.add(bigShawl(SHAWL).build(wool));
    for (const { side, shoulder } of this.tiiu.arms) shoulder.add(shawlEnd(side, SHAWL).build(wool));
    this.tiiu.root.scale.setScalar(SIZE);
    this.tiiu.placeAt(STANDS.x, 0, STANDS.z, 0);
    this.ladle = handle().build(hard);
    this.cup = ladleBowl().build(hard);
    this.moltenInLadle = new THREE.Mesh(new THREE.CircleGeometry(LADLE.bowl * 0.80, 20).rotateX(-Math.PI / 2), glowing(MOLTEN));
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0030, 1, 8).translate(0, -0.5, 0), glowing(MOLTEN));
    const flameShape = new THREE.SphereGeometry(0.0095, 12, 10).scale(1, 2.7, 1);
    this.flame = new THREE.Mesh(flameShape, glowing(FLAME.color));
    this.flame.position.copy(WICK);
    this.shining = embersAndWax().build(new THREE.MeshBasicMaterial({ vertexColors: true }));
    for (const { layers } of [this.moltenInLadle, this.stream, this.flame, this.shining]) layers.set(1);
    const things = sheetOnPoles(candleOnBlock(bucketOnCrate(stove(new Figure())))).build(hard);
    this.shade = new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(SHADE), fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, depthWrite: false });
    this.root.add(this.tiiu.root, this.ladle, this.cup, this.moltenInLadle, this.stream, this.flame, this.shining, things);
    this.glow = { position: v3(0, -99, 0), color: new THREE.Color(0, 0, 0) };
    village.post.lamps.push(this.glow);
    this.palm = HANDS.stirs.clone();
    this.other = HANDS.rests.clone();
    this.bowl = BOWLS.stirs.clone();
    this.clock = 0;
    this.hasTin = true;
    // Something of both to draw while the game is loading, so that the first real lump holds nothing up.
    this.takeOut(atOnce(() => ladleBowl().build(this.metal)));
  }

  // Her boots find the snow, wherever it is.
  settle() {
    this.forget();
    this.root.updateWorldMatrix(true, false);
    const at = this.root.localToWorld(STANDS.clone());
    this.tiiu.root.position.y = groundHeight(at.x, at.z) - at.y;
  }

  // A new fortune in the ladle.
  melt(fortune) {
    this.forget();
    this.figure = lumpOf(fortune);
  }

  forget() {
    for (const mesh of [this.lump, this.shadow]) mesh?.removeFromParent();
    this.lump?.geometry.dispose();
    this.lump = this.shadow = this.figure = null;
  }

  cast() {
    for (let i = 0; i < STITCHES_IN_A_FRAME && this.figure.stitches.length; i++) stitch(this.figure);
    if (this.figure.stitches.length) return;
    this.takeOut(this.figure.build(this.metal));
    this.lump.visible = this.shadow.visible = false;
    this.figure = null;
  }

  takeOut(lump) {
    this.lump = lump;
    this.lump.scale.set(LUMP.size, LUMP.size, LUMP.size * LUMP.thick);
    this.shadow = new THREE.Mesh(this.lump.geometry, this.shade);
    this.shadow.matrixAutoUpdate = this.shadow.frustumCulled = false;
    this.shadow.renderOrder = 1;
    this.shadow.layers.set(1);
    this.root.add(this.lump, this.shadow);
  }

  // since: seconds after the ladle has left the stove, or null while it is on it. listener: whom she talks to.
  live(dt, { distance, since, listener }) {
    this.root.visible = distance < DRAWN_WITHIN;
    this.clock += dt;
    if (!this.root.visible) {
      this.darken();
      return;
    }
    if (this.figure) this.cast();
    this.handle(dt, since);
    this.look(dt, since, listener);
    if (this.lump) this.show(since);
    this.shine(distance);
  }

  handle(dt, since) {
    const { clock } = this;
    const isPouring = since !== null && since > 0 && since < POURING.empties + 0.5;
    const tilt = isPouring ? smoothstep(POURING.swings, POURING.tips, since) * (1 - smoothstep(POURING.empties, POURING.empties + 0.5, since)) : 0;
    const stir = isPouring ? v3(0, 0, 0) : v3(0.018 * Math.sin(clock * 2.1), 0.004 * Math.sin(clock * 3.3), 0.018 * Math.cos(clock * 2.1));
    this.palm.lerp(isPouring ? HANDS.pours : HANDS.stirs, 1 - Math.exp(-5 * dt));
    this.bowl.lerp((isPouring ? BOWLS.pours : BOWLS.stirs).clone().add(stir), 1 - Math.exp(-5 * dt));
    this.ladle.position.copy(this.palm);
    this.ladle.up.set(0, 1, 0);
    this.ladle.lookAt(this.root.localToWorld(this.bowl.clone()));
    const alongHandle = this.bowl.clone().sub(this.palm).setLength(LADLE.length);
    this.cup.position.copy(this.palm).add(alongHandle);
    this.cup.rotation.set(0, Math.atan2(alongHandle.x, alongHandle.z), 1.15 * tilt, 'YXZ');
    this.cup.updateMatrix();
    const lip = v3(-LADLE.bowl, 0, 0).applyMatrix4(this.cup.matrix);
    const left = isPouring ? 1 - smoothstep(POURING.tips, POURING.empties, since) : 1;
    this.moltenInLadle.position.copy(this.cup.position).lerp(lip, 0.45 * tilt).add(v3(0, -0.010, 0));
    this.moltenInLadle.scale.setScalar((1 - 0.25 * tilt) * Math.max(left, 0.05));
    const isFlowing = since !== null && since > POURING.tips && since < POURING.empties;
    this.moltenInLadle.visible = this.hasTin && (since === null || since < POURING.empties);
    this.stream.visible = isFlowing;
    if (!isFlowing) return;
    this.stream.position.copy(lip);
    this.stream.scale.set(1, lip.y - BUCKET.water, 1);
  }

  look(dt, since, listener) {
    const { tiiu } = this;
    const isDipping = since !== null && since > POURING.dips && since < POURING.lifts;
    const isShowing = since !== null && since >= POURING.lifts;
    this.other.lerp(isDipping ? HANDS.dips : isShowing ? HANDS.shows : HANDS.rests.clone().setX(0.10), 1 - Math.exp(-4.5 * dt));
    this.root.updateMatrixWorld(true);
    const [left, right] = [this.other, this.palm].map((at) => this.root.localToWorld(at.clone()));
    const eyes = isShowing ? v3(0.6, 1.4, SHEET.z) : isDipping || since !== null ? v3(BUCKET.x, 0.6, BUCKET.z) : listener ? this.root.worldToLocal(listener.clone()) : v3(STOVE.x, STOVE.top, STOVE.z);
    const [dx, dy, dz] = [eyes.x - STANDS.x, eyes.y - 1.45, eyes.z - STANDS.z];
    tiiu.wanted = { ...AT_EASE, lean: isDipping ? 0.62 : since !== null && !isShowing ? 0.16 : 0.06, turn: clamp(wrapAngle(Math.atan2(dx, dz)), -NECK_TURNS, NECK_TURNS), nod: clamp(-dy / Math.hypot(dx, dz), -0.3, 0.55) * 0.7, arms: [tiiu.reachFor(0, left, 0.35), tiiu.reachFor(1, right, 0.35)] };
    tiiu.update(dt);
  }

  show(since) {
    const { lump, shadow } = this;
    const isOut = since !== null && since > POURING.lifts - 0.25;
    lump.visible = isOut;
    const { elbow } = this.tiiu.arms[0];
    lump.position.copy(this.root.worldToLocal(elbow.localToWorld(this.tiiu.palmPoint(v3(0, 0, 0))))).add(LUMP.inHand);
    const settles = since === null ? 0 : smoothstep(POURING.shows - 0.4, POURING.shows + 1.6, since);
    lump.rotation.set(0.10 * Math.sin(this.clock * 0.9), lerp(2.3, 0.10 * Math.sin(this.clock * 0.7), settles), 0.05 * Math.sin(this.clock * 0.6));
    lump.updateMatrix();
    shadow.visible = isOut && since > POURING.shows - 0.6;
    shadowOnSheet(this.flame.position, shadow.matrix).multiply(lump.matrix);
  }

  shine(distance) {
    const { clock } = this;
    const flicker = flickerOf(clock);
    this.flame.position.set(WICK.x + 0.0022 * Math.sin(clock * 5.3), WICK.y + 0.0016 * Math.sin(clock * 7.9), WICK.z);
    this.flame.scale.set(1, 0.9 + 0.12 * Math.sin(clock * 8.7), 1);
    const color = FLAME.light.clone().multiplyScalar(CANDLE_LIGHT * flicker);
    this.glow.color.copy(color).multiplyScalar(GLOW);
    this.glow.position.copy(this.root.localToWorld(this.flame.position.clone()));
    const { limelight } = this.village;
    if (distance < SHINES_WITHIN) limelight.askForLamp(this, { position: this.glow.position.clone(), color, distance });
    if (distance < SHADOW_WITHIN) limelight.askForShadow(this, { ...CASTS, root: this.root, distance });
  }

  darken() {
    this.root.visible = false;
    this.glow.color.setScalar(0);
    this.glow.position.set(0, -99, 0);
  }

  get waterAt() {
    return this.root.localToWorld(v3(BUCKET.x, BUCKET.water, BUCKET.z));
  }

  get smokeAt() {
    return this.root.localToWorld(v3(STOVE.x - 0.06, STOVE.pipe + 0.08, STOVE.z - 0.10));
  }
}
