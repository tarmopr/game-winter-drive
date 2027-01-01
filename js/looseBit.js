import * as THREE from 'three';
import { hide, show } from './shattering.js';

const SIZES = { position: 3, normal: 3, uv: 2, color: 3 };
const EVENLY = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);

// A part of something that was built to stand still, for as long as it moves. Its corners come from the village itself, so nobody sees the change.
export class LooseBit {
  // ranges: which corners it is made of. It turns about the place at, and faces yaw.
  constructor(ranges, { at, yaw }, { scene, materials }) {
    Object.assign(this, { ranges, materials });
    this.root = new THREE.Group();
    this.root.position.copy(at);
    this.root.rotation.y = yaw;
    this.root.visible = false;
    this.part = new THREE.Group();
    this.root.add(this.part);
    this.fromVillage = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromAxisAngle(UP, yaw), EVENLY).invert();
    scene.add(this.root);
  }

  // Goes along with another one from now on. at: where, as seen from that one.
  hangOn({ part }, at) {
    this.root.position.copy(at);
    this.root.rotation.y = 0;
    part.add(this.root);
    return this;
  }

  get isLoose() {
    return this.root.visible;
  }

  comeLoose() {
    if (this.isLoose) return;
    if (!this.part.children.some(({ isMesh }) => isMesh)) this.part.add(...this.ranges.map((range) => this.copied(range)));
    hide([this.ranges]);
    this.root.visible = true;
  }

  settle() {
    if (!this.isLoose) return;
    show([this.ranges]);
    this.root.visible = false;
  }

  // What it belongs to has gone to pieces, and this with it.
  vanish() {
    this.root.visible = false;
  }

  copied({ bucket, start, end }) {
    const corners = bucket.index.slice(start, end);
    const geometry = new THREE.BufferGeometry();
    for (const [name, size] of Object.entries(SIZES)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(corners.flatMap((i) => [...bucket[name].subarray(i * size, i * size + size)]), size));
    return new THREE.Mesh(geometry.applyMatrix4(this.fromVillage), this.materials[bucket.material]);
  }
}
