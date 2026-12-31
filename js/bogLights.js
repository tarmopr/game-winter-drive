import * as THREE from 'three';
import { POOLS, onPool } from './bogLand.js';
import { makeFlare } from './flare.js';
import { groundHeight } from './layout.js';
import { clamp, damp } from './util.js';

const COLOR = new THREE.Color(0.16, 0.95, 0.80);
const HOVERS = 0.48;
const HOMES = [[1, 0.2], [2, -0.4], [4, 0.3], [5, 0.1], [6, -0.5], [7, 0.4], [3, 0.6]];
const SIZE = 0.62;
const BRIGHT = 6;
// The headlights put out whatever they fall on, and everything that is close.
const SHY = { nearer: 24, beam: 0.30, reach: 50, comesBack: 0.7, goesOut: 7 };
const FAR_LEVEL = 0.8;
// Farther away than this they grow with the distance, or nobody would see them across the bog.
const TRUE_SIZE_WITHIN = 15;
const FLIES = 1.3;

// Small blue-green flames over the pools. Each has a pool of its own, and leaves it when it is wanted elsewhere.
export class BogLights {
  constructor(scene) {
    this.lights = HOMES.map(([pool, along], i) => {
      const { x, z } = onPool(POOLS[pool], along, 0.1);
      const home = new THREE.Vector3(x, groundHeight(x, z) + HOVERS, z);
      const flare = makeFlare();
      flare.position.copy(home);
      flare.visible = false;
      scene.add(flare);
      return { flare, home, wanted: null, level: 0, phase: i * 2.3 };
    });
    this.clock = 0;
  }

  get leader() {
    return this.lights[0];
  }

  get count() {
    return this.lights.length;
  }

  // places: where each of them is wanted, or nothing for those that may stay at home.
  call(places) {
    this.lights.forEach((light, i) => { light.wanted = places[i] ?? null; });
  }

  isShown(flare, car, headlights) {
    if (!headlights) return 1;
    const [x, z] = [flare.position.x - car.x, flare.position.z - car.z];
    const distance = Math.hypot(x, z);
    const ahead = (x * Math.sin(car.yaw) + z * Math.cos(car.yaw)) / distance;
    return distance < SHY.nearer || (distance < SHY.reach && ahead > Math.cos(SHY.beam)) ? 0 : FAR_LEVEL;
  }

  update(dt, car, headlights) {
    this.clock += dt;
    for (const light of this.lights) {
      const { flare, home, wanted, phase } = light;
      const t = this.clock + phase;
      const goal = (wanted ?? home).clone().add(new THREE.Vector3(0.22 * Math.sin(t * 0.9), 0.10 * Math.sin(t * 1.7), 0.22 * Math.cos(t * 0.7)));
      flare.position.lerp(goal, 1 - Math.exp(-FLIES * dt));
      const shown = this.isShown(flare, car, headlights);
      light.level = damp(light.level, shown, shown < light.level ? SHY.goesOut : SHY.comesBack, dt);
      const flicker = 0.80 + 0.20 * Math.sin(t * 9.1) * Math.sin(t * 5.3);
      const level = clamp(light.level, 0, 1) * flicker;
      flare.visible = level > 0.02;
      const size = SIZE * Math.max(1, Math.hypot(flare.position.x - car.x, flare.position.z - car.z) / TRUE_SIZE_WITHIN);
      flare.scale.set(size * (0.75 + 0.25 * flicker), size * (1.15 + 0.35 * flicker), 1);
      flare.material.color.copy(COLOR).multiplyScalar(BRIGHT * level);
    }
  }

  hide() {
    for (const { flare } of this.lights) flare.visible = false;
  }
}
