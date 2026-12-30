import * as THREE from 'three';
import { ThingModels, oneMitten, OUTDOORS } from './thingModels.js';
import { makeFlare } from './flare.js';
import { shared } from './lighting.js';
import { DRIVER } from './occupants.js';
import { Figure, taperedCapsule, v3 } from './sculpt.js';
import { clamp } from './util.js';

const BURNS_FOR = 52;
const GLOWS_AFTER_FOR = 2.5;
const CATCHES_IN = 0.9;
const WIRE = { from: 0.225, to: -0.018 };
const SPARKS_EACH_SECOND = 230;
const CRACKLES_EACH_SECOND = 26;
const LIGHT = new THREE.Color(9.5, 6.2, 3.0);
const FLARE = new THREE.Color(3.2, 2.3, 1.3);
const LARGER_THAN_LIFE = 2.3;
const SEEN_WELL_WITHIN = 2.2;
const EMBERS = { share: 0.12, life: 1.1 };
// How the driver's own left hand closes round the wire.
const HELD_AT = -0.19;
const ELBOW = { aside: 0.40, y: 0.72, z: -0.10 };
const HELD_UPRIGHT = 1.12;
const RAYS_EACH_SECOND = 420;
const LINE_STAYS = 5;

const LIT = ['Aknast välja, muidu Muri nuusutab. Sõida, siis on ilusam.', 'Out of the window, before Muri sniffs at it. It is prettier when you drive.'];
const BURNT_OUT = ['Kustus. Traat on veel soe. Olemine ka.', 'Burnt out. The wire is still warm. So is everybody.'];

// How far out of the driver's window a hand reaches.
function handOf({ shape, seats }) {
  if (!shape.cabinX) return v3(1.42, 1.62, seats.ahead - 0.02);
  const { front, frontRun, foot } = shape.cabin;
  const [y, z] = [foot + 0.30, front - frontRun - 0.22];
  return v3(shape.cabinX(z, y) + 0.20, y, z);
}

function handWithSparkler() {
  const wire = new ThingModels(OUTDOORS).of('bareSparkler');
  wire.scale.setScalar(LARGER_THAN_LIFE);
  const mitten = oneMitten(OUTDOORS);
  mitten.position.set(-0.19, -0.016, 0);
  mitten.rotation.y = -Math.PI / 2;
  const arm = new Figure().sculpt(v3(-0.32, 0.10, 0), taperedCapsule(v3(-0.245, 0.0, 0), v3(-0.40, 0.21, 0), 0.040, 0.050), DRIVER.cloth, { across: 24, down: 30, reach: 0.4 });
  return [wire, mitten, arm.build(OUTDOORS(0.9, 0, { vertexColors: true }))];
}

// In the frame of the hands in the cockpit: x along the wire, z towards the arm. A left hand is a right hand in a mirror.
function gripOf({ position, quaternion }, seats) {
  const along = v3(1, 0, 0).applyQuaternion(quaternion);
  const hand = position.clone().addScaledVector(along, HELD_AT);
  const inwards = v3(seats.driver + ELBOW.aside, ELBOW.y + seats.lift, ELBOW.z + seats.ahead).sub(hand);
  inwards.addScaledVector(along, -inwards.dot(along)).normalize();
  const across = inwards.clone().cross(along);
  return new THREE.Matrix4().makeBasis(along.clone().negate(), across, inwards).setPosition(hand);
}

// A minute with a sparkler held out of the window.
export class SparklerRide {
  constructor(scene, { car, physics, game, sound, surprises, purse, sparks, passenger, camera, driversSeat }) {
    Object.assign(this, { car, physics, game, sound, surprises, purse, sparks, passenger, camera, driversSeat });
    this.outOfWindow = new THREE.Group();
    this.held = new THREE.Group();
    this.held.rotation.set(0.10, 0, HELD_UPRIGHT);
    this.outOfWindow.add(this.held);
    this.flare = makeFlare();
    this.tip = v3(0, 0, 0);
    scene.add(this.flare);
    car.whenChanged((model) => {
      this.held.position.copy(handOf(model));
      this.grip = gripOf(this.held, model.seats);
    });
    this.reset();
  }

  reset() {
    this.left = 0;
    this.enlarged = 1;
    this.putOut();
  }

  save() {
    return {};
  }

  restore() {}

  begin(id) {
    this.purse.take(id);
    if (!this.held.children.length) this.held.add(...handWithSparkler());
    this.car.body.add(this.outOfWindow);
    this.left = BURNS_FOR;
    this.due = this.raysDue = 0;
    this.game.say(...LIT, LINE_STAYS);
    this.passenger.perform('perk');
  }

  // The hand is still out while the wire glows.
  get isInHand() {
    return this.outOfWindow.parent !== null;
  }

  get isBurning() {
    return this.left > 0;
  }

  update(dt) {
    if (!this.isInHand) return;
    this.outOfWindow.scale.x = this.passenger.isDriving ? -1 : 1;
    const [, mitten, arm] = this.held.children;
    mitten.visible = arm.visible = !this.driversSeat.isTaken;
    const wasBurning = this.isBurning;
    this.left -= dt;
    if (this.isBurning) this.burn(dt);
    else if (wasBurning) this.burnOut();
    if (this.left < -GLOWS_AFTER_FOR) this.putOut();
  }

  burn(dt) {
    const burnt = 1 - this.left / BURNS_FOR;
    const strength = Math.min(1, (BURNS_FOR - this.left) / CATCHES_IN);
    this.tip.set(THREE.MathUtils.lerp(WIRE.from, WIRE.to, burnt), 0.004, 0);
    this.held.updateWorldMatrix(true, false);
    this.held.localToWorld(this.tip);
    this.enlarged = clamp(this.camera.position.distanceTo(this.tip) / SEEN_WELL_WITHIN, 0.35, 2.6);
    this.due += SPARKS_EACH_SECOND * strength * dt;
    while (this.due >= 1) {
      this.due--;
      this.throwSpark();
    }
    this.raysDue += RAYS_EACH_SECOND * strength * dt;
    for (; this.raysDue >= 1; this.raysDue--) this.shootRay();
    const flicker = strength * (0.72 + 0.28 * Math.random());
    this.flare.position.copy(this.tip);
    this.flare.scale.setScalar((0.9 + 0.5 * flicker) * Math.min(this.enlarged, Math.sqrt(this.enlarged)));
    this.flare.material.color.copy(FLARE).multiplyScalar(flicker);
    this.shine(flicker);
    if (Math.random() < CRACKLES_EACH_SECOND * dt) this.sound.sparkle(0.05 * strength);
  }

  throwSpark() {
    const { vx, vz } = this.physics;
    const out = v3(Math.random() - 0.5, Math.random() - 0.42, Math.random() - 0.5).normalize().multiplyScalar(0.7 + Math.random() ** 2 * 2.4);
    const life = Math.random() < EMBERS.share ? EMBERS.life : 0.16 + Math.random() ** 2 * 0.55;
    this.sparks.emit(this.tip, { x: vx * 0.55 + out.x, y: out.y + 0.3, z: vz * 0.55 + out.z }, { size: (0.016 + Math.random() * 0.026) * this.enlarged, life });
  }

  // The star round the tip: gone before it has got anywhere.
  shootRay() {
    const { vx, vz } = this.physics;
    const out = v3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(2 + Math.random() * 3.5);
    this.sparks.emit(this.tip, { x: vx + out.x, y: out.y, z: vz + out.z }, { size: 0.011 * this.enlarged, life: 0.03 + Math.random() * 0.03 });
  }

  // The village has one lamp that moves about. Vello's van and the bus come first.
  shine(level) {
    if (shared.uVanHalf.value.x > 0) return;
    shared.uVanLampPosition.value.copy(this.tip);
    shared.uVanLampColor.value.copy(LIGHT).multiplyScalar(level);
  }

  burnOut() {
    this.flare.material.color.setScalar(0);
    this.shine(0);
    this.surprises.found.add('sparkler');
    this.passenger.perform('joy');
    if (!this.game.isTalking) this.game.say(...BURNT_OUT, LINE_STAYS);
  }

  putOut() {
    this.outOfWindow.removeFromParent();
    this.flare.material.color.setScalar(0);
    this.shine(0);
  }
}
