import * as THREE from 'three';
import { OPEN_WATER } from './bog.js';
import { villageMaterial } from './lighting.js';
import { smoothstep } from './util.js';

const BUBBLES = [
  { at: [-0.45, 0.25], size: 0.13, from: 0.5, bursts: 1.0 },
  { at: [0.38, -0.22], size: 0.17, from: 0.85, bursts: 1.4 },
  { at: [-0.12, -0.42], size: 0.11, from: 1.2, bursts: 1.7 },
  { at: [0, 0.02], size: 0.52, from: 1.45, bursts: 2.7 },
];
// Brown water stretched thin: the edge catches the sky, and one spot the moon.
const filmShines = /* glsl */ `
{
  vec3 eye = normalize(vViewPosition);
  float edge = pow(1.0 - abs(dot(normal, eye)), 3.0);
  float spot = pow(max(dot(normal, normalize(eye + vec3(-0.7, 1.0, 0.2))), 0.0), 90.0);
  totalEmissiveRadiance += vec3(0.10, 0.13, 0.17) * edge + vec3(0.55, 0.62, 0.72) * spot;
  diffuseColor.a = clamp(diffuseColor.a + edge * 0.35 + spot, 0.0, 1.0);
}
`;
export const BIG_ONE_BURSTS = BUBBLES.at(-1).bursts;
const CALM_AGAIN_AFTER = 5;
const STEAM = { every: 0.24, seen: 60 };

// The one place on the bog that never freezes. It takes its time before it answers.
export class OpenWater {
  constructor(scene, { bog, puffs, sound, environment }) {
    Object.assign(this, { bog, puffs, sound });
    const dome = new THREE.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const skin = villageMaterial({ color: 0x17110b, roughness: 0.05, envMap: environment, envMapIntensity: 1.6, transparent: true, opacity: 0.62, depthWrite: false }, { wrap: 0.2, fragmentSurface: filmShines });
    this.bubbles = BUBBLES.map(({ at: [x, z] }) => {
      const bubble = new THREE.Mesh(dome, skin);
      bubble.position.set(OPEN_WATER.x + x, OPEN_WATER.y, OPEN_WATER.z + z);
      bubble.visible = false;
      scene.add(bubble);
      return bubble;
    });
    this.steamIn = 0;
    this.settle();
  }

  settle() {
    this.since = Infinity;
    this.bog.stir(0);
    for (const bubble of this.bubbles) bubble.visible = false;
  }

  get isStirred() {
    return this.since < CALM_AGAIN_AFTER;
  }

  stir() {
    this.since = 0;
  }

  update(dt, distance) {
    this.steam(dt, distance);
    if (!this.isStirred) return;
    const before = this.since;
    this.since += dt;
    this.bog.stir(smoothstep(0.1, 1.6, this.since) * (1 - smoothstep(BIG_ONE_BURSTS + 0.4, CALM_AGAIN_AFTER, this.since)));
    BUBBLES.forEach(({ size, from, bursts }, i) => {
      const bubble = this.bubbles[i];
      bubble.visible = this.since > from && this.since < bursts;
      const grown = Math.sqrt(smoothstep(from, bursts, this.since));
      const wobble = 0.05 * Math.sin(this.since * 19 + i);
      bubble.scale.set(size * grown * (1 + wobble), size * grown * (0.56 - wobble), size * grown * (1 + wobble));
      if (before <= bursts && this.since > bursts) this.burst(bubble.position, size);
    });
  }

  burst({ x, y, z }, size) {
    this.sound.bubbleBursts(size);
    const drops = Math.round(6 + size * 34);
    for (let i = 0; i < drops; i++) {
      const [turn, out] = [Math.random() * Math.PI * 2, 0.4 + Math.random() * 2.2 * size];
      this.puffs.emit({ x, y: y + size * 0.4, z }, { x: Math.cos(turn) * out, y: 0.7 + Math.random() * 3 * size, z: Math.sin(turn) * out }, { size: 0.03 + 0.10 * size, growth: 0.35, life: 0.6 + Math.random() * 0.5, alpha: 0.30, gravity: 4 });
    }
  }

  steam(dt, distance) {
    this.steamIn -= dt;
    if (this.steamIn > 0 || distance > STEAM.seen) return;
    this.steamIn = STEAM.every;
    const [turn, out] = [Math.random() * Math.PI * 2, Math.random() * OPEN_WATER.radius];
    this.puffs.emit({ x: OPEN_WATER.x + Math.cos(turn) * out, y: OPEN_WATER.y + 0.05, z: OPEN_WATER.z + Math.sin(turn) * out }, { x: 0.10, y: 0.20, z: 0.04 }, { size: 0.30, growth: 0.34, life: 3.8, alpha: 0.15, gravity: -0.03 });
  }
}
