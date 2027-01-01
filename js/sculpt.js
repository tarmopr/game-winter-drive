import * as THREE from 'three';
import { cornerLists, drawByApparentSize, joinBundle, joinGrid, joinRows, setCorners } from './detail.js';
import { keepOnce } from './keptOnce.js';
import { sew, sewn } from './tailor.js';

export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Called millions of times at the start, where Math.hypot is several times slower.
const lengthOf = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

export const ellipsoid = (cx, cy, cz, rx, ry, rz) => (p) => {
  const x = (p.x - cx) / rx;
  const y = (p.y - cy) / ry;
  const z = (p.z - cz) / rz;
  const k0 = lengthOf(x, y, z);
  const k1 = lengthOf(x / rx, y / ry, z / rz);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

export const taperedCapsule = (a, b, ra, rb) => {
  const axis = b.clone().sub(a);
  const lengthSq = axis.lengthSq();
  return (p) => {
    const along = Math.min(1, Math.max(0, ((p.x - a.x) * axis.x + (p.y - a.y) * axis.y + (p.z - a.z) * axis.z) / lengthSq));
    return lengthOf(p.x - a.x - axis.x * along, p.y - a.y - axis.y * along, p.z - a.z - axis.z * along) - (ra + (rb - ra) * along);
  };
};

export const blend = (k, ...shapes) => (p) => {
  let nearest = shapes[0](p);
  for (let i = 1; i < shapes.length; i++) {
    const other = shapes[i](p);
    const h = Math.max(k - Math.abs(nearest - other), 0) / k;
    nearest = Math.min(nearest, other) - h * h * k * 0.25;
  }
  return nearest;
};

const NOT_COMBED = v3(0, 0, 0);
// Used again for every point of every surface, or the memory would be swept in the middle of the drive.
const [scratch, probe, ray, surface, outwards, lying] = Array.from({ length: 6 }, () => new THREE.Vector3());

export class Figure {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.uv = [];
    this.pile = [];
    this.lie = [];
    this.corners = cornerLists();
    this.stitches = [];
  }

  // The surface is worked out row by row, so that nobody has to wait for all of it in one frame. A pile is the length of the fur, in metres; it lies towards comb.
  sculpt(centre, distance, colorAt, { across = 44, down = 30, reach = 0.4, pile = 0, comb = NOT_COMBED, finerBy } = {}) {
    for (let j = 0; j <= down; j++) this.stitches.push(() => this.sculptRow((j / down) * Math.PI, { centre, distance, colorAt, across, reach, pile, comb }));
    this.stitches.push(() => joinGrid(this.corners, this.position.length / 3 - (down + 1) * (across + 1), across, down, { finerBy }));
    return this;
  }

  sculptRow(polar, { centre, distance, colorAt, across, reach, pile, comb }) {
    const e = 6e-4;
    const slope = (dx, dy, dz) => distance(probe.set(surface.x + dx, surface.y + dy, surface.z + dz)) - distance(probe.set(surface.x - dx, surface.y - dy, surface.z - dz));
    for (let i = 0; i <= across; i++) {
      const turn = (i / across) * Math.PI * 2;
      ray.set(Math.sin(polar) * Math.sin(turn), Math.cos(polar), Math.sin(polar) * Math.cos(turn));
      let t = reach;
      for (let k = 0; k < 40 && t > 0; k++) {
        const gap = distance(probe.copy(centre).addScaledVector(ray, t));
        t -= gap * 0.8;
        if (Math.abs(gap) < 1e-4) break;
      }
      surface.copy(centre).addScaledVector(ray, Math.max(t, 0));
      outwards.set(slope(e, 0, 0), slope(0, e, 0), slope(0, 0, e)).normalize();
      this.position.push(surface.x, surface.y, surface.z);
      this.normal.push(outwards.x, outwards.y, outwards.z);
      const [red, green, blue] = typeof colorAt === 'function' ? colorAt(surface) : colorAt;
      this.color.push(red, green, blue);
      this.uv.push(0, 0);
      const length = typeof pile === 'function' ? pile(surface) : pile;
      this.pile.push(length);
      lying.copy(comb).addScaledVector(outwards, -outwards.dot(comb)).multiplyScalar(length);
      this.lie.push(lying.x, lying.y, lying.z);
    }
  }

  // Lays a thin patch over the front of a shape, such as a tie or a lapel. Edges gives its left and right end for every row, from the top down.
  drape(shape, edges, lift, colorAt, { across = 14, down = 36 } = {}) {
    for (let j = 0; j <= down; j++) this.stitches.push(() => this.drapeRow(j / down, { shape, edges, lift, colorAt, across }));
    this.stitches.push(() => this.corners.forEach((list) => joinRows(list, this.position.length / 3 - (down + 1) * (across + 1), across, down)));
    return this;
  }

  drapeRow(w, { shape, edges, lift, colorAt, across }) {
    const e = 1.5e-3;
    const depthAt = (x, y) => {
      let z = 0.45;
      for (let i = 0; i < 48 && z > 0; i++) z -= shape(scratch.set(x, y, z)) * 0.8;
      return Math.max(z, 0);
    };
    const [left, right] = edges(w);
    for (let i = 0; i <= across; i++) {
      const u = i / across;
      const x = left[0] + (right[0] - left[0]) * u;
      const y = left[1] + (right[1] - left[1]) * u;
      const z = depthAt(x, y);
      const n = v3(depthAt(x - e, y) - depthAt(x + e, y), depthAt(x, y - e) - depthAt(x, y + e), 2 * e).normalize();
      const isRim = i === 0 || i === across || w === 0 || w === 1;
      const p = v3(x, y, z).addScaledVector(n, isRim ? -0.001 : lift);
      this.position.push(p.x, p.y, p.z);
      this.normal.push(n.x, n.y, n.z);
      this.color.push(...(typeof colorAt === 'function' ? colorAt(p, u, w) : colorAt));
      this.uv.push(0, 0);
      this.pile.push(0);
      this.lie.push(0, 0, 0);
    }
  }

  add(geometry, colorAt, matrix = new THREE.Matrix4()) {
    const g = geometry.clone().applyMatrix4(matrix);
    this.stitches.push(() => this.takeIn(g, colorAt, g.index.count));
    return this;
  }

  // Many small things of the same kind in one geometry, each with so many corners. From afar only some of them are drawn.
  addBundle(geometry, colorAt, cornersOfEach) {
    this.stitches.push(() => this.takeIn(geometry, colorAt, cornersOfEach));
    return this;
  }

  takeIn(g, colorAt, cornersOfEach) {
    const base = this.position.length / 3;
    const p = g.attributes.position;
    this.position.push(...p.array);
    this.normal.push(...g.attributes.normal.array);
    for (let i = 0; i < p.count; i++) {
      this.color.push(...(typeof colorAt === 'function' ? colorAt(v3(p.getX(i), p.getY(i), p.getZ(i))) : colorAt));
      this.uv.push(0, 0);
      this.pile.push(0);
      this.lie.push(0, 0, 0);
    }
    joinBundle(this.corners, base, g.index.array, cornersOfEach);
  }

  get isFurry() {
    return this.pile.some(Boolean);
  }

  // In steps as well, because some figures are large.
  fillings(geometry) {
    const put = (name, size) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    return [
      () => put('position', 3),
      () => put('normal', 3),
      () => put('color', 3),
      () => put('uv', 2),
      () => { if (this.isFurry) put('pile', 1); },
      () => { if (this.isFurry) put('lie', 3); },
      () => setCorners(geometry, this.corners),
      () => keepOnce(geometry),
    ];
  }

  build(material) {
    const mesh = new THREE.Mesh(sew(this), material);
    drawByApparentSize(mesh);
    return mesh;
  }
}

export const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));
export const step01 = (from, to, v) => Math.min(1, Math.max(0, (v - from) / (to - from)));

// Everything under a root that will not move any more becomes one mesh, in the coordinates of the root's parent.
export function bakeFigures(root, material) {
  sewn(root).updateMatrixWorld(true);
  const [position, normal, color, sizes] = [[], [], [], []];
  const corners = cornerLists();
  const at = v3();
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const { attributes, index, boundingSphere, userData: { levels } } = mesh.geometry;
    sizes.push(boundingSphere.radius);
    const base = position.length / 3;
    const turned = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    for (let i = 0; i < attributes.position.count; i++) {
      position.push(...at.fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.matrixWorld).toArray());
      normal.push(...at.fromBufferAttribute(attributes.normal, i).applyMatrix3(turned).normalize().toArray());
    }
    color.push(...attributes.color.array);
    levels.forEach(({ start, count }, level) => { for (let i = start; i < start + count; i++) corners[level].push(base + index.array[i]); });
  });
  const geometry = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries({ position, normal, color })) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  setCorners(geometry, corners);
  keepOnce(geometry);
  const mesh = new THREE.Mesh(geometry, material);
  drawByApparentSize(mesh, sizes.reduce((sum, size) => sum + size) / sizes.length);
  return mesh;
}
