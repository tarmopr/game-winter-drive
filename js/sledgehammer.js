import * as THREE from 'three';

const [LONG, BLOW_EVERY, FALLS_IN] = [1.02, 0.66, 0.13];
const [RAISED, RESTS, BOUNCES] = [1.05, 0.30, 0.09];
const LIFTS_UNTIL = 0.74;

// The big hammer in your own hands. Nobody sees who holds it.
export class Sledgehammer {
  constructor(room, at) {
    this.root = new THREE.Group();
    const ash = new THREE.MeshStandardMaterial({ color: 0x7d5a34, roughness: 0.7 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a8680, roughness: 0.34, metalness: 0.85 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.019, LONG + 0.56, 12).rotateX(-Math.PI / 2).translate(0, 0, 0.22 - LONG / 2), ash);
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.165, 0.070, 1, 1, 1).translate(0, 0, -LONG), steel);
    const faces = [-1, 1].map((s) => new THREE.Mesh(new THREE.CylinderGeometry(s > 0 ? 0.030 : 0.036, s > 0 ? 0.036 : 0.030, 0.022, 20).translate(0, s * 0.093, -LONG), steel));
    this.root.add(handle, block, ...faces);
    this.root.position.copy(at).add(new THREE.Vector3(0.06, 0.125, LONG));
    this.root.rotation.y = -0.05;
    this.root.visible = false;
    room.root.add(this.root);
  }

  strike(blows, onHit, onEnd) {
    Object.assign(this, { blows, onHit, onEnd, clock: 0, hits: 0 });
    this.root.visible = true;
    this.root.rotation.x = RESTS;
  }

  update(dt) {
    if (!this.root.visible) return;
    this.clock += dt;
    const into = this.clock / BLOW_EVERY;
    const at = into - Math.floor(into);
    const falls = FALLS_IN / BLOW_EVERY;
    const isOver = into >= this.blows;
    const from = this.hits ? BOUNCES : RESTS;
    this.root.rotation.x = isOver ? BOUNCES + (RESTS - BOUNCES) * Math.min(1, (into - this.blows) * 2)
      : at < LIFTS_UNTIL ? from + (RAISED - from) * Math.sin((at / LIFTS_UNTIL) * Math.PI / 2)
        : RAISED * (1 - Math.min(1, (at - LIFTS_UNTIL) / falls) ** 2);
    if (this.hits < this.blows && into >= this.hits + LIFTS_UNTIL + falls) {
      this.hits++;
      this.onHit();
    }
    if (into < this.blows + 0.5) return;
    this.root.visible = false;
    this.onEnd();
  }
}
