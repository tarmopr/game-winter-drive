import * as THREE from 'three';
import { clamp } from './util.js';
import { atlasUv } from './vegetationAtlas.js';

const UP = new THREE.Vector3(0, 1, 0);
export const PAINTED_SNOW = -1;

export function rootFlare(path, radii) {
  const foot = path[0];
  const radius = radii[0];
  const top = Math.min(0.5, path[1].y * 0.7);
  const at = (y) => foot.clone().lerp(path[1], Math.max(0, y - foot.y) / (path[1].y - foot.y)).setY(y);
  return [[at(-0.5), at(0.0), at(top * 0.32), at(top), ...path.slice(1)], [radius * 1.75, radius * 1.62, radius * 1.24, radius, ...radii.slice(1)]];
}

function withRingsAtMirrorSeams(corners, cornerRadii, repeat) {
  const path = [corners[0]];
  const radii = [cornerRadii[0]];
  let travelled = 0;
  for (let k = 1; k < corners.length; k++) {
    const length = corners[k].distanceTo(corners[k - 1]);
    for (let seam = (Math.floor(travelled / repeat) + 1) * repeat; seam < travelled + length - 0.01; seam += repeat) {
      const t = (seam - travelled) / length;
      path.push(corners[k - 1].clone().lerp(corners[k], t));
      radii.push(cornerRadii[k - 1] + (cornerRadii[k] - cornerRadii[k - 1]) * t);
    }
    path.push(corners[k]);
    radii.push(cornerRadii[k]);
    travelled += length;
  }
  return { path, radii };
}

export class PlantMesh {
  constructor() {
    this.position = [];
    this.normal = [];
    this.uv = [];
    this.tint = [];
    this.index = [];
    this.middleIndex = [];
    this.distantIndex = [];
    this.branchEnds = [];
  }

  vertex(p, n, uv, shade, snow) {
    this.position.push(p.x, p.y, p.z);
    const inv = 1 / (Math.hypot(n.x, n.y, n.z) || 1);
    this.normal.push(n.x * inv, n.y * inv, n.z * inv);
    this.uv.push(uv[0], uv[1]);
    this.tint.push(shade, snow);
    return this.position.length / 3 - 1;
  }

  quad(a, b, c, d) {
    this.nearQuad(a, b, c, d);
    this.distantQuad(a, b, c, d);
  }

  nearQuad(a, b, c, d) {
    this.index.push(a, b, c, b, d, c);
  }

  middleQuad(a, b, c, d) {
    this.middleIndex.push(a, b, c, b, d, c);
  }

  distantQuad(a, b, c, d) {
    this.distantIndex.push(a, b, c, b, d, c);
  }

  tube(corners, cornerRadii, sides, cell, shade = 1, repeat = 1.2, thinned = false) {
    const { path, radii } = withRingsAtMirrorSeams(corners, cornerRadii, repeat);
    const rings = [];
    let travelled = 0;
    path.forEach((p, k) => {
      const ahead = path[Math.min(k + 1, path.length - 1)];
      const behind = path[Math.max(k - 1, 0)];
      const direction = ahead.clone().sub(behind).normalize();
      const side = Math.abs(direction.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(UP, direction).normalize();
      const other = new THREE.Vector3().crossVectors(direction, side);
      if (k > 0) travelled += p.distanceTo(behind);
      const blownSnow = 1.45 * clamp(1 - p.y / 0.36, 0, 1);
      const ring = [];
      for (let s = 0; s <= sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        const n = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
        const v = Math.abs(((travelled / repeat) % 2) - 1);
        ring.push(this.vertex(p.clone().addScaledVector(n, radii[k]), n, atlasUv(cell, s / sides, v), shade, blownSnow));
      }
      rings.push(ring);
    });
    const connect = (add, from, to) => {
      for (let s = 0; s < sides; s++) add.call(this, from[s], to[s], from[s + 1], to[s + 1]);
    };
    const stride = thinned ? 2 : 1;
    for (let k = 1; k < rings.length; k++) connect(this.nearQuad, rings[k - 1], rings[k]);
    for (let k = 0; k < rings.length - 1; k += stride) connect(this.distantQuad, rings[k], rings[Math.min(k + stride, rings.length - 1)]);
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 2));
    geometry.setIndex(this.index);
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    geometry.userData.branchEnds = this.branchEnds;
    if (this.middleIndex.length > 0) geometry.userData.middle = this.coarser(geometry, [...this.distantIndex, ...this.middleIndex]);
    if (this.distantIndex.length < this.index.length) geometry.userData.distant = this.coarser(geometry, this.distantIndex);
    return geometry;
  }

  coarser(geometry, index) {
    const coarse = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) coarse.setAttribute(name, attribute);
    coarse.setIndex(index);
    coarse.boundingSphere = geometry.boundingSphere;
    coarse.boundingBox = geometry.boundingBox;
    return coarse;
  }
}

// Returns the corners of the whole spray, for seeing it from further away.
export function needleSpray(mesh, root, direction, { cell, length, width, sag, roll, shade, flipped }) {
  const along = direction.clone().normalize();
  const level = new THREE.Vector3(-along.z, 0, along.x);
  if (level.lengthSq() < 1e-4) level.set(1, 0, 0);
  level.normalize();
  const across = level.applyAxisAngle(along, roll);
  const facing = new THREE.Vector3().crossVectors(across, along);
  const normal = facing.clone().add(new THREE.Vector3(along.x * 0.35, 0.45, along.z * 0.35));
  const rows = [0, 0.5, 1].map((t) => {
    const centre = root.clone().addScaledVector(along, length * t);
    centre.y -= sag * length * t * t;
    return [0.5, -0.5].map((k) => mesh.vertex(centre.clone().addScaledVector(across, k * width), normal, atlasUv(cell, t, flipped ? 0.5 + k : 0.5 - k), shade * (0.68 + 0.32 * t), PAINTED_SNOW));
  });
  const [start, bend, tip] = rows;
  mesh.nearQuad(start[0], bend[0], start[1], bend[1]);
  mesh.nearQuad(bend[0], tip[0], bend[1], tip[1]);
  return [start[0], tip[0], start[1], tip[1]];
}

export function snowClump(mesh, at, side, width, height, flipped) {
  const rows = [0, 1, 2, 3].map((i) => {
    const t = i / 3;
    const bulge = Math.sin(Math.PI * (0.14 + 0.72 * t));
    const centre = at(t);
    return [-1, 0, 1].map((k) => {
      const p = centre.clone().addScaledVector(side, k * width * 0.5);
      p.y += k === 0 ? height * bulge : -height * 0.55;
      return mesh.vertex(p, new THREE.Vector3(side.x * k * 1.1, 0.75, side.z * k * 1.1).addScaledVector(centre.clone().sub(at(0.5)).normalize(), i === 0 || i === 3 ? 0.6 : 0), atlasUv('pad', flipped ? 0.96 - t * 0.92 : 0.04 + t * 0.92, (k + 1) / 2), 1, 2);
    });
  });
  const slopesBetween = (from, to) => [1, 2].map((j) => [from[j], to[j], from[j - 1], to[j - 1]]);
  for (let i = 1; i < 4; i++) for (const slope of slopesBetween(rows[i - 1], rows[i])) mesh.nearQuad(...slope);
  return slopesBetween(rows[0], rows[3]);
}

export function twigCard(mesh, random, p, direction, { length, width, sag, shade }) {
  const d = direction.clone().normalize();
  const side = new THREE.Vector3().crossVectors(d, UP);
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  side.normalize();
  const other = new THREE.Vector3().crossVectors(side, d);
  const roll = random() * Math.PI * 2;
  const across = side.multiplyScalar(Math.cos(roll)).addScaledVector(other, Math.sin(roll));
  const outward = new THREE.Vector3(p.x, 0, p.z).multiplyScalar(0.3).add(new THREE.Vector3(d.x * 0.5, 0.75, d.z * 0.5));
  const heading = d.clone();
  const centre = p.clone();
  const segments = sag > 0.3 ? 4 : 2;
  const rows = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const row = [0, 1].map((v) => mesh.vertex(centre.clone().addScaledVector(across, width * (0.5 - v)), outward, atlasUv('twig', t, v), shade, 0));
    const last = rows.at(-1);
    if (last) mesh.nearQuad(last[0], last[1], row[0], row[1]);
    rows.push(row);
    if (i > 0 && i % 2 === 0) mesh.distantQuad(rows[i - 2][0], rows[i - 2][1], row[0], row[1]);
    heading.y -= sag * (2 / segments);
    centre.addScaledVector(heading.clone().normalize(), length / segments);
  }
}
