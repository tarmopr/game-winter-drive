import * as THREE from 'three';
import { shared } from './lighting.js';

const STAYS_UNTIL_NEARER_BY = 0.7;
const COMES_UP_IN = 0.5;

const nearestOf = (asks, holder) => {
  const kept = asks.find(({ by }) => by === holder);
  const nearest = asks.reduce((best, ask) => (ask.distance < best.distance ? ask : best), asks[0]);
  return kept && nearest.distance > kept.distance * STAYS_UNTIL_NEARER_BY ? kept : nearest;
};

// The village can afford one lamp and one shadow for everything that moves about besides the player's car. Whoever wants them asks in every frame, and the nearest gets them.
export class Limelight {
  constructor() {
    this.lamps = [];
    this.shadows = [];
    this.level = 0;
  }

  // color: as bright as the lamp is by itself.
  askForLamp(by, { position, color, distance }) {
    if (color.r > 0) this.lamps.push({ by, position, color, distance });
  }

  // A box that lets no light through: its middle and half its size, as seen from root.
  askForShadow(by, { root, centre, half, distance }) {
    this.shadows.push({ by, root, centre, half, distance });
  }

  settle(dt) {
    this.shineFrom(nearestOf(this.lamps, this.lampOf), dt);
    this.throwShadowOf(nearestOf(this.shadows, this.shadowOf));
    this.lamps.length = this.shadows.length = 0;
  }

  shineFrom(lamp, dt) {
    if (lamp?.by !== this.lampOf) this.level = 0;
    this.lampOf = lamp?.by;
    if (!lamp) {
      shared.uVanLampColor.value.setScalar(0);
      return;
    }
    this.level = Math.min(1, this.level + dt / COMES_UP_IN);
    shared.uVanLampPosition.value.copy(lamp.position);
    shared.uVanLampColor.value.copy(lamp.color).multiplyScalar(this.level);
  }

  throwShadowOf(box) {
    this.shadowOf = box?.by;
    if (!box) {
      shared.uVanHalf.value.setScalar(0);
      return;
    }
    shared.uVanHalf.value.copy(box.half);
    box.root.updateWorldMatrix(true, false);
    shared.uVanInverse.value.copy(box.root.matrixWorld).multiply(new THREE.Matrix4().setPosition(box.centre)).invert();
  }
}
