import * as THREE from 'three';
import { clamp, smoothstep, valueNoise } from './util.js';

export const BRIDGE = { half: 3.7, width: 1.15, foot: 0.24, rise: 0.82 };
const PLANKS = 27;
const POSTS = 8;
const HANDRAIL = 0.52;
const POSTS_REACH = 0.86;
const NEAR_SIDE = 0.55;
const GLOW = new THREE.Color(0.050, 0.42, 0.36);
const RAIL = new THREE.Color(0.16, 1.15, 0.98);
const GROWS_AHEAD = 5;
const ON_ICE = { color: new THREE.Color(0.022, 0.20, 0.175), half: 3.1, near: 2.9, far: -1.4 };
const GREAT_LIGHT = { color: new THREE.Color(0.030, 0.235, 0.205), width: 10.5, height: 3.9, above: 1.05, behind: 1.15 };

// How high the planks lie. along: from -1 at one shore to 1 at the other.
export const bridgeHeight = (along) => BRIDGE.foot + BRIDGE.rise * (1 - Math.min(1, along * along));
export const bridgeSlope = (along) => Math.atan2(-2 * BRIDGE.rise * along, BRIDGE.half);

const plankAt = (i) => ((i + 0.5) / PLANKS) * 2 - 1;

const lightOnly = (color) => new THREE.MeshBasicMaterial({ color: color.clone(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide });

// The last metre at either shore gets lost in the snow.
const fades = (along) => 1 - smoothstep(0.76, 1, Math.abs(along));

// How bright each corner of a shape is.
function shade(shape, levelAt) {
  const { position } = shape.attributes;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const level = levelAt(position.getX(i), position.getY(i), position.getZ(i));
    colors.push(level, level, level);
  }
  return shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
}

const shadedLight = (color) => Object.assign(lightOnly(color), { vertexColors: true });

function plankShape() {
  return shade(new THREE.PlaneGeometry(1, 1, 1, 6).rotateX(-Math.PI / 2), (x, y, z) => 0.35 + 0.65 * (Math.abs(z) * 2) ** 3);
}

function railOfLight(side, above) {
  const line = Array.from({ length: 17 }, (_, i) => {
    const along = i / 8 - 1;
    return new THREE.Vector3(along * BRIDGE.half, bridgeHeight(along) + above, side * (BRIDGE.width / 2 + 0.03));
  });
  const nearness = side > 0 && above === HANDRAIL ? NEAR_SIDE : 1;
  return new THREE.Mesh(shade(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 60, 0.011, 5), (x) => nearness * fades(x / BRIDGE.half)), shadedLight(RAIL));
}

function postsOfLight() {
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.007, 0.007, HANDRAIL, 5), lightOnly(RAIL), POSTS * 2);
  posts.frustumCulled = false;
  for (let i = 0; i < POSTS * 2; i++) {
    const along = (Math.floor(i / 2) / (POSTS - 1) * 2 - 1) * POSTS_REACH;
    posts.setColorAt(i, new THREE.Color().setScalar(NEAR_SIDE * (0.35 + 0.65 * fades(along))));
    posts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(along * BRIDGE.half, bridgeHeight(along) + 0.02 + HANDRAIL / 2, (i % 2 ? 1 : -1) * (BRIDGE.width / 2 + 0.03)));
  }
  return posts;
}

// Without it nobody would see dancers who are as black as the forest behind them.
function greatLight() {
  const { width, height, above, behind } = GREAT_LIGHT;
  const shape = new THREE.PlaneGeometry(width, height, 40, 24).translate(0, above + height / 2 - 0.9, -behind);
  return new THREE.Mesh(shade(shape, (x, y) => {
    const across = x / (width / 2);
    const up = (y - bridgeHeight(across * 0.9) - 0.55) / (height / 2);
    return Math.max(0, 1 - across * across - up * up) ** 1.6 * smoothstep(0.02, 0.9, y);
  }), shadedLight(GREAT_LIGHT.color));
}

// Ice this rough draws every light out into a streak.
function lightOnIce() {
  const { half, near, far } = ON_ICE;
  const shape = new THREE.PlaneGeometry(half * 2, near - far, 72, 24).rotateX(-Math.PI / 2).translate(0, 0.02, (near + far) / 2);
  return new THREE.Mesh(shade(shape, (x, y, z) => {
    const down = (z - far) / (near - far);
    const streaks = 0.62 + 0.38 * Math.cos((x / BRIDGE.half) * Math.PI * 3) + 0.22 * valueNoise(x * 4.5, z * 0.7);
    return Math.max(0, 1 - (x / half) ** 2) * smoothstep(0, 0.22, down) * (1 - smoothstep(0.30, 1, down)) * streaks;
  }), shadedLight(ON_ICE.color));
}

// Planks and rails of nothing but light, which lay themselves from one shore to the other.
export class LightBridge {
  constructor() {
    this.root = new THREE.Group();
    this.planks = new THREE.InstancedMesh(plankShape(), shadedLight(GLOW), PLANKS);
    this.planks.frustumCulled = false;
    for (let i = 0; i < PLANKS; i++) this.planks.setColorAt(i, new THREE.Color().setScalar(fades(plankAt(i))));
    this.rails = [-1, 1].flatMap((side) => [0.02, HANDRAIL].map((above) => railOfLight(side, above))).concat(postsOfLight());
    this.halo = greatLight();
    this.streaks = lightOnIce();
    this.root.add(this.halo, this.streaks, this.planks, ...this.rails);
    this.root.traverse((part) => part.layers.set(1));
    this.root.visible = false;
  }

  // built: from 0, nothing at all, to 1. swell: how high the ice may heave.
  update(clock, built, swell) {
    this.root.visible = built > 0.01;
    if (!this.root.visible) return;
    this.streaks.position.y = swell;
    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const long = (BRIDGE.half * 2) / PLANKS;
    for (let i = 0; i < PLANKS; i++) {
      const along = plankAt(i);
      const laid = clamp(built * (PLANKS + GROWS_AHEAD) - i, 0, GROWS_AHEAD) / GROWS_AHEAD;
      turn.setFromAxisAngle(new THREE.Vector3(0, 0, 1), bridgeSlope(along));
      const breathes = 0.012 * Math.sin(clock * 2.1 + i * 0.7);
      matrix.compose(new THREE.Vector3(along * BRIDGE.half, bridgeHeight(along) + breathes - 0.5 * (1 - laid), 0), turn, new THREE.Vector3(long * 0.84 * laid, 1, BRIDGE.width * laid));
      this.planks.setMatrixAt(i, matrix);
    }
    this.planks.instanceMatrix.needsUpdate = true;
    const flicker = 0.88 + 0.12 * Math.sin(clock * 6.3) * Math.sin(clock * 3.9);
    this.planks.material.color.copy(GLOW).multiplyScalar(flicker * built);
    this.halo.material.color.copy(GREAT_LIGHT.color).multiplyScalar(flicker * built * built);
    this.streaks.material.color.copy(ON_ICE.color).multiplyScalar(flicker * built * built);
    for (const rail of this.rails) {
      rail.material.color.copy(RAIL).multiplyScalar(flicker * Math.max(0, built * 2 - 1));
    }
  }
}
