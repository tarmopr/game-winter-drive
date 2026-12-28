import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { valueNoise } from './util.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const EYE_BASE = [0.01, 0.009, 0.008];
const HOOF = [0.03, 0.026, 0.024];
const DEER_COAT = [0.118, 0.086, 0.063];
const DEER_BELLY = [0.150, 0.122, 0.095];
const DEER_RUMP = [0.60, 0.58, 0.53];
const FOX_COAT = [0.25, 0.078, 0.020];
const FOX_WHITE = [0.46, 0.43, 0.38];
const FOX_SOCKS = [0.035, 0.026, 0.022];
const HARE_COAT = [0.115, 0.078, 0.046];
const HARE_WHITE = [0.42, 0.40, 0.37];
const HARE_EAR_TIP = [0.02, 0.02, 0.02];

const furry = (shape, depth, scale) => (p) => shape(p) - valueNoise(p.x * scale + 50, p.y * scale * 0.6 + p.z * scale + 50) * depth;

const deerBody = (p) => {
  const rump = step01(-0.40, -0.425, p.z) * step01(0.115, 0.085, Math.hypot(p.x, p.y - 0.70));
  return mix3(mix3(DEER_COAT, DEER_BELLY, step01(0.60, 0.53, p.y)), DEER_RUMP, rump);
};
const deerHead = (p) => mix3(DEER_COAT, p.y < 0.285 ? DEER_RUMP : HOOF, step01(0.275, 0.295, p.z));
const hareBody = (p) => mix3(HARE_COAT, HARE_WHITE, step01(0.150, 0.125, p.y));
const foxBody = (p) => mix3(FOX_COAT, FOX_WHITE, step01(0.300, 0.275, p.y) + step01(0.27, 0.30, p.z) * step01(0.36, 0.33, p.y));
const foxHead = (p) => mix3(FOX_COAT, FOX_WHITE, step01(0.088, 0.074, p.y) * step01(0.04, 0.09, p.z));

const SPECIES = {
  deer: {
    body: { centre: v3(0, 0.66, 0), shape: blend(0.09, ellipsoid(0, 0.65, 0.22, 0.115, 0.165, 0.23), ellipsoid(0, 0.675, -0.23, 0.125, 0.160, 0.21), ellipsoid(0, 0.655, 0, 0.115, 0.135, 0.32)), color: deerBody, fur: [0.0028, 34] },
    neck: { at: v3(0, 0.73, 0.36), from: v3(0, -0.05, -0.05), to: v3(0, 0.215, 0.115), radii: [0.098, 0.056], color: DEER_COAT },
    skull: { at: v3(0, -0.150, -0.055), scale: 1.16 },
    head: [
      { centre: v3(0, 0.325, 0.19), shape: blend(0.03, ellipsoid(0, 0.335, 0.17, 0.045, 0.052, 0.070), taperedCapsule(v3(0, 0.325, 0.20), v3(0, 0.285, 0.305), 0.036, 0.022)), color: deerHead },
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.066, 0.415, 0.13), shape: blend(0.01, taperedCapsule(v3(s * 0.036, 0.375, 0.14), v3(s * 0.066, 0.415, 0.13), 0.013, 0.024), taperedCapsule(v3(s * 0.066, 0.415, 0.13), v3(s * 0.092, 0.470, 0.12), 0.024, 0.006)), color: DEER_COAT })),
    ],
    eyes: { x: 0.040, y: 0.348, z: 0.200, radius: 0.011 },
    legs: { front: { x: 0.070, y: 0.56, z: 0.27, upper: 0.27, lower: 0.29, radii: [0.050, 0.021, 0.013] }, hind: { x: 0.078, y: 0.62, z: -0.30, upper: 0.30, lower: 0.32, radii: [0.082, 0.024, 0.013] }, color: DEER_COAT, foot: HOOF },
    gait: { style: 'bound', stride: 2.9, swing: 0.85, flex: 1.5, hop: 0.30, pitch: 0.17 },
    print: [0.13, 0.05],
  },
  fox: {
    body: { centre: v3(0, 0.34, 0), shape: blend(0.05, ellipsoid(0, 0.335, 0.16, 0.072, 0.092, 0.15), ellipsoid(0, 0.340, -0.16, 0.072, 0.084, 0.14), ellipsoid(0, 0.340, 0, 0.066, 0.076, 0.22)), color: foxBody, fur: [0.0030, 48] },
    neck: { at: v3(0, 0.375, 0.25), from: v3(0, -0.02, -0.04), to: v3(0, 0.075, 0.075), radii: [0.066, 0.050], color: FOX_COAT },
    skull: { at: v3(0, -0.010, -0.010), scale: 1.12 },
    head: [
      { centre: v3(0, 0.092, 0.13), shape: blend(0.025, ellipsoid(0, 0.100, 0.115, 0.054, 0.046, 0.058), taperedCapsule(v3(0, 0.088, 0.15), v3(0, 0.070, 0.238), 0.029, 0.012)), color: foxHead },
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.038, 0.158, 0.092), shape: taperedCapsule(v3(s * 0.032, 0.130, 0.095), v3(s * 0.046, 0.200, 0.088), 0.021, 0.004), color: (p) => mix3(FOX_COAT, FOX_SOCKS, step01(0.155, 0.175, p.y)) })),
      { centre: v3(0, 0.074, 0.247), shape: ellipsoid(0, 0.074, 0.247, 0.010, 0.009, 0.009), color: HOOF },
    ],
    eyes: { x: 0.026, y: 0.110, z: 0.162, radius: 0.0085 },
    tail: { at: v3(0, 0.375, -0.28), centre: v3(0, -0.02, -0.20), shape: blend(0.04, taperedCapsule(v3(0, 0, 0), v3(0, -0.02, -0.16), 0.026, 0.055), taperedCapsule(v3(0, -0.02, -0.16), v3(0, 0.0, -0.40), 0.056, 0.012)), color: (p) => mix3(FOX_COAT, FOX_WHITE, step01(-0.30, -0.33, p.z)) },
    legs: { front: { x: 0.045, y: 0.29, z: 0.19, upper: 0.14, lower: 0.15, radii: [0.032, 0.016, 0.012] }, hind: { x: 0.048, y: 0.31, z: -0.20, upper: 0.15, lower: 0.16, radii: [0.050, 0.019, 0.012] }, color: FOX_COAT, foot: FOX_SOCKS },
    gait: { style: 'trot', stride: 1.15, swing: 0.62, flex: 1.0, hop: 0.03, pitch: 0.03 },
    print: [0.11, 0.05],
  },
  hare: {
    size: 1.25,
    body: { centre: v3(0, 0.19, -0.02), shape: blend(0.05, ellipsoid(0, 0.205, -0.09, 0.085, 0.100, 0.135), ellipsoid(0, 0.185, 0.08, 0.062, 0.074, 0.115)), color: hareBody, fur: [0.0030, 56] },
    neck: { at: v3(0, 0.22, 0.16), from: v3(0, -0.02, -0.03), to: v3(0, 0.035, 0.03), radii: [0.050, 0.038], color: HARE_COAT },
    skull: { at: v3(0, 0, 0), scale: 1.05 },
    head: [
      { centre: v3(0, 0.055, 0.06), shape: blend(0.02, ellipsoid(0, 0.060, 0.050, 0.038, 0.041, 0.052), ellipsoid(0, 0.048, 0.090, 0.024, 0.024, 0.030)), color: HARE_COAT },
      ...[-1, 1].map((s) => ({ centre: v3(s * 0.022, 0.15, 0.020), shape: blend(0.01, taperedCapsule(v3(s * 0.015, 0.09, 0.035), v3(s * 0.022, 0.15, 0.020), 0.012, 0.018), taperedCapsule(v3(s * 0.022, 0.15, 0.020), v3(s * 0.030, 0.215, 0.000), 0.018, 0.007)), color: (p) => mix3(HARE_COAT, HARE_EAR_TIP, step01(0.185, 0.195, p.y)) })),
    ],
    eyes: { x: 0.032, y: 0.068, z: 0.066, radius: 0.0085 },
    tail: { at: v3(0, 0.21, -0.215), centre: v3(0, 0, 0), shape: ellipsoid(0, 0, 0, 0.032, 0.034, 0.030), color: HARE_WHITE },
    legs: { front: { x: 0.034, y: 0.15, z: 0.12, upper: 0.07, lower: 0.08, radii: [0.024, 0.014, 0.011] }, hind: { x: 0.056, y: 0.17, z: -0.10, upper: 0.09, lower: 0.09, radii: [0.050, 0.020, 0.014] }, color: HARE_COAT, foot: HARE_COAT },
    gait: { style: 'bound', stride: 1.7, swing: 1.0, flex: 1.1, hop: 0.17, pitch: 0.24, crouch: 1 },
    print: [0.12, 0.05],
  },
};

const GAIT_PHASES = {
  bound: { front: [0, 0.35], hind: [Math.PI * 0.95, Math.PI * 0.95 + 0.25] },
  trot: { front: [0, Math.PI], hind: [Math.PI, Math.PI * 2] },
};

let materials;
const animalMaterials = () => {
  materials ??= {
    fur: villageMaterial({ vertexColors: true, roughness: 0.96 }, { wrap: 0.3, ambient: 1.25 }),
    // The mirror layer behind the retina sends headlight beams straight back.
    eye: villageMaterial({ vertexColors: true, roughness: 0.2 }, {
      fragmentEmissive: `{
        vec3 beamDirection;
        float beam = headIrradiance(vWorldPoint, beamDirection).g;
        totalEmissiveRadiance += vec3(0.62, 1.0, 0.66) * 22.0 * (1.0 - exp(-beam * 6.0));
      }`,
    }),
  };
  return materials;
};

const landings = (phase) => Math.floor((phase + 0.6 + Math.PI) / (Math.PI * 2));

export class Animal {
  constructor(kind) {
    const spec = SPECIES[kind];
    const { fur, eye } = animalMaterials();
    this.kind = kind;
    this.gait = spec.gait;
    this.print = spec.print;
    this.root = new THREE.Group();
    this.root.scale.setScalar(spec.size ?? 1);
    this.torso = new THREE.Group();
    this.root.add(this.torso);
    this.pivotY = spec.body.centre.y;
    this.torso.position.y = this.pivotY;
    const inner = new THREE.Group();
    inner.position.y = -this.pivotY;
    this.torso.add(inner);

    const sculpted = (parts) => {
      const figure = new Figure();
      for (const { centre, shape, color, across = 30, down = 24 } of parts) figure.sculpt(centre, shape, color, { across, down, reach: 0.75 });
      return figure.build(fur);
    };
    inner.add(sculpted([{ ...spec.body, shape: furry(spec.body.shape, ...spec.body.fur), across: 40, down: 44 }]));

    this.neck = new THREE.Group();
    this.neck.position.copy(spec.neck.at);
    const { from, to, radii, color } = spec.neck;
    this.neck.add(sculpted([{ centre: from.clone().lerp(to, 0.5), shape: taperedCapsule(from, to, ...radii), color, across: 20, down: 26 }]));
    const skull = new THREE.Group();
    skull.position.copy(spec.skull.at);
    skull.scale.setScalar(spec.skull.scale);
    skull.add(sculpted(spec.head));
    this.neck.add(skull);
    this.eyes = [-1, 1].map((s) => {
      const { x, y, z, radius } = spec.eyes;
      const ball = new Figure().sculpt(v3(0, 0, 0), ellipsoid(0, 0, 0, radius, radius, radius), EYE_BASE, { across: 8, down: 6 }).build(eye);
      ball.position.set(s * x, y, z);
      skull.add(ball);
      return ball;
    });
    inner.add(this.neck);

    if (spec.tail) {
      this.tail = new THREE.Group();
      this.tail.position.copy(spec.tail.at);
      this.tail.add(sculpted([spec.tail]));
      inner.add(this.tail);
    }

    this.legs = [];
    for (const end of ['front', 'hind']) {
      const { x, y, z, upper, lower, radii: [thigh, knee, ankle] } = spec.legs[end];
      GAIT_PHASES[spec.gait.style][end].forEach((offset, i) => {
        const hip = new THREE.Group();
        const shin = new THREE.Group();
        hip.position.set((i ? 1 : -1) * x, y, z);
        shin.position.y = -upper;
        hip.add(sculpted([{ centre: v3(0, -upper / 2, 0), shape: taperedCapsule(v3(0, 0, 0), v3(0, -upper, 0), thigh, knee), color: spec.legs.color, across: 14, down: 18 }]), shin);
        shin.add(sculpted([{ centre: v3(0, -lower / 2, 0), shape: blend(0.01, taperedCapsule(v3(0, 0, 0), v3(0, -lower + ankle, 0), knee * 0.95, ankle), ellipsoid(0, -lower + ankle * 0.8, ankle * 0.7, ankle * 1.25, ankle * 0.9, ankle * 1.9)), color: (p) => mix3(spec.legs.color, spec.legs.foot, step01(-lower * 0.55, -lower * 0.8, p.y)), across: 12, down: 18 }]));
        inner.add(hip);
        this.legs.push({ hip, shin, offset, hind: end === 'hind' });
      });
    }
    this.phase = 0;
    this.effort = 0;
  }

  // Returns true at the moment the feet land, once per stride.
  animate(dt, speed, gaze, viewDistance) {
    const { stride, swing, flex, hop, pitch, crouch = 0 } = this.gait;
    const before = this.phase;
    this.phase += ((speed / stride) * Math.PI * 2 * dt);
    this.effort += (Math.min(1, speed / (stride * 1.6)) - this.effort) * (1 - Math.exp(-9 * dt));
    const { effort, phase } = this;
    const lift = Math.max(0, Math.sin(phase + 0.6));
    const sitting = crouch * (1 - effort);
    this.torso.position.y = this.pivotY + lift * hop * effort - sitting * 0.05;
    this.torso.rotation.x = Math.cos(phase + 0.6) * -pitch * effort - sitting * 0.28;
    for (const { hip, shin, offset, hind } of this.legs) {
      const p = phase + offset;
      hip.rotation.x = Math.sin(p) * swing * effort * (hind ? 1.1 : 1) + sitting * (hind ? -0.95 : 0.25);
      shin.rotation.x = Math.max(0, -Math.cos(p)) * flex * effort + sitting * (hind ? 1.9 : 0);
    }
    const alert = 1 - effort;
    this.neck.rotation.set(effort * 0.42 - Math.cos(phase + 0.6) * -pitch * effort * 0.7, gaze * (0.35 + 0.65 * alert), 0);
    if (this.tail) this.tail.rotation.set(0.35 * alert - 0.12 * effort * Math.sin(phase), 0.18 * Math.sin(phase * 0.5) * effort, 0);
    for (const eye of this.eyes) eye.scale.setScalar(Math.max(1, viewDistance / 9));
    return landings(phase) > landings(before);
  }
}
