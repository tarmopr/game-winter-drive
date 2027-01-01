import * as THREE from 'three';
import { NAIL_HOLES, horseshoe } from './horseshoe.js';
import { clamp, damp } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// What iron looks like between black and white, by how hot it is.
const GLOWS = [[0, 0, 0], [0.20, 0.006, 0], [0.85, 0.030, 0.001], [1.75, 0.25, 0.004], [2.6, 1.05, 0.04], [5.0, 4.2, 2.6]].map((rgb) => new THREE.Color(...rgb));
const WARMS = 2.4;
const [BLACK, SOOTY, RASPED] = [0x4a4642, 0x1b1918, 0xb9b2a8];

const rod = (points, radius, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((at) => v3(...at)), closed), 48, radius, 8, closed);

function squareBar(long, thick) {
  return new THREE.BoxGeometry(thick, thick, long, 1, 1, 8).translate(0, thick / 2, 0);
}

function twisted(long, thick, turns) {
  const bar = new THREE.BoxGeometry(thick, thick, long, 1, 1, 60);
  const { position } = bar.attributes;
  for (let i = 0; i < position.count; i++) {
    const turn = clamp(position.getZ(i) / long + 0.5, 0.25, 0.75) * turns * Math.PI * 2;
    const [x, y] = [position.getX(i), position.getY(i)];
    position.setXY(i, x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn) + thick / 2);
  }
  bar.computeVertexNormals();
  return bar;
}

// Each lies as it does on the anvil: along z, on y = 0.
const SHAPES = {
  shoe: () => [horseshoe()],
  bar: () => [squareBar(0.34, 0.016)],
  hook: () => [twisted(0.20, 0.014, 2), rod([[0, 0.007, 0.10], [0, 0.007, 0.14], [0.035, 0.007, 0.165], [0.062, 0.007, 0.130], [0.055, 0.007, 0.105]], 0.0065), rod([[0, 0.007, -0.10], [-0.018, 0.007, -0.118], [0, 0.007, -0.136], [0.018, 0.007, -0.118]], 0.005, true)],
  poker: () => [twisted(0.46, 0.012, 3), rod([[0, 0.006, -0.23], [-0.026, 0.006, -0.255], [0, 0.006, -0.285], [0.026, 0.006, -0.255]], 0.005, true), rod([[0, 0.006, 0.23], [0, 0.006, 0.27], [0.03, 0.006, 0.285]], 0.0055)],
  candle: () => [new THREE.CylinderGeometry(0.060, 0.052, 0.006, 32).translate(0, 0.006, 0), new THREE.CylinderGeometry(0.014, 0.014, 0.030, 20, 1, true).translate(0, 0.022, 0), rod([[0.050, 0.008, 0], [0.090, 0.012, 0], [0.100, 0.040, 0], [0.062, 0.042, 0]], 0.0055)],
  // Iron that got too hot: nobody meant it to look like this.
  art: () => [rod([[0, 0.006, -0.15], [0.03, 0.01, -0.08], [-0.05, 0.03, -0.02], [0.02, 0.06, 0.03], [0.07, 0.03, 0.06], [-0.02, 0.02, 0.10], [-0.05, 0.05, 0.14]], 0.0075), new THREE.IcosahedronGeometry(0.018, 1).translate(0.045, 0.045, 0.045), new THREE.IcosahedronGeometry(0.012, 1).translate(-0.05, 0.052, 0.145)],
};

const blackIron = () => new THREE.MeshStandardMaterial({ color: BLACK, roughness: 0.48, metalness: 0.75, side: THREE.DoubleSide });

export function wrought(shape, material = blackIron()) {
  const piece = new THREE.Group();
  for (const part of SHAPES[shape]()) piece.add(new THREE.Mesh(part, material));
  return piece;
}

// How far back of the middle the tongs hold it.
const HELD_AT = { shoe: -0.045, bar: -0.16 };
const HELD_AT_END = -0.14;

// Hold the iron at its near end, so that the handles stick out towards -z.
function tongs() {
  const pair = new THREE.Group();
  const material = blackIron();
  for (const s of [-1, 1]) pair.add(new THREE.Mesh(rod([[s * 0.012, 0.012, 0.03], [s * 0.020, 0.012, -0.02], [-s * 0.008, 0.012, -0.07], [-s * 0.014, 0.018, -0.18], [-s * 0.026, 0.030, -0.52]], 0.0065), material));
  return pair;
}

// The piece in the fire, on the anvil or on the hoof, with the tongs that hold it.
export class Iron {
  constructor() {
    this.root = new THREE.Group();
    this.material = blackIron();
    this.pieces = Object.fromEntries(Object.keys(SHAPES).map((shape) => [shape, wrought(shape, this.material)]));
    this.tongs = tongs();
    this.nails = NAIL_HOLES.map(({ x, z }) => new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.006, 0.010).translate(x, 0, z), new THREE.MeshStandardMaterial({ color: RASPED, roughness: 0.4, metalness: 0.6 })));
    this.root.add(...Object.values(this.pieces), ...this.nails, this.tongs);
    this.heat = this.wantedHeat = 0;
    this.become('shoe');
  }

  become(shape) {
    this.shape = shape;
    for (const [name, piece] of Object.entries(this.pieces)) piece.visible = name === shape;
    this.tongs.position.z = HELD_AT[shape] ?? HELD_AT_END;
    this.material.color.set(SOOTY);
    this.driveNails(0);
  }

  // As it is when the file has been over it: what is nailed on has to be seen on a dark hoof.
  rasp() {
    this.material.color.set(RASPED);
  }

  driveNails(count) {
    this.nails.forEach((nail, i) => { nail.visible = i < count; });
  }

  coolAtOnce(heat = 0) {
    this.heat = this.wantedHeat = heat;
  }

  update(dt) {
    this.heat = damp(this.heat, this.wantedHeat, WARMS, dt);
    const at = clamp(this.heat, 0, 1) * (GLOWS.length - 1);
    const below = Math.min(GLOWS.length - 2, Math.floor(at));
    this.material.emissive.lerpColors(GLOWS[below], GLOWS[below + 1], at - below);
  }
}
