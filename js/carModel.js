import * as THREE from 'three';
import { villageMaterial, shared } from './lighting.js';
import { signTexture } from './buildings.js';
import { Occupants } from './occupants.js';
import { DRAWN, tyreMiddle } from './carShape.js';
import { Bodywork, commonMaterials } from './carMaterials.js';
import { Parts, buildRack, rackLift } from './carBody.js';
import { buildWheel } from './carWheels.js';
import { carVolume } from './carVolume.js';
import { textureOf } from './coachwork.js';
import { Cockpit } from './cockpit.js';
import { COCKPITS, wheelOf } from './cockpits.js';

const REVERSING_LIGHT = new THREE.Color(7, 6.2, 4.8);
export const PAINTED = ['paint', 'cabin', 'paintedTrim'];
export const PLATE = { width: 0.50, height: 0.108 };

export function numberPlate(text) {
  const plate = signTexture([text], { w: 512, h: 112, background: '#eceae2', ink: '#101010', border: false, font: '800 92px "Overpass", "DIN Alternate", Arial, sans-serif' });
  const ctx = plate.getContext('2d');
  ctx.fillStyle = '#1d3f94';
  ctx.fillRect(0, 0, 50, 112);
  ctx.fillStyle = '#ffd83a';
  for (let i = 0; i < 12; i++) ctx.fillRect(23 + Math.cos(i * Math.PI / 6) * 14, 34 + Math.sin(i * Math.PI / 6) * 14, 4, 4);
  ctx.fillStyle = '#fff';
  ctx.font = '700 20px Arial';
  ctx.fillText('EST', 25, 90);
  return plate;
}

// The people, the parcels and everything else on board stay where they are; only the coach around them changes.
export class CarModel {
  constructor(scene, environment, fontsReady, car) {
    this.environment = environment;
    this.fontsReady = fontsReady;
    this.bodywork = new Bodywork({ isCar: true }, shared.uCarInverse);
    this.materials = commonMaterials(environment, this.bodywork);
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.rack = new THREE.Group();
    this.body.add(this.rack);
    this.root.add(this.body);
    this.occupants = new Occupants(this.materials.figure, { ...this.bodywork.cabinLighting, fragmentPars: `uniform mat4 uBodyInverse;\n${this.bodywork.cabinLighting.fragmentPars}` }, this.body);
    Object.assign(this, buildRack(this.materials, this.rack));
    this.wheels = car.dynamics.stance.wheels.map(({ x }) => {
      const steer = new THREE.Group();
      const spin = new THREE.Group();
      const side = new THREE.Group();
      side.add(spin);
      if (x < 0) side.rotation.y = Math.PI;
      steer.add(side);
      this.root.add(steer);
      return { steer, spin, side: Math.sign(x) };
    });
    this.coaches = new Map();
    this.fittedAnew = [];
    this.change(car);
    scene.add(this.root);
  }

  // Each coach is built when it is first wanted and kept from then on.
  coachOf(car) {
    if (!this.coaches.has(car.id)) this.coaches.set(car.id, this.buildCoach(car));
    return this.coaches.get(car.id);
  }

  buildCoach(car) {
    const { shape, plate, wheels, frontWheels, coachwork } = car;
    const skin = coachwork.materials(car, this.environment, this.bodywork);
    const materials = { ...this.materials, ...skin };
    const root = new THREE.Group();
    const parts = coachwork.assemble(car, materials, root, this.bodywork);
    const plateMaterial = this.plateMaterial(plate.text);
    const plateAt = (y, z, yaw) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.width, PLATE.height), plateMaterial);
      mesh.position.set(0, y, z);
      mesh.rotation.y = yaw;
      root.add(mesh);
    };
    const rackFeet = new THREE.Group();
    const feet = new Parts(this.bodywork);
    coachwork.buildRackFeet(feet, shape);
    feet.build(materials, rackFeet);
    root.add(rackFeet);
    plateAt(plate.rear.y, shape.tail - plate.rear.out, Math.PI);
    plateAt(plate.front.y, shape.nose + plate.front.out, 0);
    return { ...parts, root, rackFeet, skin, plateMaterial, wheel: buildWheel(wheels, new Parts(this.bodywork), materials), frontWheel: frontWheels && buildWheel(frontWheels, new Parts(this.bodywork), materials), volume: carVolume(car) };
  }

  // Kept once it has been built, like the coach around it.
  get cockpit() {
    const { coach, car } = this;
    if (!coach.cockpit) {
      coach.cockpit = new Cockpit(car, COCKPITS[car.id], this.bodywork, this.materials, this.environment);
      coach.cockpit.paint(coach.skin.paint.color);
      coach.root.add(coach.cockpit.root);
    }
    return coach.cockpit;
  }

  // share: 1 right after a puff of the exhaust, 0 just before the next one.
  breatheOut(share) {
    this.coach.openPipe?.(THREE.MathUtils.clamp(share, 0, 1));
  }

  get wheelSeenFromStreet() {
    return this.coach.wheelSeenFromStreet ?? wheelOf(this.car);
  }

  // From the driver's seat one sees the cockpit. Everybody else sees the few things that show through the windows.
  showFrom(isDriversSeat) {
    const { coach, occupants } = this;
    if (isDriversSeat === Boolean(coach.isSeenFromSeat)) return;
    coach.isSeenFromSeat = isDriversSeat;
    this.cockpit.showWithin(isDriversSeat);
    occupants.showFrom(isDriversSeat, isDriversSeat ? coach.cockpit.wheel : this.wheelSeenFromStreet);
    this.rack.visible = !isDriversSeat;
    for (const mesh of coach.seenFromStreet) mesh.visible = !isDriversSeat;
  }

  plateMaterial(text) {
    const texture = textureOf(numberPlate(text));
    this.fontsReady.then(() => {
      texture.image = numberPlate(text);
      texture.needsUpdate = true;
    });
    return villageMaterial({ map: texture, roughness: 0.5, emissive: 0xffe2b0, emissiveMap: texture, emissiveIntensity: 0.05 }, { isCar: true });
  }

  change(car) {
    if (this.coach) this.showFrom(false);
    this.coach?.root.removeFromParent();
    this.car = car;
    this.coach = this.coachOf(car);
    this.body.add(this.coach.root);
    this.rack.position.set(0, rackLift(car.shape), car.shape.luggageBack ?? 0);
    this.fitWheels(car.dynamics);
    this.occupants.sitIn(car, this.wheelSeenFromStreet);
    this.castShadow();
    for (const refit of this.fittedAnew) refit(car);
  }

  castShadow() {
    const { texture, centre, half } = this.coach.volume;
    shared.uCarVolume.value = texture;
    shared.uCarVolumeCentre.value.set(...centre);
    shared.uCarVolumeHalf.value.set(...half);
  }

  fitWheels(dynamics) {
    const { wheel, frontWheel = wheel } = this.coach;
    this.wheels.forEach(({ steer, spin }, i) => {
      const place = dynamics.stance.wheels[i];
      const { radius, width } = dynamics.tyreOf(place);
      spin.clear().add((place.front ? frontWheel : wheel).clone());
      spin.scale.set(width / DRAWN.width, radius / DRAWN.radius, radius / DRAWN.radius);
      steer.position.set(tyreMiddle(dynamics, place), radius, place.z);
    });
  }

  // For things whose place depends on the shape of the car.
  whenChanged(refit) {
    this.fittedAnew.push(refit);
    refit(this.car);
  }

  // What the lacquer, the glass and the chrome mirror: the night outside, or the room the car stands in.
  reflect(environment) {
    this.environment = environment;
    for (const materials of [this.materials, ...[...this.coaches.values()].flatMap(({ skin, cockpit }) => [skin, cockpit?.surfaces ?? {}])]) {
      for (const material of Object.values(materials)) if (material.envMap) material.envMap = environment;
    }
  }

  paint(color) {
    for (const part of PAINTED) this.coach.skin[part]?.color.set(color);
    this.coach.cockpit?.paint(color);
  }

  // Wool or gold instead of lacquer.
  putOnCoat(worn) {
    const { finish, colour } = this.bodywork.coats.putOn(worn, this.car.shape);
    if (colour) this.paint(colour);
    for (const part of PAINTED) Object.assign(this.coach.skin[part] ?? {}, finish);
  }

  get windscreen() {
    return this.coach.windscreen;
  }

  setLamps({ low, high, brake, reversing }) {
    const { skin, plateMaterial } = this.coach;
    skin.lens.uniforms.uLevel.value = low ? (high ? 60 : 42) : 0.12;
    skin.tail.uniforms.uLevel.value = brake ? 3.6 : low ? 1.4 : 0;
    this.materials.aurora.uniforms.uLevel.value = low ? 1 : 0.25;
    this.materials.reverse.color.setScalar(reversing ? 6 : 0.10);
    this.coach.light(low ? 1 : 0);
    plateMaterial.emissiveIntensity = low ? 0.30 : 0.01;
    shared.uHeadLevel.value.set(low ? 1 : 0, low && high ? 1 : 0);
    shared.uTailLight.value.setRGB(1, 0.028, 0.012).multiplyScalar(brake ? 2.8 : low ? 0.42 : 0);
    if (reversing) shared.uTailLight.value.add(REVERSING_LIGHT);
  }

  // The car wears its rack only while something stands on it.
  showRack() {
    const { rack, rackFloor, coach } = this;
    rackFloor.visible = coach.rackFeet.visible = rack.children.some((thing) => thing !== rackFloor && thing.visible);
  }

  pose(state, passenger) {
    const { root, body, coach, car: { dynamics } } = this;
    const { clearance, stance } = dynamics;
    root.position.set(state.x, state.y, state.z);
    root.rotation.set(0, 0, 0);
    root.quaternion.copy(state.orientation);
    body.rotation.set(state.bodyPitch, 0, state.bodyRoll);
    body.position.y = state.bodyHeave + clearance - DRAWN.clearance;
    this.wheels.forEach((wheel, i) => {
      wheel.steer.position.y = dynamics.tyreOf(stance.wheels[i]).radius + state.suspension[i];
      wheel.steer.rotation.y = stance.wheels[i].front ? state.steer : 0;
      wheel.spin.rotation.x = state.spin[i] * wheel.side;
    });
    coach.passengerWindow.position.copy(coach.windsDown).multiplyScalar(passenger.window);
    this.occupants.pose(state, passenger);
    this.showRack();
    root.updateMatrixWorld(true);
    shared.uCarInverse.value.copy(body.matrixWorld).invert();
    this.placeLights();
  }

  placeLights() {
    const { shape, lamps } = this.car;
    const m = this.body.matrixWorld;
    shared.uHeadPosition.value.set(0, lamps.y, shape.nose + 0.09).applyMatrix4(m);
    shared.uHeadForward.value.set(0, 0, 1).transformDirection(m);
    shared.uHeadUp.value.set(0, 1, 0).transformDirection(m);
    shared.uHeadRight.value.set(-1, 0, 0).transformDirection(m);
    shared.uTailPosition.value.set(0, 0.62, shape.tail - 0.25).applyMatrix4(m);
    shared.uTailBackward.value.set(0, 0, -1).transformDirection(m);
  }
}
