import * as THREE from 'three';
import { Figure, v3 } from './sculpt.js';
import { makeRandom, valueNoise } from './util.js';

const RACK = { floor: 1.480, front: 0.10, back: -0.58 };
const PIECES = 8;
const BARK = [0.62, 0.60, 0.55];
const SCAR = [0.05, 0.045, 0.04];
const HEARTWOOD = [0.52, 0.34, 0.17];
const STRING = [0.34, 0.20, 0.09];
const PAPERS = [[0.66, 0.62, 0.52], [0.72, 0.70, 0.66], [0.50, 0.58, 0.66], [0.62, 0.44, 0.36], [0.70, 0.66, 0.50]];
const STAMP = [0.50, 0.07, 0.05];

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

// One pile per kind of evening; a piece leaves it at every stop.
export class RoofLoad {
  constructor(car) {
    this.piles = { parcels: car.parcels };
    for (const [name, build] of Object.entries({ letters, logs })) {
      this.piles[name] = build(makeRandom(11)).map((figure) => figure.build(car.materials.figure));
      car.rack.add(...this.piles[name]);
    }
    this.stack(null);
  }

  stack(name) {
    this.pile = this.piles[name] ?? [];
    for (const piece of Object.values(this.piles).flat()) piece.visible = false;
  }

  show(count) {
    this.pile.forEach((piece, i) => { piece.visible = i < count; });
  }
}
