import * as THREE from 'three';
import { doorLeaf } from './buildings.js';
import { Doorway } from './doorway.js';
import { Hallway } from './hallway.js';
import { houses } from './layout.js';
import { damp } from './util.js';

const OPEN_ANGLE = 1.75;
const [OPENS, SHUTS] = [5, 3.4];
const HITS_FRAME_AT = 0.12;
const LIGHT = { out: 0.80, aside: 0.70, up: 2.10, color: [5.4, 3.5, 1.7], within: 45 };

// The front door of a house for whoever goes in on foot: a doorway with a leaf that swings.
// The door of the house itself stays where it is, behind this one, which is only there while it is open.
export class FrontDoor extends Doorway {
  standsOpen = false;

  constructor(village, house) {
    super(house);
    this.village = village;
    this.angle = this.wanted = 0;
    const { across, floor, from, width, proud } = house.entrance;
    this.root = new THREE.Group();
    this.root.position.set(house.x, house.groundY + floor, house.z);
    this.root.rotation.y = house.yaw;
    const { root: hallway } = new Hallway(house.entrance, houses.indexOf(house) + 1);
    hallway.position.set(across, 0, from + proud);
    this.hinge = new THREE.Group();
    this.hinge.position.set(across - width / 2, 0, from + proud + 0.015);
    this.hinge.add(doorLeaf(village.materials, house));
    this.root.add(hallway, this.hinge);
    this.root.visible = false;
    village.scene.add(this.root);
    const { x, z } = this.before(LIGHT.out, LIGHT.aside);
    this.light = { position: new THREE.Vector3(x, house.groundY + floor + LIGHT.up, z), color: new THREE.Color() };
  }

  get isOpen() {
    return this.wanted > 0;
  }

  update(dt) {
    this.angle = damp(this.angle, this.wanted, this.wanted ? OPENS : SHUTS, dt);
    if (!this.wanted && this.angle < HITS_FRAME_AT) {
      this.whenShut?.();
      this.whenShut = null;
    }
    this.root.visible = this.angle > 0.02;
    this.hinge.rotation.y = -this.angle;
    if (this.root.visible) this.shine();
  }

  shine() {
    const { limelight, physics } = this.village;
    const { position, color } = this.light;
    const distance = Math.hypot(position.x - physics.x, position.z - physics.z);
    if (distance < LIGHT.within) limelight.askForLamp(this, { position, color: color.setRGB(...LIGHT.color).multiplyScalar(this.angle / OPEN_ANGLE), distance });
  }

  // Keeps somebody's feet on the steps. Returns whether the door has just opened for them.
  letIn(position) {
    position.y = this.heightAt(position);
    if (this.wanted || !this.isNear(position)) return false;
    this.open();
    return true;
  }

  open() {
    this.whenShut = null;
    this.wanted = OPEN_ANGLE;
  }

  close(whenShut = null) {
    this.whenShut = whenShut;
    this.wanted = 0;
  }
}
