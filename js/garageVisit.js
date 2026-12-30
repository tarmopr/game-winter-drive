import * as THREE from 'three';
import { CARS } from './cars.js';
import { shared } from './lighting.js';
import { ABOVE_VILLAGE } from './interior.js';
import { GarageRoom } from './garageRoom.js';
import { damp } from './util.js';

const NAME = ['Garaaž', 'The garage'];
const COVERED = ['Lina all', 'Under the sheet'];
const TURNS = 0.16;
const FIRST_LOOK = 0.62;
const DRAG = 0.0085;
const RESTS_AFTER_DRAG = 3;
const LIGHTS_OUT = 190;
const BLINKS = [0.10, 0.22, 0.34, 0.50];
const ADMIRES_FOR = 0.75;
const BEFORE_PULLING = 0.8;
// Black would divide by zero in the shader, so this is a moon nobody can see.
const NO_MOON = 1e-5;
const LAMPLIGHT = { uMoonColor: [NO_MOON, NO_MOON, NO_MOON], uSkyUp: [0.10, 0.092, 0.080], uSkySide: [0.075, 0.068, 0.058], uGroundBounce: [0.045, 0.038, 0.030], uSunriseGlow: [0, 0, 0], uVanLampColor: [0, 0, 0] };

const $ = (id) => document.getElementById(id);

// Choosing a car: one at a time on the turntable, the ones not earned yet under a sheet.
export class GarageVisit {
  constructor(village) {
    this.village = village;
    this.upright = new THREE.Vector3(0, 1, 0);
    this.pose = { x: 0, z: 0, y: 0, orientation: new THREE.Quaternion(), bodyPitch: 0, bodyRoll: 0, bodyHeave: 0, steer: 0.30, suspension: [0, 0, 0, 0], spin: [0, 0, 0, 0] };
    for (const id of ['garage-door', 'title-garage']) $(id).addEventListener('click', () => this.open());
    $('garage-previous').addEventListener('click', () => this.step(-1));
    $('garage-next').addEventListener('click', () => this.step(1));
    $('garage-take').addEventListener('click', () => this.take());
    $('garage-leave').addEventListener('click', () => this.goOut());
    $('garage-places').append(...CARS.map(() => document.createElement('i')));
    this.listenForDrags(village.canvas);
  }

  listenForDrags(canvas) {
    let from = null;
    canvas.addEventListener('pointerdown', ({ clientX, pointerId }) => {
      if (!this.room) return;
      from = clientX;
      canvas.setPointerCapture(pointerId);
    });
    canvas.addEventListener('pointermove', ({ clientX }) => {
      if (!this.room || from === null) return;
      this.angle += (clientX - from) * DRAG;
      this.turnsAgainAt = this.clock + RESTS_AFTER_DRAG;
      from = clientX;
    });
    for (const ending of ['pointerup', 'pointercancel']) canvas.addEventListener(ending, () => { from = null; });
  }

  open() {
    const { village } = this;
    if (village.indoors.isAway || village.indoors.isMoving) return;
    village.stroll.stop();
    if (village.game.state === 'title') village.tour.end();
    else village.driveOn();
    village.indoors.enter(this, async (pause) => {
      const room = this.builtRoom ??= await GarageRoom.build(village, pause);
      this.moveIn(room);
      return room;
    }, NAME);
  }

  // The car's own paint is lit by the village, so the garage borrows the village's lights and gives them back.
  moveIn(room) {
    const { car } = this.village;
    this.room = room;
    this.arrivedIn = car.car;
    this.borrowed = Object.keys(LAMPLIGHT).map((name) => [shared[name].value, shared[name].value.clone()]);
    for (const [name, color] of Object.entries(LAMPLIGHT)) shared[name].value.setRGB(...color);
    this.outdoorReflections = car.environment;
    car.reflect(room.scene.environment);
    room.castShadowsOf(car.root);
    room.scene.add(car.root);
    Object.assign(this, { angle: FIRST_LOOK, speed: 0, clock: 0, turnsAgainAt: 0, blinksFrom: null, leavesAt: Infinity, pullsAt: Infinity });
    this.show(CARS.indexOf(car.car));
    this.placeCar();
  }

  arrive() {
    document.body.classList.add('in-garage');
    this.village.sound.lightSwitch();
  }

  get car() {
    return CARS[this.index];
  }

  get startsAt() {
    return this.car.garage.view;
  }

  get isEarned() {
    return this.village.garage.isEarned(this.car);
  }

  async step(direction) {
    if (this.isSwapping || this.leavesAt < Infinity || this.village.indoors.isMoving) return;
    const { village } = this;
    this.isSwapping = true;
    document.body.classList.add('lights-out');
    village.sound.lightSwitch();
    await new Promise((resolve) => setTimeout(resolve, LIGHTS_OUT));
    this.show((this.index + direction + CARS.length) % CARS.length);
    this.placeCar();
    village.indoors.showView(this.startsAt);
    await village.post.compile(this.room.scene, village.camera);
    village.render();
    document.body.classList.remove('lights-out');
    village.sound.lightSwitch();
    this.isSwapping = false;
  }

  show(index) {
    const { car: model, garage } = this.village;
    this.index = index;
    const { car, isEarned, room } = this;
    const isNew = isEarned && garage.isNew(car);
    room.makeRoomFor(car);
    if (isEarned) {
      model.change(car);
      room.castShadowsOf(model.root);
    }
    model.root.visible = isEarned && !isNew;
    this.pullsAt = isNew ? this.clock + BEFORE_PULLING : Infinity;
    if (isEarned && !isNew) room.uncover();
    else room.cover(car);
    this.label();
  }

  label() {
    const { car, isEarned } = this;
    const [title, subtitle] = isEarned ? [car.name, car.english] : COVERED;
    const [estonian, english] = isEarned ? car.about : car.key.clue;
    $('garage-name').textContent = title;
    $('garage-english').textContent = subtitle;
    $('garage-et').textContent = estonian;
    $('garage-en').textContent = english;
    const { drive, horses, mass } = car.dynamics;
    $('garage-drive-et').textContent = drive.name[0];
    $('garage-drive-en').textContent = `${drive.name[1]}, ${horses} hp, ${mass} kg`;
    $('garage-take').hidden = !isEarned;
    $('garage').classList.toggle('locked', !isEarned);
    [...$('garage-places').children].forEach((place, i) => {
      place.classList.toggle('here', i === this.index);
      place.classList.toggle('open', this.village.garage.isEarned(CARS[i]));
    });
  }

  take() {
    if (!this.isEarned || this.isSwapping || this.leavesAt < Infinity) return;
    const { garage, sound } = this.village;
    garage.choose(this.car);
    garage.hasShown(this.car);
    this.arrivedIn = this.car;
    this.blinksFrom = this.clock;
    this.leavesAt = this.clock + ADMIRES_FOR;
    sound.horn({ strength: 0.5 });
  }

  goOut() {
    if (this.isSwapping || this.leavesAt < Infinity) return;
    this.village.indoors.leave();
  }

  press(code) {
    if (code === 'ArrowLeft' || code === 'KeyA') this.step(-1);
    else if (code === 'ArrowRight' || code === 'KeyD') this.step(1);
    else if (code === 'Enter' || code === 'Space') this.take();
    else if (['Escape', 'KeyG'].includes(code)) this.goOut();
    else return false;
    return true;
  }

  hurry() {}

  updateIndoors(dt) {
    this.clock += dt;
    this.speed = damp(this.speed, this.clock > this.turnsAgainAt ? TURNS : 0, 3, dt);
    this.angle += this.speed * dt;
    if (this.clock > this.pullsAt) this.reveal();
    this.placeCar();
    if (this.clock > this.leavesAt) {
      this.leavesAt = Infinity;
      this.village.indoors.leave();
    }
  }

  reveal() {
    const { car: model, garage, sound } = this.village;
    this.pullsAt = Infinity;
    model.root.visible = true;
    this.room.pullSheet();
    garage.hasShown(this.car);
    sound.whoosh();
    sound.chime();
  }

  placeCar() {
    const { car, passenger } = this.village;
    const { pose, angle, clock } = this;
    pose.y = ABOVE_VILLAGE + this.room.stage.position.y;
    pose.z = this.room.stage.position.z;
    pose.orientation.setFromAxisAngle(this.upright, angle);
    this.room.stage.rotation.y = angle;
    car.pose(pose, { ...passenger.pose, sleep: 0, yaw: 0.5 * Math.sin(clock * 0.5), roll: 0.12 * Math.sin(clock * 0.83) });
    const isLit = this.blinksFrom !== null && BLINKS.filter((at) => clock - this.blinksFrom > at).length % 2 === 1;
    car.setLamps({ low: isLit, high: false, brake: false, reversing: false });
    car.materials.aurora.uniforms.uLevel.value = 1;
  }

  async leave() {
    const { village } = this;
    const { car, physics, scene } = village;
    document.body.classList.remove('in-garage');
    this.room.uncover();
    for (const [lent, own] of this.borrowed) lent.copy(own);
    if (car.car !== this.arrivedIn) car.change(this.arrivedIn);
    car.reflect(this.outdoorReflections);
    car.root.visible = true;
    scene.add(car.root);
    this.room = null;
    physics.placeAt(physics.x, physics.z, physics.yaw);
    village.pose = physics.snapshot();
    car.pose(village.pose, village.passenger.pose);
    car.setLamps({ low: village.headlights, high: village.highBeam, brake: false, reversing: false });
    village.renderer.shadowMap.enabled = false;
    await village.post.compile(scene, village.camera);
  }
}
