import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { villageMaterial, shared } from './lighting.js';
import { DRIVER } from './driverFigure.js';
import { Villager, AT_EASE } from './villager.js';
import { Animal } from './animals.js';
import { ContactShadows } from './contactShadows.js';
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
const MURI_LEAVES_POST = 2.2;
const CLEAR_OF_CAR = 0.4;
const SHADES = { hero: { width: 0.72, length: 0.62, x: 0, z: 0.04 }, muri: { width: 0.50, length: 1.05, x: 0, z: 0 } };

// The last few steps from the car to a door, on foot: the driver, and Muri a little ahead.
export class Stroll {
  constructor(scene, village) {
    this.village = village;
    this.hero = new Villager(villageMaterial({ vertexColors: true, roughness: 0.9 }, { wrap: 0.32, ambient: 1.6 }), DRIVER);
    this.muri = new Animal('hound');
    this.eye = new THREE.Vector3();
    this.besideWay = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.isGoing = false;
    this.whileInside = null;
    this.act = null;
    for (const [{ root }, shade] of [[this.hero, SHADES.hero], [this.muri, SHADES.muri]]) {
      root.add(new ContactShadows([shade]).mesh);
      root.visible = false;
      scene.add(root);
    }
    village.canvas.addEventListener('pointerdown', () => village.halted || this.hurry());
  }

  get roots() {
    return [this.hero.root, this.muri.root];
  }

  // The doorstep knows its own way in: middle, outward, wayFrom(place), heightAt(place), isNear(place), open() and close(). It may have a filmedFrom of its own, and one that standsOpen is never opened.
  to(doorstep, then) {
    this.doorstep = doorstep;
    this.then = then;
    const steps = doorstep.wayFrom(this.village.physics);
    const fromCar = this.pastCar(steps[0]);
    this.way = new Way([...fromCar, ...steps]);
    this.travelled = Math.max(0, this.way.length - FARTHEST);
    this.goal = this.way.length;
    this.clock = 0;
    this.isOpen = doorstep.standsOpen ?? false;
    this.settleCamera();
    const { guardedFrom } = doorstep;
    const muriWay = guardedFrom ? new Way([...fromCar, ...steps.slice(0, -2), guardedFrom]) : this.way;
    this.walkers = [this.stand(this.hero, this.way, 0), this.stand(this.muri, muriWay, MURI_AHEAD)];
    this.show(true);
    this.aimAtHero();
  }

  // Along the side of the car that the door is on, and round its corner if the door is straight ahead.
  pastCar(goal) {
    const { x, z, yaw, dynamics: { stance: { reach } } } = this.village.physics;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const [dx, dz] = [goal.x - x, goal.z - z];
    const [ahead, left] = [dx * sin + dz * cos, dx * cos - dz * sin];
    const beside = Math.sign(left || 1) * (reach.aside + CLEAR_OF_CAR);
    const at = (along) => ({ x: x + sin * along + cos * beside, z: z + cos * along - sin * beside });
    this.murisSide = Math.sign(beside) * (ahead < 0 ? -1 : 1);
    if (Math.abs(left) > Math.abs(beside)) return [at(0)];
    return [at(0), at(ahead > 0 ? reach.front + CLEAR_OF_CAR : -reach.back - CLEAR_OF_CAR)];
  }

  aimAtHero() {
    const { x, y, z } = this.hero.root.position;
    this.aim.set(x, y + 1, z);
  }

  // Gone in for a moment: the camera waits outside, and Muri where the doorstep says, in guardedFrom and watched. hurry: what a tap does meanwhile. calledAway: what to do when the walk ends before anybody has come out.
  stay(meanwhile) {
    const { guardedFrom: { x, z, heading } } = this.doorstep;
    this.show(true);
    this.whileInside = meanwhile;
    this.eye.copy(this.doorstep.watched.from);
    this.aim.copy(this.doorstep.watched.at);
    this.hero.root.visible = false;
    this.muri.root.position.set(x, groundHeight(x, z), z);
    this.muri.root.rotation.y = heading;
    this.muri.seated = 1;
  }

  // The same way to the car again.
  back(then) {
    const [hero, muri] = this.walkers;
    const { x, z } = this.muri.root.position;
    this.whileInside = null;
    this.muri.seated = 0;
    this.then = then;
    const steps = this.doorstep.wayFrom(this.village.physics);
    this.way = hero.way = muri.way = new Way([...steps.toReversed(), ...this.pastCar(steps[0]).reverse()]);
    this.murisSide *= -1;
    this.travelled = 0;
    this.goal = Math.min(this.way.length, FARTHEST);
    hero.heading = this.way.at(0).heading;
    this.place(muri, 0);
    muri.strays = { x: x - this.muri.root.position.x, z: z - this.muri.root.position.z };
    this.show(true);
    this.isOpen = true;
    this.place(hero, 1);
    this.eye.copy(this.besideWay);
    this.aimAtHero();
  }

  // Somebody else has use for the two of them: update(dt), eye, aim, fov, seen for what no branch may hide, and calledAway() when it has to stop.
  play(act) {
    this.act = act;
    this.show(true);
  }

  leaveStage() {
    this.act = null;
    this.show(false);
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
    this.besideWay.copy(this.eye);
  }

  stand(walker, way, ahead) {
    const placed = { walker, way, ahead, heading: way.at(this.travelled + ahead).heading, y: null, strays: { x: 0, z: 0 } };
    this.place(placed, 1);
    return placed;
  }

  place(placed, dt) {
    const { walker: { root }, way, ahead, strays } = placed;
    const travelled = Math.min(way.length, this.travelled + ahead);
    const hasArrived = travelled >= way.length;
    const { x, z, heading: along } = way.at(travelled);
    const heading = hasArrived ? way.points.at(-1).heading ?? along : along;
    const beside = ahead ? this.murisSide * MURI_BESIDE * clamp((way.length - travelled) / IN_FILE_WITHIN, 0, 1) : 0;
    placed.heading += wrapAngle(heading - placed.heading) * (1 - Math.exp(-7 * dt));
    for (const axis of ['x', 'z']) strays[axis] = damp(strays[axis], 0, MURI_LEAVES_POST, dt);
    const at = { x: x + Math.cos(along) * beside + strays.x, z: z - Math.sin(along) * beside + strays.z };
    const height = this.doorstep.heightAt(at);
    placed.y = placed.y === null ? height : damp(placed.y, height, 14, dt);
    root.position.set(at.x, placed.y, at.z);
    root.rotation.y = placed.heading;
    return { ...at, hasArrived };
  }

  update(dt) {
    if (!this.isGoing) return;
    if (this.act) {
      this.act.update(dt);
      return;
    }
    this.clock += dt;
    if (this.whileInside) {
      this.guard(dt);
      return;
    }
    this.travelled += PACE * dt;
    const [hero, muri] = this.walkers;
    const { x, z } = this.place(hero, dt);
    this.hero.wanted = { ...AT_EASE, nod: 0.06 };
    if (this.hero.update(dt, PACE)) this.step(x, z, hero.heading);
    const dog = this.place(muri, dt);
    const isOnGuard = dog.hasArrived && muri.way !== this.way;
    this.muri.seated = isOnGuard ? 1 : 0;
    this.muri.animate(dt, isOnGuard ? 0 : PACE, 0.5 * Math.sin(this.clock * 1.7), EYES_SEEN_FROM);
    this.muri.tail.rotation.y = 0.55 * Math.sin(this.clock * 13);
    this.muri.root.visible = isOnGuard || !dog.hasArrived;
    if (!this.isOpen && [dog, { x, z }].some((place) => this.doorstep.isNear(place))) {
      this.isOpen = true;
      this.doorstep.open();
      this.village.sound.creak();
    }
    if (this.travelled >= this.goal) this.arrive();
  }

  guard(dt) {
    this.muri.animate(dt, 0, 0.7 * Math.sin(this.clock * 0.6), EYES_SEEN_FROM);
    this.muri.tail.rotation.y = 0.3 * Math.sin(this.clock * 6);
  }

  step(x, z, heading) {
    const isOnBoards = this.doorstep.heightAt({ x, z }) > groundHeight(x, z) + 0.1;
    this.village.sound.bareFoot(isOnBoards);
    if (!isOnBoards) this.village.tracks.stampPrint(x, z, heading, 0.26, 0.10);
  }

  stop() {
    if (!this.isGoing) return;
    if (this.act) {
      const { act } = this;
      this.leaveStage();
      act.calledAway();
      return;
    }
    const { whileInside } = this;
    this.whileInside = null;
    this.muri.seated = 0;
    this.show(false);
    this.doorstep.close();
    whileInside?.calledAway();
  }

  // Whoever is cold may skip the walk.
  hurry() {
    if (this.act) return;
    if (this.whileInside) this.whileInside.hurry();
    else if (this.isGoing) this.arrive();
  }

  arrive() {
    this.stop();
    this.then();
  }

  film(dt, camera, viewport) {
    if (this.act) {
      const { eye, aim, fov, seen } = this.act;
      this.shoot(camera, eye, aim, fov);
      shared.uSightline.value.set(seen.x, seen.y, seen.z, 1);
      return;
    }
    const { position } = this.hero.root;
    const { middle } = this.doorstep;
    if (!this.whileInside) for (const [axis, wanted] of [['x', lerp(position.x, middle.x, 0.35)], ['y', position.y + 1.05], ['z', lerp(position.z, middle.z, 0.35)]]) this.aim[axis] = damp(this.aim[axis], wanted, 3, dt);
    this.shoot(camera, this.eye, this.aim, viewport.x < viewport.y ? FOV.upright : FOV.wide);
  }

  shoot(camera, eye, aim, fov) {
    camera.up.set(0, 1, 0);
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    shared.uSightline.value.w = 0;
  }
}
