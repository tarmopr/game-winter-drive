import * as THREE from 'three';
import { damp } from './util.js';
import { v3 } from './partMesh.js';
import { Trim, facingDriver, rounded } from './cockpitTrim.js';
import { buildColumn, buildWheel } from './cockpitRoom.js';
import { wheelOf } from './cockpits.js';
import { buildMirror } from './rearView.js';
import { Instruments } from './instruments.js';
import { Newspaper } from './cockpitNewspaper.js';
import { buildArms } from './cockpitArms.js';

const FINISHES = {
  dash: { on: 'matte', colour: 0x57524b }, card: { on: 'matte', colour: 0x5c534b }, cardTop: { on: 'matte', colour: 0x4c4742 }, carpet: { on: 'matte', colour: 0x3b3a3f },
  seat: { on: 'matte', colour: 0x544e49 }, shelf: { on: 'matte', colour: 0x4b4641 }, visor: { on: 'matte', colour: 0x5d574c }, gap: { on: 'matte', colour: 0x030303 }, hollow: { on: 'matte', colour: 0x050505 },
  rubber: { on: 'satin', colour: 0x43403f }, knob: { on: 'satin', colour: 0x3a3837 }, dark: { on: 'satin', colour: 0x101010 }, wood: { on: 'satin', colour: 0x6b3f20 }, wool: { on: 'matte', colour: 0x8a2a20 }, apple: { on: 'satin', colour: 0x7c2a1c }, ivory: { on: 'satin', colour: 0xc9bd9c },
  chrome: { on: 'metal', colour: 0xb4b7bb }, enamel: { on: 'enamel', colour: 0xffffff },
};
const WHEEL_TURNS = 3.1;
const HANDS_FOLLOW = 0.95;
const PAPER = { y: 0.985, z: 0.298, tilt: 0.30, heldAt: { y: 0.93, z: 0.292, halfWidth: 0.146 } };
const HALF_ROUND = Math.PI / 2;

// What the lamps behind the dials do to everything around them.
const DASH_GLOW = 0.085;
const SNOW_GLOW = new THREE.Color(0.80, 0.86, 1.02);

const surfacesOf = (bodywork, environment) => ({
  matte: bodywork.inside({ vertexColors: true, roughness: 0.88 }, { ambient: 0.9 }),
  satin: bodywork.inside({ vertexColors: true, roughness: 0.42, envMap: environment, envMapIntensity: 0.6 }, { ambient: 0.9 }),
  enamel: bodywork.inside({ vertexColors: true, roughness: 0.32, envMap: environment, envMapIntensity: 0.9 }, { ambient: 0.9 }),
  metal: bodywork.inside({ vertexColors: true, roughness: 0.2, metalness: 1, envMap: environment, envMapIntensity: 1.8 }, { ambient: 0.9 }),
});

// The inside of one car as its driver sees it. It costs too much to draw always, so it is built when somebody first looks out from the driver's seat.
export class Cockpit {
  constructor(car, style, bodywork, { figure }, environment) {
    this.bodywork = bodywork;
    this.car = car;
    this.seats = car.seats;
    this.root = new THREE.Group();
    this.root.position.set(0, car.seats.lift, car.seats.ahead);
    this.surfaces = surfacesOf(bodywork, environment);
    this.instruments = new Instruments(bodywork);
    this.finishes = { ...FINISHES, ...style.finishes };
    this.trim = new Trim(this.finishes);
    this.wheel = wheelOf(car);
    this.hands = { apart: 66, rises: 17, sinks: 46, ...style.wheel.hands };
    this.wheelTurns = style.wheel.turns ?? WHEEL_TURNS;
    this.turned = 0;

    this.mountWheel(style);
    style.furnish(this, style);
    this.root.add(...this.trim.build(this.surfaces));
    this.arms = buildArms(bodywork, figure, this.root);
    const { x, y, z } = style.lampAt ?? { x: this.wheel.x, y: 0.985, z: 0.44 };
    this.lampAt = v3(x, y, z).add(this.root.position);
    this.glow = new THREE.Color(style.glow ?? 0xffa040).multiplyScalar(DASH_GLOW);
  }

  hangMirror(at, width, height) {
    const mirror = buildMirror(width, height);
    mirror.position.copy(at);
    this.root.add(mirror);
  }

  // What is bare metal inside has the colour of the outside.
  paint(colour) {
    this.surfaces.enamel.color.set(colour);
  }

  // The outline runs from the glass over the top, down the face and back under, as [how far ahead, how high].
  dashboard(outline, { finish = 'dash', radius = 0.018, across } = {}) {
    const { z, y } = this.room.glassFoot;
    const line = [v3(0, y, z), ...outline.map(([ahead, height]) => v3(0, height, ahead))];
    this.trim.span(finish, rounded(line, radius, 6), [-this.room.wall(0.5) - 0.02, this.room.wall(0.5) + 0.02], { across });
  }

  // Things that are fixed to a surface facing the driver.
  panel(place, assemble) {
    this.trim.fix(facingDriver(place), assemble);
  }

  print(place, options) {
    this.instruments.print(this.root, facingDriver(place), options);
  }

  needle(place, options) {
    this.instruments.needle(this.root, facingDriver(place), options);
  }

  mountWheel({ wheel, column = {} }) {
    const mount = new THREE.Group();
    mount.applyMatrix4(facingDriver(this.wheel));
    this.turning = new THREE.Group();
    mount.add(this.turning);
    this.root.add(mount);
    const trim = new Trim(this.finishes);
    buildWheel(trim, { radius: this.wheel.radius, ...wheel });
    this.turning.add(...trim.build(this.surfaces));
    this.trim.fix(facingDriver(this.wheel), (flat) => buildColumn(flat, column));
  }

  // Lights that only shine while somebody looks at them from in here.
  light(isSeen, level) {
    const { dashLamp, dashGlow, snowGlow } = this.bodywork;
    dashLamp.value.copy(this.lampAt);
    dashGlow.value.copy(this.glow).multiplyScalar(isSeen ? level : 0);
    snowGlow.value.copy(SNOW_GLOW).multiplyScalar(isSeen ? 0.25 + 0.75 * level : 0);
    this.instruments.light(level);
  }

  update(dt, { steer, dogDrives, outOfWindow, headline, lamps, ...readings }) {
    const wanted = steer * this.wheelTurns;
    this.turned = damp(this.turned, wanted, 18, dt);
    this.turning.rotation.z = this.turned;
    this.instruments.show(readings);
    this.light(true, lamps);
    if (this.newspaper) this.newspaper.mesh.visible = dogDrives;
    if (dogDrives) this.read(headline);
    else this.holdWheel();
    if (outOfWindow) this.holdOutside(outOfWindow, dogDrives);
  }

  // The hands go round with the rim as far as is comfortable, and then let it slide through. No arm crosses the dials.
  holdWheel() {
    const { apart, rises, sinks } = this.hands;
    const mount = facingDriver(this.wheel);
    for (const [arm, side] of [[this.arms.left, 1], [this.arms.right, -1]]) {
      const reach = THREE.MathUtils.degToRad(this.turned * side < 0 ? rises : sinks);
      const angle = side * THREE.MathUtils.degToRad(apart) + reach * Math.tanh((this.turned * HANDS_FOLLOW) / reach);
      arm.reach(mount.clone().multiply(this.gripAt(angle, this.wheel.radius, side)), this.seats.driver);
    }
  }

  // The hand at the window, whichever seat its owner is in.
  holdOutside(grip, dogDrives) {
    const { x, y, z } = this.root.position;
    const fromHere = new THREE.Matrix4().makeTranslation(-x, -y, -z);
    if (dogDrives) this.arms.right.reach(fromHere.scale(new THREE.Vector3(-1, 1, 1)).multiply(grip), this.seats.dog);
    else this.arms.left.reach(fromHere.multiply(grip), this.seats.driver);
  }

  // The angle goes against the clock from the top, as the driver sees it. A left hand is a right hand in a mirror.
  gripAt(angle, radius, side) {
    return new THREE.Matrix4().makeRotationZ(angle).multiply(new THREE.Matrix4().makeScale(-side, 1, 1).setPosition(0, radius, 0));
  }

  read(headline) {
    const { y, z, tilt, heldAt } = PAPER;
    const { dog: x, perch = 0 } = this.seats;
    if (!this.newspaper) {
      this.newspaper = new Newspaper(this.bodywork);
      this.newspaper.mesh.applyMatrix4(facingDriver({ x, y: y + perch, z, tilt }));
      this.root.add(this.newspaper.mesh);
    }
    this.newspaper.print(headline);
    const mount = facingDriver({ x, y: heldAt.y + perch, z: heldAt.z, tilt });
    for (const [arm, side] of [[this.arms.left, 1], [this.arms.right, -1]]) arm.reach(mount.clone().multiply(this.gripAt(side * HALF_ROUND, heldAt.halfWidth, side)), x);
  }

  showWithin(isSeen) {
    this.root.visible = isSeen;
    if (!isSeen) this.light(false, 0);
  }
}
