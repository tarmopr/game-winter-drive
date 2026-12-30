import * as THREE from 'three';
import { groundHeight } from './layout.js';

const GRAVITY = 9.8;
const LIES_AFTER = 5;
const SINKS_IN = 0.025;
const SHADOW_REACH = 4.5;
const ENOUGH_CORNERS = 48;

// One bit on its way through the air. It keeps its corners relative to its middle.
class Bit {
  constructor(ranges, signs, blow, random) {
    this.parts = ranges.map(({ bucket, start, end }) => ({ bucket, index: bucket.index.slice(start, end) }));
    const corners = this.parts.flatMap(({ bucket, index }) => [...new Set(index)].map((i) => new THREE.Vector3().fromArray(bucket.position, i * 3)));
    this.centre = new THREE.Box3().setFromPoints(corners).getCenter(new THREE.Vector3());
    const farthest = corners.reduce((best, corner) => (corner.distanceTo(this.centre) > best.distanceTo(this.centre) ? corner : best), corners[0]);
    this.along = farthest.clone().sub(this.centre).normalize();
    const every = Math.ceil(corners.length / ENOUGH_CORNERS);
    this.corners = corners.map((corner) => corner.sub(this.centre)).filter((_, i) => i % every === 0);
    this.signs = signs.map((mesh) => ({ mesh, offset: mesh.position.clone().sub(this.centre), turn: mesh.quaternion.clone() }));
    this.place = this.centre.clone();
    this.turn = new THREE.Quaternion();

    const near = Math.exp(-Math.hypot(this.centre.x - blow.x, this.centre.z - blow.z) * 0.9);
    const speed = Math.hypot(blow.vx, blow.vz);
    const carried = near * random.range(0.55, 1.15);
    this.velocity = new THREE.Vector3(blow.vx * carried + random.range(-0.9, 0.9), near * random.range(0.25, 0.55) * speed + random.range(0.2, 1), blow.vz * carried + random.range(-0.9, 0.9)).clampLength(0, 13);
    this.axis = new THREE.Vector3(blow.vz, random.range(-1, 1) * speed * 0.6, -blow.vx).normalize();
    this.spin = (0.6 + near * random.range(0.3, 1)) * Math.min(speed, 10) * 0.9;
  }

  move(dt, corner = new THREE.Vector3()) {
    this.velocity.y -= GRAVITY * dt;
    this.place.addScaledVector(this.velocity, dt);
    this.turn.premultiply(new THREE.Quaternion().setFromAxisAngle(this.axis, this.spin * dt));
    let depth = 0;
    for (const at of this.corners) {
      corner.copy(at).applyQuaternion(this.turn).add(this.place);
      depth = Math.max(depth, groundHeight(corner.x, corner.z) - SINKS_IN - corner.y);
    }
    if (!depth) return;
    this.place.y += depth;
    if (this.velocity.y < 0) this.velocity.y *= -0.22;
    const grip = Math.exp(-7 * dt);
    this.velocity.x *= grip;
    this.velocity.z *= grip;
    this.spin *= Math.exp(-9 * dt);
    this.lieDown(dt);
  }

  lieDown(dt) {
    const along = this.along.clone().applyQuaternion(this.turn);
    const flat = along.clone().setY(0);
    if (flat.lengthSq() < 1e-4) flat.set(this.velocity.x || 1, 0, this.velocity.z);
    const level = new THREE.Quaternion().setFromUnitVectors(along, flat.normalize());
    this.turn.premultiply(new THREE.Quaternion().slerp(level, 1 - Math.exp(-7 * dt)));
  }
}

// The bits of one thing, drawn together. What they are not made of, such as the snow on a fence, stays behind.
class Wreck {
  constructor({ bits, signs, madeOf }, blow, { scene, materials, random }) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.age = 0;
    this.bits = bits.map((ranges) => ranges.filter(({ bucket }) => madeOf.includes(bucket.material))).filter(({ length }) => length).map((ranges) => new Bit(ranges, signs, blow, random));
    this.drawn = madeOf.map((material) => this.draw(material, materials[material])).filter(Boolean);
  }

  draw(name, material) {
    const points = this.bits.flatMap((bit) => bit.parts.filter(({ bucket }) => bucket.material === name).flatMap(({ bucket, index }) => index.map((i) => ({ bit, bucket, i }))));
    if (!points.length) return null;
    const read = (list, size) => new THREE.Float32BufferAttribute(points.flatMap(({ bucket, i }) => bucket[list].slice(i * size, i * size + size)), size);
    const geometry = new THREE.BufferGeometry();
    for (const [attribute, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) geometry.setAttribute(attribute, read(attribute, size));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    this.root.add(mesh);
    const standing = points.map(({ bit, bucket, i }) => ({ bit, at: new THREE.Vector3().fromArray(bucket.position, i * 3).sub(bit.centre), normal: new THREE.Vector3().fromArray(bucket.normal, i * 3) }));
    return { geometry, standing };
  }

  get isResting() {
    return this.age > LIES_AFTER;
  }

  update(dt) {
    if (this.isResting) return;
    this.age += dt;
    for (const bit of this.bits) bit.move(dt);
    const point = new THREE.Vector3();
    for (const { geometry, standing } of this.drawn) {
      const { position, normal } = geometry.attributes;
      standing.forEach(({ bit, at, normal: facing }, i) => {
        point.copy(at).applyQuaternion(bit.turn).add(bit.place);
        position.setXYZ(i, point.x, point.y, point.z);
        point.copy(facing).applyQuaternion(bit.turn);
        normal.setXYZ(i, point.x, point.y, point.z);
      });
      position.needsUpdate = true;
      normal.needsUpdate = true;
    }
    for (const { signs, turn, place } of this.bits) {
      for (const { mesh, offset, turn: upright } of signs) {
        mesh.position.copy(offset).applyQuaternion(turn).add(place);
        mesh.quaternion.copy(turn).multiply(upright);
        mesh.updateMatrix();
      }
    }
    if (this.isResting) for (const { geometry } of this.drawn) geometry.computeBoundingSphere();
    for (const mesh of this.root.children) mesh.frustumCulled = this.isResting;
  }

  dispose() {
    this.root.removeFromParent();
    for (const { geometry } of this.drawn) geometry.dispose();
  }
}

// Triangles that begin and end in the same corner are never drawn.
function redraw({ bucket, start, end }, cornerAt) {
  const { index } = bucket.mesh.geometry;
  for (let i = start; i < end; i++) index.setX(i, cornerAt(i));
  index.addUpdateRange(start, end - start);
  index.needsUpdate = true;
}

export const hide = (bits) => bits.flat().forEach((range) => redraw(range, () => range.bucket.index[range.start]));
export const show = (bits) => bits.flat().forEach((range) => redraw(range, (i) => range.bucket.index[i]));

// Comes apart into the bits it was built from.
export class Shattering {
  constructor(bits, signs) {
    this.bits = bits;
    this.signs = signs;
    this.madeOf = ['paint', 'metal'];
    this.shadowReach = SHADOW_REACH;
  }

  // One point on each bit, for the snow that lies there.
  get snowyAt() {
    return this.bits.map(([{ bucket, start }]) => new THREE.Vector3().fromArray(bucket.position, bucket.index[start] * 3));
  }

  comeDown(blow, village) {
    this.upright ??= this.signs.map((mesh) => ({ place: mesh.position.clone(), turn: mesh.quaternion.clone() }));
    hide(this.bits);
    return new Wreck(this, blow, village);
  }

  // The bits have been swept up by the time a saved round goes on.
  beGone() {
    hide(this.bits);
    for (const mesh of this.signs) mesh.visible = false;
    return null;
  }

  standUp() {
    show(this.bits);
    this.signs.forEach((mesh, i) => {
      mesh.visible = true;
      if (!this.upright) return;
      mesh.position.copy(this.upright[i].place);
      mesh.quaternion.copy(this.upright[i].turn);
      mesh.updateMatrix();
    });
  }
}
