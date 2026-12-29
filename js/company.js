import * as THREE from 'three';
import { Guest } from './guest.js';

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
    if (speaker === guest) return () => this.you;
    if (speaker) return () => this.headOf(speaker);
    const idly = this.idlyWatches(guest);
    return idly && (() => idly);
  }

  update(dt) {
    for (const guest of Object.values(this.guests)) {
      guest.watching = this.watchedBy(guest);
      guest.update(dt);
    }
  }
}
