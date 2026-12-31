import * as THREE from 'three';
import { ABOVE_VILLAGE } from './interior.js';
import { damp } from './util.js';

const CLOSES_IN = 450;
const STAYS_CLOSED = 900;
const REFERENCE_ASPECT = 1.45;
const WIDEST = 78;
const PAD_KEYS = { 0: 'Enter', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
export const UPRIGHT_BELOW = 0.8;
const WIDE_ABOVE = 1.95;

const $ = (id) => document.getElementById(id);
const pause = () => new Promise((resolve) => setTimeout(resolve));

// Takes the player out of the car and into a room, and back again.
export class Indoors {
  constructor(village) {
    this.village = village;
    this.room = null;
    this.isMoving = this.isEntering = false;
    this.eye = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.curtain = $('curtain');
    this.curtain.addEventListener('transitionend', () => this.curtain.classList.contains('on') || this.curtain.classList.remove('shown'));
    village.canvas.addEventListener('pointerdown', () => this.room && !village.halted && this.host.hurry());
  }

  // From the moment the curtain falls until it falls again.
  get isAway() {
    return this.isEntering || this.room !== null;
  }

  // The host runs the visit: startsAt, arrive(room), updateIndoors(dt), press(code), hurry() and leave(). If it moved anything before the room opened, turnBack() puts it back.
  async enter(host, prepare, words) {
    if (this.isAway || this.isMoving) return;
    this.isMoving = this.isEntering = true;
    const { village } = this;
    await this.drawCurtain(words);
    village.sound.stopEngine();
    this.outdoorLamps = village.post.lamps;
    const room = await this.openRoom(prepare).catch((error) => this.stayOutside(host, error));
    Object.assign(this, { room, host, isEntering: false });
    this.nearOutdoors = village.camera.near;
    this.clock = 0;
    document.body.classList.add('indoors');
    this.showView(host.startsAt);
    host.arrive(room);
    this.update(0);
    village.render();
    this.isMoving = false;
    this.curtain.classList.remove('on');
  }

  async openRoom(prepare) {
    const { post, renderer, camera } = this.village;
    const room = await prepare(pause);
    renderer.shadowMap.enabled = true;
    post.lamps = room.lamps;
    await post.compile(room.scene, camera);
    return room;
  }

  // The room did not open, so everything goes back to how it was before the curtain fell.
  stayOutside(host, error) {
    const { post, renderer } = this.village;
    host.turnBack?.();
    post.lamps = this.outdoorLamps;
    renderer.shadowMap.enabled = false;
    this.isMoving = this.isEntering = false;
    this.curtain.classList.remove('on');
    this.village.sound.startEngine();
    throw error;
  }

  async leave(words = this.words) {
    if (!this.room || this.isMoving) return;
    this.isMoving = true;
    const { village, host } = this;
    await this.drawCurtain(words);
    await host.leave();
    village.post.lamps = this.outdoorLamps;
    village.post.contactShade = 1;
    village.renderer.shadowMap.enabled = false;
    Object.assign(this, { room: null, host: null });
    document.body.classList.remove('indoors');
    village.camera.near = this.nearOutdoors;
    village.sound.startEngine();
    village.chase.snap(village.physics, village.pose);
    if (village.ownWork) village.chase.startWatching(village.ownWork);
    this.isMoving = false;
    this.curtain.classList.remove('on');
    village.saveRound();
  }

  // Something heavy changes places while nobody can see it.
  async behindCurtain(words, rearrange) {
    if (this.isAway || this.isMoving) return;
    this.isMoving = true;
    await this.drawCurtain(words);
    rearrange();
    this.village.chase.snap(this.village.physics, this.village.pose);
    await new Promise((resolve) => setTimeout(resolve, STAYS_CLOSED));
    this.isMoving = false;
    this.curtain.classList.remove('on');
  }

  drawCurtain(words) {
    this.words = words;
    $('curtain-et').textContent = words[0];
    $('curtain-en').textContent = words[1];
    this.curtain.classList.add('shown');
    this.curtain.getBoundingClientRect();
    this.curtain.classList.add('on');
    return new Promise((resolve) => setTimeout(resolve, CLOSES_IN));
  }

  showView(name) {
    this.lookAt(name);
    const { eye, aim, fov } = this.view;
    this.eye.set(...eye);
    this.aim.set(...aim);
    this.fov = fov;
    this.film(0);
  }

  // Walks over to another place in the room.
  lookAt(name) {
    this.place = this.room.views[name];
  }

  // Asked for in every frame, because a phone may be turned in the middle of a visit.
  get view() {
    const { place } = this;
    const { aspect } = this.village.camera;
    const variant = aspect < UPRIGHT_BELOW ? place.upright : aspect > WIDE_ABOVE || window.innerHeight < place.wide?.below ? place.wide : null;
    return variant ?? place;
  }

  update(dt) {
    if (!this.room) return;
    this.clock += dt;
    this.pressWithPad();
    this.room.update(dt);
    this.village.post.contactShade = this.room.contactShade;
    this.host.updateIndoors(dt);
    this.film(dt);
  }

  // Returns whether the key did something here.
  press(code) {
    if (!this.room) return false;
    if (this.host.press(code)) return true;
    const hurries = ['Enter', 'Space'].includes(code);
    if (hurries) this.host.hurry();
    return hurries;
  }

  pressWithPad() {
    const pressed = Object.keys(PAD_KEYS).find((button) => this.village.pad?.buttons[button].pressed);
    if (pressed && pressed !== this.padPressed) this.press(PAD_KEYS[pressed]);
    this.padPressed = pressed;
  }

  film(dt) {
    const { camera } = this.village;
    if (this.village.freeCamera) return;
    const { eye, aim, fov } = this.view;
    const glide = (from, to) => damp(from, to, 2.6, dt);
    for (const [i, axis] of ['x', 'y', 'z'].entries()) {
      this.eye[axis] = glide(this.eye[axis], eye[i]);
      this.aim[axis] = glide(this.aim[axis], aim[i]);
    }
    this.fov = glide(this.fov, fov);
    const breath = Math.sin(this.clock * 0.7) * 0.006;
    camera.up.set(0, 1, 0);
    camera.position.set(this.eye.x + Math.sin(this.clock * 0.31) * 0.012, this.eye.y + ABOVE_VILLAGE + breath, this.eye.z);
    camera.lookAt(this.aim.x, this.aim.y + ABOVE_VILLAGE, this.aim.z);
    const narrower = Math.max(1, REFERENCE_ASPECT / camera.aspect);
    camera.fov = Math.min(WIDEST, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.fov / 2)) * narrower)));
    camera.near = 0.05;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
