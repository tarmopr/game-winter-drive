import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { valueNoise, smoothstep } from './util.js';
import { Figure, v3, ellipsoid, mix3 } from './sculpt.js';

const WOOD = [0.34, 0.24, 0.14];
const ZINC = [0.33, 0.36, 0.38];
const RUST = [0.22, 0.09, 0.035];
const TWIG = [0.13, 0.075, 0.04];
const DRY_LEAVES = [0.20, 0.19, 0.06];
const TWINE = [0.55, 0.46, 0.30];
const JAM = [0.42, 0.008, 0.03];
const EMBER = new THREE.Color(16, 5.2, 0.9);
const REFLECTED = new THREE.Color(13, 14, 15);
const SIZE = 1.35;
const NECK = 1.34;
const SHOULDER = 1.10;

const placed = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
const weathered = (colour) => (p) => colour.map((c) => c * (0.78 + 0.4 * valueNoise(p.x * 34 + 30, p.y * 9 + p.z * 34 + 30)));

function rake() {
  const figure = new Figure()
    .add(new THREE.CylinderGeometry(0.017, 0.021, 1.36, 9, 6), weathered(WOOD), placed(0, 0.80, 0))
    .add(new THREE.BoxGeometry(0.66, 0.044, 0.050, 12, 1, 1), weathered(WOOD), placed(0, 0.13, 0));
  for (let i = 0; i < 9; i++) figure.add(new THREE.CylinderGeometry(0.010, 0.006, 0.125, 6), WOOD, placed(-0.30 + i * 0.075, 0.062, 0, 0, 0, Math.sin(i * 4) * 0.05));
  for (const s of [-1, 1]) figure.add(new THREE.CylinderGeometry(0.009, 0.009, 0.30, 6), weathered(WOOD), placed(s * 0.095, 0.245, 0, 0, 0, s * 0.70));
  return figure;
}

function bucket() {
  const profile = [[0, 0.300], [0.128, 0.300], [0.134, 0.292], [0.176, 0.018], [0.190, 0.008], [0.186, 0], [0.168, 0.008], [0.124, 0.284], [0, 0.288]].map(([r, y]) => new THREE.Vector2(r, y));
  const metal = (p) => mix3(ZINC, RUST, Math.max(0, valueNoise(p.x * 16 + 20, p.y * 13 + p.z * 16 + 20) * 1.4 - 0.25) + (p.y < 0.03 ? 0.25 : 0));
  return new Figure()
    .add(new THREE.LatheGeometry(profile.reverse(), 36), metal)
    .add(new THREE.TorusGeometry(0.160, 0.004, 6, 30), metal, placed(0, 0.205, 0, Math.PI / 2))
    .add(new THREE.TorusGeometry(0.185, 0.006, 6, 30, Math.PI), ZINC, placed(0, 0.02, 0, 0.75, 0, Math.PI));
}

function whisk() {
  const figure = new Figure()
    .add(new THREE.CylinderGeometry(0.026, 0.020, 0.20, 9), weathered(TWIG), placed(0, 0.09, 0))
    .add(new THREE.TorusGeometry(0.026, 0.007, 6, 14), TWINE, placed(0, 0.150, 0, Math.PI / 2))
    .add(new THREE.TorusGeometry(0.026, 0.007, 6, 14), TWINE, placed(0, 0.166, 0, Math.PI / 2));
  for (let i = 0; i < 26; i++) {
    const turn = i * 2.4;
    const spread = 0.10 + 0.38 * Math.sqrt(i / 26);
    figure.add(new THREE.CylinderGeometry(0.0022, 0.005, 0.46, 4).translate(0, 0.23, 0), TWIG, placed(0, 0.17, 0, Math.cos(turn) * spread, 0, Math.sin(turn) * spread));
    for (let leaf = 0; leaf < 5; leaf++) {
      const along = 0.14 + leaf * 0.08;
      const shade = 0.7 + 0.6 * Math.abs(Math.sin(i * 3 + leaf * 5));
      const tip = v3(0, along, 0).applyEuler(new THREE.Euler(Math.cos(turn) * spread, 0, Math.sin(turn) * spread));
      figure.add(new THREE.CircleGeometry(0.036, 5).scale(0.62, 1, 1), DRY_LEAVES.map((c) => c * shade), placed(tip.x, 0.17 + tip.y, tip.z, i * 1.7, leaf * 2.1 + i, leaf));
    }
  }
  return figure;
}

const TOOLS = { rake, bucket, whisk };

function reflector() {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.045, 6), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide }));
  disc.layers.set(1);
  return disc;
}

function makeFlareTexture() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const ctx = canvas.getContext('2d');
  const soft = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  soft.addColorStop(0, 'rgba(255,255,255,1)');
  soft.addColorStop(0.18, 'rgba(255,255,255,0.35)');
  soft.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = soft;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function flare(texture) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color: 0x000000, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  sprite.layers.set(1);
  return sprite;
}

let flareTexture;

const toolMaterial = villageMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }, { wrap: 0.2, ambient: 1.25 });

// A tool forgotten in the snowbank, with a pedestrian reflector tied to it.
export class LostTool {
  constructor(scene, name) {
    this.name = name;
    this.root = new THREE.Group();
    this.tool = TOOLS[name]().build(toolMaterial);
    this.reflector = reflector();
    flareTexture ??= makeFlareTexture();
    this.flare = flare(flareTexture);
    const stands = { rake: { rotation: [Math.PI, 0, 0.16], y: 1.38, tag: [0, 0.62, -0.03] }, bucket: { rotation: [Math.PI, 0, 0.22], y: 0.30, tag: [0.03, 0.09, -0.185] }, whisk: { rotation: [0.12, 0, -0.18], y: 0.10, tag: [0, 0.17, 0.04] } }[name];
    this.tool.rotation.set(...stands.rotation);
    this.tool.position.y = stands.y;
    this.reflector.position.set(...stands.tag);
    this.flare.position.set(...stands.tag);
    this.tool.add(this.reflector, this.flare);
    this.root.add(this.tool);
    this.root.scale.setScalar(name === 'rake' ? 1.15 : 1.5);
    this.root.visible = false;
    scene.add(this.root);
  }

  glint(strength, distance, clock) {
    const swinging = 0.6 + 0.4 * Math.sin(clock * 3.8);
    this.reflector.rotation.y = 0.5 * Math.sin(clock * 1.9);
    this.reflector.material.color.copy(REFLECTED).multiplyScalar(strength * swinging * 0.5 + 0.01);
    this.flare.scale.setScalar(0.22 + distance * 0.022);
    this.flare.material.color.copy(REFLECTED).multiplyScalar(strength * swinging * smoothstep(5, 22, distance) * 0.35);
  }
}

function eyeHoles() {
  const material = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const group = new THREE.Group();
  const add = (geometry, x, y, tilt = 0) => {
    const around = x / 0.150;
    const radius = 0.186 - y * 0.155;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(Math.sin(around) * radius, y, Math.cos(around) * radius);
    mesh.rotation.set(-0.15, around, tilt, 'YXZ');
    mesh.layers.set(1);
    group.add(mesh);
  };
  for (const s of [-1, 1]) add(new THREE.CircleGeometry(0.031, 18), s * 0.058, 0.175);
  for (let i = -3; i <= 3; i++) add(new THREE.PlaneGeometry(0.017, 0.024), i * 0.020, 0.088 + 0.004 * i * i + (i % 2 ? 0.008 : -0.008), 0.5 * (i % 2 ? 1 : -1));
  return { group, material };
}

export class KrattModel {
  constructor(scene) {
    this.root = new THREE.Group();
    this.figure = new THREE.Group();
    this.figure.scale.setScalar(SIZE);
    this.rake = rake().build(toolMaterial);
    this.head = new THREE.Group();
    this.eyes = eyeHoles();
    this.head.add(bucket().build(toolMaterial), this.eyes.group);
    this.arms = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      pivot.add(whisk().build(toolMaterial));
      return { side, pivot };
    });
    this.loot = new Figure()
      .add(new THREE.BoxGeometry(0.17, 0.11, 0.17), [0.36, 0.23, 0.12], placed(0, 0, 0))
      .add(new THREE.BoxGeometry(0.175, 0.115, 0.03), [0.5, 0.03, 0.03], placed(0, 0, 0)).build(toolMaterial);
    this.loot.position.set(0, 0.42, 0.28);
    this.drop = new Figure().sculpt(v3(0, 0, 0), ellipsoid(0, 0, 0, 0.022, 0.034, 0.022), JAM, { across: 12, down: 10 }).build(toolMaterial);
    this.figure.add(this.rake, this.head, this.drop, this.loot, ...this.arms.map(({ pivot }) => pivot));
    this.root.add(this.figure);
    this.root.visible = false;
    scene.add(this.root);
    this.pose({});
  }

  // Parts still on their way (0) float in the air above their place (1).
  pose({ rake: rakeIn = 1, arms = 1, bucket: bucketIn = 1, dripping = null, glow = 1, clock = 0, excited = 0, sitting = 0, carrying = false, lookingBack = 0 }) {
    const flying = (t) => (1 - t) ** 2;
    this.rake.position.y = flying(rakeIn) * 2.2;
    this.rake.rotation.set(0, flying(rakeIn) * 7, flying(rakeIn) * 2);
    this.rake.visible = rakeIn > 0;
    this.head.visible = bucketIn > 0;
    this.head.position.y = NECK + flying(bucketIn) * 1.9;
    this.head.rotation.set(0.10 * Math.sin(clock * 2.1) + sitting * -0.35, 0.35 * Math.sin(clock * 0.9) + lookingBack * Math.PI, 0.14 * Math.sin(clock * 1.7) + flying(bucketIn) * 4);
    for (const { side, pivot } of this.arms) {
      pivot.visible = arms > 0;
      pivot.position.set(side * (0.03 + flying(arms) * 1.3), SHOULDER + flying(arms) * 1.2, 0);
      const wave = excited * 0.75 * Math.sin(clock * 13 + side) + 0.12 * Math.sin(clock * 2.6 + side);
      const raised = carrying ? 1.9 : 1.75 - excited * 0.8 + sitting * 0.35;
      pivot.rotation.set(carrying ? 0.9 : 0.15, 0, -side * (raised + wave) + flying(arms) * 5);
    }
    this.drop.visible = dripping !== null;
    if (dripping !== null) this.drop.position.set(0, NECK + 0.32 + 0.75 * (1 - dripping ** 2), 0);
    this.loot.visible = carrying;
    this.eyes.material.color.copy(EMBER).multiplyScalar(glow * (0.82 + 0.18 * Math.sin(clock * 17) * Math.sin(clock * 5.3)));
  }
}
