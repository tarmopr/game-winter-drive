import * as THREE from 'three';
import { FLAME, flickerOf } from './stormLantern.js';

const [SHINES_WITHIN, SHADOW_WITHIN] = [70, 60];
const GLOW = 0.26;
const SHINES_FROM = 0.42;
const SHINES = 1.35;
const OUT_OF_SIGHT = new THREE.Vector3(0, -99, 0);

// What a storm lantern gives to whoever sits beside it. casts: whoever throws a shadow in its light, as a box seen from root.
export class LanternLight {
  constructor(village, root, { at, size, casts }) {
    Object.assign(this, { village, root, at, size, casts });
    this.flame = new THREE.Vector3(0, FLAME.up * size, 0).add(at);
    this.glow = { position: OUT_OF_SIGHT.clone(), color: new THREE.Color(0, 0, 0) };
    village.post.lamps.push(this.glow);
  }

  goOut() {
    this.glow.color.setScalar(0);
  }

  burn(clock, distance) {
    const { root, casts, village: { limelight } } = this;
    const color = FLAME.light.clone().multiplyScalar(SHINES * flickerOf(clock));
    this.glow.color.copy(color).multiplyScalar(GLOW);
    this.glow.position.copy(root.localToWorld(this.flame.clone()));
    const position = this.glow.position.clone().setY(this.glow.position.y + SHINES_FROM);
    if (distance < SHINES_WITHIN) limelight.askForLamp(this, { position, color, distance });
    if (casts && distance < SHADOW_WITHIN) limelight.askForShadow(this, { ...casts, root, distance });
  }
}
