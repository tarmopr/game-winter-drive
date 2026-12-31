import * as THREE from 'three';
import { makeFlare } from './flare.js';
import { Eyelids } from './occupants.js';
import { standOnGround } from './standing.js';
import { VehicleModel } from './vehicleModel.js';
import { AT_EASE, SKIN, Villager } from './villager.js';
import { clamp, damp } from './util.js';
import { FULL_TURN, MOST_SETTLED } from './wipers.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const DRAWN_WITHIN = 125;
const FIGURE_WITHIN = 60;
const TRACKS_WITHIN = 70;
const SHINES_WITHIN = 75;
const JACKET = 0.12;
const DRIVER = { size: 0.84, headAt: 1.09, z: -0.03 };
const HEAD_ABOVE_FEET = 1.635;
const HANDS_AT = [0.55, 2.59];
const SITS = { ...AT_EASE, sit: 1, lean: 0.02, knees: 0.75 };
const HELLO = { forward: 1.75, out: 0.12, bend: 1.25, inward: -0.2 };
const NECK_TURNS = 1.35;
const BESIDE_WINDOW = { driver: v3(1.70, 0.04, 0.42), passenger: v3(-1.62, 0.02, 0.22) };
const BETWEEN_CARS = 0.95;
const LAMPS_AT = v3(0, 1.25, 4.6);
const LAMP_COLOR = new THREE.Color(9.4, 7.8, 5.4);
const GLOW = 0.32;
const CASTS = { height: 0.78, half: 0.52, withinWidth: 0.07, withinLength: 0.20 };
const DOME_SHINES_FROM = v3(0.73, 1.28, 0.10);
const DOME_COLOR = new THREE.Color(2.6, 1.75, 0.95);
const LAMPS_COME_ON = 6;
const DOME_COMES_ON = 7;
const WINDS_DOWN = 5;
const RUTS = { steps: 10, step: 1.1, laidWithin: 20, goneBeyond: 45 };
const DAZZLE = { size: 0.75, perMetre: 0.022, light: new THREE.Color(6.5, 5.5, 4.1), narrow: 3, inFront: 0.10 };
const SWEEPS_IN = 1.9;

// The box that stands in for the car where its shadow falls.
const shadowOf = ({ nose, tail, plan: { halfWidth } }) => ({ centre: v3(0, CASTS.height, (nose + tail) / 2), half: v3(halfWidth - CASTS.withinWidth, CASTS.half, (nose - tail) / 2 - CASTS.withinLength) });

// A car from the garage with its owner at the wheel.
export class NeighbourCar {
  constructor(scene, village, { car, outfit }, trackSlots) {
    Object.assign(this, { village, trackSlots });
    this.model = new VehicleModel(village.environment, car);
    this.root = this.model.root;
    this.casts = shadowOf(car.shape);
    this.exhaust = v3(car.pipe.x, car.pipe.y, car.pipe.z ?? car.shape.tail - 0.01);
    this.driver = new Villager(this.model.materials.figure, { ...outfit, length: JACKET });
    this.eyelids = new Eyelids(this.driver.head, this.model.materials.figure, SKIN);
    this.windows = { driver: 0, passenger: 0 };
    this.paint(car.paints[0]);
    this.isDoorOpen = false;
    this.takeSeat();
    this.flares = [1, -1].map((side) => {
      const flare = makeFlare();
      flare.position.set(side * car.lamps.x, car.lamps.y, car.shape.nose + DAZZLE.inFront);
      this.model.coachRoot.add(flare);
      return flare;
    });
    this.glow = { position: v3(0, -99, 0), color: new THREE.Color(0, 0, 0) };
    village.post.lamps.push(this.glow);
    this.lamps = this.brakes = this.dome = 0;
    this.sweep = { phase: 0, turned: 0, before: MOST_SETTLED, resting: 0, seconds: SWEEPS_IN };
    scene.add(this.root);
  }

  takeSeat() {
    const { driver, model, model: { car: { seats } } } = this;
    model.coachRoot.add(driver.root);
    driver.root.scale.setScalar(DRIVER.size);
    driver.placeAt(seats.driver, DRIVER.headAt - HEAD_ABOVE_FEET * DRIVER.size + seats.lift, DRIVER.z + seats.ahead, 0);
    driver.wanted = SITS;
    driver.update(9);
    const { x, y, z, tilt, radius } = model.wheelSeenFromStreet;
    this.hands = HANDS_AT.map((angle, i) => {
      const up = Math.sin(angle) * radius;
      return driver.reachFor(i, model.coachRoot.localToWorld(v3(x + Math.cos(angle) * radius, y + seats.lift + up * Math.cos(tilt), z + seats.ahead + up * Math.sin(tilt))), 0.2);
    });
  }

  get isDrawn() {
    return this.root.visible;
  }

  paint(color) {
    this.paintedIn = color;
    this.model.paint(color);
  }

  // As on a map.
  get color() {
    return `#${this.paintedIn.toString(16).padStart(6, '0')}`;
  }

  // Where the driver's head is, in the car or out of it.
  get face() {
    return this.driver.head.getWorldPosition(v3(0, 0, 0));
  }

  // Through which window the talk goes.
  get talksThrough() {
    const { x, y, z } = this.village.physics;
    return this.root.worldToLocal(v3(x, y, z)).x > 0 ? 'driver' : 'passenger';
  }

  // From halfway between the two cars, about as high as the driver's eyes. Any higher or farther off, and one of the roofs is in the way.
  get seenFrom() {
    const { x, y, z } = this.village.physics;
    const halfway = this.root.worldToLocal(v3(x, y, z)).x / 2;
    const eye = BESIDE_WINDOW[this.talksThrough].clone();
    eye.x = Math.sign(eye.x) * clamp(Math.abs(halfway), BETWEEN_CARS, Math.abs(eye.x));
    eye.y += DRIVER.headAt + this.model.car.seats.lift;
    return this.root.localToWorld(eye);
  }

  get stance() {
    return this.model.car.dynamics.stance;
  }

  place({ x, z, yaw }) {
    standOnGround(this.root, { x, z, yaw, axles: this.stance.axles, aside: this.stance.halfTrack });
    this.model.follow();
  }

  hide() {
    this.root.visible = false;
    this.glow.color.setScalar(0);
  }

  // traveller: how it moves. Then whether somebody is in it, whether the lamps are on, whether a hand is up, whether the driver talks to the player, and with closed eyes.
  live(dt, traveller, { isManned, hasLampsOn, isGreeting, isTalking, areEyesShut }) {
    const { camera, physics } = this.village;
    const { body, speed } = traveller;
    this.root.visible = Math.hypot(camera.position.x - body.x, camera.position.z - body.z) < DRAWN_WITHIN;
    if (!this.root.visible) {
      this.glow.color.setScalar(0);
      return;
    }
    const distance = Math.hypot(physics.x - body.x, physics.z - body.z);
    this.lamps = damp(this.lamps, hasLampsOn ? 1 : 0, LAMPS_COME_ON, dt);
    const slowsDown = !traveller.isParked && (speed < (this.speed ?? 0) - 0.4 * dt || speed < 0.05);
    this.brakes = damp(this.brakes, slowsDown ? 1 : 0, 10, dt);
    this.model.lightUp({ lamps: this.lamps, brakes: this.brakes * Math.max(0.6, this.lamps) });
    const way = traveller.isBacking ? -1 : 1;
    this.model.sway(dt, { speed: Math.abs(speed), yawRate: traveller.turned * way, acceleration: dt > 0 ? clamp(((speed - (this.speed ?? speed)) / dt) * way, -4, 4) : 0 });
    this.speed = speed;
    if (!traveller.isParked) this.place(body);
    this.seat(dt, { isManned, isGreeting, isTalking, areEyesShut, distance });
    this.windDown(dt, isTalking);
    this.dome = damp(this.dome, isTalking || this.isDoorOpen ? 1 : 0, DOME_COMES_ON, dt);
    this.model.lightCabin(this.dome);
    if (distance < FIGURE_WITHIN) this.wipe(dt, traveller.isParked);
    if (isManned) this.smoke(dt, speed);
    this.shine(distance);
    this.dazzle(camera);
    if (traveller.isParked) this.layRuts(body, distance);
    else if (distance < TRACKS_WITHIN) this.leaveTracks(body);
  }

  seat(dt, { isManned, isGreeting, isTalking, areEyesShut, distance }) {
    if (!isManned) return;
    this.driver.root.visible = distance < FIGURE_WITHIN;
    if (!this.driver.root.visible) return;
    for (const { hip } of this.driver.legs) hip.visible = this.dome > 0.02;
    const { x, y, z } = this.village.physics;
    const looksAt = this.root.worldToLocal(isTalking ? this.seenFrom : v3(x, y + 1, z)).sub(this.driver.root.position);
    const turn = isTalking || isGreeting ? clamp(Math.atan2(looksAt.x, looksAt.z), -NECK_TURNS, NECK_TURNS) : this.model.steer * 0.8;
    this.driver.wanted = { ...SITS, turn, nod: isGreeting ? 0.06 : 0.02, arms: isGreeting ? [HELLO, this.hands[1]] : this.hands };
    this.driver.update(dt);
    this.eyelids.update(dt, areEyesShut);
  }

  windDown(dt, isTalking) {
    const { windows } = this;
    for (const side of Object.keys(windows)) windows[side] = damp(windows[side], isTalking && side === this.talksThrough ? 1 : 0, WINDS_DOWN, dt);
    this.model.windDown(windows);
  }

  // They finish the sweep they have begun, and then the snow settles again.
  wipe(dt, isParked) {
    const { sweep } = this;
    const falling = this.village.wipers.fallingPerSecond;
    if (isParked && !sweep.phase) sweep.resting += dt;
    else {
      if (sweep.resting) Object.assign(sweep, { before: Math.min(MOST_SETTLED, sweep.resting * falling), turned: 0, resting: 0 });
      const turn = (FULL_TURN * dt) / SWEEPS_IN;
      sweep.turned += turn;
      sweep.phase += turn;
      if (sweep.phase >= FULL_TURN) sweep.phase = isParked ? 0 : sweep.phase - FULL_TURN;
    }
    this.model.coach.windscreen.show({ ...sweep, falling, most: MOST_SETTLED });
  }

  shine(distance) {
    const { limelight } = this.village;
    const at = LAMPS_AT.clone().applyMatrix4(this.root.matrixWorld);
    const color = LAMP_COLOR.clone().multiplyScalar(this.lamps);
    this.glow.position.copy(at);
    this.glow.color.copy(color).multiplyScalar(GLOW);
    if (distance > SHINES_WITHIN) return;
    if (this.isDoorOpen) limelight.askForLamp(this, { position: DOME_SHINES_FROM.clone().applyMatrix4(this.model.coachRoot.matrixWorld), color: DOME_COLOR.clone().multiplyScalar(this.dome), distance });
    else limelight.askForLamp(this, { position: at, color, distance });
    limelight.askForShadow(this, { ...this.casts, root: this.root, distance });
  }

  // One is blinded by lamps that look one in the eye.
  dazzle(camera) {
    const eye = this.root.worldToLocal(camera.position.clone());
    const away = eye.length();
    const strength = this.lamps * Math.max(0, eye.z / away) ** DAZZLE.narrow;
    for (const flare of this.flares) {
      flare.visible = strength > 0.01;
      flare.scale.setScalar(DAZZLE.size + away * DAZZLE.perMetre);
      flare.material.color.copy(DAZZLE.light).multiplyScalar(strength);
    }
  }

  smoke(dt, speed) {
    if (Math.random() > dt * (speed < 5 ? 9 : 4)) return;
    const { x, y, z } = this.root.localToWorld(this.exhaust.clone());
    const yaw = this.root.rotation.y;
    this.village.puffs.emit({ x, y, z }, { x: -Math.sin(yaw) * 0.6, y: 0.22, z: -Math.cos(yaw) * 0.6 }, { size: 0.08, growth: 0.45, life: 1.3, alpha: 0.14, gravity: -0.25 });
  }

  // Snow remembers no farther than the player can see. Whoever stands in a yard must have come from somewhere.
  layRuts({ x, z, yaw }, distance) {
    if (distance > RUTS.goneBeyond) this.hasRuts = false;
    if (this.hasRuts || distance > RUTS.laidWithin) return;
    this.hasRuts = true;
    for (const slot of this.trackSlots) this.village.tracks.stampWheel(slot, 0, 0, 0, 0);
    for (let i = RUTS.steps; i >= 0; i--) {
      const back = i * RUTS.step;
      this.leaveTracks({ x: x - Math.sin(yaw) * back, z: z - Math.cos(yaw) * back, yaw });
    }
  }

  leaveTracks({ x, z, yaw }) {
    const { rearHalfTrack, axles: [, rear] } = this.stance;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const { width } = this.model.car.dynamics.wheels;
    this.trackSlots.forEach((slot, i) => {
      const side = i ? -rearHalfTrack : rearHalfTrack;
      this.village.tracks.stampWheel(slot, x + sin * rear + cos * side, z + cos * rear - sin * side, width, 0.7);
    });
  }
}
