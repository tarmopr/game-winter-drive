import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { villageMaterial, shared } from './lighting.js';
import { DRIVER } from './driverFigure.js';
import { Villager, AT_EASE } from './villager.js';
import { Animal } from './animals.js';
import { Way } from './way.js';
import { clamp, damp, lerp, wrapAngle } from './util.js';

const PACE = 1.75;
const FARTHEST = 6.2;
const MURI_AHEAD = 1.15;
const MURI_BESIDE = 0.55;
const IN_FILE_WITHIN = 1.8;
const FILMED_FROM = { out: 5.4, side: 2.9, up: 1.5 };
const FOV = { wide: 40, upright: 60 };
const EYES_SEEN_FROM = 5;

// The last few steps from the car to a door, on foot: the driver, and Muri a little ahead.
export class Stroll {
  constructor(scene, village) {
    this.village = village;
    this.hero = new Villager(villageMaterial({ vertexColors: true, roughness: 0.9 }, { wrap: 0.32, ambient: 1.6 }), DRIVER);
    this.muri = new Animal('hound');
    this.eye = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.isGoing = false;
    for (const { root } of [this.hero, this.muri]) {
      root.visible = false;
      scene.add(root);
    }
    village.canvas.addEventListener('pointerdown', () => village.halted || this.hurry());
  }

  get roots() {
    return [this.hero.root, this.muri.root];
  }

  // The doorstep knows its own way in: middle, outward, wayFrom(place), heightAt(place), isNear(place), open() and close(). It may have a filmedFrom of its own.
  to(doorstep, then) {
    const { physics } = this.village;
    this.doorstep = doorstep;
    this.then = then;
    this.way = new Way([{ x: physics.x, z: physics.z }, ...doorstep.wayFrom(physics)]);
    this.travelled = Math.max(0, this.way.length - FARTHEST);
    this.clock = 0;
    this.isOpen = false;
    this.settleCamera();
    this.walkers = [this.stand(this.hero, 0), this.stand(this.muri, MURI_AHEAD)];
    this.show(true);
    this.aim.copy(this.hero.root.position).setY(this.hero.root.position.y + 1);
  }

  show(isGoing) {
    this.isGoing = isGoing;
    this.village.car.occupants.cab.visible = !isGoing;
    for (const root of this.roots) root.visible = isGoing;
    document.body.classList.toggle('strolling', isGoing);
  }

  // Films from the side they do not come from.
  settleCamera() {
    const { middle, outward, filmedFrom } = this.doorstep;
    const across = { x: outward.z, z: -outward.x };
    const start = this.way.at(this.travelled);
    const side = Math.sign((start.x - middle.x) * across.x + (start.z - middle.z) * across.z) || 1;
    const from = { ...FILMED_FROM, ...filmedFrom };
    const { out, up } = from;
    const aside = -side * from.side;
    this.eye.set(middle.x + outward.x * out + across.x * aside, 0, middle.z + outward.z * out + across.z * aside);
    this.eye.y = groundHeight(this.eye.x, this.eye.z) + up;
  }

  stand(walker, ahead) {
    const placed = { walker, ahead, heading: this.way.at(this.travelled + ahead).heading, y: null };
    this.place(placed, 1);
    return placed;
  }

  place(placed, dt) {
    const { walker: { root }, ahead } = placed;
    const travelled = Math.min(this.way.length, this.travelled + ahead);
    const { x, z, heading } = this.way.at(travelled);
    const beside = ahead ? MURI_BESIDE * clamp((this.way.length - travelled) / IN_FILE_WITHIN, 0, 1) : 0;
    placed.heading += wrapAngle(heading - placed.heading) * (1 - Math.exp(-7 * dt));
    const at = { x: x + Math.cos(heading) * beside, z: z - Math.sin(heading) * beside };
    const height = this.doorstep.heightAt(at);
    placed.y = placed.y === null ? height : damp(placed.y, height, 14, dt);
    root.position.set(at.x, placed.y, at.z);
    root.rotation.y = placed.heading;
    return { ...at, hasArrived: travelled >= this.way.length };
  }

  update(dt) {
    if (!this.isGoing) return;
    this.clock += dt;
    this.travelled += PACE * dt;
    const [hero, muri] = this.walkers;
    const { x, z } = this.place(hero, dt);
    this.hero.wanted = { ...AT_EASE, nod: 0.06 };
    if (this.hero.update(dt, PACE)) this.step(x, z, hero.heading);
    const dog = this.place(muri, dt);
    this.muri.animate(dt, PACE, 0.5 * Math.sin(this.clock * 1.7), EYES_SEEN_FROM);
    this.muri.tail.rotation.y = 0.55 * Math.sin(this.clock * 13);
    this.muri.root.visible = !dog.hasArrived;
    if (!this.isOpen && [dog, { x, z }].some((place) => this.doorstep.isNear(place))) {
      this.isOpen = true;
      this.doorstep.open();
      this.village.sound.creak();
    }
    if (this.travelled >= this.way.length) this.arrive();
  }

  step(x, z, heading) {
    const isOnBoards = this.doorstep.heightAt({ x, z }) > groundHeight(x, z) + 0.1;
    this.village.sound.bareFoot(isOnBoards);
    if (!isOnBoards) this.village.tracks.stampPrint(x, z, heading, 0.26, 0.10);
  }

  stop() {
    if (!this.isGoing) return;
    this.show(false);
    this.doorstep.close();
  }

  // Whoever is cold may skip the walk.
  hurry() {
    if (this.isGoing) this.arrive();
  }

  arrive() {
    this.stop();
    this.then();
  }

  film(dt, camera, viewport) {
    const { position } = this.hero.root;
    const { middle } = this.doorstep;
    for (const [axis, wanted] of [['x', lerp(position.x, middle.x, 0.35)], ['y', position.y + 1.05], ['z', lerp(position.z, middle.z, 0.35)]]) this.aim[axis] = damp(this.aim[axis], wanted, 3, dt);
    camera.up.set(0, 1, 0);
    camera.position.copy(this.eye);
    camera.lookAt(this.aim);
    camera.fov = viewport.x < viewport.y ? FOV.upright : FOV.wide;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    shared.uSightline.value.w = 0;
  }
}
