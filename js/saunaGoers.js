import * as THREE from 'three';
import { sauna } from './layout.js';
import { AT_EASE } from './villager.js';
import { Carpool } from './carpool.js';
import { Way } from './way.js';
import { birchWhisk } from './bather.js';
import { steppingOut } from './backSeat.js';
import { damp, wrapAngle } from './util.js';

const TOWEL = [[0.62, 0.60, 0.56], [0.40, 0.07, 0.06]];
const LINEN = [[0.58, 0.54, 0.44], [0.16, 0.24, 0.40]];
const FELT = { hat: 'felt', hatColor: [0.36, 0.34, 0.31] };
const HAND = [0, -0.305, 0.012];
const GRIP = 0.07;
const IN_LAP = { arm: { forward: 0.35, out: 0.04, bend: 1.15 }, tilt: -1.0 };
const RAISED = { arm: { forward: 0.45, out: 0.12, bend: 1.60 }, tilt: -1.0 };
const LOWERED = { arm: { forward: 0.10, out: 0.20, bend: 0.30 }, tilt: 0.25 };
const SHOULDERED = { arm: { forward: 0.62, out: 0.10, bend: 2.05 }, tilt: -1.75 };
const GOERS = {
  kuuse: { ...FELT, carries: RAISED, cloth: [0.20, 0.07, 0.15], trim: [0.12, 0.04, 0.09], hatBand: [0.42, 0.08, 0.07], scarf: TOWEL },
  mae: { ...FELT, carries: LOWERED, cloth: [0.34, 0.25, 0.09], trim: [0.20, 0.14, 0.05], hatBand: [0.50, 0.36, 0.10], scarf: LINEN },
  poldu: { ...FELT, carries: SHOULDERED, cloth: [0.07, 0.11, 0.17], trim: [0.04, 0.06, 0.10], hatBand: [0.08, 0.18, 0.34], beard: [0.13, 0.08, 0.05], belly: 0.08, scarf: TOWEL },
  nurme: { ...FELT, carries: RAISED, cloth: [0.09, 0.10, 0.08], trim: [0.05, 0.06, 0.05], hatBand: [0.10, 0.20, 0.12], beard: [0.46, 0.45, 0.42], scarf: LINEN },
  soo: { ...FELT, carries: LOWERED, cloth: [0.10, 0.15, 0.09], trim: [0.06, 0.09, 0.06], hatBand: [0.45, 0.10, 0.20], belly: 0.03, scarf: TOWEL },
  jarve: { ...FELT, carries: RAISED, cloth: [0.12, 0.22, 0.26], trim: [0.08, 0.14, 0.17], hatBand: [0.14, 0.32, 0.38], scarf: LINEN },
  lounatalu: { ...FELT, carries: SHOULDERED, cloth: [0.20, 0.12, 0.07], trim: [0.12, 0.07, 0.04], hatBand: [0.40, 0.22, 0.06], beard: [0.28, 0.17, 0.09], belly: 0.10, scarf: TOWEL },
};
const PACE = 1.65;
const FIRST_AFTER = 1.1;
const ONE_AFTER_ANOTHER = 0.95;
const DOOR_CLOSES_AFTER = 0.9;
const LOOKED_AT_FOR = 5;
const DRIVES_OFF_AT = 1.5;
const CLOSE_BEHIND = 0.9;
const FACE_HEIGHT = 1.2;

// Saturday's passengers: seven neighbours with felt hats, towels and birch whisks, who walk into the beach sauna in single file.
export class SaunaGoers extends Carpool {
  constructor(scene, village) {
    super(scene, village, GOERS);
    this.village = village;
    this.leave();
  }

  withThings(person, { carries }) {
    const whisk = birchWhisk().build(this.wool);
    whisk.position.y = GRIP;
    person.whisk = new THREE.Group().add(whisk);
    person.carries = carries;
    person.whisk.position.set(...HAND);
    person.arms[0].elbow.add(person.whisk);
    return person;
  }

  thingOf({ whisk }) {
    return whisk;
  }

  leave() {
    super.leave();
    if (this.isDoorOpen) this.doorstep.close();
    this.isDoorOpen = false;
    this.file = [];
    this.steamAt = Infinity;
    this.lookedAtUntil = 0;
  }

  dress(person, material, isStanding) {
    super.dress(person, material, isStanding);
    person.whisk.visible = true;
    person.whisk.rotation.x = (isStanding ? person.carries : IN_LAP).tilt;
  }

  get doorstep() {
    return this.village.sauna.doorstep;
  }

  arrive() {
    const { doorstep, car } = this;
    const start = steppingOut(car, doorstep.middle);
    this.file = this.aboard.map((id, i) => ({ id, way: new Way([start, ...doorstep.wayFrom(start)]), leavesAt: this.clock + FIRST_AFTER + i * ONE_AFTER_ANOTHER, travelled: 0 }));
    const { x, z } = doorstep.middle;
    this.stage = new THREE.Vector3(x, doorstep.heightAt({ x, z }) + FACE_HEIGHT, z);
    this.lookedAtUntil = Infinity;
  }

  // The driver is in a hurry: whoever still sits in the car gets out at once and joins the file.
  hurryOut() {
    const seated = this.file.filter(({ isOut }) => !isOut).reverse();
    seated.forEach((walker, i) => {
      walker.travelled = i * CLOSE_BEHIND;
      this.getOut(walker);
    });
  }

  getOut(walker) {
    const person = this.people[walker.id];
    this.dress(person, this.wool, true);
    person.root.scale.setScalar(1);
    person.root.rotation.set(0, 0, 0);
    this.scene.add(person.root);
    const { x, z, heading } = walker.way.at(walker.travelled);
    walker.heading = heading;
    person.placeAt(x, this.doorstep.heightAt({ x, z }), z, heading);
    walker.isOut = true;
    this.sound.thump(0.9);
    if (this.file.every(({ isOut }) => isOut)) this.car.roofLoadHeight = 0;
  }

  walk(walker, dt) {
    const person = this.people[walker.id];
    walker.travelled += PACE * dt;
    const { x, z, heading } = walker.way.at(Math.min(walker.travelled, walker.way.length));
    walker.heading += wrapAngle(heading - walker.heading) * (1 - Math.exp(-7 * dt));
    const height = this.doorstep.heightAt({ x, z });
    person.placeAt(x, damp(person.root.position.y, height, 14, dt), z, walker.heading);
    person.wanted = { ...AT_EASE, arms: [person.carries.arm, AT_EASE.arms[1]] };
    if (person.update(dt, PACE)) this.village.tracks.stampPrint(x, z, heading, 0.26, 0.10);
    if (!this.isDoorOpen && this.doorstep.isNear({ x, z })) {
      this.isDoorOpen = true;
      this.doorstep.open();
      this.sound.creak();
    }
    if (walker.travelled < walker.way.length) return;
    walker.isIn = true;
    person.root.removeFromParent();
    if (this.file.every(({ isIn }) => isIn)) this.steamAt = this.clock + DOOR_CLOSES_AFTER;
  }

  // Seven at once is more than the sauna can hold its breath for.
  letOffSteam() {
    this.steamAt = Infinity;
    this.isDoorOpen = false;
    this.doorstep.close();
    this.village.surprises.letSteamOut(sauna);
    this.sound.waterOnStones();
    this.sound.sigh(1.1);
    this.sound.sigh(1.7);
    this.sound.creak();
    this.lookedAtUntil = this.clock + LOOKED_AT_FOR;
  }

  // Follows whoever walks in front, until nobody is left outside.
  get attraction() {
    if (this.clock > this.lookedAtUntil) return null;
    const leader = this.file.find(({ isOut, isIn }) => isOut && !isIn);
    return leader ? this.people[leader.id].root.position.clone().setY(this.stage.y) : this.stage;
  }

  update(dt) {
    this.clock += dt;
    if (this.clock > this.steamAt) this.letOffSteam();
    if (Math.abs(this.village.physics.speed) > DRIVES_OFF_AT) this.hurryOut();
    this.aboard.forEach((id, i) => {
      const walker = this.file[i];
      if (walker?.isIn) return;
      if (walker && !walker.isOut && this.clock > walker.leavesAt) this.getOut(walker);
      if (walker?.isOut) {
        this.walk(walker, dt);
        return;
      }
      const ride = this.rideOf(i);
      this.people[id].wanted = { ...ride, arms: [IN_LAP.arm, ride.arms[1]] };
      this.people[id].update(dt);
    });
  }
}
