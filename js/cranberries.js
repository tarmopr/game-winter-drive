import * as THREE from 'three';
import { bogTrack, groundHeight } from './layout.js';
import { Figure, mix3, step01, v3 } from './sculpt.js';
import { slopeAt, snowShape, snowShapeMaterial } from './snowShape.js';
import { OUTDOORS } from './thingModels.js';
import { makeRandom, valueNoise } from './util.js';

const BESIDE = { index: 118, out: -1.15 };
const MOSS = [[0.20, 0.17, 0.045], [0.34, 0.29, 0.085], [0.30, 0.075, 0.045]];
const SNOW = [0.50, 0.53, 0.58];
const RIPE = [[0.80, 0.020, 0.028], [0.44, 0.010, 0.022]];
const SHOOT = [0.20, 0.085, 0.036];
const LEAF = [0.10, 0.16, 0.055];
const RADIUS = 1.0;
const HOLE = 0.44;
const DEPTH = { moss: 0.035, wall: 0.13 };
const HUMMOCK = 0.22;

const hummock = (out) => HUMMOCK * (1 - Math.min(1, out) ** 2) ** 1.6 + 0.03;
// How far out the snow was scraped away, in each direction.
const holeAt = (turn) => HOLE * (1 + 0.10 * Math.sin(turn * 3 + 0.7) + 0.06 * Math.sin(turn * 7 + 2) + 0.04 * Math.sin(turn * 13));

function sprig(figure, leaf, at, lean, random) {
  figure.add(new THREE.TubeGeometry(new THREE.LineCurve3(at, at.clone().add(lean)), 1, 0.0022, 4), SHOOT);
  for (let share = 0.3; share <= 1; share += 0.14) figure.add(leaf, LEAF, new THREE.Matrix4().makeRotationY(random() * Math.PI * 2).setPosition(at.clone().addScaledVector(lean, share)));
}

function berriesAt(places, random, sunk) {
  const figure = new Figure();
  const berry = new THREE.SphereGeometry(1, 12, 9);
  for (const at of places) {
    const size = random.range(0.0095, 0.0145);
    const ripe = mix3(...RIPE, random());
    const frosted = mix3(ripe, [0.62, 0.55, 0.60], 0.5);
    figure.add(berry, (p) => (p.y > at.y + size * 1.2 ? frosted : ripe), new THREE.Matrix4().makeTranslation(at.x, at.y + size * sunk, at.z).scale(v3(size, size, size)));
  }
  return figure.build(OUTDOORS(0.22, 0, { vertexColors: true }));
}

const leafShape = () => new THREE.SphereGeometry(1, 6, 4).scale(0.0075, 0.002, 0.0030).translate(0.006, 0, 0);

// A tussock under the snow with a few red dots on it, and what there is to see once somebody has dug.
export class CranberryPatch {
  constructor(scene) {
    const { samples, halfWidth } = bogTrack;
    const [here, next] = [samples[BESIDE.index], samples[BESIDE.index + 1]];
    const length = Math.hypot(next.x - here.x, next.z - here.z);
    const out = Math.sign(BESIDE.out) * halfWidth + BESIDE.out;
    this.x = here.x + ((next.z - here.z) / length) * out;
    this.z = here.z - ((next.x - here.x) / length) * out;
    this.root = new THREE.Group();
    this.root.position.set(this.x, groundHeight(this.x, this.z), this.z);
    scene.add(this.root);
    this.slope = slopeAt(this);
    const random = makeRandom(61);
    this.untouched = this.underSnow(random);
    this.dug = new THREE.Group();
    this.berries = berriesAt(Array.from({ length: 130 }, () => this.inHole(random, 0.86)), random, 0.45);
    this.dug.add(this.hole(random), this.berries);
    this.root.add(this.untouched, this.dug);
    this.cover();
  }

  cover() {
    this.show(true, false);
  }

  open() {
    this.show(false, true);
  }

  pickClean() {
    this.show(false, false);
  }

  show(isCovered, hasBerries) {
    this.untouched.visible = isCovered;
    this.dug.visible = !isCovered;
    this.berries.visible = hasBerries;
  }

  underSnow(random) {
    const [figure, surface] = [new Figure(), snowShape(RADIUS, this.slope, (x, y) => hummock(Math.hypot(x, y)) + 0.012 * valueNoise(x * 5 + 30, y * 5))];
    figure.add(surface, SNOW);
    const leaf = leafShape();
    const places = [];
    for (let i = 0; i < 26; i++) {
      const [turn, out] = [random() * Math.PI * 2, Math.sqrt(random()) * 0.48];
      const [x, z] = [Math.cos(turn) * out * RADIUS, Math.sin(turn) * out * RADIUS];
      const at = v3(x, this.slope(x, z) + hummock(out) + 0.004, z);
      if (i % 3) places.push(at);
      else sprig(figure, leaf, at, v3(random.range(-0.03, 0.03), random.range(0.04, 0.08), random.range(-0.03, 0.03)), random);
    }
    const group = new THREE.Group();
    group.add(figure.build(snowShapeMaterial(RADIUS, { vertexColors: true })), berriesAt(places, random, 0.6));
    return group;
  }

  inHole(random, within) {
    const [turn, share] = [random() * Math.PI * 2, Math.sqrt(random()) * within];
    const out = share * holeAt(turn);
    const [x, y] = [Math.cos(turn) * out, Math.sin(turn) * out];
    return v3(x * RADIUS, this.slope(x * RADIUS, -y * RADIUS) + moss(x, y), -y * RADIUS);
  }

  hole(random) {
    const surface = snowShape(RADIUS, this.slope, (x, y) => {
      const out = Math.hypot(x, y);
      const edge = holeAt(Math.atan2(y, x));
      const lip = Math.max(hummock(out), 0) * 0.55 + DEPTH.wall * (1 - step01(edge, 1, out)) * 0.5 + 0.014 * valueNoise(x * 9, y * 9 + 4);
      return moss(x, y) + (lip - moss(x, y)) * step01(edge - 0.035, edge + 0.035, out);
    });
    const figure = new Figure();
    figure.add(surface, (p) => {
      const [x, y] = [p.x / RADIUS, -p.z / RADIUS];
      const edge = holeAt(Math.atan2(y, x));
      const tufts = 0.72 + 0.5 * valueNoise(p.x * 55, p.z * 55 + 20);
      const reddish = step01(0.25, 0.75, valueNoise(p.x * 7 + 4, p.z * 7));
      const bed = mix3(mix3(MOSS[0], MOSS[1], 0.5 + 0.6 * valueNoise(p.x * 13, p.z * 13 + 8)), MOSS[2], reddish * 0.6).map((value) => value * tufts);
      const crumbs = step01(0.52, 0.62, valueNoise(p.x * 24 + 7, p.z * 24)) * 0.8;
      return mix3(bed, SNOW, Math.max(crumbs, step01(edge - 0.025, edge, Math.hypot(x, y))));
    });
    const leaf = leafShape();
    for (let i = 0; i < 46; i++) sprig(figure, leaf, this.inHole(random, 0.9), v3(random.range(-0.045, 0.045), random.range(0.018, 0.05), random.range(-0.045, 0.045)), random);
    return figure.build(snowShapeMaterial(RADIUS, { vertexColors: true }));
  }
}

const moss = (x, y) => DEPTH.moss + 0.030 * valueNoise(x * 6 + 30, y * 6 + 30) + 0.010 * valueNoise(x * 23, y * 23 + 9);
