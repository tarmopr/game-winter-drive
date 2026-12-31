import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { shared } from './lighting.js';
import { clamp, damp, wrapAngle } from './util.js';
import { PIECES } from './outfit.js';
import { TODO_TASKS } from './todoPages.js';

const RACKS = [
  { name: 'skin', heading: 'Colours' },
  { name: 'body', heading: 'On the car' },
  { name: 'hitch', heading: 'On the trailer' },
];
const LENS = 34;
const CAR = { height: 1.5, aim: 0.75 };
const HITCHED = { behind: 1.55, farther: 1.62 };
const PITCH = { usual: 0.17, lowest: 0.02, highest: 0.85 };
const TURNS = 0.0065;
const STROLLS = 0.09;
const LOWEST_EYE = 0.3;
const FIRST_LOOK = 0.65;
// Somebody holds a lantern up next to the camera, as an evening has little light for looking at colours.
const LANTERN = { aside: 1.9, above: 1.5, closer: 0.80, color: new THREE.Color(34, 27, 18) };

const $ = (id) => document.getElementById(id);
const make = (tag, properties) => Object.assign(document.createElement(tag), properties);
const rackOf = ({ takes: [place] }) => (['skin', 'hitch'].includes(place) ? place : 'body');

// The car turns slowly in front of its open wardrobe, wherever it was left standing.
export class DressingUp {
  constructor(village) {
    this.village = village;
    this.isOpen = false;
    this.chips = new Map(PIECES.map((piece) => [piece, this.chip(piece)]));
    $('wardrobe-racks').append(...RACKS.map((rack) => this.rack(rack)));
    $('close-wardrobe').addEventListener('click', () => this.close());
    this.bindView($('wardrobe-view'));
    addEventListener('resize', () => { this.reach = null; });
  }

  chip(piece) {
    const chip = make('button', { type: 'button' });
    chip.addEventListener('click', () => this.choose(piece));
    return chip;
  }

  rack({ name, heading }) {
    const rack = make('section', {});
    const pieces = make('div', {});
    pieces.append(...PIECES.filter((piece) => rackOf(piece) === name).map((piece) => this.chips.get(piece)));
    rack.append(make('h3', { textContent: heading }), pieces);
    return rack;
  }

  bindView(view) {
    view.addEventListener('pointerdown', ({ pointerId, clientX, clientY }) => {
      view.setPointerCapture(pointerId);
      this.finger = { pointerId, x: clientX, y: clientY };
    });
    view.addEventListener('pointermove', ({ pointerId, clientX, clientY }) => {
      if (this.finger?.pointerId !== pointerId) return;
      this.angle = this.wanted = this.angle - (clientX - this.finger.x) * TURNS;
      this.pitch = clamp(this.pitch + (clientY - this.finger.y) * TURNS, PITCH.lowest, PITCH.highest);
      Object.assign(this.finger, { x: clientX, y: clientY });
    });
    for (const type of ['pointerup', 'pointercancel']) view.addEventListener(type, () => { this.finger = null; });
  }

  open(whenClosed) {
    if (this.isOpen) return;
    this.whenClosed = whenClosed;
    this.isOpen = true;
    this.angle = this.wanted = FIRST_LOOK;
    this.pitch = PITCH.usual;
    this.reach = null;
    this.lampBefore = { position: shared.uVanLampPosition.value.clone(), color: shared.uVanLampColor.value.clone() };
    document.body.classList.add('dressing');
    this.label();
    ([...this.chips.values()].find((chip) => !chip.disabled) ?? $('close-wardrobe')).focus();
    this.run();
  }

  close() {
    this.isOpen = false;
    this.finger = null;
    document.body.classList.remove('dressing');
    const { village } = this;
    village.camera.clearViewOffset();
    shared.uVanLampPosition.value.copy(this.lampBefore.position);
    shared.uVanLampColor.value.copy(this.lampBefore.color);
    village.updateCamera(0, {});
    this.whenClosed();
    village.render();
  }

  press(code) {
    if (code !== 'KeyO') return false;
    this.close();
    return true;
  }

  choose(piece) {
    this.village.outfit.toggle(piece);
    this.wanted = this.angle + wrapAngle(piece.seenFrom - this.angle);
    this.label();
  }

  label() {
    const { outfit, todo } = this.village;
    for (const [piece, chip] of this.chips) {
      const isUnlocked = outfit.isUnlocked(piece);
      chip.disabled = !isUnlocked;
      chip.textContent = isUnlocked ? piece.label : `After ${piece.after} lines`;
      chip.ariaLabel = isUnlocked ? null : `Something new after ${piece.after} lines`;
      if (isUnlocked) chip.setAttribute('aria-pressed', outfit.isOn(piece));
    }
    $('wardrobe-count').textContent = outfit.locked.length ? `${todo.done.size} of ${TODO_TASKS.length} lines done on Muri’s list. The rest will turn up.` : 'That is everything. Muri checked twice.';
  }

  run() {
    let last = performance.now();
    const loop = (now) => {
      if (!this.isOpen) return;
      requestAnimationFrame(loop);
      if (!this.village.pacer.isDue(now)) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.show(dt);
    };
    requestAnimationFrame(loop);
  }

  show(dt) {
    const { village } = this;
    shared.uTime.value += dt;
    village.trailer.update(dt);
    village.puffs.update(dt);
    if (!this.finger) this.wanted += STROLLS * dt;
    this.angle = damp(this.angle, this.wanted, 4, dt);
    this.film(dt);
    village.render();
  }

  // The car stands in whatever part of the screen the wardrobe leaves free.
  film(dt) {
    const { camera, pose, physics, trailer, chase, car: { car: { shape } }, viewport: { x: width, y: height } } = this.village;
    const wardrobe = $('wardrobe-doors').getBoundingClientRect();
    const isBeside = wardrobe.height > height * 0.9;
    const free = isBeside ? { width: width - wardrobe.width, height } : { width, height: height - wardrobe.height };
    camera.fov = LENS;
    camera.setViewOffset(width, height, (width - free.width) / 2, (height - free.height) / 2, width, height);

    const behind = trailer.isHitched ? HITCHED.behind : 0;
    const middle = { x: pose.x - Math.sin(physics.yaw) * behind, z: pose.z - Math.cos(physics.yaw) * behind };
    const tangent = Math.tan(THREE.MathUtils.degToRad(LENS / 2));
    const length = (shape.nose - shape.tail) * (trailer.isHitched ? HITCHED.farther : 1);
    const wanted = Math.max((CAR.height * 0.95) / (tangent * (free.height / height)), (length * 0.62) / (tangent * (free.width / height)));
    const angle = physics.yaw + this.angle;
    const reach = Math.min(wanted, chase.unobstructed(physics.grid, middle, angle + Math.PI, wanted));
    this.reach = this.reach === null ? reach : damp(this.reach, reach, 5, dt);

    const out = Math.cos(this.pitch) * this.reach;
    const eye = new THREE.Vector3(middle.x + Math.sin(angle) * out, pose.y + CAR.aim + Math.sin(this.pitch) * this.reach, middle.z + Math.cos(angle) * out);
    eye.y = Math.max(eye.y, groundHeight(eye.x, eye.z) + LOWEST_EYE);
    camera.up.set(0, 1, 0);
    camera.position.copy(eye);
    camera.lookAt(middle.x, pose.y + CAR.aim, middle.z);
    camera.updateMatrixWorld();
    shared.uVanLampPosition.value.set(middle.x + (eye.x - middle.x) * LANTERN.closer + Math.cos(angle) * LANTERN.aside, eye.y + LANTERN.above, middle.z + (eye.z - middle.z) * LANTERN.closer - Math.sin(angle) * LANTERN.aside);
    shared.uVanLampColor.value.copy(LANTERN.color);
    shared.uSightline.value.w = 0;
  }
}
