import * as THREE from 'three';
import { groundHeight, obstacles } from './layout.js';
import { Kit } from './kit.js';
import { addBreakable } from './colliders.js';
import { modelSnowman } from './props.js';
import { Shattering, show } from './shattering.js';

const HOME = { x: -9, z: -36, yaw: -1.2 };

// He is modelled around his own feet, so his bits are first put where he stands.
class FallingSnowman extends Shattering {
  constructor(bits, root) {
    super(bits, []);
    this.root = root;
  }

  comeDown(blow, village) {
    const { matrixWorld } = this.root;
    const turned = new THREE.Matrix3().setFromMatrix4(matrixWorld);
    const moved = new Map();
    const inTheVillage = (bucket) => {
      if (!moved.has(bucket)) moved.set(bucket, { ...bucket, position: [...new THREE.Float32BufferAttribute(bucket.position, 3).applyMatrix4(matrixWorld).array], normal: [...new THREE.Float32BufferAttribute(bucket.normal, 3).applyMatrix3(turned).array] });
      return moved.get(bucket);
    };
    const bits = this.bits.map((ranges) => ranges.map((range) => ({ ...range, bucket: inTheVillage(range.bucket) })));
    const falling = new Shattering(bits, []);
    falling.madeOf = ['snow', 'paint'];
    return falling.comeDown(blow, village);
  }

  get snowyAt() {
    return super.snowyAt.map((at) => at.applyMatrix4(this.root.matrixWorld));
  }
}

export class Snowman {
  constructor(scene, materials) {
    const kit = new Kit();
    kit.setFrame(0, 0, 0, 0);
    this.bits = kit.asPiece(() => modelSnowman(kit));
    this.root = kit.finish(scene, materials);
    this.obstacle = { ...HOME, r: 0.45, kind: 'soft' };
    obstacles.push(this.obstacle);
    this.piece = addBreakable({ kind: 'snowman', solids: [this.obstacle], body: new FallingSnowman(this.bits, this.root) });
    this.stand(HOME);
  }

  get place() {
    return this.obstacle;
  }

  // Whoever moves him also puts him together again.
  stand({ x, z, yaw }, above = 0) {
    this.root.position.set(x, groundHeight(x, z) + above, z);
    this.root.rotation.y = yaw;
    if (!this.piece.isBroken) return;
    this.piece.isBroken = false;
    show(this.bits);
  }

  moveTo(grid, place) {
    grid.remove(this.obstacle);
    Object.assign(this.obstacle, place);
    grid.add(this.obstacle);
    this.stand(place);
  }

  goHome(grid) {
    if (this.obstacle.x !== HOME.x || this.obstacle.z !== HOME.z) this.moveTo(grid, HOME);
  }

  save() {
    const { x, z, yaw } = this.obstacle;
    return { x, z, yaw };
  }
}
