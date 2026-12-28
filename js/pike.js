import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { valueNoise } from './util.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const BACK = [0.110, 0.150, 0.040];
const FLANK = [0.230, 0.270, 0.080];
const SPOTS = [0.62, 0.62, 0.32];
const BELLY = [0.74, 0.70, 0.54];
const MOUTH = [0.36, 0.13, 0.10];
const EYE_GOLD = [0.62, 0.42, 0.06];
const BLACK = [0.010, 0.010, 0.010];
const WIRE = [0.62, 0.46, 0.16];
const WATER = [0.012, 0.024, 0.030];
const ICE = [0.52, 0.62, 0.68];
const HOLE_RADIUS = 0.66;
const SIZE = 2.0;

const scales = (p, belly) => {
  const around = Math.atan2(p.x, 0.12 - belly) * 2.6;
  const spot = step01(0.24, 0.13, Math.hypot(around - Math.round(around), p.y * 11 + p.z * 9 + Math.round(around) * 0.5 - Math.round(p.y * 11 + p.z * 9 + Math.round(around) * 0.5)));
  const mottled = 0.85 + 0.3 * valueNoise(p.x * 30 + 60, (p.y + p.z) * 24 + 60);
  return mix3(mix3(mix3(BACK, FLANK, step01(-0.10, 0.03, belly)).map((c) => c * mottled), SPOTS, spot * 0.9), BELLY, step01(0.045, 0.085, belly));
};

function standingBody() {
  const body = taperedCapsule(v3(0, -0.85, 0), v3(0, 0.36, 0), 0.165, 0.150);
  const nape = taperedCapsule(v3(0, 0.36, 0), v3(0, 0.485, 0.10), 0.150, 0.122);
  const snout = ellipsoid(0, 0.500, 0.29, 0.092, 0.040, 0.225);
  const head = blend(0.09, nape, snout);
  const figure = new Figure()
    .sculpt(v3(0, -0.2, 0), body, (p) => scales(p, p.z), { across: 40, down: 60, reach: 1.1 })
    .sculpt(v3(0, 0.47, 0.13), head, (p) => scales(p, 0.505 - p.y + (p.z < 0.1 ? p.z - 0.05 : -0.02)), { across: 48, down: 44, reach: 0.6 });
  for (const s of [-1, 1]) {
    figure.sculpt(v3(s * 0.082, 0.575, 0.180), ellipsoid(s * 0.082, 0.575, 0.180, 0.034, 0.036, 0.034), EYE_GOLD, { across: 16, down: 12 });
    figure.sculpt(v3(s * 0.092, 0.578, 0.207), ellipsoid(s * 0.092, 0.578, 0.207, 0.013, 0.018, 0.011), BLACK, { across: 10, down: 8 });
    figure.add(new THREE.TorusGeometry(0.056, 0.0065, 8, 28).rotateY(s * 0.38).translate(s * 0.088, 0.574, 0.236), WIRE);
    figure.add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.20, 6).rotateX(Math.PI / 2 - 0.1).translate(s * 0.142, 0.582, 0.125), WIRE);
  }
  figure.add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.07, 6).rotateZ(Math.PI / 2).translate(0, 0.586, 0.254), WIRE);
  return figure;
}

const lowerJaw = () => new Figure()
  .sculpt(v3(0, -0.012, 0.13), ellipsoid(0, -0.012, 0.13, 0.080, 0.022, 0.215), (p) => mix3(BELLY, MOUTH, step01(-0.012, -0.002, p.y)), { across: 26, down: 18 });

const fin = () => new Figure().sculpt(v3(0, 0, 0.09), ellipsoid(0, 0, 0.09, 0.075, 0.010, 0.13), (p) => mix3([0.55, 0.22, 0.07], [0.26, 0.12, 0.04], 0.5 + 0.5 * Math.sin(p.x * 260)), { across: 20, down: 14 });

function brokenIce() {
  const figure = new Figure().add(new THREE.CircleGeometry(HOLE_RADIUS, 30).rotateX(-Math.PI / 2), WATER);
  for (let i = 0; i < 13; i++) {
    const turn = (i / 13) * Math.PI * 2 + Math.sin(i * 5.1) * 0.12;
    const size = 0.21 + 0.10 * Math.sin(i * 3.7);
    const slab = new THREE.CylinderGeometry(size, size * 0.96, 0.07, 5).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.34 + 0.25 * Math.sin(i * 2.3), i * 1.3, 0)));
    const out = HOLE_RADIUS + 0.03 + 0.08 * Math.sin(i * 7.7);
    figure.add(slab, ICE, new THREE.Matrix4().makeRotationY(-turn + Math.PI / 2).setPosition(Math.cos(turn) * out, 0.05, Math.sin(turn) * out));
  }
  return figure;
}

export class Pike {
  constructor(scene) {
    const skin = villageMaterial({ vertexColors: true, roughness: 0.28 }, { wrap: 0.2, ambient: 1.3 });
    const ice = villageMaterial({ vertexColors: true, roughness: 0.16 }, { wrap: 0.25 });
    this.root = new THREE.Group();
    this.hole = brokenIce().build(ice);
    this.fish = new THREE.Group();
    this.fish.scale.setScalar(SIZE);
    this.fish.add(standingBody().build(skin));
    this.jaw = new THREE.Group();
    this.jaw.position.set(0, 0.478, 0.13);
    this.jaw.add(lowerJaw().build(skin));
    this.fins = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.135, 0.23, 0.04);
      pivot.add(fin().build(skin));
      this.fish.add(pivot);
      return { side, pivot };
    });
    this.fish.add(this.jaw);
    this.root.add(this.hole, this.fish);
    this.root.visible = false;
    scene.add(this.root);
  }

  surfaceAt(x, y, z) {
    this.root.position.set(x, y, z);
    this.root.visible = true;
  }

  // risen: 0 under the ice, 1 standing up to the fins. frozen: 1 when the hole has closed again.
  pose({ clock, heading, risen, talking, frozen }) {
    this.hole.scale.setScalar(Math.max(0.001, 1 - frozen));
    this.fish.visible = risen > 0.02;
    this.fish.position.y = -1.5 + risen * 1.46 + 0.018 * Math.sin(clock * 3);
    this.fish.rotation.set(0.05 * Math.sin(clock * 2.1), heading, 0.05 * Math.sin(clock * 5.2) * talking);
    this.jaw.rotation.x = 0.10 + talking * (0.22 + 0.20 * Math.sin(clock * 17) * Math.sin(clock * 6.3));
    for (const { side, pivot } of this.fins) pivot.rotation.set(0.35, side * 1.25, side * (0.25 + talking * 0.55 * Math.sin(clock * 8.5)), 'YXZ');
  }
}
