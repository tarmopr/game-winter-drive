import * as THREE from 'three';
import { ContactShadows } from './contactShadows.js';
import { LanternLight } from './lanternLight.js';
import { groundHeight } from './layout.js';
import { clamp, wrapAngle } from './util.js';
import { AT_EASE } from './villager.js';

const HEARD = new THREE.Vector3();
const DRAWN_WITHIN = 110;
const NECK_TURNS = 1.2;
const TURNS_TO_LISTENER = 0.62;
const WALKS = 0.8;
const BOOTS_SHADE = { width: 0.72, length: 0.60, x: 0, z: 0.04 };

// A car that stands in somebody's yard, a lantern, and whoever looks after it. All places are those of the car.
// places: where the keeper stands for each thing there is to do. Whoever standsSquare does not turn away from it while talking. strides: how fast they get there, if not at a walk. Whoever extends this says with pose() what their arms do meanwhile.
export class KeptCar {
  constructor(scene, village, { machine, person, lantern, bodies, casts, places, strides = {} }) {
    Object.assign(this, { village, machine, person, bodies, places, strides });
    this.root = new THREE.Group();
    this.root.visible = false;
    lantern.mesh.scale.setScalar(lantern.size);
    lantern.mesh.position.copy(lantern.at);
    this.root.add(machine.root, person.root, lantern.mesh);
    person.root.add(new ContactShadows([BOOTS_SHADE]).mesh);
    this.light = new LanternLight(village, this.root, { at: lantern.at, size: lantern.size, casts });
    this.clock = 0;
    scene.add(this.root);
  }

  // does: what the keeper is busy with to begin with.
  standAt({ x, z, yaw }, does) {
    this.root.position.set(x, groundHeight(x, z), z);
    this.root.rotation.y = yaw;
    this.root.updateMatrixWorld(true);
    for (const body of this.bodies) {
      const at = this.root.localToWorld(body.at.clone());
      Object.assign(body, { x: at.x, z: at.z, yaw });
      this.village.physics.grid.add(body);
    }
    const place = this.places[does];
    this.does = does;
    this.person.root.position.set(place.x, 0, place.z);
    this.heading = place.heading;
  }

  leave() {
    for (const body of this.bodies) this.village.physics.grid.remove(body);
    this.root.visible = false;
    this.light.goOut();
  }

  get berth() {
    const { position: { x, z }, rotation: { y: yaw } } = this.root;
    return { x, z, yaw };
  }

  // Whether anybody is near enough to see any of it.
  isSeenFrom(distance) {
    this.root.visible = distance < DRAWN_WITHIN;
    if (!this.root.visible) this.light.goOut();
    return this.root.visible;
  }

  // listener: whom the keeper looks at while talking.
  keep(dt, listener) {
    const { person } = this;
    const { heading, standsSquare } = this.places[this.does];
    this.isListening = Boolean(listener);
    const { x, z } = person.root.position;
    const heard = listener && this.root.worldToLocal(HEARD.copy(listener));
    const away = heard ? wrapAngle(Math.atan2(heard.x - x, heard.z - z) - heading) : 0;
    this.walk(dt, standsSquare ? 0 : away * TURNS_TO_LISTENER);
    const turn = heard ? clamp(wrapAngle(heading + away - this.heading), -NECK_TURNS, NECK_TURNS) : 0;
    person.wanted = { ...AT_EASE, turn, ...this.pose() };
  }

  // A few steps from one place to the next, and backwards if something flies up in front of them.
  walk(dt, turnsBy) {
    const { person: { root }, person, does } = this;
    const goal = this.places[does];
    const [dx, dz] = [goal.x - root.position.x, goal.z - root.position.z];
    const left = Math.hypot(dx, dz);
    this.isWalking = left > 0.02;
    const pace = this.strides[does] ?? WALKS;
    const step = Math.min(left, Math.abs(pace) * dt);
    if (this.isWalking) {
      root.position.x += (dx / left) * step;
      root.position.z += (dz / left) * step;
    }
    const looksAlong = this.isWalking && pace > 0 && left > 0.25;
    this.heading += wrapAngle((looksAlong ? Math.atan2(dx, dz) : goal.heading + turnsBy) - this.heading) * (1 - Math.exp(-7 * dt));
    root.rotation.y = this.heading;
    person.update(dt, this.isWalking ? pace : 0);
  }
}
