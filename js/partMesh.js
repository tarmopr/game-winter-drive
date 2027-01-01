import * as THREE from 'three';
import { cornerLists, drawByApparentSize, joinGrid, setCorners } from './detail.js';
import { sew, stitch } from './tailor.js';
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

// One piece of a vehicle is about this large, from its middle to its rim.
const PIECE = 0.25;

// Collects the pieces of one material, so that they are drawn in one go.
export class PartMesh {
  constructor() {
    this.position = [];
    this.normal = [];
    this.uv = [];
    this.corners = cornerLists();
    this.stitches = [];
  }

  get isEmpty() {
    return !this.stitches.length && !this.position.length;
  }

  // Something that is done to it later, when its turn has come.
  stitch(work) {
    this.stitches.push(work);
    return this;
  }

  patch(nu, nv, point, { mirror = true, sides = mirror ? [1, -1] : [1], offset = 0, flip = false, minUp = -1, finerBy } = {}) {
    for (const s of sides) {
      for (let j = 0; j <= nv; j++) this.stitch(() => this.patchRow(j / nv, { nu, point, s, offset, flip, minUp }));
      this.stitch(() => joinGrid(this.corners, this.position.length / 3 - (nu + 1) * (nv + 1), nu, nv, { isTurned: (s > 0) !== flip, finerBy }));
    }
    return this;
  }

  patchRow(b, { nu, point, s, offset, flip, minUp }) {
    const e = 1e-3;
    for (let i = 0; i <= nu; i++) {
      const a = i / nu;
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

  add(geometry, matrix = new THREE.Matrix4()) {
    const placed = geometry.clone().applyMatrix4(matrix);
    return this.stitch(() => {
      const index = placed.index ? placed.index.array : Array.from({ length: placed.attributes.position.count }, (_, i) => i);
      const base = this.takeIn(placed);
      for (const list of this.corners) for (const i of index) list.push(base + i);
    });
  }

  takeIn({ attributes }) {
    const base = this.position.length / 3;
    for (const name of ['position', 'normal', 'uv']) for (const value of attributes[name].array) this[name].push(value);
    return base;
  }

  box(x, y, z, w, h, d, radius = 0.01, tilt = [0, 0, 0]) {
    return this.stitch(() => {
      const base = this.takeIn(roundedBox(w, h, d, radius).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...tilt)).setPosition(x, y, z)));
      this.corners.forEach((list, level) => { for (const i of BOX_CORNERS[level]) list.push(base + i); });
    });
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
    return this.stitch(() => this.tubeAlong(new THREE.CatmullRomCurve3(points), points.length * 6, { radius, sides, squash }));
  }

  tubeAlong(curve, steps, { radius, sides, squash }) {
    const g = new THREE.TubeGeometry(curve, steps, radius, sides);
    if (squash !== 1) {
      const p = g.attributes.position;
      const c = curve.getSpacedPoints(4)[2].y;
      for (let i = 0; i < p.count; i++) p.setY(i, c + (p.getY(i) - c) * squash);
      g.computeVertexNormals();
    }
    joinGrid(this.corners, this.takeIn(g), sides, steps);
  }

  setSurface(geometry) {
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
  }

  fillings(geometry) {
    return [() => this.setSurface(geometry), () => setCorners(geometry, this.corners), () => geometry.computeBoundingSphere()];
  }

  // For somebody who takes it into another piece.
  geometry() {
    while (this.stitches.length) stitch(this);
    const geometry = new THREE.BufferGeometry();
    this.setSurface(geometry);
    return geometry.setIndex(this.corners[0]);
  }

  build(material) {
    const mesh = new THREE.Mesh(sew(this), material);
    drawByApparentSize(mesh, PIECE);
    return mesh;
  }
}

// A rounded box is flat between its edges. Seen from a little way off, each edge is a single bevel.
const BOX_STEPS = 6;
const LINES_ACROSS_BOX = [[0, 1, 2, 4, 5, 6], [0, 2, 4, 6], [0, 2, 4, 6]];
const BOX_CORNERS = LINES_ACROSS_BOX.map((lines) => Array.from({ length: 6 }, (_, face) => lines.slice(1).flatMap((bottom, j) => lines.slice(1).flatMap((right, i) => {
  const at = (row, column) => face * (BOX_STEPS + 1) ** 2 + row * (BOX_STEPS + 1) + column;
  const [top, left] = [lines[j], lines[i]];
  return [at(top, left), at(bottom, left), at(top, right), at(bottom, left), at(bottom, right), at(top, right)];
}))).flat());

function roundedBox(w, h, d, r) {
  const radius = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const g = new THREE.BoxGeometry(1, 1, 1, BOX_STEPS, BOX_STEPS, BOX_STEPS);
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
