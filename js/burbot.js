import * as THREE from 'three';
import { keepBoth } from './keptOnce.js';
import { villageMaterial } from './lighting.js';
import { Figure, v3, ellipsoid, taperedCapsule, mix3, step01 } from './sculpt.js';
import { atOnce } from './tailor.js';
import { smoothLine, valueNoise } from './util.js';

const OLIVE = [0.150, 0.115, 0.045];
const MARBLE = [0.030, 0.024, 0.014];
const BELLY = [0.50, 0.44, 0.30];
const MOUTH = [0.20, 0.07, 0.06];
const EYE_GOLD = [0.42, 0.30, 0.08];
const BLACK = [0.006, 0.006, 0.006];

const marbled = (p) => {
  const cloud = valueNoise(p.x * 34 + 40, p.y * 26 + p.z * 30 + 40) * 0.6 + valueNoise(p.x * 80 + 40, p.y * 70 + p.z * 60 + 40) * 0.4;
  return mix3(mix3(OLIVE, MARBLE, step01(-0.05, 0.16, cloud) * 0.9), BELLY, step01(0.002, 0.022, p.z) * step01(-0.44, -0.24, p.y));
};
const finned = (p) => mix3(marbled(p), MARBLE, 0.35 + 0.25 * Math.sin(p.y * 420));

// Hangs by its mouth, which is at the origin, with its belly towards +z. Flat and broad in the head, thickest behind it, and then nothing but tail.
const LENGTH = 0.60;
const HALF_WIDTHS = [[0, 0.013], [0.04, 0.027], [0.10, 0.041], [0.20, 0.041], [0.33, 0.034], [0.50, 0.026], [0.72, 0.016], [0.90, 0.009], [1, 0.004]];
const HALF_DEPTHS = [[0, 0.008], [0.04, 0.015], [0.10, 0.023], [0.20, 0.034], [0.33, 0.040], [0.50, 0.031], [0.72, 0.020], [0.90, 0.012], [1, 0.007]];

function trunk() {
  const skin = new THREE.PlaneGeometry(1, 1, 44, 100);
  const { position } = skin.attributes;
  for (let i = 0; i < position.count; i++) {
    const [turn, down] = [(position.getX(i) + 0.5) * Math.PI * 2, 0.5 - position.getY(i)];
    position.setXYZ(i, Math.sin(turn) * smoothLine(HALF_WIDTHS, down), -down * LENGTH, Math.cos(turn) * smoothLine(HALF_DEPTHS, down));
  }
  skin.computeVertexNormals();
  return skin;
}

// A fan with a scalloped edge that lies back along the body.
function pectoral(side) {
  const fan = new THREE.PlaneGeometry(1, 1, 12, 8);
  const { position } = fan.attributes;
  const [across, down] = [new Float32Array(position.count), new Float32Array(position.count)];
  for (let i = 0; i < position.count; i++) [across[i], down[i]] = [position.getX(i), 0.5 - position.getY(i)];
  for (let i = 0; i < position.count; i++) {
    const spread = 0.42 + across[i] * 0.95;
    const reach = down[i] * (0.066 - 0.024 * across[i] ** 2 + 0.003 * Math.cos(across[i] * 38));
    position.setXYZ(i, side * (0.036 + Math.sin(spread) * reach), -0.118 - Math.cos(spread) * reach, 0.004 - 0.010 * Math.sin(down[i] * 2.4));
  }
  const both = new THREE.BufferGeometry().setAttribute('position', position);
  both.setIndex([...fan.index.array, ...[...fan.index.array].reverse()]);
  both.computeVertexNormals();
  return both;
}

const fin = (figure, x, y, z, rx, ry, rz, [across, down] = [20, 20]) => figure.sculpt(v3(x, y, z), ellipsoid(x, y, z, rx, ry, rz), finned, { across, down });

function wholeFish() {
  const figure = new Figure()
    .add(trunk(), marbled)
    .sculpt(v3(0, -0.001, 0.001), ellipsoid(0, -0.001, 0.001, 0.0125, 0.007, 0.0075), MOUTH, { across: 20, down: 12 })
    .sculpt(v3(0, -0.026, 0.026), taperedCapsule(v3(0, -0.012, 0.010), v3(0.004, -0.050, 0.046), 0.0042, 0.0016), BELLY, { across: 8, down: 14 });
  fin(figure, 0, -0.205, -0.046, 0.0030, 0.028, 0.017);
  fin(figure, 0, -0.400, -0.028, 0.0030, 0.155, 0.024, [24, 70]);
  fin(figure, 0, -0.420, 0.026, 0.0030, 0.135, 0.022, [24, 70]);
  fin(figure, 0, -0.600, 0, 0.0032, 0.036, 0.022);
  for (const s of [-1, 1]) {
    figure.sculpt(v3(s * 0.0215, -0.032, -0.0085), ellipsoid(s * 0.0215, -0.032, -0.0085, 0.0062, 0.0066, 0.0058), EYE_GOLD, { across: 14, down: 10 });
    figure.sculpt(v3(s * 0.0250, -0.032, -0.0095), ellipsoid(s * 0.0250, -0.032, -0.0095, 0.0036, 0.0040, 0.0036), BLACK, { across: 10, down: 8 });
    figure.add(pectoral(s), (p) => mix3(finned(p), OLIVE, 0.4));
    figure.sculpt(v3(s * 0.018, -0.118, 0.036), taperedCapsule(v3(s * 0.015, -0.100, 0.026), v3(s * 0.022, -0.148, 0.044), 0.0055, 0.0015), BELLY, { across: 10, down: 12 });
  }
  return figure;
}

export class Burbot {
  constructor() {
    this.root = atOnce(() => wholeFish().build(villageMaterial({ vertexColors: true, roughness: 0.22 }, { wrap: 0.25, ambient: 1.4, isVan: true })));
    keepBoth(this.root.geometry);
    const { position } = this.root.geometry.attributes;
    position.setUsage(THREE.DynamicDrawUsage);
    this.straight = position.array.slice();
  }

  // It has never been to the surface before and does not think much of it. A wave runs down it, and grows on the way.
  wriggle(clock, strength) {
    const { position } = this.root.geometry.attributes;
    const { straight } = this;
    for (let i = 0; i < straight.length; i += 3) {
      const down = -straight[i + 1];
      const loose = down * down;
      const wave = 0.42 * Math.sin(clock * 1.9) * 0.4 + strength * 0.62 * Math.sin(clock * 9 - down * 6.5);
      position.array[i] = straight[i] + loose * wave;
      position.array[i + 1] = straight[i + 1] + 0.45 * loose * down * wave * wave;
    }
    position.needsUpdate = true;
    this.root.rotation.z = 0.12 * strength * Math.sin(clock * 9 + 0.6);
  }
}
