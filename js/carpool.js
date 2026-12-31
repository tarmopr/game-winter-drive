import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Villager, AT_EASE } from './villager.js';
import { clamp } from './util.js';

const HANDS_IN_LAP = { forward: 0.35, out: 0.04, bend: 1.0 };
const ROOM_ON_ROOF = 0.55;
const SHORT_COAT = 0.12;
const REGRET = ['Hommikul sõin hapukapsast. Olin selle juba unustanud.', 'I had sauerkraut this morning. I had quite forgotten.'];

// Neighbours who squeeze into the car one by one, on an evening that delivers people instead of parcels.
// What they carry is up to whoever extends this: withThings(person, outfit), thingOf(person) and dress(person, material, isStanding).
export class Carpool {
  constructor(scene, { car, physics, sound }, outfits) {
    Object.assign(this, { scene, model: car, car: physics, sound, outfits });
    this.wool = villageMaterial({ vertexColors: true, roughness: 0.94 }, { wrap: 0.3, ambient: 1.25 });
    this.bodies = Object.keys(outfits).map(() => ({ x: 0, z: 0, r: 0.3, kind: 'soft' }));
    this.people = {};
    this.clock = 0;
    this.aboard = [];
    this.outside = null;
    this.stage = null;
    car.whenChanged(({ seats }) => this.takeSeats(seats.company));
  }

  // Whoever is aboard moves over to the new car.
  takeSeats(seats) {
    this.seats = seats;
    if (!this.stage) this.aboard.forEach((id, i) => this.seat(id, i));
  }

  get isAboard() {
    return this.aboard.length > 0 && !this.stage && !this.isUnwell;
  }

  get isUnwell() {
    return this.outside !== null;
  }

  get patient() {
    return this.people[this.outside];
  }

  get voice() {
    return { pitch: this.outfits[this.outside ?? this.aboard.at(-1)].beard ? 96 : 200 };
  }

  get regret() {
    return REGRET;
  }

  // Whoever got in last sits nearest to the door.
  feelSick() {
    this.outside = this.aboard.pop();
    const { patient } = this;
    this.dress(patient, this.wool, true);
    this.thingOf(patient).visible = false;
    patient.root.scale.setScalar(1);
    patient.root.rotation.set(0, 0, 0);
    this.scene.add(patient.root);
    this.car.roofLoadHeight = this.seats[this.aboard.length - 1]?.isOnRoof ? ROOM_ON_ROOF : 0;
  }

  stand(x, z, heading) {
    this.patient.placeAt(x, groundHeight(x, z), z, heading);
  }

  feelBetter() {
    const id = this.outside;
    this.outside = null;
    this.board(id);
  }

  // Only an evening with passengers pays for sculpting them.
  person(id) {
    return (this.people[id] ??= this.withThings(new Villager(this.model.materials.figure, { ...this.outfits[id], length: SHORT_COAT }), this.outfits[id]));
  }

  leave() {
    for (const id of this.aboard) this.people[id].root.removeFromParent();
    this.patient?.root.removeFromParent();
    this.outside = null;
    for (const body of this.bodies) this.car.grid.remove(body);
    this.aboard = [];
    this.stage = null;
    this.car.roofLoadHeight = 0;
  }

  dress(person, material, isStanding) {
    person.root.traverse((part) => { if (part.isMesh && part.material.vertexColors) part.material = material; });
    for (const { hip } of person.legs) hip.visible = isStanding;
    if (isStanding) Object.assign(person.now, AT_EASE);
  }

  board(id) {
    if (!this.outfits[id]) return;
    this.dress(this.person(id), this.model.materials.figure, false);
    this.aboard.push(id);
    this.seat(id, this.aboard.length - 1);
  }

  seat(id, i) {
    const { root, legs } = this.people[id];
    const { at, size, turn = 0, isOnRoof = false } = this.seats[i];
    for (const { hip } of legs) hip.visible = this.hasLegroom(i);
    root.position.set(...at);
    root.rotation.set(0, turn, 0);
    root.scale.setScalar(size);
    (isOnRoof ? this.model.rack : this.model.body).add(root);
    this.car.roofLoadHeight = isOnRoof ? ROOM_ON_ROOF : 0;
  }

  // Where there is no legroom, nobody can see the legs either.
  hasLegroom(i) {
    return this.seats[i].knees !== undefined;
  }

  // How somebody sits who leans into the bends and looks about.
  rideOf(i) {
    const sideways = clamp(-(this.car.yawRate ?? 0) * 0.12, -0.25, 0.25);
    const { knees, apart, turn } = this.seats[i];
    const legs = this.hasLegroom(i) ? { sit: 1, knees, apart } : {};
    return { ...AT_EASE, ...legs, nod: 0.04, tilt: sideways * (turn ? -1 : 1), turn: 0.35 * Math.sin(this.clock * 0.41 + i * 2.1), arms: [HANDS_IN_LAP, HANDS_IN_LAP] };
  }
}
