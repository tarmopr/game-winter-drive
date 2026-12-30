import * as THREE from 'three';
import { v3 } from './partMesh.js';
import { Bodywork, commonMaterials } from './carMaterials.js';
import { Parts } from './carBody.js';
import { DRAWN } from './carShape.js';
import { buildWheel } from './carWheels.js';
import { numberPlate, PLATE } from './carModel.js';
import { textureOf } from './coachwork.js';
import { PAASIK } from './carPaasik.js';
import { Driver, Passengers } from './busPeople.js';
import { clamp, damp } from './util.js';

const { shape, dynamics, lamps: LAMPS, plate: PLATES } = PAASIK;
const { stance, wheels: WHEEL } = dynamics;
const LIFT = dynamics.clearance - DRAWN.clearance;
const [LEANS_OUT, DIPS] = [0.017, 0.014];
const REGULARS = ['lepa', 'saare', 'korterid', 'oja'];
const SETTLES = 5;
const SHARPEST_TURN = 0.5;
const LENS_LEVEL = 42;
const TAIL_LEVEL = { reflecting: 0.5, lit: 0.9, braking: 2.2 };

export const AXLES = stance.axles;
export const BUS_BOX = { centre: v3(0, 1.62, 0), half: v3(1.04, 1.16, 3.30) };
export const BUS_BODY = { hx: 1.14, hz: shape.nose + 0.08 };
export const DOORSTEP = v3(-1.55, 0, 0.89);
export const HEADLAMPS_AT = v3(0, LAMPS.y + LIFT, shape.nose + 1.1);

// The county bus of 1994 with Arvo at the wheel: the same metal as the one in the garage, driven by somebody else.
export class BusModel {
  constructor(environment) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.coachRoot = new THREE.Group();
    this.coachRoot.position.y = LIFT;
    this.body.add(this.coachRoot);
    this.root.add(this.body);
    const inverse = { value: new THREE.Matrix4() };
    const bodywork = new Bodywork({ isVan: true }, inverse);
    const materials = { ...commonMaterials(environment, bodywork), ...PAASIK.coachwork.materials(PAASIK, environment, bodywork) };
    materials.aurora.uniforms.uLevel.value = 0;
    Object.assign(this, { inverse, materials, coach: PAASIK.coachwork.assemble(PAASIK, materials, this.coachRoot, bodywork) });
    this.buildPlates(bodywork);
    this.wheels = stance.wheels.map(({ x, z, front }) => this.buildWheelAt(x, z, front, bodywork));
    this.passengers = new Passengers(materials.figure, this.coachRoot, REGULARS);
    this.driver = new Driver(materials.figure);
    this.coachRoot.add(this.driver.root);
    this.lean = this.dip = this.steer = 0;
    this.show({ lamps: 0, brakes: 0, openness: 0, elsewhere: [] });
  }

  buildPlates(bodywork) {
    const material = bodywork.material({ map: textureOf(numberPlate(PLATES.text)), roughness: 0.5 }, { salt: 0.3 });
    for (const [z, y, turn] of [[shape.nose + PLATES.front.out, PLATES.front.y, 0], [shape.tail - PLATES.rear.out, PLATES.rear.y, Math.PI]]) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.width, PLATE.height), material);
      mesh.position.set(0, y, z);
      mesh.rotation.y = turn;
      this.coachRoot.add(mesh);
    }
  }

  buildWheelAt(x, z, isFront, bodywork) {
    const side = Math.sign(x);
    const steer = new THREE.Group();
    const facing = new THREE.Group();
    const spin = this.wheelDrawn ??= buildWheel(PAASIK.wheels, new Parts(bodywork), this.materials);
    const turning = spin.clone();
    turning.scale.set(WHEEL.width / DRAWN.width, WHEEL.radius / DRAWN.radius, WHEEL.radius / DRAWN.radius);
    steer.position.set(x + side * (DRAWN.width - WHEEL.width) / 2, WHEEL.radius, z);
    if (side < 0) facing.rotation.y = Math.PI;
    facing.add(turning);
    steer.add(facing);
    this.root.add(steer);
    return { steer, spin: turning, side, isFront };
  }

  // lamps, brakes and openness of the door from 0 to 1. elsewhere: passengers who are not on the bus.
  show({ lamps, brakes, openness, elsewhere, isFull = false, isDriven = false }) {
    this.materials.lens.uniforms.uLevel.value = 0.12 + LENS_LEVEL * lamps;
    this.materials.tail.uniforms.uLevel.value = TAIL_LEVEL.reflecting + TAIL_LEVEL.lit * lamps + TAIL_LEVEL.braking * brakes;
    this.coach.light(lamps);
    this.coach.openDoor(openness);
    this.passengers.show(isFull ? elsewhere : [...this.passengers.aboard.keys()]);
    this.driver.root.visible = isDriven;
    this.follow();
  }

  // Everything on board that moves by itself. car: where the player is, as seen from the bus.
  live(dt, { isGreeting, car }) {
    this.driver.update(dt, { isGreeting, steer: this.steer });
    this.passengers.follow(dt, car);
  }

  // Leans out of a bend and dips when it brakes, like anything of four tonnes.
  sway(dt, { speed, yawRate, acceleration }) {
    this.lean = damp(this.lean, clamp(yawRate * speed * LEANS_OUT, -0.06, 0.06), SETTLES, dt);
    this.dip = damp(this.dip, clamp(-acceleration * DIPS, -0.03, 0.05), SETTLES, dt);
    this.steer = damp(this.steer, speed > 0.3 ? clamp(Math.atan((yawRate * stance.wheelbase) / speed), -SHARPEST_TURN, SHARPEST_TURN) : this.steer, SETTLES, dt);
    this.body.rotation.set(this.dip, 0, this.lean);
    for (const { steer, isFront } of this.wheels) if (isFront) steer.rotation.y = this.steer;
  }

  // The paint, the salt and the lamps know their place on the bus, so they have to know where the bus is.
  follow() {
    this.root.updateMatrixWorld(true);
    this.inverse.value.copy(this.coachRoot.matrixWorld).invert();
  }

  roll(metres) {
    for (const { spin, side } of this.wheels) spin.rotation.x += (side * metres) / WHEEL.radius;
  }
}
