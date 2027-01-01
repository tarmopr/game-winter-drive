import * as THREE from 'three';
import { DRIVER, PATTERN } from './driverFigure.js';
import { Figure, blend, ellipsoid, taperedCapsule, v3 } from './sculpt.js';
import { smoothstep, valueNoise } from './util.js';
import { knit } from './mittenPattern.js';
import { textureOf } from './coachwork.js';

const UPPER = 0.300;
export const FORE = 0.265;
const SHOULDER = { aside: 0.175, y: 0.880, z: -0.15 };
const ELBOW_POINTS = v3(0.34, -1.00, -0.10);
export const STITCH = 0.0027;
const WOOL = { ground: '#6f1410', light: '#e8dfca', accent: '#1d1a1c', shade: '#1c0504' };
export const KNITTED = { across: 26, along: 52, pixels: 10, wool: WOOL };
const CUFF = [0.50, 0.45, 0.36];

// In the hand's own frame a rim runs along x, y points out from it, and z towards whoever holds it.
const WRIST = v3(0.050, 0.030, 0.052);
const BACK_OF_HAND = { across: v3(1, 0, 0), along: v3(0.30, 0.74, 0.48).normalize() };

const seamAt = (p) => Math.abs(Math.sin(p.z * 52 + 0.5 * Math.sin(p.x * 60)));
const quilting = (p) => (1 - seamAt(p) ** 0.6) * 0.004 + valueNoise(p.x * 26 + 30, p.z * 20 + p.y * 26 + 30) * 0.003;

function sleeve(length, from, to) {
  const arm = taperedCapsule(v3(0, 0, 0), v3(0, 0, length), from, to);
  return new Figure().sculpt(v3(0, 0, length / 2), (p) => arm(p) - quilting(p), (p) => DRIVER.cloth.map((v) => v * (0.45 + 0.55 * Math.min(1, seamAt(p) * 2.6))), { across: 64, down: 130, reach: 0.3 });
}

const hemmed = (figure, length, radius) => figure.add(new THREE.TorusGeometry(radius, 0.0055, 10, 40).translate(0, 0, length + radius * 0.55), DRIVER.cloth.map((v) => v * 0.7));

export function mitten(wool) {
  const hand = blend(0.016,
    ellipsoid(0.006, 0.027, 0.012, 0.042, 0.032, 0.027),
    ellipsoid(-0.003, 0.004, -0.020, 0.043, 0.034, 0.016),
    ellipsoid(-0.004, -0.024, -0.004, 0.038, 0.016, 0.021),
    taperedCapsule(v3(0.010, 0.026, 0.018), WRIST, 0.028, 0.024));
  const thumb = taperedCapsule(v3(0.016, 0.024, 0.030), v3(-0.044, 0.004, 0.022), 0.0145, 0.0120);
  const figure = new Figure()
    .sculpt(v3(0.004, 0.012, 0.004), hand, [1, 1, 1], { across: 56, down: 40, reach: 0.14 })
    .sculpt(v3(-0.012, 0.015, 0.026), thumb, [1, 1, 1], { across: 28, down: 24, reach: 0.12 });
  const mesh = figure.build(wool);
  const { position, uv } = mesh.geometry.attributes;
  const p = v3();
  for (let i = 0; i < uv.count; i++) {
    p.fromBufferAttribute(position, i);
    uv.setXY(i, 0.5 + p.dot(BACK_OF_HAND.across) / (KNITTED.across * STITCH), 0.36 + p.dot(BACK_OF_HAND.along) / (KNITTED.along * STITCH));
  }
  return mesh;
}

// Knitted ribs that turn with the sleeve and hide the wrist.
function cuff() {
  const band = taperedCapsule(v3(0, 0, FORE - 0.016), v3(0, 0, FORE + 0.012), 0.0200, 0.0285);
  const ribs = (p) => Math.cos(Math.atan2(p.x, p.y) * 22) * 0.0014;
  return new Figure().sculpt(v3(0, 0, FORE - 0.006), (p) => band(p) - ribs(p), (p) => CUFF.map((v, i) => v + (PATTERN[i] - v) * smoothstep(0.0055, 0.0035, Math.abs(p.z - FORE - 0.004))), { across: 110, down: 26, reach: 0.12 });
}

// Runs along z, from the elbow to the wrist.
export const forearm = (figureMaterial) => new THREE.Group().add(hemmed(sleeve(FORE - 0.030, 0.040, 0.027), FORE - 0.030, 0.027).build(figureMaterial), cuff().build(figureMaterial));

class Arm {
  constructor(side, parts, root) {
    this.side = side;
    this.upper = parts.upper.clone();
    this.fore = parts.fore.clone();
    this.hand = new THREE.Group().add(parts.mitten.clone());
    this.hand.matrixAutoUpdate = false;
    root.add(this.upper, this.fore, this.hand);
  }

  // Reaches for a grip, with the elbow wherever two bones of this length put it.
  reach(grip, seatX) {
    this.hand.matrix.copy(grip);
    const shoulder = v3(seatX + this.side * SHOULDER.aside, SHOULDER.y, SHOULDER.z);
    const wrist = WRIST.clone().applyMatrix4(grip);
    const span = wrist.clone().sub(shoulder);
    const distance = Math.min(span.length(), (UPPER + FORE) * 0.999);
    const straight = span.normalize();
    const fold = (UPPER ** 2 - FORE ** 2 + distance ** 2) / (2 * distance);
    const pole = ELBOW_POINTS.clone().setX(ELBOW_POINTS.x * this.side);
    pole.addScaledVector(straight, -pole.dot(straight)).normalize();
    const elbow = shoulder.clone().addScaledVector(straight, fold).addScaledVector(pole, Math.sqrt(Math.max(0, UPPER ** 2 - fold ** 2)));
    this.stretch(this.upper, shoulder, elbow);
    this.stretch(this.fore, elbow, wrist);
  }

  stretch(bone, from, to) {
    bone.position.copy(from);
    bone.quaternion.setFromUnitVectors(v3(0, 0, 1), to.clone().sub(from).normalize());
  }
}

// The driver's own arms, as they look from between the shoulders.
export function buildArms(bodywork, figureMaterial, root) {
  const wool = bodywork.inside({ map: textureOf(knit(KNITTED)), roughness: 1 }, { wrap: 0.35, ambient: 1.2 });
  wool.map.wrapS = wool.map.wrapT = THREE.RepeatWrapping;
  const parts = { upper: sleeve(UPPER, 0.050, 0.040).build(figureMaterial), fore: forearm(figureMaterial), mitten: mitten(wool) };
  return { left: new Arm(1, parts, root), right: new Arm(-1, parts, root) };
}
