import * as THREE from 'three';
import { v3 } from './partMesh.js';

// In a hand's own frame what it holds runs along x, away from the thumb. A left hand is a right hand in a mirror.
const handOf = (side) => new THREE.Matrix4().makeScale(-side, 1, 1);

// The angle goes against the clock from the top, as the driver sees it.
export const roundTheRim = (angle, radius, side) => new THREE.Matrix4().makeRotationZ(angle).multiply(handOf(side).setPosition(0, radius, 0));

// The same angle on the same circle, seen from the middle of the seats.
export function placeOnRim({ x, y, z, tilt, radius }, angle, target = v3()) {
  const up = Math.cos(angle) * radius;
  return target.set(x + Math.sin(angle) * radius, y + up * Math.cos(tilt), z + up * Math.sin(tilt));
}

const COMFORTABLE = { apart: 66, rises: 17, sinks: 46 };
const HANDS_FOLLOW = 0.95;

// The hands go round with the rim as far as is comfortable, and then let it slide through. No arm crosses the dials.
export class RimGrips {
  constructor({ radius }, hands) {
    Object.assign(this, { radius }, COMFORTABLE, hands);
  }

  at(turned, side) {
    const reach = THREE.MathUtils.degToRad(turned * side < 0 ? this.rises : this.sinks);
    const angle = side * THREE.MathUtils.degToRad(this.apart) + reach * Math.tanh((turned * HANDS_FOLLOW) / reach);
    return roundTheRim(angle, this.radius, side);
  }
}

// Two grips on one bar. No hand lets go of either, wherever they turn.
export class BarGrips {
  constructor({ apart, radius, sweep }) {
    this.right = new THREE.Matrix4().makeRotationZ(-sweep).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).setPosition(Math.sin(apart) * radius, Math.cos(apart) * radius, 0);
  }

  at(turned, side) {
    return new THREE.Matrix4().makeRotationZ(turned).multiply(handOf(side)).multiply(this.right);
  }
}
