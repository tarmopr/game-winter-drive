import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { valueNoise, damp, clamp } from './util.js';
import { beardedFace } from './occupants.js';
import { Figure, v3, ellipsoid, taperedCapsule, blend, mix3, step01 } from './sculpt.js';

const SKIN = [0.50, 0.265, 0.185];
const FLUSHED = [0.52, 0.165, 0.115];
const GINGER = [0.30, 0.115, 0.035];
const WOOL = [0.36, 0.34, 0.30];
const TRIM = [0.36, 0.035, 0.03];
const LEAF_DARK = [0.055, 0.085, 0.022];
const LEAF_LIGHT = [0.185, 0.215, 0.065];
const TWIG = [0.14, 0.085, 0.05];

const HIP_HEIGHT = 0.88;
const SHOULDER = v3(0.205, 0.50, -0.01);
const HEAD_AT = v3(0, 0.735, 0.012);
const HAT_ON_HEAD = v3(0, 0.052, -0.010);
const THIGH = 0.42;
const UPPER_ARM = 0.27;
const FOREARM = 0.24;
const PALM = 0.03;
const HELD_IN_FRONT = v3(0.015, 0.235, 0.265);
const HELD_BEHIND = v3(-0.01, 0.215, -0.20);
const HANGING = new THREE.Quaternion();
const STRIDE = 1.45;

const whiskedSkin = (p) => {
  const slaps = step01(0.36, 0.82, valueNoise(p.x * 13 + 20, p.y * 11 + p.z * 9 + 20) * 0.5 + 0.5);
  return mix3(SKIN, FLUSHED, 0.18 + 0.62 * slaps);
};
const LIMB_SKIN = mix3(SKIN, FLUSHED, 0.38);

// Heights are measured from the hips, so the torso can lean and curl around them.
function torso() {
  const shape = blend(0.075,
    ellipsoid(0, 0.42, -0.012, 0.172, 0.165, 0.108),
    ellipsoid(0, 0.30, 0.018, 0.166, 0.150, 0.128),
    ellipsoid(0, 0.16, 0.052, 0.170, 0.165, 0.158),
    ellipsoid(0, 0.02, -0.012, 0.156, 0.110, 0.122),
    ellipsoid(0.168, 0.505, -0.012, 0.070, 0.062, 0.064),
    ellipsoid(-0.168, 0.505, -0.012, 0.070, 0.062, 0.064),
    taperedCapsule(v3(0, 0.54, -0.008), v3(0, 0.66, 0.006), 0.062, 0.057));
  const figure = new Figure().sculpt(v3(0, 0.26, 0.01), shape, (p) => {
    const fuzz = step01(0.02, 0.06, p.z) * step01(0.13, 0.03, Math.abs(p.x)) * step01(0.28, 0.34, p.y) * step01(0.52, 0.46, p.y);
    return mix3(whiskedSkin(p), GINGER, fuzz * 0.55);
  }, { across: 60, down: 60, reach: 0.6 });
  for (const [x, y, z, tilt] of [[0.07, 0.38, -0.118, 0.5], [-0.09, 0.23, -0.108, -0.9], [0.03, 0.10, -0.119, 2.1]]) {
    figure.add(new THREE.SphereGeometry(1, 10, 6).scale(0.017, 0.026, 0.004).rotateZ(tilt).translate(x, y, z), LEAF_LIGHT);
  }
  return figure;
}

function feltHat() {
  const crown = blend(0.03, taperedCapsule(v3(0, 0.03, 0), v3(0.008, 0.115, -0.018), 0.095, 0.060), ellipsoid(0, 0.012, 0, 0.130, 0.018, 0.137));
  return new Figure().sculpt(v3(0, 0.05, 0), (p) => Math.max(crown(p), -p.y - 0.006) - valueNoise(p.x * 60 + 9, p.y * 60 + p.z * 50 + 9) * 0.0025,
    (p) => (Math.hypot(p.x, p.z) > 0.124 ? TRIM : WOOL), { across: 56, down: 44 });
}

export function birchWhisk() {
  const bundle = blend(0.05, ellipsoid(0, -0.36, 0, 0.115, 0.19, 0.062), taperedCapsule(v3(0, -0.12, 0), v3(0, -0.30, 0), 0.022, 0.07));
  const leaves = (p) => valueNoise(p.x * 52 + 30, p.y * 46 + p.z * 38 + 30);
  return new Figure()
    .sculpt(v3(0, -0.34, 0), (p) => bundle(p) - leaves(p) * 0.028, (p) => mix3(LEAF_DARK, LEAF_LIGHT, leaves(p) * 0.5 + 0.5), { across: 56, down: 48 })
    .sculpt(v3(0, -0.04, 0), taperedCapsule(v3(0, 0.05, 0), v3(0, -0.16, 0), 0.016, 0.021), TWIG, { across: 12, down: 16 });
}

const limb = (length, from, to, colour) => new Figure().sculpt(v3(0, -length / 2, 0), taperedCapsule(v3(0, 0, 0), v3(0, -length, 0), from, to), colour, { across: 18, down: 26, reach: 0.4 });

export class Bather {
  constructor(scene) {
    this.material = villageMaterial({ vertexColors: true, roughness: 0.62 }, { wrap: 0.28 });
    this.wool = villageMaterial({ vertexColors: true, roughness: 0.96 }, { wrap: 0.3 });
    this.root = new THREE.Group();
    this.root.visible = false;
    this.body = this.joint(this.root, v3(0, HIP_HEIGHT, 0), torso());
    this.head = this.joint(this.body, HEAD_AT, beardedFace(new Figure(), mix3(SKIN, FLUSHED, 0.45), GINGER));
    this.hat = this.joint(this.head, HAT_ON_HEAD, feltHat(), this.wool);

    this.arms = [1, -1].map((side) => {
      const shoulder = this.joint(this.body, SHOULDER.clone().setX(side * SHOULDER.x), limb(UPPER_ARM, 0.056, 0.045, LIMB_SKIN));
      const elbow = this.joint(shoulder, v3(0, -UPPER_ARM, 0), limb(FOREARM, 0.045, 0.031, LIMB_SKIN).sculpt(v3(0, -FOREARM - PALM, 0.005), ellipsoid(0, -FOREARM - PALM, 0.005, 0.026, 0.045, 0.034), SKIN, { across: 14, down: 14 }));
      return { side, shoulder, elbow, whisk: this.joint(elbow, v3(0, -FOREARM - PALM, 0.012), birchWhisk(), this.wool) };
    });
    this.legs = [1, -1].map((side) => {
      const hip = this.joint(this.body, v3(side * 0.082, 0, 0), limb(THIGH, 0.094, 0.060, LIMB_SKIN));
      const foot = blend(0.02, ellipsoid(0, -0.422, 0.055, 0.041, 0.030, 0.100), ellipsoid(0, -0.405, -0.01, 0.034, 0.040, 0.040));
      const knee = this.joint(hip, v3(0, -THIGH, 0), limb(0.40, 0.062, 0.036, LIMB_SKIN).sculpt(v3(0, -0.415, 0.03), foot, FLUSHED, { across: 22, down: 16 }));
      return { side, hip, knee };
    });

    this.floatingHat = feltHat().build(this.wool);
    this.floatingHat.visible = false;
    scene.add(this.root, this.floatingHat);
    this.phase = 0;
    this.clock = 0;
  }

  joint(parent, position, figure, material = this.material) {
    const pivot = new THREE.Group();
    pivot.position.copy(position);
    pivot.add(figure.build(material));
    parent.add(pivot);
    return pivot;
  }

  placeAt(x, y, z, heading) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = heading;
  }

  show(visible) {
    this.root.visible = visible;
  }

  // One whisk in front and one behind, as decency demands. Returns true whenever a foot lands.
  run(dt, speed) {
    this.clock += dt;
    const effort = clamp(speed / 3.5, 0.45, 1);
    const cadence = Math.max(speed / STRIDE, 1.7);
    const before = Math.floor(this.phase * 2);
    this.phase += cadence * dt;
    const turn = this.phase * Math.PI * 2;
    const bounce = Math.abs(Math.sin(turn)) * 0.075 * effort;
    this.body.position.y = HIP_HEIGHT - 0.03 + bounce;
    this.body.rotation.set(0.10 + 0.10 * effort, 0.10 * Math.sin(turn), 0.06 * Math.sin(turn));
    this.body.children[0].scale.set(1 + 0.02 * Math.cos(turn * 2), 1 - 0.018 * Math.cos(turn * 2), 1 + 0.02 * Math.cos(turn * 2));
    this.head.rotation.set(-0.12, -0.10 * Math.sin(turn) + 0.12 * Math.sin(this.clock * 2.1), -0.05 * Math.sin(turn));
    this.hat.position.y = HAT_ON_HEAD.y + bounce * 0.22;
    for (const { side, hip, knee } of this.legs) {
      const swing = Math.sin(turn + (side > 0 ? 0 : Math.PI));
      const drive = Math.cos(turn + (side > 0 ? 0 : Math.PI));
      hip.rotation.set(-0.28 * effort - 0.72 * effort * swing, 0, 0);
      knee.rotation.x = 0.25 + Math.max(0, drive) * 1.35 * effort;
    }
    const shiver = Math.sin(this.clock * 37) * 0.02;
    const flap = 0.13 * Math.sin(turn + 0.6);
    for (const arm of this.arms) {
      const front = arm.side > 0;
      const hand = (front ? HELD_IN_FRONT : HELD_BEHIND).clone();
      hand.y += shiver;
      this.reach(arm, hand, 0.9, HANGING.setFromEuler(new THREE.Euler(flap - this.body.rotation.x, 0, 0)));
    }
    return Math.floor(this.phase * 2) > before;
  }

  // Bends the elbow so that the hand meets a point given from the hips, and holds the whisk at the wanted angle.
  reach({ side, shoulder, elbow, whisk }, hand, elbowOut, whiskAngle) {
    const target = hand.clone().sub(shoulder.position);
    const lower = FOREARM + PALM;
    const span = clamp(target.length(), 0.12, UPPER_ARM + lower - 0.005);
    const bend = Math.PI - Math.acos((UPPER_ARM ** 2 + lower ** 2 - span ** 2) / (2 * UPPER_ARM * lower));
    elbow.rotation.set(-bend, 0, 0);
    const folded = v3(0, -UPPER_ARM - lower * Math.cos(bend), lower * Math.sin(bend)).normalize();
    const direction = target.normalize();
    shoulder.quaternion.setFromUnitVectors(folded, direction).premultiply(new THREE.Quaternion().setFromAxisAngle(direction, side * elbowOut));
    whisk.quaternion.copy(shoulder.quaternion).multiply(elbow.quaternion).invert().multiply(whiskAngle);
  }

  curl(share) {
    const tuck = Math.sin(clamp(share * 1.25, 0, 1) * Math.PI * 0.5);
    this.body.position.y = HIP_HEIGHT;
    this.body.rotation.set(0.35 * tuck, 0, 0.18 * Math.sin(share * 7));
    this.head.rotation.set(-0.45 * tuck, 0, 0);
    this.hat.position.y = HAT_ON_HEAD.y + 0.10 * share * share;
    for (const { side, hip, knee } of this.legs) {
      hip.rotation.set(-2.0 * tuck, 0, side * 0.10);
      knee.rotation.x = 2.1 * tuck;
    }
    for (const { side, shoulder, elbow, whisk } of this.arms) {
      shoulder.rotation.set(-2.6 * tuck, 0, side * (0.45 + 0.35 * Math.sin(share * 19 + side)));
      elbow.rotation.set(-0.35, 0, 0);
      whisk.rotation.set(-2.2, 0, 0);
    }
  }

  tread(dt) {
    this.clock += dt;
    this.body.position.y = HIP_HEIGHT;
    this.body.rotation.set(0, 0, 0.05 * Math.sin(this.clock * 3));
    this.head.rotation.set(-0.12, 0.35 * Math.sin(this.clock * 2.3), 0.06 * Math.sin(this.clock * 31));
    this.hat.position.y = damp(this.hat.position.y, HAT_ON_HEAD.y, 9, dt);
    const wave = Math.sin(this.clock * 9);
    const [waving, resting] = this.arms;
    this.reach(waving, v3(0.40 + 0.07 * wave, 0.86, 0.06), 0.4, HANGING.setFromEuler(new THREE.Euler(Math.PI, 0, -0.25 + 0.35 * wave)));
    this.reach(resting, v3(-0.36, 0.60, 0.22), 0.6, HANGING.setFromEuler(new THREE.Euler(-1.5, 0, -0.5)));
  }

  climb(share) {
    this.body.position.y = HIP_HEIGHT;
    this.body.rotation.set(0.12, 0, 0);
    this.head.rotation.set(-0.15, 0, 0);
    for (const { side, hip, knee } of this.legs) {
      const step = Math.max(0, Math.sin(share * Math.PI * 3 + (side > 0 ? 0 : Math.PI)));
      hip.rotation.set(-1.25 * step, 0, 0);
      knee.rotation.x = 1.45 * step;
    }
    const [climbing, modest] = this.arms;
    this.reach(climbing, HELD_IN_FRONT.clone().lerp(v3(0.28, 0.42, 0.34), Math.sin(share * Math.PI)), 0.5, HANGING.identity());
    this.reach(modest, HELD_BEHIND, 0.9, HANGING.identity());
  }

  leaveHatAfloat(x, y, z, clock) {
    this.floatingHat.visible = true;
    this.floatingHat.position.set(x + 0.05 * Math.sin(clock * 1.7), y + 0.012 + 0.03 * Math.sin(clock * 5) * Math.exp(-clock), z);
    this.floatingHat.rotation.set(0.10 * Math.sin(clock * 4.1), clock * 0.8, 0.12 * Math.cos(clock * 3.7));
  }
}
