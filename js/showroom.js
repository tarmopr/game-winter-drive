import * as THREE from 'three';
import { Interior, ABOVE_VILLAGE } from './interior.js';
import { ThingModels, INDOORS } from './thingModels.js';
import { Tankard } from './tankard.js';
import { smoothstep } from './util.js';

// Bigger and tipped towards whoever picked it up, so that it shows its best side.
const HELD = {
  tankard: { size: 1.05, tip: -0.35 }, coffee: { size: 1.5, tip: -0.45 }, socks: { size: 1.35, tip: 0.95 }, kroon: { size: 1.7, tip: 1.05 }, gingerbread: { size: 2.0, tip: 1.15 },
  egg: { size: 2.6, tip: 0.5 }, bolt: { size: 2.6, tip: 0.5 }, cone: { size: 2.4, tip: 0.5 }, cranberries: { size: 1.7, tip: 0.75 }, wellington: { size: 1.05, tip: 0.6 }, jug: { size: 1.1, tip: 0.35 }, spare: { size: 0.62, tip: 1.2 }, rope: { size: 0.9, tip: 0.9 }, mitten: { size: 1.45, tip: 1.1 }, lights: { size: 1.3, tip: 0.95 },
  alarm: { size: 1.6, tip: 0.22 }, calendar: { size: 1.45, tip: 0.40 }, doily: { size: 1.45, tip: 1.15 }, pigPortrait: { size: 1.5, tip: 0.35 }, knob: { size: 2.2, tip: 0.95 }, sourCream: { size: 1.9, tip: -0.30 },
};
const ORDINARILY_HELD = { size: 1.9, tip: 0.7 };
const LIFTS_IN = 0.45;
const PUT_BACK_IN = 0.35;
const TURNS = { far: 0.55, fast: 0.8 };
const WITHIN_REACH = 0.16;

// The way a heap is laid: three below, two between them, one on top.
const HEAP = [[0, 0], [1, 0], [-1, 0], [0.5, 1], [-0.5, 1], [0, 2]];

// A place where things lie about, and one of them at a time can be picked up and looked at.
export class Showroom extends Interior {
  constructor(village) {
    super(village);
    this.models = new ThingModels(INDOORS);
    this.things = new THREE.Group();
    this.root.add(this.things);
    this.lying = new Map();
    this.held = null;
  }

  modelOf(id) {
    if (id !== 'tankard') return this.models.of(id);
    return new THREE.Group().add(new Tankard(this.materials).root);
  }

  // Lays out what there is of each thing. Whatever is in the hand stays there.
  layOut(counts, places) {
    const inHand = this.held?.id;
    this.held = this.returning = null;
    this.things.clear();
    this.lying.clear();
    for (const [id, count] of counts) this.lying.set(id, this.heapUp(id, count, places[id]));
    this.castShadowsOf(this.things);
    if (this.lying.has(inHand)) this.pickUp(inHand, 1);
  }

  // Returns the one that will be picked up: the last one laid.
  heapUp(id, count, { at: [x, y, z], turn, lean = 0, step = [0, 0, 0] }) {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const models = HEAP.slice(0, count).map(([aside, layer], i) => {
      const model = this.modelOf(id);
      const [dx, dz] = [step[0] * aside, step[1] * aside];
      model.position.set(x + dx * cos + dz * sin, y + step[2] * layer, z - dx * sin + dz * cos);
      model.rotation.set(lean, turn + 0.16 * Math.sin(i * 5.1), 0);
      this.things.add(model);
      return model;
    });
    return this.settled(models.at(-1));
  }

  settled(model) {
    return { model, home: { position: model.position.clone(), quaternion: model.quaternion.clone() } };
  }

  pickUp(id, lifted = 0) {
    if (this.held?.id === id) return;
    this.putBack();
    this.held = { id, lifted, turn: 0, ...this.lying.get(id) };
  }

  putBack() {
    if (!this.held) return;
    if (this.returning) this.place(this.returning.model, this.returning.home, 0, 0, ORDINARILY_HELD);
    const { id, model, home, lifted } = this.held;
    this.returning = { id, model, home, lifted };
    this.held = null;
  }

  // Between its place, 0, and the hand, 1.
  place(model, home, lifted, turn, { size, tip }) {
    const k = smoothstep(0, 1, lifted);
    const { x = 0, towards, y, z } = this.hand;
    model.position.lerpVectors(home.position, new THREE.Vector3(x + (home.position.x - x) * towards, y, z), k);
    model.position.y += 0.10 * Math.sin(k * Math.PI);
    model.quaternion.slerpQuaternions(home.quaternion, new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, 0)), k);
    model.scale.setScalar(1 + (size - 1) * k);
  }

  update(dt) {
    const { held, returning } = this;
    if (held) {
      held.lifted = Math.min(1, held.lifted + dt / LIFTS_IN);
      held.turn += TURNS.fast * dt;
      this.place(held.model, held.home, held.lifted, TURNS.far * Math.sin(held.turn), HELD[held.id] ?? ORDINARILY_HELD);
    }
    if (!returning) return;
    returning.lifted = Math.max(0, returning.lifted - dt / PUT_BACK_IN);
    this.place(returning.model, returning.home, returning.lifted, 0, HELD[returning.id] ?? ORDINARILY_HELD);
    if (!returning.lifted) this.returning = null;
  }

  // Which thing lies where the ray of a finger ends.
  touchedBy(ray) {
    let [nearest, distance] = [null, WITHIN_REACH];
    const place = new THREE.Vector3();
    for (const [id, { home }] of this.lying) {
      const away = ray.distanceToPoint(place.copy(home.position).setY(home.position.y + ABOVE_VILLAGE + 0.02));
      if (away < distance) [nearest, distance] = [id, away];
    }
    return nearest;
  }
}
