import * as THREE from 'three';
import { villageMaterial, shared } from './lighting.js';
import { signTexture } from './houseParts.js';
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
const MOST_WHEELS = 4;
const DOME = { underRoof: 0.09, z: 0.22, color: new THREE.Color(0.30, 0.21, 0.12) };
export const UPRIGHT = new THREE.Vector3(0, 1, 0);
// How far a tail can jump before it takes its wheels along, in metres.
const AXLE_HANGS = 0.012;
export const PAINTED = ['paint', 'cabin', 'paintedTrim'];
export const PLATE = { width: 0.50, height: 0.108 };

// Where the plates of a car hang. A motorcycle has only one, and a small one.
export const platesOf = ({ shape, plate: { front, rear } }) => [
  ...(front ? [{ y: front.y, z: shape.nose + front.out, turn: 0, size: 1 }] : []),
  { y: rear.y, z: shape.tail - rear.out, turn: Math.PI, size: rear.size ?? 1 },
];

export function hangPlates(car, material, root) {
  for (const { y, z, turn, size } of platesOf(car)) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.width * size, PLATE.height * size), material);
    mesh.position.set(0, y, z);
    mesh.rotation.y = turn;
    root.add(mesh);
  }
}

// How a drawn wheel fits a place under a car: its size, and which side of it is seen.
export function fitWheel(dynamics, place) {
  const { radius, width } = dynamics.tyreOf(place);
  const looks = place.x < 0 ? -1 : 1;
  return { radius, looks, faces: looks < 0 ? Math.PI : 0, x: tyreMiddle(dynamics, place), y: radius + (place.raised ?? 0), scale: [width / DRAWN.width, radius / DRAWN.radius, radius / DRAWN.radius] };
}

export const patternAt = (place, { wheel, frontWheel = wheel, besideWheel = wheel }) => (place.isBeside ? besideWheel : place.front ? frontWheel : wheel);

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

// The little lamp under the roof, by which one sees from outside who sits there and what they sit on.
export function lightDome({ bodywork: { dashLamp, dashGlow }, car, coach }, level) {
  dashLamp.value.set(0, car.shape.cabin.roof - DOME.underRoof, DOME.z);
  dashGlow.value.copy(DOME.color).multiplyScalar(level);
  for (const cover of coach.coversInside) cover.visible = level < 0.02;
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
    this.wheels = Array.from({ length: MOST_WHEELS }, () => {
      const [steer, side, spin] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
      side.add(spin);
      this.root.add(steer);
      return { steer, side, spin, looks: 1 };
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
    const { shape, plate, wheels, frontWheels, besideWheel, coachwork } = car;
    const skin = coachwork.materials(car, this.environment, this.bodywork);
    const materials = { ...this.materials, ...skin };
    const root = new THREE.Group();
    const parts = coachwork.assemble(car, materials, root, this.bodywork);
    const plateMaterial = this.plateMaterial(plate.text);
    hangPlates(car, plateMaterial, root);
    const rackFeet = new THREE.Group();
    const feet = new Parts(this.bodywork);
    coachwork.buildRackFeet(feet, shape);
    feet.build(materials, rackFeet);
    root.add(rackFeet);
    const built = (pattern) => pattern && buildWheel(pattern, new Parts(this.bodywork), materials);
    return { ...parts, root, rackFeet, skin, hung: [], plateMaterial, wheel: built(wheels), frontWheel: built(frontWheels), besideWheel: built(besideWheel), volume: carVolume(car) };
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

  // For somebody who sits in there while the car stands. An open car has no lamp for that.
  lightCabin(level) {
    if (this.coach.hasDome) lightDome(this, level);
    else this.coach.lightCabin?.(level);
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
    this.rack.position.set(car.shape.aside ?? 0, rackLift(car.shape), car.shape.luggageBack ?? 0);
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

  // besideWheels: what goes up and down with each wheel, but not round, such as a mudguard.
  fitWheels(dynamics) {
    const { coach, wheels } = this;
    wheels.forEach((rig, i) => {
      const place = dynamics.stance.wheels[i];
      rig.steer.visible = Boolean(place);
      if (!place) return;
      const { looks, faces, x, y, scale } = fitWheel(dynamics, place);
      rig.looks = looks;
      rig.rideHeight = y;
      rig.side.rotation.y = faces;
      rig.spin.clear().add(patternAt(place, coach).clone());
      rig.spin.scale.set(...scale);
      rig.steer.clear().add(rig.side, ...(coach.besideWheels?.[i] ?? []));
      rig.steer.position.set(x, y, place.z);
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
    for (const materials of [this.materials, ...[...this.coaches.values()].flatMap(({ skin, hung, cockpit }) => [skin, ...hung, cockpit?.surfaces ?? {}])]) {
      for (const material of Object.values(materials)) if (material.envMap) material.envMap = environment;
    }
  }

  paint(color) {
    for (const part of PAINTED) this.coach.skin[part]?.color.set(color);
    this.coach.cockpit?.paint(color);
  }

  // Wool or gold instead of lacquer.
  putOnCoat(worn) {
    const { finish, colour } = this.bodywork.coats.putOn(worn, this.car);
    if (colour) this.paint(colour);
    this.finish = finish;
    for (const skin of [this.coach.skin, ...this.coach.hung]) this.polish(skin);
  }

  polish(skin) {
    for (const part of PAINTED) Object.assign(skin[part] ?? {}, this.finish);
  }

  // From shut at 0 to an angle in radians. The player gets in and out unseen, so this is for a car that is on show.
  openDoor(angle) {
    if (!angle && !this.coach.door) return;
    this.coach.door ??= this.markDoor();
    this.coach.door.swing(angle);
  }

  // Somebody will open it before long.
  prepareDoor() {
    this.coach.door ??= this.markDoor();
    this.coach.door.cutNext();
  }

  markDoor() {
    const { car, coach, materials } = this;
    return new car.coachwork.Door({ car, coach, coachRoot: coach.root, materials: { ...materials, ...coach.skin }, hang: (inverse) => this.materialsHungAt(inverse) });
  }

  materialsHungAt(inverse) {
    const { car, coach, environment } = this;
    const bodywork = this.bodywork.hungAt(inverse);
    const hung = { ...commonMaterials(environment, bodywork), ...car.coachwork.materials(car, environment, bodywork) };
    for (const part of PAINTED) if (coach.skin[part]) hung[part].color = coach.skin[part].color;
    this.polish(hung);
    coach.hung.push(hung);
    return hung;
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
    rackFloor.visible = coach.rackFeet.visible = rack.visible && rack.children.some((thing) => thing !== rackFloor && thing.visible);
  }

  pose(state, passenger) {
    const { root, body, coach, car: { dynamics, shape } } = this;
    const { clearance, stance } = dynamics;
    root.position.set(state.x, state.y, state.z);
    root.rotation.set(0, 0, 0);
    root.quaternion.copy(state.orientation);
    const { tailHeight = 0 } = state;
    const nods = tailHeight / stance.wheelbase;
    const rearLeavesRoad = Math.max(0, tailHeight - AXLE_HANGS);
    body.rotation.set(state.bodyPitch + nods, 0, state.bodyRoll);
    body.position.y = state.bodyHeave + nods * stance.axles[0] + clearance - DRAWN.clearance;
    stance.wheels.forEach((place, i) => {
      const { steer, spin, looks, rideHeight } = this.wheels[i];
      steer.position.y = rideHeight + state.suspension[i] + (place.front ? 0 : rearLeavesRoad);
      steer.quaternion.setFromAxisAngle(shape.steersAbout ?? UPRIGHT, place.front ? state.steer : 0);
      spin.rotation.x = state.spin[i] * looks;
    });
    coach.turnFork?.(state.steer);
    coach.passengerWindow.position.copy(coach.windsDown).multiplyScalar(passenger.window);
    this.occupants.pose(state, passenger);
    this.showRack();
    root.updateMatrixWorld(true);
    coach.door?.follow();
    shared.uCarInverse.value.copy(body.matrixWorld).invert();
    this.placeLights(coach.turnFork ? state.steer : 0);
  }

  // aside: how far round the lamp has been turned with the bars.
  placeLights(aside) {
    const { shape, lamps } = this.car;
    const m = this.body.matrixWorld;
    shared.uHeadPosition.value.set(0, lamps.y, shape.nose + 0.09).applyMatrix4(m);
    shared.uHeadForward.value.set(Math.sin(aside), 0, Math.cos(aside)).transformDirection(m);
    shared.uHeadUp.value.set(0, 1, 0).transformDirection(m);
    shared.uHeadRight.value.set(-Math.cos(aside), 0, Math.sin(aside)).transformDirection(m);
    shared.uTailPosition.value.set(0, 0.62, shape.tail - 0.25).applyMatrix4(m);
    shared.uTailBackward.value.set(0, 0, -1).transformDirection(m);
  }
}
