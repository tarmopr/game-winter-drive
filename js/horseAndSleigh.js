import * as THREE from 'three';
import { BIT, COLLAR_RINGS, Horse, SHAFT_ENDS } from './horse.js';
import { villageMaterial } from './lighting.js';
import { Figure, v3 } from './sculpt.js';
import { DRAWN_BY, SEAT, Sleigh } from './sleigh.js';
import { standOnGround } from './standing.js';
import { clamp, damp, smoothstep, wrapAngle } from './util.js';
import { AT_EASE, HATS, Villager } from './villager.js';

const [BOW_WOOD, BOW_RED, BOW_OCHRE] = [[0.30, 0.17, 0.075], [0.33, 0.032, 0.024], [0.55, 0.33, 0.065]];
const [SHAFT, REIN, HIDE] = [[0.30, 0.185, 0.090], [0.040, 0.020, 0.011], [0.46, 0.33, 0.15]];
const BRASS = [0.66, 0.43, 0.11];
const BOW = { top: 2.040, foot: 0.900, half: 0.385, z: [0.735, 0.690] };
const NOSE = v3(0, -0.05, 0.53);
const HORSE_AXLES = { axles: [0.48, -0.60], aside: 0.16 };
const SLEIGH_AXLES = { axles: [0.80, -0.90], aside: 0.315 };
// From the middle of the sleigh to the middle of the horse, and to its nose, where the shafts are tied on.
export const APART = 2.52;
const NOSE_AT = DRAWN_BY[0].z;
const BENDS_AT_MOST = 0.62;

// Where the shafts of a horse end.
export const behindHorse = ({ x, z, heading }, at) => Object.assign(at, { x: x - Math.sin(heading) * (APART - NOSE_AT), z: z - Math.cos(heading) * (APART - NOSE_AT) });

const shaftsEnd = { x: 0, z: 0 };

// The shafts go where the horse goes, and the sleigh follows their ends. In a tight turn they push its nose aside.
export function drawBehind(horse, sleigh) {
  const { x, z } = behindHorse(horse, shaftsEnd);
  const bend = wrapAngle(horse.heading - Math.atan2(x - sleigh.x, z - sleigh.z));
  sleigh.heading = wrapAngle(horse.heading - clamp(bend, -BENDS_AT_MOST, BENDS_AT_MOST));
  sleigh.x = x - Math.sin(sleigh.heading) * NOSE_AT;
  sleigh.z = z - Math.cos(sleigh.heading) * NOSE_AT;
}

export const pulledApart = (horse, { x, z }) => {
  const end = behindHorse(horse, shaftsEnd);
  return Math.hypot(end.x - x, end.z - z) - NOSE_AT;
};
const REINS_THROUGH = [1, -1].map((side) => v3(side * 0.115, 1.475, 0.215));

const OUTFIT = {
  cloth: [0.33, 0.215, 0.115], trim: [0.50, 0.42, 0.31], mitten: [0.075, 0.040, 0.020], belly: 0.055, length: 0.24, isSeated: true,
  hat: 'none',
  looks: { skin: [0.51, 0.265, 0.185], hair: [0.33, 0.31, 0.28], cut: 'thinning', whiskers: 'moustache', whiskerColor: [0.36, 0.33, 0.29], brow: [0.30, 0.28, 0.25], browWeight: 1.5, browLift: 0.002, width: 1.06, jaw: 1.12, nose: 1.55, cheeks: 1, smile: 0.1, blush: 0.6 },
};
const USHANKA = { hat: [0.040, 0.044, 0.052], hatBand: [0.300, 0.235, 0.160] };
const SIZE = 0.97;
const HOLDS_REINS = [1, -1].map((side) => v3(side * 0.105, 1.010, -0.115));
const REINS_IN_HAND = [1, -1].map((side) => v3(side * -0.012, 0, 0.02));
// How far the hands move: the one on the inside of a bend, both of them for a "ptruu", and up for a "nõõ".
const HANDS = { pulls: 0.15, gives: 0.06, opens: 0.05, holds: 0.13, flicks: 0.085, leansBack: 0.13 };
// For whoever wants to see the own mittens.
const REACHES = { ahead: 0.16, up: 0.07 };
const HANDS_STILL = { rein: 0, holds: 0, urges: 0, reaches: 0 };
// On the head: where the hand takes hold of the hat, and how far it goes up with it.
const LIFTS_HAT = { by: v3(-0.150, 0.045, 0.030), to: v3(-0.085, 0.165, 0.050), tilts: 0.42 };

// Steamed and bent from one piece of wood, thickest at the top, and painted by somebody with a steady hand.
function bow() {
  const figure = new Figure();
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => {
    const turn = (i / 24) * Math.PI;
    const up = Math.sin(turn) ** 0.72;
    return v3(Math.cos(turn) * BOW.half * (1 + 0.10 * Math.sin(turn * 2) ** 2), BOW.foot + (BOW.top - BOW.foot) * up, BOW.z[0] + (BOW.z[1] - BOW.z[0]) * up);
  }));
  const [pieces, sides] = [90, 12];
  const wood = new THREE.TubeGeometry(curve, pieces, 1, sides);
  const { position } = wood.attributes;
  const colors = [];
  const at = v3(0, 0, 0);
  for (let i = 0; i <= pieces; i++) {
    const along = i / pieces;
    const middle = curve.getPointAt(along);
    const crown = Math.sin(along * Math.PI) ** 2;
    const ends = Math.min(along, 1 - along);
    const isBand = [0.10, 0.125, 0.27, 0.295, 0.43].some((band) => Math.abs(ends - band) < 0.007);
    const isField = (ends > 0.125 && ends < 0.27) || ends > 0.43;
    for (let j = 0; j <= sides; j++) {
      const n = i * (sides + 1) + j;
      at.fromBufferAttribute(position, n).sub(middle);
      const [across, through] = [Math.hypot(at.x, at.y) * Math.sign(at.x * (middle.x || 1) + at.y), at.z];
      const flat = Math.max(Math.abs(across), Math.abs(through)) ** 0.5;
      at.multiplyScalar(1 / flat);
      at.x *= 0.021 + 0.010 * crown;
      at.y *= 0.021 + 0.010 * crown;
      at.z *= 0.026 + 0.016 * crown;
      position.setXYZ(n, ...at.add(middle).toArray());
      colors.push(isBand ? BOW_OCHRE : isField ? BOW_RED : BOW_WOOD);
    }
  }
  wood.computeVertexNormals();
  let next = 0;
  figure.add(wood, () => colors[next++]);
  // Loops of raw hide hold collar, shaft and bow together.
  for (const end of SHAFT_ENDS) for (const z of [-0.018, 0.014]) figure.add(new THREE.TorusGeometry(0.052, 0.013, 8, 18).rotateX(Math.PI / 2).rotateZ(end.x > 0 ? 0.25 : -0.25).translate(end.x * 0.93, end.y + z, end.z + 0.012), HIDE);
  return figure;
}

function bell() {
  const profile = [[0.004, 0.0], [0.018, -0.004], [0.028, -0.022], [0.032, -0.050], [0.044, -0.074], [0.041, -0.076], [0.026, -0.050], [0.004, -0.010]].map(([x, y]) => new THREE.Vector2(x, y));
  return new Figure()
    .add(new THREE.LatheGeometry(profile, 24), BRASS)
    .add(new THREE.SphereGeometry(0.010, 10, 8).translate(0, -0.074, 0), [0.06, 0.06, 0.065])
    .add(new THREE.CylinderGeometry(0.004, 0.004, 0.050, 6).translate(0, 0.022, 0), HIDE);
}

const LINES = [
  { color: SHAFT, radius: 0.026 }, { color: SHAFT, radius: 0.026 },
  ...Array(6).fill({ color: REIN, radius: 0.0055 }),
];

// The shafts and the reins, which run from one moving thing to another.
class Lines {
  constructor(material) {
    this.mesh = new THREE.InstancedMesh(new Figure().add(new THREE.CylinderGeometry(1, 1, 1, 10, 1).rotateX(Math.PI / 2).translate(0, 0, 0.5), [1, 1, 1]).build(material).geometry, material, LINES.length);
    this.mesh.frustumCulled = false;
    LINES.forEach(({ color }, i) => this.mesh.setColorAt(i, new THREE.Color(...color)));
    this.pen = new THREE.Object3D();
  }

  stretch(i, from, to) {
    const { pen } = this;
    pen.position.copy(from);
    pen.lookAt(to);
    pen.scale.set(LINES[i].radius, LINES[i].radius, from.distanceTo(to));
    pen.updateMatrix();
    this.mesh.setMatrixAt(i, pen.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const standing = (place, { x, z, heading }) => Object.assign(place, { x, z, yaw: heading });

// Raudi in harness, the sleigh behind him, and Kalju in it.
export class HorseAndSleigh {
  constructor() {
    const leather = villageMaterial({ vertexColors: true, roughness: 0.55 }, { wrap: 0.25, ambient: 1.3, isVan: true });
    const paint = villageMaterial({ vertexColors: true, roughness: 0.55 }, { wrap: 0.20, ambient: 1.35, isVan: true });
    const wool = villageMaterial({ vertexColors: true, roughness: 0.92 }, { wrap: 0.32, ambient: 1.5, isVan: true });
    const metal = villageMaterial({ color: 0x3a3f42, roughness: 0.5, metalness: 0.6 }, { snowCover: 0, isVan: true });
    this.root = new THREE.Group();
    this.horse = new Horse({ leather });
    this.horse.harnessUp(leather);
    this.sleigh = new Sleigh({ paint, metal, painted: (map) => villageMaterial({ map, roughness: 0.7 }, { snowCover: 0, isVan: true }) });
    this.wool = wool;
    this.manner = { lean: 0.02, nod: 0.05, turn: 0, greets: 0, ...HANDS_STILL };
    this.owner = new Villager(wool, OUTFIT);
    this.handReinsTo(this.owner);
    this.hat = HATS.ushanka(new Figure(), USHANKA).build(wool);
    this.owner.head.add(this.hat);
    this.bow = bow().build(paint);
    this.bell = new THREE.Group();
    this.bell.position.set(0, BOW.top - 0.055, BOW.z[1]);
    this.bell.add(bell().build(leather));
    this.horse.root.add(this.bow, this.bell);
    this.lines = new Lines(leather);
    this.root.add(this.horse.root, this.sleigh.root, this.lines.mesh);
    this.clock = 0;
    this.greeting = 0;
    this.places = { horse: { ...HORSE_AXLES }, sleigh: { ...SLEIGH_AXLES } };
    this.pose = { ...AT_EASE, sit: 1, arms: [] };
    this.hands = HOLDS_REINS.map((at) => at.clone());
    this.ends = Array.from({ length: 6 }, () => new THREE.Vector3());
    this.seen = new THREE.Vector3();
  }

  // horse and sleigh: where each of them is, as x, z and heading.
  update(dt, { horse, sleigh, speed, rolled }) {
    this.clock += dt;
    standOnGround(this.horse.root, standing(this.places.horse, horse));
    standOnGround(this.sleigh.root, standing(this.places.sleigh, sleigh));
    this.sleigh.root.rotation.z += 0.010 * Math.min(1, speed / 3) * Math.sin(this.clock * 5.1);
    this.sleigh.root.updateMatrixWorld(true);
    const landed = this.horse.update(dt, speed, rolled);
    const { phase, effort } = this.horse;
    this.bell.rotation.set(0.22 * effort * Math.sin(phase * Math.PI * 4 + 0.8), 0, 0.16 * effort * Math.sin(phase * Math.PI * 2));
    this.drive(dt, speed);
    this.root.updateMatrixWorld(true);
    this.tie();
    return landed;
  }

  handReinsTo(driver) {
    this.driver?.root.removeFromParent();
    this.driver = driver;
    driver.root.scale.setScalar(SIZE);
    driver.placeAt(SEAT.x, SEAT.y - 0.895 * SIZE, SEAT.z, 0);
    this.sleigh.root.add(driver.root);
    this.greeting = 0;
    Object.assign(this.manner, HANDS_STILL);
  }

  get face() {
    return this.driver.head.getWorldPosition(this.seen);
  }

  get nose() {
    return this.horse.head.localToWorld(this.seen.copy(NOSE));
  }

  drive(dt, speed) {
    const { driver, sleigh, manner, hands, pose, hat } = this;
    this.greeting = damp(this.greeting, manner.greets, 3.6, dt);
    const beat = this.horse.phase * Math.PI * 4;
    const give = 0.030 * this.horse.effort * Math.sin(beat - 0.9);
    const [grips, lifts] = [smoothstep(0, 0.55, this.greeting), smoothstep(0.62, 1, this.greeting)];
    hat.position.copy(LIFTS_HAT.to).multiplyScalar(lifts);
    hat.rotation.z = LIFTS_HAT.tilts * lifts;
    hands.forEach((hand, i) => {
      const side = i ? -1 : 1;
      const inside = Math.max(0, side * manner.rein);
      hand.copy(HOLDS_REINS[i]);
      hand.x += side * inside * HANDS.opens;
      hand.y += manner.reaches * REACHES.up + manner.urges * HANDS.flicks;
      hand.z += give + manner.reaches * REACHES.ahead - inside * HANDS.pulls + Math.max(0, -side * manner.rein) * HANDS.gives - manner.holds * HANDS.holds;
      sleigh.root.localToWorld(hand);
    });
    hands[1].lerp(hat.localToWorld(this.seen.copy(LIFTS_HAT.by)), grips);
    pose.lean = manner.lean - HANDS.leansBack * manner.holds + 0.02 * Math.min(1, speed / 3) * Math.sin(beat);
    pose.nod = manner.nod;
    pose.turn = manner.turn;
    hands.forEach((hand, i) => { pose.arms[i] = driver.reachFor(i, hand, i ? 0.35 * (1 - grips) : 0.35); });
    driver.wanted = pose;
    driver.update(dt);
  }

  tie() {
    const { horse, sleigh, driver, lines, ends: [from, to, ring, bit, palm, collar] } = this;
    // To greet somebody he takes both reins in one hand.
    const isOneHandBusy = this.greeting > 0.05;
    for (const i of [0, 1]) {
      sleigh.root.localToWorld(from.copy(DRAWN_BY[i]));
      horse.root.localToWorld(to.copy(SHAFT_ENDS[i]));
      lines.stretch(i, from, to.addScaledVector(bit.copy(to).sub(from).normalize(), 0.09));
      horse.trunk.localToWorld(ring.copy(REINS_THROUGH[i]));
      horse.head.localToWorld(bit.copy(BIT).setX(i ? -BIT.x : BIT.x));
      horse.trunk.localToWorld(collar.copy(COLLAR_RINGS[i]));
      lines.stretch(2 + i, bit, collar);
      lines.stretch(4 + i, collar, ring);
      lines.stretch(6 + i, ring, driver.arms[isOneHandBusy ? 0 : i].elbow.localToWorld(driver.palmPoint(palm.copy(REINS_IN_HAND[i]))));
    }
  }
}
