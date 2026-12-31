import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { beardedFace } from './occupants.js';
import { valueNoise } from './util.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const ENAMEL = [0.62, 0.56, 0.42];
const ENAMEL_RIM = [0.03, 0.07, 0.22];
const CORNFLOWER = [0.05, 0.12, 0.42];
const PEA_SOUP = [0.42, 0.30, 0.06];
const CARROT = [0.62, 0.17, 0.02];
const STEEL = [0.34, 0.35, 0.37];
const WICKER = [0.30, 0.18, 0.08];
const STRAW = [0.56, 0.42, 0.16];
const BROWN_HEN = { feathers: [0.23, 0.075, 0.022], hackles: [0.31, 0.135, 0.04], tail: [0.055, 0.035, 0.030] };
const COMB = [0.62, 0.025, 0.020];
const BEAK = [0.62, 0.36, 0.06];
const BLACK = [0.008, 0.007, 0.007];
const LADDER_WOOD = [0.46, 0.32, 0.17];
const RAG = [0.66, 0.03, 0.02];
const PAPER = [0.36, 0.23, 0.12];
const STRING = [0.62, 0.55, 0.42];
const NIGHTCAP = [0.10, 0.17, 0.34];
const UNCLE_SKIN = [0.52, 0.28, 0.18];
const UNCLE_BEARD = [0.60, 0.58, 0.54];
const LID_AT = { y: 0.36, z: 0.20 };

export const LADDER_ENDS = [{ z: 3.25, r: 0.14 }, { z: -2.95, r: 0.14 }];
const REACHES_ACROSS = 0.07;
const SETTLES = 0.004;

const placed = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);

export function henFigure({ feathers, hackles, tail } = BROWN_HEN) {
  const body = blend(0.07, ellipsoid(0, 0.20, 0.0, 0.095, 0.092, 0.135), taperedCapsule(v3(0, 0.23, 0.07), v3(0, 0.355, 0.125), 0.066, 0.034), taperedCapsule(v3(0, 0.235, -0.09), v3(0, 0.355, -0.185), 0.062, 0.030));
  const plumage = (p) => valueNoise(p.x * 70 + 40, p.y * 60 + p.z * 45 + 40);
  const figure = new Figure()
    .sculpt(v3(0, 0.215, 0), (p) => body(p) - plumage(p) * 0.007, (p) => mix3(mix3(feathers, tail, step01(-0.11, -0.17, p.z)), hackles, step01(0.29, 0.33, p.y) * step01(0.06, 0.10, p.z) + 0.25 * plumage(p)), { across: 46, down: 40, reach: 0.4 })
    .sculpt(v3(0, 0.375, 0.135), ellipsoid(0, 0.375, 0.135, 0.032, 0.033, 0.038), hackles, { across: 20, down: 16 })
    .add(new THREE.ConeGeometry(0.013, 0.045, 8), BEAK, placed(0, 0.370, 0.188, Math.PI / 2 + 0.15));
  for (let i = 0; i < 3; i++) figure.sculpt(v3(0, 0.415 - i * 0.004, 0.155 - i * 0.022), ellipsoid(0, 0.415 - i * 0.004, 0.155 - i * 0.022, 0.006, 0.020, 0.012), COMB, { across: 10, down: 8 });
  figure.sculpt(v3(0, 0.340, 0.165), ellipsoid(0, 0.340, 0.165, 0.009, 0.020, 0.010), COMB, { across: 10, down: 8 });
  for (const s of [-1, 1]) figure.sculpt(v3(s * 0.029, 0.383, 0.150), ellipsoid(s * 0.029, 0.383, 0.150, 0.006, 0.008, 0.008), BLACK, { across: 8, down: 6 });
  return figure;
}

export const wingFigure = ({ feathers, tail } = BROWN_HEN) => new Figure().sculpt(v3(0, -0.01, -0.03), ellipsoid(0, -0.01, -0.03, 0.016, 0.058, 0.100), (p) => mix3(feathers, tail, step01(-0.05, -0.12, p.z)), { across: 20, down: 16 });

function eggFigure() {
  return new Figure().sculpt(v3(0, 0.03, 0), ellipsoid(0, 0.03, 0, 0.026, 0.026, 0.034), [0.74, 0.62, 0.48], { across: 18, down: 14 });
}

const outdoorPlumage = () => villageMaterial({ vertexColors: true, roughness: 0.9 }, { wrap: 0.3, ambient: 1.25 });

// A hen that can run about on her own.
export class Hen {
  constructor(scene, { plumage = outdoorPlumage(), breed = BROWN_HEN } = {}) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.body.add(henFigure(breed).build(plumage));
    this.wings = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.088, 0.235, 0.02);
      pivot.add(wingFigure(breed).build(plumage));
      this.body.add(pivot);
      return { side, pivot };
    });
    this.legs = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.042, 0.13, -0.01);
      pivot.add(new Figure()
        .add(new THREE.CylinderGeometry(0.007, 0.007, 0.13, 6), BEAK, placed(0, -0.065, 0))
        .add(new THREE.BoxGeometry(0.05, 0.006, 0.055), BEAK, placed(0, -0.127, 0.016)).build(plumage));
      this.root.add(pivot);
      return { side, pivot };
    });
    this.root.add(this.body);
    this.root.scale.setScalar(1.55);
    this.root.visible = false;
    this.egg = eggFigure().build(plumage);
    this.egg.scale.setScalar(1.7);
    this.egg.visible = false;
    scene.add(this.root, this.egg);
  }

  pose({ x, y, z, heading, stride, pace, flapping, pecking }) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = heading;
    const jerk = Math.sin(stride * 2) * 0.10 * pace;
    this.body.rotation.set(0.12 * pace + pecking * 0.75 + jerk, 0, Math.sin(stride) * 0.12 * pace);
    this.body.position.y = Math.abs(Math.sin(stride)) * 0.022 * pace;
    for (const { side, pivot } of this.legs) pivot.rotation.x = Math.sin(stride + (side > 0 ? Math.PI : 0)) * 0.85 * pace;
    for (const { side, pivot } of this.wings) pivot.rotation.z = side * flapping * (0.9 + 0.8 * Math.sin(stride * 3.1));
  }
}

function soupPot() {
  const profile = [[0.0, 0.0], [0.150, 0.0], [0.168, 0.018], [0.172, 0.10], [0.172, 0.225], [0.182, 0.236], [0.176, 0.244], [0.160, 0.236], [0.158, 0.03], [0.0, 0.022]].map(([r, y]) => new THREE.Vector2(r, y));
  const figure = new Figure().add(new THREE.LatheGeometry(profile, 40), (p) => {
    const around = Math.atan2(p.x, p.z);
    if (p.y > 0.222) return ENAMEL_RIM;
    return Math.hypot(p.x, p.z) > 0.166 && p.y > 0.06 && p.y < 0.2 && Math.cos(around * 5) > 0.93 ? CORNFLOWER : ENAMEL;
  });
  for (const s of [-1, 1]) figure.add(new THREE.TorusGeometry(0.034, 0.008, 8, 18), ENAMEL_RIM, placed(s * 0.190, 0.185, 0, 0, 0, Math.PI / 2));
  return figure;
}

function soupSurface() {
  const figure = new Figure().add(new THREE.CircleGeometry(0.158, 34).rotateX(-Math.PI / 2), PEA_SOUP);
  for (let i = 0; i < 9; i++) {
    const turn = i * 2.4;
    const out = 0.035 + 0.012 * i;
    figure.add(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 9), i % 3 ? CARROT : [0.12, 0.26, 0.04], placed(Math.cos(turn) * out, 0.003, Math.sin(turn) * out, 0.2, i, 0));
  }
  return figure.add(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 7), STEEL, placed(0.06, 0.13, 0.05, 0.35, 0, -0.45));
}

function basket() {
  const figure = new Figure();
  for (let ring = 0; ring < 6; ring++) figure.add(new THREE.TorusGeometry(0.165 + ring * 0.008, 0.017, 7, 34).rotateX(Math.PI / 2), (p) => (Math.sin(Math.atan2(p.x, p.z) * 13 + ring * Math.PI) > 0 ? WICKER : WICKER.map((c) => c * 0.62)), placed(0, 0.02 + ring * 0.029, 0));
  figure.add(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 22), STRAW, placed(0, 0.115, 0));
  for (let i = 0; i < 22; i++) figure.add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.15, 4), STRAW, placed(Math.cos(i * 2.4) * 0.12, 0.15, Math.sin(i * 2.4) * 0.12, Math.sin(i * 5) * 0.8, i, 1.1 + 0.4 * Math.sin(i * 3)));
  return figure;
}

function ladder() {
  const [front, rear] = LADDER_ENDS.map(({ z }) => z);
  const length = front - rear;
  const middle = (front + rear) / 2;
  const grain = (p) => LADDER_WOOD.map((c) => c * (0.82 + 0.3 * valueNoise(p.x * 40 + 30, p.z * 3 + 30)));
  const figure = new Figure();
  for (const s of [-1, 1]) figure.add(new THREE.BoxGeometry(0.036, 0.070, length, 1, 1, 24), grain, placed(s * 0.19, 1.668, middle));
  for (let z = rear + 0.22; z < front - 0.1; z += 0.295) figure.add(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), grain, placed(0, 1.668, z, 0, 0, Math.PI / 2));
  for (const z of [-0.52, 0.06]) {
    figure.add(new THREE.BoxGeometry(0.48, 0.006, 0.034), STRING, placed(0, 1.706, z));
    for (const s of [-1, 1]) figure.add(new THREE.BoxGeometry(0.007, 0.27, 0.034), STRING, placed(s * 0.33, 1.578, z, 0, 0, s * 0.66));
  }
  return figure.add(new THREE.BoxGeometry(0.17, 0.20, 0.010), RAG, placed(0.10, 1.545, rear - 0.012, 0.12, 0, 0.08));
}

function snoringParcel() {
  const crumpled = (p) => PAPER.map((c) => c * (0.80 + 0.4 * valueNoise(p.x * 24 + 20, p.y * 24 + p.z * 24 + 20)));
  const figure = new Figure().add(new THREE.BoxGeometry(0.52, 0.36, 0.42, 6, 5, 5), crumpled, placed(0, 0.18, 0));
  figure.add(new THREE.BoxGeometry(0.526, 0.366, 0.018), STRING, placed(0, 0.18, 0));
  figure.add(new THREE.BoxGeometry(0.018, 0.340, 0.426), STRING, placed(0, 0.17, 0));
  for (let i = 0; i < 6; i++) figure.add(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 10), BLACK, placed(-0.16 + (i % 3) * 0.045, 0.24 - Math.floor(i / 3) * 0.05, -0.212, Math.PI / 2));
  return figure;
}

const parcelLid = () => new Figure()
  .add(new THREE.BoxGeometry(0.535, 0.022, 0.435, 4, 1, 4), (p) => PAPER.map((c) => c * (0.86 + 0.3 * valueNoise(p.x * 24, p.z * 24 + 9))), placed(0, 0.011, -0.2175))
  .add(new THREE.BoxGeometry(0.02, 0.026, 0.440), STRING, placed(0, 0.012, -0.2175))
  .add(new THREE.TorusGeometry(0.045, 0.009, 7, 18), STRING, placed(0.045, 0.036, -0.2175, 1.2, 0.3, 0))
  .add(new THREE.TorusGeometry(0.045, 0.009, 7, 18), STRING, placed(-0.045, 0.036, -0.2175, 1.2, -0.3, 0));

function uncle() {
  const figure = beardedFace(new Figure(), UNCLE_SKIN, UNCLE_BEARD);
  const cap = (p) => Math.max(ellipsoid(0, 0.040, -0.008, 0.086, 0.096, 0.100)(p), 0.044 - p.y);
  figure.sculpt(v3(0, 0.065, -0.008), cap, (p) => (Math.sin(p.y * 170) > 0 ? NIGHTCAP : [0.62, 0.60, 0.55]), { across: 40, down: 34 });
  figure.sculpt(v3(0.045, 0.150, -0.03), taperedCapsule(v3(0, 0.115, -0.01), v3(0.115, 0.140, -0.05), 0.048, 0.013), (p) => (Math.sin(p.x * 150) > 0 ? NIGHTCAP : [0.62, 0.60, 0.55]), { across: 24, down: 26, reach: 0.2 });
  return figure.sculpt(v3(0.128, 0.125, -0.055), ellipsoid(0.128, 0.125, -0.055, 0.024, 0.024, 0.024), [0.7, 0.68, 0.62], { across: 14, down: 10 });
}

// Everything a neighbour may put on the car besides gingerbread.
export class Cargo {
  constructor(car) {
    const material = car.materials.figure;
    const soup = new THREE.Group();
    this.soupSurface = new THREE.Group();
    this.soupSurface.add(soupSurface().build(material));
    soup.add(soupPot().build(material), this.soupSurface);

    const hen = new THREE.Group();
    this.sittingHen = new THREE.Group();
    this.sittingHen.add(henFigure().build(material));
    this.sittingHen.position.y = 0.02;
    this.sittingHen.scale.setScalar(1.35);
    hen.add(basket().build(material), this.sittingHen);

    const ladderRack = new THREE.Group();
    ladderRack.add(ladder().build(material));

    const parcel = new THREE.Group();
    this.parcelBox = snoringParcel().build(material);
    this.parcelLid = new THREE.Group();
    this.parcelLid.position.set(0, LID_AT.y, LID_AT.z);
    this.parcelLid.add(parcelLid().build(material));
    this.uncle = new THREE.Group();
    this.uncle.add(uncle().build(material));
    this.uncle.scale.setScalar(1.55);
    parcel.add(this.parcelBox, this.parcelLid, this.uncle);

    this.models = { soup, hen, ladder: ladderRack, parcel };
    for (const model of [soup, hen, parcel]) car.body.add(model);
    car.rack.add(ladderRack);
    car.whenChanged(({ shape }) => {
      const { goodsAt } = shape;
      const height = Math.max(shape.topAt(goodsAt + REACHES_ACROSS), shape.topAt(goodsAt - REACHES_ACROSS)) - SETTLES;
      for (const model of [soup, hen, parcel]) model.position.set(shape.aside ?? 0, height, goodsAt);
    });
    this.show(null);
  }

  show(kind) {
    for (const [name, model] of Object.entries(this.models)) model.visible = name === kind;
    this.pop = 0;
  }

  settle(dt, kind) {
    this.pop = Math.min(1, this.pop + dt * 2.6);
    const { pop } = this;
    this.models[kind].scale.setScalar(Math.max(0.01, 1 + 2.2 * (pop - 1) ** 3 + 1.2 * (pop - 1) ** 2));
  }

  steamsAt(target) {
    return this.models.soup.localToWorld(target.set(0, 0.25, 0));
  }

  poseSoup(level, sloshX, sloshZ) {
    this.soupSurface.position.y = 0.03 + 0.19 * level;
    this.soupSurface.rotation.set(sloshZ, 0, sloshX);
  }

  poseHen(clock, aboard) {
    this.sittingHen.visible = aboard;
    this.sittingHen.rotation.set(0.05 * Math.sin(clock * 5.1), 2.6 + 0.9 * Math.sign(Math.sin(clock * 0.9)) * Math.min(1, Math.abs(Math.sin(clock * 0.9)) * 6), 0);
  }

  poseLadder(rattle) {
    this.models.ladder.rotation.set(rattle * 0.012, rattle * 0.020, 0);
  }

  poseParcel(clock, awake) {
    const breath = Math.sin(clock * 1.9);
    this.parcelBox.scale.set(1 + 0.018 * breath * (1 - awake), 1 + 0.055 * breath * (1 - awake), 1 + 0.018 * breath * (1 - awake));
    this.parcelLid.position.y = LID_AT.y * this.parcelBox.scale.y;
    this.parcelLid.rotation.x = awake * 1.95 - Math.max(0, breath) * 0.05 * (1 - awake);
    this.uncle.visible = awake > 0.05;
    this.uncle.position.set(0, 0.16 + 0.34 * awake, 0);
    this.uncle.rotation.set(0, Math.PI + 0.55 * Math.sin(clock * 0.8), 0.05 * Math.sin(clock * 2.3));
  }
}
