import * as THREE from 'three';
import { makeRandom } from './util.js';

const LIES_ABOVE = 0.006;
// Comes down from a sack above the stage.
export const PAPER_SNOW = { count: 260, size: [0.020, 0.036], from: [[-1.9, 1.9], [3.3, 4.6], [-5.2, -3.6]], drift: [0, -0.62, 0], sways: 0.42, tint: 0xf4f1ea };
// Swept across the stage by the wind.
export const LOOSE_PAGES = { count: 34, size: [0.105, 0.150], from: [[-4.8, -2.9], [1.5, 2.9], [-5.0, -3.7]], drift: [2.7, -0.42, 0.05], sways: 0.55, tint: 0xeee6cf };

// Paper in the air, and afterwards on the floor. Someone will have to sweep that up.
export class PaperStorm {
  constructor(parent, floor, weather) {
    this.weather = weather;
    this.floor = floor + LIES_ABOVE;
    this.random = makeRandom(77);
    this.bits = Array.from({ length: weather.count }, () => ({ at: new THREE.Vector3(), turn: new THREE.Euler(), spin: 0, sways: 0, size: 0, lies: true }));
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1.3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: weather.tint, roughness: 0.9, side: THREE.DoubleSide }), weather.count);
    this.mesh.frustumCulled = false;
    this.matrix = new THREE.Matrix4();
    this.rotation = new THREE.Quaternion();
    this.scale = new THREE.Vector3();
    this.clock = 0;
    parent.add(this.mesh);
    this.sweepUp();
  }

  sweepUp() {
    this.mesh.visible = false;
  }

  blow() {
    const { random, weather: { size, from } } = this;
    for (const bit of this.bits) {
      bit.at.set(...from.map((range) => random.range(...range)));
      bit.turn.set(random.range(-1, 1), random.range(0, 6.3), random.range(-1, 1));
      Object.assign(bit, { spin: random.range(-4, 4), sways: random.range(0, 6.3), size: random.range(...size), lies: false });
    }
    this.mesh.visible = true;
    this.place();
  }

  update(dt) {
    if (!this.mesh.visible) return;
    this.clock += dt;
    const { drift, sways } = this.weather;
    let flying = 0;
    for (const bit of this.bits) {
      if (bit.lies) continue;
      flying++;
      const sway = Math.sin(this.clock * 3.1 + bit.sways) * sways;
      bit.at.x += (drift[0] + sway) * dt;
      bit.at.y += drift[1] * (1 + 0.4 * Math.sin(this.clock * 2.3 + bit.sways * 2)) * dt;
      bit.at.z += drift[2] * dt;
      bit.turn.x += bit.spin * dt;
      bit.turn.z += bit.spin * 0.7 * dt;
      if (bit.at.y < this.floor) this.settle(bit);
    }
    if (flying) this.place();
  }

  settle(bit) {
    bit.lies = true;
    bit.at.y = this.floor;
    bit.turn.set(0, bit.turn.y, 0);
  }

  place() {
    const { matrix, rotation, scale } = this;
    for (let i = 0; i < this.mesh.count; i++) {
      const { at, turn, size } = this.bits[i];
      this.mesh.setMatrixAt(i, matrix.compose(at, rotation.setFromEuler(turn), scale.setScalar(size)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
