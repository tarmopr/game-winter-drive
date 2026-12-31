import * as THREE from 'three';
import { UPRIGHT_BELOW } from './indoors.js';
import { onSheet } from './raffleNumbers.js';
import { lerp, smoothstep } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

const PLATE = { radius: 0.105, rim: 0.014 };
const ROLL = { radius: 0.0115, length: 0.066 };
const LIE = [[-0.052, 0.012, 0.30], [0.002, -0.014, -0.22], [0.054, 0.014, 0.15]];
const SLIP = { width: 0.105, height: 0.152 };
// On an upright phone it is held lower, because the words stand in the middle.
const IN_YOUR_HAND = { wide: { at: v3(0, -0.012, -0.42), size: 1 }, upright: { at: v3(0, -0.070, -0.42), size: 0.8 } };
const [LIFTED_IN, UNROLLED_IN, FALLS_FOR] = [0.65, 0.75, 0.45];

const TINTS = [0xd9b25a, 0xd98a6c, 0x8fb0a0];

// Three rolled tickets on an enamel plate. The one that is pulled comes up to the camera and opens.
export class RaffleTickets {
  constructor(room, place) {
    this.room = room;
    this.root = room.add(new THREE.Group(), place.x, place.y, place.z);
    this.root.add(this.plate());
    this.rolls = LIE.map(([x, z, turn], i) => {
      const roll = this.roll(TINTS[i]);
      roll.position.set(x, 0.012 + ROLL.radius, z);
      roll.rotation.y = Math.PI / 2 + turn;
      this.root.add(roll);
      return roll;
    });
    this.slip = this.buildSlip();
    room.add(this.slip);
    room.castShadowsOf(this.root);
    this.pulled = null;
    this.clear();
  }

  plate() {
    const { radius, rim } = PLATE;
    const profile = [[0.001, 0.004], [radius * 0.72, 0.004], [radius, rim], [radius + 0.004, rim + 0.001], [radius * 0.74, 0.0005], [0.001, 0.0005]].map(([r, y]) => new THREE.Vector2(r, y));
    const group = new THREE.Group().add(new THREE.Mesh(new THREE.LatheGeometry(profile, 40), new THREE.MeshStandardMaterial({ color: 0xe6e4da, roughness: 0.22, side: THREE.DoubleSide })));
    group.add(new THREE.Mesh(new THREE.TorusGeometry(radius + 0.002, 0.0028, 8, 48).rotateX(Math.PI / 2).translate(0, rim, 0), new THREE.MeshStandardMaterial({ color: 0x24407a, roughness: 0.3 })));
    return group;
  }

  roll(tint) {
    const { radius, length } = ROLL;
    const paper = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.94, length, 14).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: tint, roughness: 0.95 }));
    const thread = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.0006, 0.0011, 6, 20).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xa8231c, roughness: 0.8 }));
    return new THREE.Group().add(paper, thread);
  }

  buildSlip() {
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(SLIP.width, SLIP.height), new THREE.MeshStandardMaterial({ map: this.room.materials.numbers.map, roughness: 0.95, side: THREE.DoubleSide }));
    this.outside = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    const curl = new THREE.CylinderGeometry(1, 1, SLIP.width, 14).rotateZ(Math.PI / 2);
    this.curls = [1, -1].map(() => new THREE.Mesh(curl, this.outside));
    this.thread = this.rolls[0].children[1].clone();
    return new THREE.Group().add(this.sheet, ...this.curls, this.thread);
  }

  layOut() {
    for (const roll of this.rolls) roll.visible = true;
  }

  clear() {
    for (const roll of this.rolls) roll.visible = false;
    this.slip.visible = false;
    this.pulled = null;
  }

  pull(index, number, onOpen) {
    const roll = this.rolls[index];
    roll.visible = false;
    this.outside.color.set(TINTS[index]);
    this.pulled = { from: roll.position.clone().add(this.root.position), lay: roll.quaternion.clone(), corners: onSheet(number), clock: 0, onOpen };
    this.slip.visible = true;
  }

  // The paper unrolls both ways from its middle, and shows as much of the print as is open.
  unroll(open) {
    const [[left, bottom], [right], [, top]] = this.pulled.corners;
    const middle = (top + bottom) / 2;
    const [high, low] = [top, bottom].map((edge) => middle + (edge - middle) * open);
    const { uv } = this.sheet.geometry.attributes;
    uv.setXY(0, left, high);
    uv.setXY(1, right, high);
    uv.setXY(2, left, low);
    uv.setXY(3, right, low);
    uv.needsUpdate = true;
    this.sheet.scale.y = open;
    const thick = ROLL.radius * (1 - 0.5 * open);
    this.curls.forEach((curl, i) => {
      curl.scale.set(1, thick, thick);
      curl.position.set(0, (i ? -0.5 : 0.5) * SLIP.height * open, thick * 0.6);
    });
  }

  update(dt) {
    if (!this.pulled) return;
    const { pulled, slip, room, thread } = this;
    pulled.clock += dt;
    const { camera } = room.village;
    const { at, size } = camera.aspect < UPRIGHT_BELOW ? IN_YOUR_HAND.upright : IN_YOUR_HAND.wide;
    const lifted = smoothstep(0, LIFTED_IN, pulled.clock);
    const open = Math.max(0.001, smoothstep(LIFTED_IN, LIFTED_IN + UNROLLED_IN, pulled.clock));
    slip.position.lerpVectors(pulled.from, room.root.worldToLocal(camera.localToWorld(at.clone())), lifted);
    slip.quaternion.copy(pulled.lay).slerp(camera.quaternion, lifted);
    slip.rotateZ(-0.05 * lifted);
    slip.scale.setScalar(lerp(ROLL.length / SLIP.width, size, lifted));
    this.unroll(open);
    const loose = Math.max(0, pulled.clock - LIFTED_IN);
    thread.position.set(0.012 * loose, -4.5 * loose ** 2, 0.02 * loose);
    thread.rotation.x = 3 * loose;
    thread.visible = loose < FALLS_FOR;
    if (open < 1 || !pulled.onOpen) return;
    const { onOpen } = pulled;
    pulled.onOpen = null;
    onOpen();
  }
}
