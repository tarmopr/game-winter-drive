import * as THREE from 'three';
import { valueNoise } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

const ellipsoid = (cx, cy, cz, rx, ry, rz) => (p) => {
  const x = (p.x - cx) / rx;
  const y = (p.y - cy) / ry;
  const z = (p.z - cz) / rz;
  const k0 = Math.hypot(x, y, z);
  const k1 = Math.hypot(x / rx, y / ry, z / rz);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

const taperedCapsule = (a, b, ra, rb) => {
  const axis = b.clone().sub(a);
  const lengthSq = axis.lengthSq();
  return (p) => {
    const along = Math.min(1, Math.max(0, ((p.x - a.x) * axis.x + (p.y - a.y) * axis.y + (p.z - a.z) * axis.z) / lengthSq));
    return Math.hypot(p.x - a.x - axis.x * along, p.y - a.y - axis.y * along, p.z - a.z - axis.z * along) - (ra + (rb - ra) * along);
  };
};

const blend = (k, ...shapes) => (p) => shapes.map((shape) => shape(p)).reduce((a, b) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
});

class Figure {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.uv = [];
    this.index = [];
  }

  sculpt(centre, distance, colorAt, { across = 44, down = 30, reach = 0.4 } = {}) {
    const base = this.position.length / 3;
    const e = 6e-4;
    for (let j = 0; j <= down; j++) {
      const polar = (j / down) * Math.PI;
      for (let i = 0; i <= across; i++) {
        const turn = (i / across) * Math.PI * 2;
        const ray = v3(Math.sin(polar) * Math.sin(turn), Math.cos(polar), Math.sin(polar) * Math.cos(turn));
        let t = reach;
        for (let k = 0; k < 40 && t > 0; k++) {
          const gap = distance(centre.clone().addScaledVector(ray, t));
          t -= gap * 0.8;
          if (Math.abs(gap) < 1e-4) break;
        }
        const p = centre.clone().addScaledVector(ray, Math.max(t, 0));
        const slope = (dx, dy, dz) => distance(v3(p.x + dx, p.y + dy, p.z + dz)) - distance(v3(p.x - dx, p.y - dy, p.z - dz));
        const n = v3(slope(e, 0, 0), slope(0, e, 0), slope(0, 0, e)).normalize();
        this.position.push(p.x, p.y, p.z);
        this.normal.push(n.x, n.y, n.z);
        this.color.push(...(typeof colorAt === 'function' ? colorAt(p) : colorAt));
        this.uv.push(0, 0);
      }
    }
    for (let j = 0; j < down; j++) {
      for (let i = 0; i < across; i++) {
        const q = base + j * (across + 1) + i;
        const r = q + across + 1;
        this.index.push(q, r, q + 1, q + 1, r, r + 1);
      }
    }
    return this;
  }

  add(geometry, colorAt, matrix = new THREE.Matrix4()) {
    const g = geometry.clone().applyMatrix4(matrix);
    const base = this.position.length / 3;
    const p = g.attributes.position;
    this.position.push(...p.array);
    this.normal.push(...g.attributes.normal.array);
    for (let i = 0; i < p.count; i++) {
      this.color.push(...(typeof colorAt === 'function' ? colorAt(v3(p.getX(i), p.getY(i), p.getZ(i))) : colorAt));
      this.uv.push(0, 0);
    }
    for (const i of g.index.array) this.index.push(base + i);
    return this;
  }

  build(material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.index);
    return new THREE.Mesh(geometry, material);
  }
}

const SKIN = [0.50, 0.27, 0.17];
const BEARD = [0.52, 0.49, 0.45];
const KNIT = [0.58, 0.51, 0.40];
const PATTERN = [0.36, 0.035, 0.03];
const COAT = [0.050, 0.085, 0.10];
const EYE = [0.006, 0.005, 0.005];
const BLACK_FUR = [0.020, 0.017, 0.016];
const TAN_FUR = [0.30, 0.125, 0.045];
const WHITE_FUR = [0.62, 0.57, 0.50];

const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));
const step01 = (from, to, v) => Math.min(1, Math.max(0, (v - from) / (to - from)));

function driverHead() {
  const figure = new Figure();
  const face = blend(0.03,
    ellipsoid(0, 0, -0.006, 0.073, 0.098, 0.088),
    ellipsoid(0, -0.052, 0.024, 0.052, 0.052, 0.060),
    ellipsoid(0, 0.028, 0.066, 0.046, 0.012, 0.016),
    taperedCapsule(v3(0, 0.014, 0.080), v3(0, -0.018, 0.098), 0.008, 0.014),
    ellipsoid(0.074, -0.004, -0.004, 0.012, 0.026, 0.017),
    ellipsoid(-0.074, -0.004, -0.004, 0.012, 0.026, 0.017));
  const whiskers = (p) => valueNoise(p.x * 240 + 40, p.y * 90 + p.z * 160 + 40) * 0.005;
  figure.sculpt(v3(0, 0, 0), face, (p) => {
    const nape = step01(-0.02, -0.045, p.z) * step01(-0.07, -0.03, p.y);
    return mix3(SKIN, BEARD, nape);
  }, { across: 56, down: 40 });
  const beard = blend(0.02,
    ellipsoid(0, -0.074, 0.040, 0.056, 0.050, 0.052),
    ellipsoid(0.026, -0.034, 0.082, 0.026, 0.010, 0.012),
    ellipsoid(-0.026, -0.034, 0.082, 0.026, 0.010, 0.012));
  figure.sculpt(v3(0, -0.066, 0.040), (p) => beard(p) - whiskers(p), BEARD, { across: 60, down: 36 });
  for (const s of [-1, 1]) figure.sculpt(v3(s * 0.027, 0.010, 0.078), ellipsoid(s * 0.027, 0.010, 0.078, 0.0075, 0.0075, 0.006), EYE, { across: 10, down: 8 });

  const ribs = (p, count, depth) => Math.cos(Math.atan2(p.x, p.z + 0.008) * count) * depth;
  const crown = ellipsoid(0, 0.040, -0.008, 0.089, 0.094, 0.103);
  figure.sculpt(v3(0, 0.055, -0.008), (p) => Math.max(crown(p) - ribs(p, 22, 0.0022), 0.036 - p.y), (p) => {
    const band = step01(0.074, 0.076, p.y) * step01(0.102, 0.100, p.y);
    const zigzag = Math.abs(((Math.atan2(p.x, p.z + 0.008) * 9) / Math.PI % 2 + 2) % 2 - 1) * 0.018 + 0.079;
    return mix3(KNIT, PATTERN, band * (Math.abs(p.y - zigzag) < 0.006 ? 1 : 0.0) + step01(0.103, 0.104, p.y) * step01(0.109, 0.108, p.y));
  }, { across: 176, down: 60 });
  const cuff = (p) => Math.hypot(Math.max(0, Math.abs(p.y - 0.044) - 0.016), Math.max(0, Math.hypot(p.x, (p.z + 0.008) * 0.86) - 0.089)) - 0.008;
  figure.sculpt(v3(0, 0.044, -0.008), (p) => cuff(p) - ribs(p, 30, 0.0022), KNIT, { across: 180, down: 26 });
  figure.sculpt(v3(0, 0.150, -0.010), (p) => ellipsoid(0, 0.150, -0.010, 0.030, 0.027, 0.030)(p) - valueNoise(p.x * 190 + 9, p.y * 190 + p.z * 230 + 30) * 0.010, PATTERN, { across: 40, down: 26 });
  return figure;
}

function driverBody() {
  const figure = new Figure();
  const quilting = (p) => Math.abs(Math.sin(p.y * 78)) * 0.006;
  const torso = blend(0.06,
    ellipsoid(0, 0.86, -0.075, 0.180, 0.170, 0.105),
    ellipsoid(0.145, 0.945, -0.070, 0.070, 0.055, 0.070),
    ellipsoid(-0.145, 0.945, -0.070, 0.070, 0.055, 0.070));
  figure.sculpt(v3(0, 0.88, -0.072), (p) => torso(p) - quilting(p), COAT, { across: 60, down: 60 });
  for (const s of [-1, 1]) {
    const elbow = v3(s * 0.225, 0.885, 0.08);
    const wrist = v3(s * 0.145, 0.955, 0.245);
    figure.sculpt(v3(s * 0.205, 0.915, 0.0), (p) => taperedCapsule(v3(s * 0.185, 0.945, -0.06), elbow, 0.052, 0.045)(p) - quilting(p), COAT, { across: 22, down: 26 });
    figure.sculpt(elbow.clone().lerp(wrist, 0.5), taperedCapsule(elbow, wrist, 0.044, 0.033), COAT, { across: 20, down: 24 });
    const mitten = blend(0.015, ellipsoid(s * 0.132, 0.972, 0.272, 0.028, 0.036, 0.030), ellipsoid(s * 0.112, 0.985, 0.258, 0.013, 0.020, 0.013));
    figure.sculpt(v3(s * 0.132, 0.972, 0.272), mitten, PATTERN, { across: 24, down: 18 });
  }
  const scarfColor = (p) => (Math.sin(Math.atan2(p.x, p.z + 0.06) * 14 + p.y * 60) > 0.55 ? KNIT : PATTERN);
  const wrap = (radius, tube, y, tilt) => figure.add(new THREE.TorusGeometry(radius, tube, 12, 60).rotateX(Math.PI / 2 + tilt).translate(0, y, -0.052), scarfColor);
  wrap(0.074, 0.027, 1.004, 0.12);
  wrap(0.066, 0.024, 1.034, -0.10);
  figure.sculpt(v3(0.060, 0.93, 0.030), blend(0.01, taperedCapsule(v3(0.045, 0.99, 0.020), v3(0.062, 0.86, 0.042), 0.022, 0.026)), scarfColor, { across: 16, down: 24 });
  return figure;
}

function dogFur(p) {
  const blaze = step01(0.016, 0.010, Math.abs(p.x)) * step01(-0.02, 0.02, p.z);
  const muzzle = step01(0.074, 0.090, p.z);
  const cheek = step01(0.012, -0.006, p.y) * step01(-0.05, -0.01, p.z);
  const brow = step01(0.010, 0.007, Math.hypot(Math.abs(p.x) - 0.026, p.y - 0.036)) * step01(0.02, 0.03, p.z);
  return mix3(mix3(BLACK_FUR, TAN_FUR, Math.max(cheek, brow)), WHITE_FUR, Math.max(blaze, muzzle));
}

function dogHead() {
  const figure = new Figure();
  const coat = (p) => valueNoise(p.x * 260 + 50, p.y * 200 + p.z * 90 + 50) * 0.0025;
  const skull = blend(0.030,
    ellipsoid(0, 0.012, -0.004, 0.056, 0.052, 0.066),
    ellipsoid(0, -0.018, 0.030, 0.044, 0.032, 0.044),
    taperedCapsule(v3(0, -0.010, 0.052), v3(0, -0.018, 0.122), 0.029, 0.021));
  figure.sculpt(v3(0, 0, 0.012), (p) => skull(p) - coat(p), dogFur, { across: 72, down: 48 });
  figure.sculpt(v3(0, -0.004, 0.140), ellipsoid(0, -0.004, 0.140, 0.012, 0.009, 0.009), EYE, { across: 14, down: 10 });
  for (const s of [-1, 1]) {
    figure.sculpt(v3(s * 0.028, 0.018, 0.050), ellipsoid(s * 0.028, 0.018, 0.050, 0.0085, 0.0085, 0.0075), EYE, { across: 12, down: 10 });
    const ear = blend(0.02,
      taperedCapsule(v3(s * 0.045, 0.040, -0.012), v3(s * 0.064, 0.018, -0.004), 0.014, 0.017),
      ellipsoid(s * 0.068, -0.024, 0.004, 0.0095, 0.050, 0.031));
    figure.sculpt(v3(s * 0.066, -0.006, 0.0), ear, (p) => mix3(TAN_FUR, BLACK_FUR, step01(-0.045, 0.02, p.y) * 0.75), { across: 34, down: 34 });
  }
  return figure;
}

function dogBody() {
  const figure = new Figure();
  const coat = (p) => valueNoise(p.x * 160 + 50, p.y * 80 + p.z * 160 + 50) * 0.006;
  const chest = blend(0.05,
    ellipsoid(0, 0.915, -0.095, 0.092, 0.120, 0.100),
    ellipsoid(0, 0.950, -0.045, 0.066, 0.080, 0.062),
    taperedCapsule(v3(0, 0.975, -0.070), v3(0, 1.075, -0.040), 0.060, 0.046));
  figure.sculpt(v3(0, 0.96, -0.075), (p) => chest(p) - coat(p), (p) => mix3(BLACK_FUR, WHITE_FUR, step01(0.050, 0.036, Math.abs(p.x)) * step01(-0.03, -0.005, p.z)), { across: 56, down: 48 });
  figure.add(new THREE.TorusGeometry(0.0535, 0.0085, 10, 40).rotateX(Math.PI / 2 + 0.28).translate(0, 1.036, -0.054), PATTERN);
  figure.sculpt(v3(0, 1.006, 0.006), ellipsoid(0, 1.006, 0.006, 0.010, 0.011, 0.004), [0.55, 0.36, 0.10], { across: 14, down: 10 });
  return figure;
}

export class Occupants {
  constructor(material, root) {
    const seated = (x, body, head, neck) => {
      const seat = new THREE.Group();
      seat.position.x = x;
      const headPivot = new THREE.Group();
      headPivot.position.copy(neck);
      headPivot.add(head.build(material));
      seat.add(body.build(material), headPivot);
      root.add(seat);
      return headPivot;
    };
    this.driverHead = seated(0.32, driverBody(), driverHead(), v3(0, 1.120, -0.045));
    this.dogHead = seated(-0.31, dogBody(), dogHead(), v3(0, 1.118, -0.022));
  }

  pose({ steer, bodyRoll }, time) {
    this.driverHead.rotation.set(0.02, steer * 0.55, bodyRoll * 1.6);
    const curiosity = Math.sin(time * 0.31) + Math.sin(time * 0.83 + 1.7);
    this.dogHead.rotation.set(-0.06 + 0.05 * Math.sin(time * 0.57), steer * 0.35 + 0.38 * Math.tanh(curiosity * 1.8) - 0.12, bodyRoll * 2.4 + 0.10 * Math.sin(time * 0.43 + 0.6));
  }
}
