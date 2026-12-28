import * as THREE from 'three';
import { groundHeight, obstacles } from './layout.js';
import { Kit } from './kit.js';
import { modelSnowman } from './props.js';

const HOME = { x: -9, z: -36, yaw: -1.2 };

export class Snowman {
  constructor(scene, materials) {
    const kit = new Kit();
    kit.setFrame(0, 0, 0, 0);
    modelSnowman(kit);
    this.root = kit.finish(scene, materials);
    this.obstacle = { ...HOME, r: 0.45, kind: 'soft' };
    obstacles.push(this.obstacle);
    this.stand(HOME);
  }

  get place() {
    return this.obstacle;
  }

  stand({ x, z, yaw }, above = 0) {
    this.root.position.set(x, groundHeight(x, z) + above, z);
    this.root.rotation.y = yaw;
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
