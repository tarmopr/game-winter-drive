import { Figure, v3 } from './sculpt.js';
import { lerp } from './util.js';
import * as THREE from 'three';

// Half a pair of old wooden skis, cut to the length of a wheel. All of it from the middle of the foot, with the tip in front.
export const SKI = { half: 0.056, front: 0.66, rear: -0.62, thick: 0.014 };
const TIP = { bends: 0.40, rises: 0.17, rounded: 0.13 };
const TAIL = { rounded: 0.08, rises: 0.012 };
const WOOD = [0.44, 0.27, 0.12];
const GROOVE = [0.16, 0.09, 0.045];
const LEATHER = [0.075, 0.042, 0.024];

export const skiHeight = (z) => (z > TIP.bends ? TIP.rises * ((z - TIP.bends) / (SKI.front - TIP.bends)) ** 2 : 0) + (z < SKI.rear + TAIL.rounded ? TAIL.rises * ((SKI.rear + TAIL.rounded - z) / TAIL.rounded) ** 2 : 0);

export const skiHalf = (z) => {
  const intoTip = (z - SKI.front + TIP.rounded) / TIP.rounded;
  if (intoTip > 0) return SKI.half * Math.sqrt(Math.max(0.0004, 1 - intoTip ** 2));
  return z < SKI.rear + 0.02 ? SKI.half * 0.85 : SKI.half;
};

// On its own, with the straps that hold a wheel.
export function loneSki() {
  const board = new THREE.BoxGeometry(2, SKI.thick, 1, 6, 1, 48);
  const { position } = board.attributes;
  for (let i = 0; i < position.count; i++) {
    const z = lerp(SKI.rear, SKI.front, position.getZ(i) + 0.5);
    position.setXYZ(i, position.getX(i) * skiHalf(z), position.getY(i) + skiHeight(z), z);
  }
  board.computeVertexNormals();
  const figure = new Figure().add(board, (p) => (Math.abs(p.x) < 0.010 && p.y - skiHeight(p.z) < 0 ? GROOVE : WOOD));
  for (const z of [-0.115, 0.115]) figure.add(new THREE.TorusGeometry(0.058, 0.0075, 6, 20, Math.PI).scale(1, 0.75, 1), LEATHER, new THREE.Matrix4().setPosition(v3(0, SKI.thick / 2, z)));
  return figure;
}
