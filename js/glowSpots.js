import * as THREE from 'three';
import { glowing } from './coachwork.js';
import { damp } from './util.js';
import { FLAME, flickerOf } from './stormLantern.js';

const SEEN_WITHIN = 130;
const BLINK = 0.24;
const COMES_UP = 9;

// Light behind a hole in a door: one for each of many places, all in one go. places: { matrix, x, z }.
export class GlowSpots {
  constructor(scene, geometry, places, strength) {
    Object.assign(this, { strength, clock: 0, color: new THREE.Color() });
    // Added to what is behind it, so that one that is out cannot be seen at all.
    this.mesh = new THREE.InstancedMesh(geometry, Object.assign(glowing(0xffffff), { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), places.length);
    this.mesh.layers.set(1);
    this.mesh.visible = false;
    this.spots = places.map(({ matrix, x, z }, i) => {
      this.mesh.setMatrixAt(i, matrix);
      this.mesh.setColorAt(i, this.color.setScalar(0));
      return { x, z, level: 0, wanted: 0, blinksUntil: 0 };
    });
    scene.add(this.mesh);
  }

  set(i, wanted) {
    this.spots[i].wanted = wanted;
  }

  blink(i, times = 2) {
    this.spots[i].blinksUntil = this.clock + BLINK * 2 * times;
  }

  // At once, without dying down.
  snuff(i) {
    this.spots[i].level = 0;
  }

  isSeenFrom({ x, z }) {
    for (const spot of this.spots) if (Math.hypot(spot.x - x, spot.z - z) < SEEN_WITHIN) return true;
    return false;
  }

  update(dt, car) {
    this.clock += dt;
    this.mesh.visible = this.isSeenFrom(car);
    if (!this.mesh.visible) return;
    for (let i = 0; i < this.spots.length; i++) {
      const spot = this.spots[i];
      const left = spot.blinksUntil - this.clock;
      const isDark = left > 0 && Math.floor(left / BLINK) % 2 === 1;
      spot.level = damp(spot.level, isDark ? 0 : spot.wanted, COMES_UP * (left > 0 ? 3 : 1), dt);
      this.mesh.setColorAt(i, this.color.copy(FLAME.color).multiplyScalar(this.strength * spot.level * flickerOf(this.clock + i * 1.7)));
    }
    this.mesh.instanceColor.needsUpdate = true;
  }
}
