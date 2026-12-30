import * as THREE from 'three';
import { Guest } from './guest.js';
import { smoothstep } from './util.js';

const DRINKS_FROM = new THREE.Vector3(0, -0.105, -0.27);
const YOUR_TILT = 0.79;

// People in a room. Everybody looks at whoever is talking, and that one looks at you.
export class Company {
  constructor(room, people) {
    this.room = room;
    this.guests = Object.fromEntries(Object.entries(room.people).map(([id, person]) => [id, new Guest(person, people[id])]));
    this.speaker = null;
    this.attention = null;
  }

  listenTo(id) {
    this.speaker = id ? this.guests[id] : null;
  }

  headOf({ root }) {
    return new THREE.Vector3(root.position.x, root.position.y + 1.60 * root.scale.y, root.position.z);
  }

  get you() {
    return this.room.village.indoors.eye;
  }

  // What a guest looks at when nobody says anything.
  idlyWatches() {
    return this.attention;
  }

  watchedBy(guest) {
    const { speaker } = this;
    const { gaze } = guest;
    if (gaze) return () => gaze;
    if (speaker === guest) return () => this.you;
    if (speaker) return () => this.headOf(speaker);
    const idly = this.idlyWatches(guest);
    return idly && (() => idly);
  }

  // Your own glass comes up to the camera, and goes down a little lighter.
  *drinkYours(glass, { share, onSwallow, from, to = from }) {
    const { camera } = this.room.village;
    const before = glass.level;
    const move = (place, k, tilt) => {
      const near = this.room.root.worldToLocal(camera.localToWorld(DRINKS_FROM.clone()));
      glass.root.position.lerpVectors(place, near, k);
      glass.root.quaternion.identity().slerp(camera.quaternion, k);
      glass.root.rotateX(tilt);
    };
    for (let t = 0; t < 1; t += (yield) / 0.9) move(from, smoothstep(0, 1, t), 0);
    onSwallow();
    for (let t = 0; t < 1; t += (yield) / 1.5) {
      move(from, 1, YOUR_TILT * Math.sqrt(Math.sin(Math.min(1, t) * Math.PI)));
      glass.level = before - share * smoothstep(0.2, 0.8, t);
    }
    glass.level = Math.max(0, before - share);
    for (let t = 1; t > 0; t -= (yield) / 0.8) move(to, smoothstep(0, 1, t), 0);
    glass.root.position.copy(to);
    glass.root.quaternion.identity();
  }

  update(dt) {
    for (const guest of Object.values(this.guests)) {
      guest.watching = this.watchedBy(guest);
      guest.update(dt);
    }
  }
}
