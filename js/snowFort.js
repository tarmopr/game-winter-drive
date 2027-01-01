import * as THREE from 'three';
import { SNOW, color } from './houseParts.js';
import { breakable, solidPost } from './colliders.js';
import { LanternLight } from './lanternLight.js';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { SKI, loneSki } from './loneSki.js';
import { Figure, blend, ellipsoid, taperedCapsule, v3 } from './sculpt.js';
import { stormLantern } from './stormLantern.js';
import { clamp, damp, smoothstep, valueNoise, wrapAngle } from './util.js';
import { AT_EASE, Villager } from './villager.js';

// Between the garden swing of Kivi and the stone wall by the road. Everything as seen from the middle of the fort, which faces the road.
export const FORT = { x: -113.7, z: -87.7, yaw: 0.46 };
const WALL = { radius: 1.42, from: -2.25, to: 2.25 };
const COURSES = [{ blocks: 12, y: 0.17, high: 0.46, thick: 0.44 }, { blocks: 12, y: 0.56, high: 0.40, thick: 0.38, shifted: 0.5 }, { blocks: 12, y: 0.90, high: 0.32, thick: 0.33, every: 2 }];
const MAST = { x: 1.36, z: 0.36, foot: 0.62, broomFoot: 0.40, leans: 0.06 };
const BROOM = { long: 1.75, radius: 0.016 };
const FLAG = { size: 0.72, flat: 1.8, onSki: 1.66, onBroom: 1.58 };
const SIGN = { x: -1.62, z: 1.46, y: 1.22, wide: 0.80, high: 0.46 };
const LANTERN = { at: v3(-0.74, 1.03, 1.17), size: 1.15 };
const CASTS = { centre: v3(0, 0.6, 0.55), half: v3(0.60, 0.60, 0.20) };
const DRAWN_WITHIN = 110;
const DUCKS_BY = 0.62;
const STANDS_HIGHER = 1.05;
const SEEN = new THREE.Vector3();
const HOLDS_ON = { y: 0.80, radius: 1.27, apart: 0.13 };
const NECK_TURNS = 1.2;
const BIG_HEADED = 1.20;

const WOODEN = color(0x8a6c48);
const [HANDLE, TWIGS, RIB] = [[0.33, 0.24, 0.14], [0.14, 0.085, 0.045], [0.40, 0.33, 0.24]];
const [FLAG_RED, SEAM] = [[0.44, 0.075, 0.045], [0.16, 0.022, 0.015]];

const KID_FACE = { hair: [0.42, 0.29, 0.14], cut: 'bald', brow: [0.34, 0.23, 0.12], browWeight: 0.55, browLift: 0.005, iris: [0.10, 0.20, 0.30], lips: [0.46, 0.14, 0.11], width: 1.03, jaw: 0.90, nose: 0.78, cheeks: 1.6, smile: 1.3, blush: 0.95, coldNose: 0.45 };
const KIDS = [
  { x: -0.80, z: 0.58, size: 0.66, hat: 'beanie', hatColor: [0.55, 0.36, 0.05], hatBand: [0.42, 0.05, 0.04], cloth: [0.05, 0.13, 0.30], trim: [0.42, 0.05, 0.04], scarf: [[0.42, 0.05, 0.04], [0.60, 0.55, 0.42]], skin: [0.56, 0.34, 0.26] },
  { x: -0.18, z: 0.95, size: 0.71, hat: 'ushanka', hatColor: [0.075, 0.055, 0.040], hatBand: [0.16, 0.115, 0.075], cloth: [0.30, 0.065, 0.045], trim: [0.05, 0.10, 0.06], scarf: [[0.06, 0.20, 0.11], [0.60, 0.55, 0.42]], skin: [0.54, 0.32, 0.24] },
  { x: 0.53, z: 0.84, size: 0.56, hat: 'beanie', hatColor: [0.36, 0.05, 0.16], hatBand: [0.60, 0.55, 0.45], cloth: [0.42, 0.26, 0.045], trim: [0.60, 0.55, 0.45], scarf: [[0.05, 0.16, 0.34], [0.60, 0.55, 0.42]], skin: [0.58, 0.36, 0.28] },
];

// How much a crate has to add, so that all three look over the wall.
const crateOf = ({ size }) => (KIDS[1].size - size) * STANDS_HIGHER;

// Packed in a fish crate and turned out like a cake.
function layBlock(kit, turn, { y, high, thick, blocks }) {
  const wide = ((WALL.to - WALL.from) * WALL.radius) / blocks + 0.03;
  const own = 30 + turn * 7.7 + y * 31;
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const squared = (value) => Math.sign(value) * Math.abs(value) ** 0.28;
  kit.grid('snow', 14, 9, (u, v) => {
    const [around, down] = [u * Math.PI * 2, v * Math.PI];
    const [a, b, c] = [squared(Math.sin(down) * Math.cos(around)), squared(Math.cos(down)), squared(Math.sin(down) * Math.sin(around))];
    const dented = 1 + 0.10 * (valueNoise(own + a * 1.3 + b, own + c * 1.6) - 0.5) + 0.05 * (valueNoise(own + a * 4, own + c * 4 + b * 3) - 0.5);
    const [along, out] = [(a * wide * dented) / 2, WALL.radius + (c * thick * dented) / 2 - 0.05 * y];
    return v3(sin * out + cos * along, y + (b * high * dented) / 2, cos * out - sin * along);
  }, SNOW);
}

function fortSign() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 294 });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a98a5e';
  ctx.fillRect(0, 0, 512, 294);
  ctx.fillStyle = 'rgb(60 38 18 / .28)';
  for (let i = 0; i < 9; i++) ctx.fillRect(0, i * 34 + 6 * Math.sin(i * 2.3), 512, 2 + (i % 3));
  ctx.fillRect(0, 144, 512, 6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const write = (word, y, size, step, ink, mirroredAt = -1) => [...word].forEach((letter, i) => {
    ctx.save();
    ctx.translate(256 + (i - (word.length - 1) / 2) * step, y + 9 * Math.sin(i * 2.7 + y));
    ctx.rotate(0.09 * Math.sin(i * 4.1 + 1));
    if (i === mirroredAt) ctx.scale(-1, 1);
    ctx.font = `800 ${size}px "Overpass", Arial, sans-serif`;
    ctx.fillStyle = ink;
    ctx.fillText(letter, 0, 0);
    ctx.restore();
  });
  write('KINDLUS', 86, 92, 66, '#8c1f18', 6);
  write('PAROOL!', 208, 70, 54, '#1c3a63');
  return canvas;
}

// What stands there all winter: the wall, and a sign for those who can read. Water is poured over it every evening, so it only rattles.
export function buildSnowFort(kit, addSign) {
  const { x, z, yaw } = FORT;
  kit.setFrame(x, groundHeight(x, z), z, yaw);
  breakable(kit, { kind: 'snowFort' }, () => {
    for (const course of COURSES) {
      const { blocks, shifted = 0, every = 1 } = course;
      for (let i = 0; i + shifted < blocks; i += every) layBlock(kit, WALL.from + ((i + 0.5 + shifted) / blocks) * (WALL.to - WALL.from), course);
    }
    for (let i = 0; i < 6; i++) {
      const turn = WALL.from + ((i + 0.5) / 6) * (WALL.to - WALL.from);
      solidPost(kit, Math.sin(turn) * WALL.radius, Math.cos(turn) * WALL.radius, 0.46, 'snowFort');
    }
    solidPost(kit, 0, 0.45, 0.95, 'snowFort');
  });
  kit.box('paint', SIGN.x, SIGN.y, SIGN.z - 0.022, SIGN.wide + 0.02, SIGN.high + 0.02, 0.022, WOODEN, { skipBottom: false });
  kit.box('paint', SIGN.x, SIGN.y / 2, SIGN.z - 0.05, 0.05, SIGN.y + 0.3, 0.03, WOODEN);
  for (const kid of KIDS.filter((each) => crateOf(each) > 0)) {
    const high = crateOf(kid);
    for (const share of [0.25, 0.75]) kit.box('paint', kid.x, high * share, kid.z - 0.02, 0.44, high * 0.44, 0.34, WOODEN);
  }
  addSign(fortSign(), kit, SIGN.x, SIGN.y, SIGN.z, SIGN.wide, SIGN.high);
}

// The long johns of the middle one, frozen stiff in the middle of a flutter. The waist is at the mast, and the flap with its two buttons towards the road.
function flag() {
  const flat = (shape) => (p) => shape(v3(p.x, p.y, p.z * FLAG.flat)) / FLAG.flat;
  const seat = flat(blend(0.05, ellipsoid(0, -0.10, 0, 0.190, 0.140, 0.150), ellipsoid(0, -0.27, 0.02, 0.205, 0.150, 0.175)));
  const seam = (p) => p.z > 0 && Math.abs(Math.max(Math.abs(p.x) - 0.125, Math.abs(p.y + 0.20) - 0.095)) < 0.0065;
  const figure = new Figure().sculpt(v3(0, -0.18, 0), (p) => Math.max(seat(p), p.y + 0.004), (p) => (p.y > -0.045 ? RIB : seam(p) ? SEAM : FLAG_RED), { across: 56, down: 44, reach: 0.4 });
  for (const s of [-1, 1]) {
    const [hip, knee, ankle] = [v3(s * 0.100, -0.30, 0), s > 0 ? v3(0.125, -0.62, 0.02) : v3(-0.150, -0.60, 0.14), s > 0 ? v3(0.120, -0.95, -0.03) : v3(-0.110, -0.90, -0.02)];
    const colour = (p) => (p.distanceTo(ankle) < 0.075 ? RIB : FLAG_RED);
    for (const [from, to, [thick, thin]] of [[hip, knee, [0.105, 0.080]], [knee, ankle, [0.080, 0.056]]]) figure.sculpt(from.clone().lerp(to, 0.5), flat(taperedCapsule(v3(from.x, from.y, from.z * FLAG.flat), v3(to.x, to.y, to.z * FLAG.flat), thick, thin)), colour, { across: 24, down: 28, reach: 0.4 });
    figure.add(new THREE.SphereGeometry(0.013, 10, 6).translate(s * 0.100, -0.125, 0.092), RIB);
  }
  return figure;
}

function broom() {
  const { long, radius } = BROOM;
  const figure = new Figure().add(new THREE.CylinderGeometry(radius, radius, long, 10).translate(0, long / 2, 0), HANDLE);
  for (let i = 0; i < 26; i++) {
    const turn = i * 2.4;
    const spread = 0.02 + 0.055 * Math.sqrt((i + 1) / 26);
    figure.add(new THREE.CylinderGeometry(0.0025, 0.004, 0.42, 4).translate(0, 0.21, 0).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.cos(turn) * spread * 3, 0, Math.sin(turn) * spread * 3))).translate(Math.sin(turn) * 0.012, long - 0.10, Math.cos(turn) * 0.012), TWIGS);
  }
  return figure;
}

// Three pairs of eyes over the edge, a flag, and what the flag flies from.
export class FortGarrison {
  constructor(scene, village) {
    this.village = village;
    this.root = new THREE.Group();
    this.root.visible = false;
    const wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.3, ambient: 1.3, isVan: true });
    const wood = villageMaterial({ vertexColors: true, roughness: 0.7 }, { wrap: 0.2, isVan: true });
    this.kids = KIDS.map(({ x, z, size, skin, ...outfit }, i) => {
      const kid = new Villager(wool, { ...outfit, length: 0.10, looks: { ...KID_FACE, skin } });
      kid.root.scale.setScalar(size);
      kid.head.scale.setScalar(BIG_HEADED);
      kid.root.position.set(x, 0, z);
      kid.root.rotation.y = Math.atan2(x, z);
      this.root.add(kid.root);
      return { person: kid, up: 0, delay: i * 0.22 };
    });
    this.mast = new THREE.Group();
    this.mast.position.set(MAST.x, 0, MAST.z);
    this.mast.rotation.z = -MAST.leans;
    this.ski = loneSki().build(wood);
    this.ski.rotation.x = -Math.PI / 2;
    this.ski.position.y = MAST.foot - SKI.rear;
    this.broom = broom().build(wood);
    this.broom.position.y = MAST.broomFoot;
    this.flag = flag().build(wool);
    this.flag.scale.setScalar(FLAG.size);
    this.flag.position.x = 0.035;
    this.mast.add(this.ski, this.broom, this.flag);
    this.lantern = stormLantern(villageMaterial({ color: 0x3a3f42, roughness: 0.5, metalness: 0.6 }, { snowCover: 0, isVan: true }));
    this.lantern.scale.setScalar(LANTERN.size);
    this.lantern.position.copy(LANTERN.at);
    this.root.add(this.mast, this.lantern);
    this.light = new LanternLight(village, this.root, { at: LANTERN.at, size: LANTERN.size, casts: CASTS });
    this.root.position.set(FORT.x, groundHeight(FORT.x, FORT.z), FORT.z);
    this.root.rotation.y = FORT.yaw;
    this.root.updateMatrixWorld(true);
    for (const kid of this.kids) kid.grips = [1, -1].map((side) => this.gripFor(kid.person.root.position, side));
    this.clock = 0;
    this.fliesFromSki(true);
    scene.add(this.root);
  }

  // A mitten on the wall, in front of whoever stands behind it.
  gripFor({ x, z }, side) {
    const turn = Math.atan2(x, z) + (side * HOLDS_ON.apart) / HOLDS_ON.radius;
    return this.root.localToWorld(v3(Math.sin(turn) * HOLDS_ON.radius, HOLDS_ON.y, Math.cos(turn) * HOLDS_ON.radius));
  }

  get spokesman() {
    return this.kids[1].person;
  }

  fliesFromSki(isSki) {
    this.ski.visible = isSki;
    this.broom.visible = !isSki;
    this.flag.position.y = isSki ? FLAG.onSki : FLAG.onBroom;
  }

  // alarm: from 0, nobody at home, to 1, everybody at the wall. listener: whom they look at.
  live(dt, { distance, alarm, listener }) {
    this.root.visible = distance < DRAWN_WITHIN;
    this.clock += dt;
    if (!this.root.visible) {
      this.light.goOut();
      return;
    }
    const { clock } = this;
    const seen = listener && this.root.worldToLocal(SEEN.copy(listener));
    this.flag.rotation.set(0, 0.16 * Math.sin(clock * 0.7) + 0.05 * Math.sin(clock * 2.3), Math.PI / 2 + 0.03 * Math.sin(clock * 1.1));
    this.kids.forEach((kid, i) => this.peek(kid, i, dt, alarm, seen));
    this.light.burn(clock, distance);
  }

  peek(kid, i, dt, alarm, seen) {
    const { person, grips } = kid;
    kid.waited = alarm ? (kid.waited ?? 0) + dt : 0;
    kid.up = damp(kid.up, alarm && kid.waited > kid.delay ? 1 : 0, alarm ? 7 : 3.5, dt);
    const isExcited = kid.up > 0.9 ? 0.018 * Math.max(0, Math.sin(this.clock * 5.1 + i * 2)) : 0;
    const { position: { x, z }, rotation: { y: faces } } = person.root;
    person.root.position.y = -DUCKS_BY * (1 - smoothstep(0, 1, kid.up)) + crateOf(KIDS[i]) + isExcited;
    person.root.visible = kid.up > 0.02;
    if (!person.root.visible) return;
    const turn = seen ? clamp(wrapAngle(Math.atan2(seen.x - x, seen.z - z) - faces), -NECK_TURNS, NECK_TURNS) : 0;
    person.wanted = { ...AT_EASE, turn, nod: 0.04, tilt: 0.07 * Math.sin(this.clock * 1.3 + i * 2.1), lean: 0.10, arms: grips.map((grip, arm) => person.reachFor(arm, grip, 0.3)) };
    person.update(dt);
  }
}
