import * as THREE from 'three';
import { v3 } from './sculpt.js';
import { valueNoise } from './util.js';

const THICK = 0.021;
const [SKIN, GROATS, THREAD] = [[0.150, 0.042, 0.027], [0.29, 0.125, 0.080], [0.62, 0.56, 0.44]];

// Barley shows through the skin.
const speckled = (p) => {
  const shows = valueNoise(p.x * 150 + 40, p.y * 150 + p.z * 130 + 40) > 0.66 ? 0.8 : 0;
  return SKIN.map((c, i) => (c + (GROATS[i] - c) * shows) * (0.75 + 0.5 * valueNoise(p.x * 30 + 9, p.z * 30 + p.y * 30 + 9)));
};

// A skin full of barley along a line, thinner towards both of its tied ends.
function stuffed(figure, line) {
  const [along, around] = [54, 12];
  const tube = new THREE.TubeGeometry(line, along, THICK, around, false);
  const { position } = tube.attributes;
  const [middle, p] = [v3(0, 0, 0), v3(0, 0, 0)];
  for (let i = 0; i <= along; i++) {
    line.getPointAt(i / along, middle);
    const fromEnd = Math.min(i, along - i) / along;
    const width = Math.min(1, 0.22 + Math.sqrt(fromEnd * 7)) * (1 + 0.07 * Math.sin(i * 0.8));
    for (let k = 0; k <= around; k++) {
      const at = i * (around + 1) + k;
      p.fromBufferAttribute(position, at).sub(middle).multiplyScalar(width).add(middle);
      position.setXYZ(at, p.x, p.y, p.z);
    }
  }
  tube.computeVertexNormals();
  figure.add(tube, speckled);
  for (const [end, beyond] of [[0, -1], [1, 1]]) {
    const at = line.getPointAt(end);
    const away = line.getTangentAt(end).multiplyScalar(beyond);
    const turned = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), away));
    figure.add(new THREE.TorusGeometry(0.0062, 0.0026, 6, 12).rotateX(Math.PI / 2), THREAD, turned.clone().setPosition(at));
    figure.add(new THREE.ConeGeometry(0.009, 0.020, 8).rotateX(Math.PI), SKIN, turned.clone().setPosition(at.clone().addScaledVector(away, 0.010)));
  }
  return figure;
}

// As straight as a ruler, which is what is wrong with them.
export const straightSausage = (figure, from, to) => stuffed(figure, new THREE.LineCurve3(from, to));

// As they ought to be. turn: where its two ends meet.
export function ringOfSausage(figure, { x, y, z }, turn = 0, { radius = 0.088, lean = 0 } = {}) {
  const points = Array.from({ length: 15 }, (_, i) => {
    const angle = turn + 0.20 + (i / 14) * (Math.PI * 2 - 0.40);
    return v3(x + Math.cos(angle) * radius, y + lean * Math.sin(angle) * radius + 0.006 * Math.sin(angle * 2), z + Math.sin(angle) * radius);
  });
  return stuffed(figure, new THREE.CatmullRomCurve3(points));
}
