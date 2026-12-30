import * as THREE from 'three';
import { Figure, mix3, v3 } from './sculpt.js';
import { lerp, makeRandom, valueNoise } from './util.js';

const RACK = { floor: 1.480, front: 0.10, back: -0.58 };
const PIECES = 8;
const BARK = [0.62, 0.60, 0.55];
const SCAR = [0.05, 0.045, 0.04];
const HEARTWOOD = [0.52, 0.34, 0.17];
const STRING = [0.34, 0.20, 0.09];
const PAPERS = [[0.66, 0.62, 0.52], [0.72, 0.70, 0.66], [0.50, 0.58, 0.66], [0.62, 0.44, 0.36], [0.70, 0.66, 0.50]];
const STAMP = [0.50, 0.07, 0.05];
const OAK = [0.30, 0.18, 0.09];
const HOOP = [0.10, 0.10, 0.11];
const STONE = [0.34, 0.34, 0.35];
const NEEDLES = [[0.030, 0.095, 0.045], [0.045, 0.125, 0.055], [0.022, 0.075, 0.040]];
const SPRUCE_BARK = [0.13, 0.085, 0.06];
const SNOW = [0.70, 0.75, 0.82];

function birchLog(figure, x, y, z, length, radius, turn) {
  const bark = (p) => {
    const scar = valueNoise(p.x * 26 + z * 90, Math.atan2(p.y - y, p.z - z) * 1.6 + turn + 20);
    return scar > 0.70 ? SCAR : BARK.map((c) => c * (0.82 + 0.3 * valueNoise(p.x * 60 + 9, p.z * 60 + 9)));
  };
  const along = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(x, y, z);
  figure.add(new THREE.CylinderGeometry(radius, radius * 0.94, length, 14, 40, true).applyMatrix4(along), bark);
  for (const side of [-1, 1]) figure.add(new THREE.CircleGeometry(radius * 0.97, 14).rotateY((side * Math.PI) / 2).translate(x + (side * length) / 2, y, z), (p) => HEARTWOOD.map((c) => c * (0.75 + 0.35 * Math.abs(Math.sin(Math.hypot(p.y - y, p.z - z) * 260)))));
}

// Two layers of four armfuls, lying across the car.
function logs(random) {
  return Array.from({ length: PIECES }, (_, i) => {
    const armful = new Figure();
    const layer = i < 4 ? 0 : 1;
    const z = RACK.back + (i % 4) * ((RACK.front - RACK.back) / 3);
    const y = RACK.floor + 0.052 + layer * 0.165;
    for (const [dy, dz] of [[0, -0.050], [0, 0.050], [0.084, 0]]) birchLog(armful, random.range(-0.03, 0.03), y + dy, z + dz, random.range(0.70, 0.78), random.range(0.043, 0.050), random.range(0, 6));
    return armful;
  });
}

function bundleOfLetters(random, x, z) {
  const bundle = new Figure();
  const turned = new THREE.Matrix4().makeRotationY(random.range(-0.25, 0.25)).setPosition(x, RACK.floor, z);
  const box = (width, height, depth, at, colour) => bundle.add(new THREE.BoxGeometry(width, height, depth).translate(at.x, at.y, at.z).applyMatrix4(turned), colour);
  const height = random.range(0.15, 0.25);
  let top = 0;
  while (top < height) {
    const thickness = random.range(0.009, 0.028);
    box(random.range(0.20, 0.235), thickness - 0.0015, random.range(0.13, 0.155), v3(random.range(-0.008, 0.008), top + thickness / 2, random.range(-0.008, 0.008)), random.pick(PAPERS));
    top += thickness;
  }
  box(0.026, 0.0015, 0.032, v3(0.080, top + 0.001, -0.045), STAMP);
  box(0.245, top + 0.008, 0.007, v3(0, top / 2, 0), STRING);
  box(0.007, top + 0.008, 0.165, v3(0, top / 2, 0), STRING);
  return bundle;
}

function letters(random) {
  const spots = [[-0.27, 0.04], [0.02, 0.05], [0.28, 0.02], [-0.26, -0.24], [0.03, -0.22], [0.29, -0.25], [-0.14, -0.50], [0.15, -0.50]];
  return spots.map(([x, z]) => bundleOfLetters(random, x, z));
}

// Bulging staves, two hoops, a lid, and a stone on top to keep the cabbage down.
function barrel(random, x, z) {
  const figure = new Figure();
  const [radius, height] = [0.112, 0.235];
  const widthAt = (y) => radius * (1 + 0.16 * Math.sin((y / height) * Math.PI));
  const staves = new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2(widthAt((i / 8) * height), (i / 8) * height)), 28);
  const spun = random.range(0, 6);
  figure.add(staves.translate(x, RACK.floor, z), (p) => OAK.map((c) => c * (Math.abs(Math.sin((Math.atan2(p.x - x, p.z - z) + spun) * 7)) < 0.22 ? 0.45 : 0.85 + 0.3 * valueNoise(p.x * 90 + 9, p.y * 12 + p.z * 90 + 9))));
  for (const y of [0.045, height - 0.045]) figure.add(new THREE.CylinderGeometry(widthAt(y) + 0.004, widthAt(y) + 0.004, 0.022, 28, 1, true).translate(x, RACK.floor + y, z), HOOP);
  figure.add(new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, 0.016, 28).translate(x, RACK.floor + height - 0.004, z), OAK.map((c) => c * 1.25));
  figure.add(new THREE.SphereGeometry(0.052, 9, 7).scale(1.15, 0.72, 0.95).rotateY(spun).translate(x, RACK.floor + height + 0.032, z), (p) => STONE.map((c) => c * (0.7 + 0.5 * valueNoise(p.x * 60 + 9, p.z * 60 + 9))));
  return figure;
}

function barrels(random) {
  const spots = [[-0.27, 0.05], [0, 0.06], [0.27, 0.05], [-0.28, -0.22], [0, -0.20], [0.28, -0.22], [-0.14, -0.47], [0.14, -0.47]];
  return spots.map(([x, z]) => barrel(random, x, z));
}

// A young spruce with its branches tied up, lying with the tip towards the back.
function tiedSpruce(random, x, y) {
  const figure = new Figure();
  const [length, foot] = [random.range(1.35, 1.65), random.range(0.42, 0.55)];
  const lying = new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(x, y, foot);
  const whorls = 17;
  for (let i = 0; i < whorls; i++) {
    const share = i / whorls;
    const [radius, height, twigs] = [0.128 * (1 - share) ** 0.75 + 0.014, 0.21, 22];
    const skirt = new THREE.ConeGeometry(radius, height, twigs * 2, 2, true, i);
    const { position } = skirt.attributes;
    const reaches = Array.from({ length: twigs * 2 }, (_, k) => (k % 2 ? 0.62 : random.range(1.0, 1.45)));
    for (let k = 0; k < position.count; k++) {
      const down = 0.5 - position.getY(k) / height;
      const reach = lerp(1, reaches[(k % (twigs * 2 + 1)) % (twigs * 2)], down);
      position.setXYZ(k, position.getX(k) * reach, position.getY(k) - 0.05 * down * (reach - 1), position.getZ(k) * reach);
    }
    skirt.computeVertexNormals();
    const at = 0.10 + share * (length - 0.10);
    const isDusted = (p) => p.y > y + radius * 0.62 && valueNoise(p.x * 34, p.z * 34) > -0.1;
    figure.add(skirt.translate(0, at + height / 2, 0).applyMatrix4(lying), (p) => mix3(NEEDLES[Math.floor((1 + valueNoise(p.x * 70, p.y * 70 + p.z * 60)) * 1.49)], SNOW, isDusted(p) ? 0.35 : 0));
  }
  figure.add(new THREE.CylinderGeometry(0.018, 0.024, 0.13, 10).translate(0, 0.055, 0).applyMatrix4(lying), SPRUCE_BARK);
  figure.add(new THREE.CircleGeometry(0.0242, 10).translate(x, y, foot + 0.011), HEARTWOOD);
  return figure;
}

function spruces(random) {
  const layers = [[-0.36, -0.12, 0.12, 0.36], [-0.24, 0, 0.24], [0]];
  return layers.flatMap((across, layer) => across.map((x) => tiedSpruce(random, x, RACK.floor + 0.10 + layer * 0.155)));
}

const LOADS = { letters, logs, barrels, spruces };
const PACKED_IN_CRATE = ['parcels', 'letters'];

// One pile per kind of evening, made when it is first needed. A piece leaves it at every stop.
export class RoofLoad {
  constructor(car) {
    this.car = car;
    this.piles = { parcels: car.parcels };
    this.stack(null);
  }

  build(name) {
    const pile = LOADS[name](makeRandom(11)).map((figure) => figure.build(this.car.materials.figure));
    this.car.rack.add(...pile);
    return pile;
  }

  // name: what is delivered tonight, or null on an evening with passengers.
  stack(name) {
    this.pile = name ? (this.piles[name] ??= this.build(name)) : [];
    for (const piece of Object.values(this.piles).flat()) piece.visible = false;
    this.car.crate.visible = PACKED_IN_CRATE.includes(name);
  }

  show(count) {
    this.pile.forEach((piece, i) => { piece.visible = i < count; });
  }
}
