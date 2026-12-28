import * as THREE from 'three';

export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export const ellipsoid = (cx, cy, cz, rx, ry, rz) => (p) => {
  const x = (p.x - cx) / rx;
  const y = (p.y - cy) / ry;
  const z = (p.z - cz) / rz;
  const k0 = Math.hypot(x, y, z);
  const k1 = Math.hypot(x / rx, y / ry, z / rz);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

export const taperedCapsule = (a, b, ra, rb) => {
  const axis = b.clone().sub(a);
  const lengthSq = axis.lengthSq();
  return (p) => {
    const along = Math.min(1, Math.max(0, ((p.x - a.x) * axis.x + (p.y - a.y) * axis.y + (p.z - a.z) * axis.z) / lengthSq));
    return Math.hypot(p.x - a.x - axis.x * along, p.y - a.y - axis.y * along, p.z - a.z - axis.z * along) - (ra + (rb - ra) * along);
  };
};

export const blend = (k, ...shapes) => (p) => shapes.map((shape) => shape(p)).reduce((a, b) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
});

export class Figure {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.uv = [];
    this.index = [];
  }

  sculpt(centre, distance, colorAt, { across = 44, down = 30, reach = 0.4 } = {}) {
    const base = this.position.length / 3;
    const e = 6e-4;
    for (let j = 0; j <= down; j++) {
      const polar = (j / down) * Math.PI;
      for (let i = 0; i <= across; i++) {
        const turn = (i / across) * Math.PI * 2;
        const ray = v3(Math.sin(polar) * Math.sin(turn), Math.cos(polar), Math.sin(polar) * Math.cos(turn));
        let t = reach;
        for (let k = 0; k < 40 && t > 0; k++) {
          const gap = distance(centre.clone().addScaledVector(ray, t));
          t -= gap * 0.8;
          if (Math.abs(gap) < 1e-4) break;
        }
        const p = centre.clone().addScaledVector(ray, Math.max(t, 0));
        const slope = (dx, dy, dz) => distance(v3(p.x + dx, p.y + dy, p.z + dz)) - distance(v3(p.x - dx, p.y - dy, p.z - dz));
        const n = v3(slope(e, 0, 0), slope(0, e, 0), slope(0, 0, e)).normalize();
        this.position.push(p.x, p.y, p.z);
        this.normal.push(n.x, n.y, n.z);
        this.color.push(...(typeof colorAt === 'function' ? colorAt(p) : colorAt));
        this.uv.push(0, 0);
      }
    }
    for (let j = 0; j < down; j++) {
      for (let i = 0; i < across; i++) {
        const q = base + j * (across + 1) + i;
        const r = q + across + 1;
        this.index.push(q, r, q + 1, q + 1, r, r + 1);
      }
    }
    return this;
  }

  add(geometry, colorAt, matrix = new THREE.Matrix4()) {
    const g = geometry.clone().applyMatrix4(matrix);
    const base = this.position.length / 3;
    const p = g.attributes.position;
    this.position.push(...p.array);
    this.normal.push(...g.attributes.normal.array);
    for (let i = 0; i < p.count; i++) {
      this.color.push(...(typeof colorAt === 'function' ? colorAt(v3(p.getX(i), p.getY(i), p.getZ(i))) : colorAt));
      this.uv.push(0, 0);
    }
    for (const i of g.index.array) this.index.push(base + i);
    return this;
  }

  build(material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.index);
    return new THREE.Mesh(geometry, material);
  }
}

export const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));
export const step01 = (from, to, v) => Math.min(1, Math.max(0, (v - from) / (to - from)));
