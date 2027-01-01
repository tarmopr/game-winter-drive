import * as THREE from 'three';
import { Figure, mix3, v3 } from './sculpt.js';
import { valueNoise } from './util.js';

const TIN = [0.40, 0.42, 0.44];
const WORN = [0.24, 0.25, 0.26];
const BODY = [[0, 0], [0.170, 0], [0.182, 0.012], [0.182, 0.095], [0.190, 0.102], [0.190, 0.118], [0.182, 0.125], [0.182, 0.355], [0.190, 0.362], [0.190, 0.378], [0.182, 0.386], [0.180, 0.420], [0.160, 0.462], [0.124, 0.500], [0.112, 0.520], [0.112, 0.550], [0.120, 0.556]];
const LID = [[0.120, 0.552], [0.137, 0.552], [0.138, 0.580], [0.126, 0.588], [0.060, 0.592], [0, 0.592]];
const EAR = [[0.168, 0.425], [0.206, 0.452], [0.214, 0.500], [0.196, 0.540], [0.126, 0.535]];

export const CAN = { height: 0.60, radius: 0.19 };

const turned = (profile) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 34);
const dented = (p) => mix3(TIN, WORN, Math.max(0, valueNoise(p.x * 17 + 30, p.y * 13 + p.z * 17 + 30) * 1.5 - 0.55));

// Forty litres, with its origin under the middle of its foot.
export const milkCan = () => openMilkCan().add(turned(LID), dented);

export function openMilkCan() {
  const figure = new Figure().add(turned(BODY), dented).add(new THREE.CircleGeometry(0.112, 24).rotateX(-Math.PI / 2).translate(0, 0.535, 0), [0.03, 0.032, 0.035]);
  for (const side of [1, -1]) figure.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(EAR.map(([x, y]) => v3(side * x, y, 0))), 12, 0.0095, 7), WORN);
  return figure;
}
