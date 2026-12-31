import * as THREE from 'three';
import { clamp } from './util.js';

export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Points at an even pace along a line with corners.
export function paced(corners, count) {
  const lengths = corners.slice(1).map((corner, i) => corner.distanceTo(corners[i]));
  const whole = lengths.reduce((sum, length) => sum + length, 0);
  return Array.from({ length: count }, (_, k) => {
    let left = (k / (count - 1)) * whole;
    const i = Math.min(lengths.length - 1, lengths.findIndex((length, at) => left <= length + 1e-6 || at === lengths.length - 1 || ((left -= length), false)));
    return corners[i].clone().lerp(corners[i + 1], Math.min(1, left / lengths[i]));
  });
}

// Collects the pieces of one material, so that they are drawn in one go.
export class PartMesh {
  constructor() {
    this.position = [];
    this.normal = [];
    this.uv = [];
    this.index = [];
  }

  patch(nu, nv, point, { mirror = true, sides = mirror ? [1, -1] : [1], offset = 0, flip = false, minUp = -1 } = {}) {
    for (const s of sides) {
      const base = this.position.length / 3;
      const e = 1e-3;
      for (let j = 0; j <= nv; j++) {
        for (let i = 0; i <= nu; i++) {
          const a = i / nu;
          const b = j / nv;
          const p = point(a, b);
          const du = point(Math.min(1, a + e), b).sub(point(Math.max(0, a - e), b));
          const dv = point(a, Math.min(1, b + e)).sub(point(a, Math.max(0, b - e)));
          const n = du.cross(dv);
          if (n.lengthSq() < 1e-16) n.set(0, 1, 0);
          n.normalize();
          if (flip) n.negate();
          if (minUp > -1 && n.y < minUp) n.setY(minUp).normalize();
          p.addScaledVector(n, offset);
          this.position.push(p.x * s, p.y, p.z);
          this.normal.push(n.x * s, n.y, n.z);
          this.uv.push(a, b);
        }
      }
      for (let j = 0; j < nv; j++) {
        for (let i = 0; i < nu; i++) {
          const q = base + j * (nu + 1) + i;
          const r = q + nu + 1;
          if ((s > 0) !== flip) this.index.push(q, q + 1, r, q + 1, r + 1, r);
          else this.index.push(q, r, q + 1, q + 1, r, r + 1);
        }
      }
    }
    return this;
  }

  add(geometry, matrix) {
    const g = geometry.clone().applyMatrix4(matrix ?? new THREE.Matrix4());
    const base = this.position.length / 3;
    for (const name of ['position', 'normal', 'uv']) for (const value of g.attributes[name].array) this[name].push(value);
    const index = g.index ? g.index.array : Array.from({ length: g.attributes.position.count }, (_, i) => i);
    for (const i of index) this.index.push(base + i);
    return this;
  }

  box(x, y, z, w, h, d, radius = 0.01, tilt = [0, 0, 0]) {
    return this.add(roundedBox(w, h, d, radius), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...tilt)).setPosition(x, y, z));
  }

  ring(count, outer, inner, options) {
    return this.patch(count * 4, 1, (a, b) => {
      const t = (a % 1) * 4;
      const side = Math.floor(t);
      const f = t - side;
      const [x, y] = [[f, 0], [1, f], [1 - f, 1], [0, 1 - f]][side];
      return inner(x, y).lerp(outer(x, y), b);
    }, options);
  }

  tube(points, radius, sides = 8, squash = 1) {
    const curve = new THREE.CatmullRomCurve3(points);
    const g = new THREE.TubeGeometry(curve, points.length * 6, radius, sides);
    if (squash !== 1) {
      const p = g.attributes.position;
      const c = curve.getSpacedPoints(4)[2].y;
      for (let i = 0; i < p.count; i++) p.setY(i, c + (p.getY(i) - c) * squash);
      g.computeVertexNormals();
    }
    return this.add(g);
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.index);
    return geometry;
  }

  build(material) {
    return new THREE.Mesh(this.geometry(), material);
  }
}

function roundedBox(w, h, d, r) {
  const radius = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const g = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const half = v3(w / 2, h / 2, d / 2);
  const inner = half.clone().subScalar(radius);
  const map = (t, full, core) => (Math.abs(t) > 0.49 ? Math.sign(t) * full : Math.sign(t) * (Math.abs(t) > 0.3 ? full - radius * 0.35 : core * (Math.abs(t) / 0.1667)));
  for (let i = 0; i < p.count; i++) {
    const q = v3(map(p.getX(i), half.x, inner.x), map(p.getY(i), half.y, inner.y), map(p.getZ(i), half.z, inner.z));
    const c = v3(clamp(q.x, -inner.x, inner.x), clamp(q.y, -inner.y, inner.y), clamp(q.z, -inner.z, inner.z));
    const out = q.clone().sub(c);
    if (out.lengthSq() > 1e-12) {
      out.normalize();
      q.copy(c).addScaledVector(out, radius);
      n.setXYZ(i, out.x, out.y, out.z);
    }
    p.setXYZ(i, q.x, q.y, q.z);
  }
  return g;
}
