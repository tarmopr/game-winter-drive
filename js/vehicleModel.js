import * as THREE from 'three';
import { Bodywork, commonMaterials } from './carMaterials.js';
import { Parts } from './carBody.js';
import { CarDoor } from './carDoor.js';
import { wheelOf } from './cockpits.js';
import { DRAWN } from './carShape.js';
import { buildWheel } from './carWheels.js';
import { numberPlate, PAINTED, PLATE } from './carModel.js';
import { canvasOf, textureOf } from './coachwork.js';
import { clamp, damp } from './util.js';

const [LEANS_OUT, DIPS] = [0.017, 0.014];
const SETTLES = 5;
const SHARPEST_TURN = 0.5;
const LENS_LEVEL = 42;
const SHADOW = { across: 2.6, along: 2.3, above: 0.012, strength: 0.62 };
const DOME = { underRoof: 0.09, z: 0.22, color: new THREE.Color(0.30, 0.21, 0.12) };
const TAIL_LEVEL = { reflecting: 0.12, lit: 1.28, braking: 2.2 };

const softSpot = textureOf((() => {
  const canvas = canvasOf(64, 64);
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  fade.addColorStop(0, `rgba(0, 0, 0, ${SHADOW.strength})`);
  fade.addColorStop(0.5, `rgba(0, 0, 0, ${SHADOW.strength * 0.45})`);
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  return canvas;
})());

// Where a tyre meets the snow no light gets in. Without this the whole thing floats.
function contactShadows(dynamics) {
  const { wheels } = dynamics.stance;
  const material = new THREE.MeshBasicMaterial({ map: softSpot, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const spots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, wheels.length);
  wheels.forEach((place, i) => {
    const { radius, width } = dynamics.tyreOf(place);
    spots.setMatrixAt(i, new THREE.Matrix4().makeScale(width * SHADOW.across, 1, radius * SHADOW.along).setPosition(place.x, SHADOW.above, place.z));
  });
  return spots;
}

export const liftOf = ({ dynamics }) => dynamics.clearance - DRAWN.clearance;

// A car from the garage with somebody else at the wheel: the same metal, on wheels of its own.
export class VehicleModel {
  constructor(environment, car) {
    this.car = car;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.coachRoot = new THREE.Group();
    this.coachRoot.position.y = liftOf(car);
    this.body.add(this.coachRoot);
    this.root.add(this.body);
    this.inverse = { value: new THREE.Matrix4() };
    const bodywork = new Bodywork({ isVan: true }, this.inverse);
    this.environment = environment;
    this.bodywork = bodywork;
    this.materials = this.materialsOf(bodywork);
    this.materials.aurora.uniforms.uLevel.value = 0;
    this.coach = car.coachwork.assemble(car, this.materials, this.coachRoot, bodywork);
    this.dome = bodywork.dashGlow;
    bodywork.dashLamp.value.set(0, car.shape.cabin.roof - DOME.underRoof, DOME.z);
    this.buildPlates(bodywork);
    this.wheels = this.buildWheels(bodywork);
    this.root.add(contactShadows(car.dynamics));
    this.lean = this.dip = this.steer = 0;
  }

  materialsOf(bodywork) {
    const { car, environment } = this;
    return { ...commonMaterials(environment, bodywork), ...car.coachwork.materials(car, environment, bodywork) };
  }

  // The driver's door, from shut at 0 to an angle in radians.
  openDoor(angle) {
    if (!angle && !this.door) return;
    this.door ??= this.markDoor();
    this.door.swing(angle);
  }

  // Somebody will open the door before long.
  prepareDoor() {
    if (this.door) this.door.cutNext();
    else this.door = this.markDoor();
  }

  markDoor() {
    const { car, coach, coachRoot, materials } = this;
    const inverse = { value: new THREE.Matrix4() };
    const hingedMaterials = this.materialsOf(this.bodywork.hungAt(inverse));
    for (const part of PAINTED) if (materials[part]) hingedMaterials[part].color = materials[part].color;
    return new CarDoor({ car, coach, coachRoot, materials, hingedMaterials, inverse });
  }

  buildPlates(bodywork) {
    const { shape, plate } = this.car;
    const material = bodywork.material({ map: textureOf(numberPlate(plate.text)), roughness: 0.5 }, { salt: 0.3 });
    for (const [z, y, turn] of [[shape.nose + plate.front.out, plate.front.y, 0], [shape.tail - plate.rear.out, plate.rear.y, Math.PI]]) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.width, PLATE.height), material);
      mesh.position.set(0, y, z);
      mesh.rotation.y = turn;
      this.coachRoot.add(mesh);
    }
  }

  buildWheels(bodywork) {
    const { wheels, frontWheels = wheels, dynamics } = this.car;
    const [rear, front] = [wheels, frontWheels].map((pattern) => buildWheel(pattern, new Parts(bodywork), this.materials));
    return dynamics.stance.wheels.map((place) => {
      const { radius, width } = dynamics.tyreOf(place);
      const side = Math.sign(place.x);
      const steer = new THREE.Group();
      const facing = new THREE.Group();
      const spin = (place.front ? front : rear).clone();
      spin.scale.set(width / DRAWN.width, radius / DRAWN.radius, radius / DRAWN.radius);
      steer.position.set(place.x + (side * (DRAWN.width - width)) / 2, radius, place.z);
      if (side < 0) facing.rotation.y = Math.PI;
      facing.add(spin);
      steer.add(facing);
      this.root.add(steer);
      return { steer, spin, side, radius, isFront: place.front };
    });
  }

  get wheelSeenFromStreet() {
    return this.coach.wheelSeenFromStreet ?? wheelOf(this.car);
  }

  paint(color) {
    for (const part of PAINTED) this.materials[part]?.color.set(color);
  }

  // From 0 to 1 each.
  lightUp({ lamps, brakes }) {
    this.materials.lens.uniforms.uLevel.value = 0.12 + LENS_LEVEL * lamps;
    this.materials.tail.uniforms.uLevel.value = TAIL_LEVEL.reflecting + TAIL_LEVEL.lit * lamps + TAIL_LEVEL.braking * brakes;
    this.coach.light(lamps);
  }

  // The little lamp under the roof, by which one sees who it is and what they sit on.
  lightCabin(level) {
    this.dome.value.copy(DOME.color).multiplyScalar(level);
    for (const cover of this.coach.coversInside) cover.visible = level < 0.02;
  }

  // How far each of the front windows is wound down, from 0 to 1.
  windDown({ driver, passenger }) {
    const { driverWindow, passengerWindow, windsDown: { x, y, z } } = this.coach;
    driverWindow.position.set(-x, y, z).multiplyScalar(driver);
    passengerWindow.position.set(x, y, z).multiplyScalar(passenger);
  }

  // Leans out of a bend and dips when it brakes.
  sway(dt, { speed, yawRate, acceleration }) {
    const { wheelbase } = this.car.dynamics.stance;
    this.lean = damp(this.lean, clamp(yawRate * speed * LEANS_OUT, -0.06, 0.06), SETTLES, dt);
    this.dip = damp(this.dip, clamp(-acceleration * DIPS, -0.03, 0.05), SETTLES, dt);
    this.steer = damp(this.steer, speed > 0.3 ? clamp(Math.atan((yawRate * wheelbase) / speed), -SHARPEST_TURN, SHARPEST_TURN) : this.steer, SETTLES, dt);
    this.body.rotation.set(this.dip, 0, this.lean);
    for (const { steer, isFront } of this.wheels) if (isFront) steer.rotation.y = this.steer;
  }

  // The paint, the salt and the lamps know their place on the car, so they have to know where the car is.
  follow() {
    this.root.updateMatrixWorld(true);
    this.inverse.value.copy(this.coachRoot.matrixWorld).invert();
    this.door?.follow();
  }

  roll(metres) {
    for (const { spin, side, radius } of this.wheels) spin.rotation.x += (side * metres) / radius;
  }
}
