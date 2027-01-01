import * as THREE from 'three';
import { AT_EASE } from './villager.js';

export const HEAD_AT_WHEEL = 1.09;
const DRIVER = { size: 0.84, z: -0.03 };
const HEAD_ABOVE_FEET = 1.635;
const HANDS_AT = [0.55, 2.59];

export const SITS = { ...AT_EASE, sit: 1, lean: 0.02, knees: 0.75 };

function seat(driver, root, x, feet, z) {
  root.add(driver.root);
  driver.root.scale.setScalar(DRIVER.size);
  driver.placeAt(x, feet, z, 0);
  driver.wanted = SITS;
  driver.update(9);
}

// Puts somebody behind the wheel of a car, as seen from outside. Returns how the arms reach the wheel.
export function sitAtWheel(driver, root, seats, { x, y, z, tilt, radius }) {
  seat(driver, root, seats.driver, HEAD_AT_WHEEL - HEAD_ABOVE_FEET * DRIVER.size + seats.lift, DRIVER.z + seats.ahead);
  return HANDS_AT.map((angle, i) => {
    const up = Math.sin(angle) * radius;
    return driver.reachFor(i, root.localToWorld(new THREE.Vector3(x + Math.cos(angle) * radius, y + seats.lift + up * Math.cos(tilt), z + seats.ahead + up * Math.sin(tilt))), 0.2);
  });
}

// Whoever only minds a motorcycle takes its basket.
export function sitInBasket(driver, root, { x, head, z }) {
  seat(driver, root, x, head - HEAD_ABOVE_FEET * DRIVER.size, z);
  return SITS.arms;
}
