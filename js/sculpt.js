import * as THREE from 'three';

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

// A figure smaller than this share of half the picture's height is drawn with a ninth of its triangles.
const SEEN_IN_DETAIL = 0.03;
const COARSE_STEP = 3;
const NOT_COMBED = v3(0, 0, 0);
const scratch = new THREE.Vector3();

// size: the radius of what one looks at, which is not all of the mesh when that is a whole person.
function drawByApparentSize(mesh, detailed, coarse, size = mesh.geometry.boundingSphere.radius) {
  const { geometry } = mesh;
  const { center } = geometry.boundingSphere;
  const chooseDetail = (renderer, scene, camera) => {
    const distance = scratch.copy(center).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse).length();
    const isLarge = size * camera.projectionMatrix.elements[5] > SEEN_IN_DETAIL * distance;
    if (isLarge) geometry.setDrawRange(0, detailed);
    else geometry.setDrawRange(detailed, coarse);
  };
  mesh.onBeforeRender = chooseDetail;
  mesh.onBeforeShadow = chooseDetail;
}

export class Figure {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.uv = [];
    this.pile = [];
    this.lie = [];
    this.index = [];
    this.coarseIndex = [];
    this.stitches = [];
  }

  // The surface is worked out row by row, so that nobody has to wait for all of it in one frame.
  stitch() {
    this.stitches.shift()();
  }

  // A pile is the length of the fur, in metres; it lies towards comb.
  sculpt(centre, distance, colorAt, { across = 44, down = 30, reach = 0.4, pile = 0, comb = NOT_COMBED } = {}) {
    for (let j = 0; j <= down; j++) this.stitches.push(() => this.sculptRow((j / down) * Math.PI, { centre, distance, colorAt, across, reach, pile, comb }));
    this.stitches.push(() => {
      const base = this.position.length / 3 - (down + 1) * (across + 1);
      this.joinRows(base, across, down, [this.index]);
      for (let j = 0; j < down; j += COARSE_STEP) {
        const nextRow = Math.min(j + COARSE_STEP, down);
        for (let i = 0; i < across; i += COARSE_STEP) {
          const nextColumn = Math.min(i + COARSE_STEP, across);
          const at = (row, column) => base + row * (across + 1) + column;
          this.coarseIndex.push(at(j, i), at(nextRow, i), at(j, nextColumn), at(j, nextColumn), at(nextRow, i), at(nextRow, nextColumn));
        }
      }
    });
    return this;
  }

  sculptRow(polar, { centre, distance, colorAt, across, reach, pile, comb }) {
    const e = 6e-4;
    const probe = v3(0, 0, 0);
    for (let i = 0; i <= across; i++) {
      const turn = (i / across) * Math.PI * 2;
      const ray = v3(Math.sin(polar) * Math.sin(turn), Math.cos(polar), Math.sin(polar) * Math.cos(turn));
      let t = reach;
      for (let k = 0; k < 40 && t > 0; k++) {
        const gap = distance(probe.copy(centre).addScaledVector(ray, t));
        t -= gap * 0.8;
        if (Math.abs(gap) < 1e-4) break;
      }
      const p = centre.clone().addScaledVector(ray, Math.max(t, 0));
      const slope = (dx, dy, dz) => distance(probe.set(p.x + dx, p.y + dy, p.z + dz)) - distance(probe.set(p.x - dx, p.y - dy, p.z - dz));
      const n = v3(slope(e, 0, 0), slope(0, e, 0), slope(0, 0, e)).normalize();
      this.position.push(p.x, p.y, p.z);
      this.normal.push(n.x, n.y, n.z);
      this.color.push(...(typeof colorAt === 'function' ? colorAt(p) : colorAt));
      this.uv.push(0, 0);
      const length = typeof pile === 'function' ? pile(p) : pile;
      this.pile.push(length);
      this.lie.push(...comb.clone().addScaledVector(n, -n.dot(comb)).multiplyScalar(length).toArray());
    }
  }

  joinRows(base, across, down, indices) {
    for (let j = 0; j < down; j++) {
      for (let i = 0; i < across; i++) {
        const q = base + j * (across + 1) + i;
        const r = q + across + 1;
        for (const index of indices) index.push(q, r, q + 1, q + 1, r, r + 1);
      }
    }
  }

  // Lays a thin patch over the front of a shape, such as a tie or a lapel. Edges gives its left and right end for every row, from the top down.
  drape(shape, edges, lift, colorAt, { across = 14, down = 36 } = {}) {
    for (let j = 0; j <= down; j++) this.stitches.push(() => this.drapeRow(j / down, { shape, edges, lift, colorAt, across }));
    this.stitches.push(() => this.joinRows(this.position.length / 3 - (down + 1) * (across + 1), across, down, [this.index, this.coarseIndex]));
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
    this.stitches.push(() => this.takeIn(g, colorAt));
    return this;
  }

  takeIn(g, colorAt) {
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
    for (const i of g.index.array) {
      this.index.push(base + i);
      this.coarseIndex.push(base + i);
    }
  }

  get isFurry() {
    return this.pile.some(Boolean);
  }

  build(material) {
    while (this.stitches.length) this.stitch();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.isFurry) {
      geometry.setAttribute('pile', new THREE.Float32BufferAttribute(this.pile, 1));
      geometry.setAttribute('lie', new THREE.Float32BufferAttribute(this.lie, 3));
    }
    geometry.setIndex([...this.index, ...this.coarseIndex]);
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.detailedCount = this.index.length;
    drawByApparentSize(mesh, this.index.length, this.coarseIndex.length);
    return mesh;
  }
}

export const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));
export const step01 = (from, to, v) => Math.min(1, Math.max(0, (v - from) / (to - from)));

// Everything under a root that will not move any more becomes one mesh, in the coordinates of the root's parent.
export function bakeFigures(root, material) {
  root.updateMatrixWorld(true);
  const [position, normal, color, detailed, coarse, sizes] = [[], [], [], [], [], []];
  const at = v3();
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const { attributes, index, boundingSphere } = mesh.geometry;
    sizes.push(boundingSphere.radius);
    const base = position.length / 3;
    const turned = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    for (let i = 0; i < attributes.position.count; i++) {
      position.push(...at.fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.matrixWorld).toArray());
      normal.push(...at.fromBufferAttribute(attributes.normal, i).applyMatrix3(turned).normalize().toArray());
    }
    color.push(...attributes.color.array);
    index.array.forEach((vertex, i) => (i < mesh.detailedCount ? detailed : coarse).push(base + vertex));
  });
  const geometry = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries({ position, normal, color })) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.setIndex([...detailed, ...coarse]);
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.detailedCount = detailed.length;
  drawByApparentSize(mesh, detailed.length, coarse.length, sizes.reduce((sum, size) => sum + size) / sizes.length);
  return mesh;
}
