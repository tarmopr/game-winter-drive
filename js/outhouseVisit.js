import * as THREE from 'three';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { LooseBit } from './looseBit.js';
import { PICTURED_AFTER } from './album.js';
import { recall, remember } from './storage.js';
import { Talk } from './talk.js';
import { damp } from './util.js';
import { DOORS, FIRST_VISIT, GUARDED, LATER_VISITS } from './yardWords.js';

const FIND = 'vacant';
const STORED_AS = 'outhouse';
const HINGE = -0.34;
const OPENS_TO = 1.9;
const [OPENS, SHUTS] = [5, 4];
const OPENS_WITHIN = 1.5;
const IN_FRONT = 1.25;
const ROUND_THE_END = 1.15;
const INSIDE = -0.15;
const STEP = 0.14;
const BENCH = { high: 0.46, deep: 0.46 };
const BOARDS = { color: 0x4f3d2b, roughness: 0.95, side: THREE.BackSide };
const PLANED = { color: 0x6d563c, roughness: 0.9 };
const INDOORS = { snowCover: 0, wrap: 0.5, ambient: 0.7 };
const LAMP = { up: 1.5, out: 0.35, color: new THREE.Color(2.6, 1.6, 0.75), within: 40 };
const SETTLES_FOR = 1.8;
const [PICTURED, FLASH] = [3.1, 6];
const PITCHES = [96, 132, 112];
const GUARD = { across: 0.95, out: 1.0, turned: 0.5 };
const WATCHED_FROM = { wide: { out: 5.6, aside: 2.1, up: 1.45, at: 1.25, toOwnDoor: 0.4 }, upright: { out: 10.5, aside: 2.2, up: 1.9, at: 0.7, toOwnDoor: 0 } };

// One of the doors, for the walk from the car.
class OuthouseDoor {
  constructor(scene, village, thing, row, { boards, planed }) {
    Object.assign(this, { village, thing, row, angle: 0, wanted: 0 });
    const { door, room, yaw } = thing;
    this.leaf = new LooseBit(door.bit, { at: this.at(HINGE, door.out, 0), yaw }, village);
    this.inside = new THREE.Group();
    this.inside.position.copy(this.at(0, 0, 0));
    this.inside.rotation.y = yaw;
    const [w, h, d] = [room.wide - 0.03, room.high - 0.04, room.deep - 0.03];
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2 + 0.06, 0), boards);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(w, BENCH.high, BENCH.deep).translate(0, BENCH.high / 2 + 0.06, (BENCH.deep - d) / 2 + 0.01), planed);
    this.inside.add(walls, bench);
    this.inside.visible = false;
    this.lamp = { position: this.at(0, LAMP.out, LAMP.up), color: new THREE.Color() };
    scene.add(this.inside);
  }

  at(across, out, up) {
    const { x, z, yaw } = this.thing;
    return new THREE.Vector3(x + Math.cos(yaw) * across + Math.sin(yaw) * out, groundHeight(x, z) + up, z - Math.sin(yaw) * across + Math.cos(yaw) * out);
  }

  toLocal(place) {
    const { x, z, yaw } = this.thing;
    const [dx, dz] = [place.x - x, place.z - z];
    return { across: dx * Math.cos(yaw) - dz * Math.sin(yaw), out: dx * Math.sin(yaw) + dz * Math.cos(yaw) };
  }

  get middle() {
    return this.at(0, this.thing.door.out, 0);
  }

  get outward() {
    const { yaw } = this.thing;
    return { x: Math.sin(yaw), z: Math.cos(yaw) };
  }

  get middleOfRow() {
    const { row } = this;
    return new THREE.Vector3(row.reduce((sum, { x }) => sum + x, 0) / row.length, groundHeight(this.thing.x, this.thing.z), row.reduce((sum, { z }) => sum + z, 0) / row.length);
  }

  get guardedFrom() {
    const { x, z } = this.at(GUARD.across, GUARD.out, 0);
    return { x, z, heading: this.thing.yaw - GUARD.turned };
  }

  // Everybody gets into the picture, also those who did not ask for it, but not the car.
  get watched() {
    const { x, z } = this.outward;
    const { physics, viewport } = this.village;
    const post = viewport.x < viewport.y ? WATCHED_FROM.upright : WATCHED_FROM.wide;
    const at = this.middleOfRow.lerp(this.middle, post.toOwnDoor);
    const aside = post.aside * ((physics.x - at.x) * z - (physics.z - at.z) * x > 0 ? -1 : 1);
    const from = at.clone();
    from.x += x * post.out + z * aside;
    from.z += z * post.out - x * aside;
    from.y = groundHeight(from.x, from.z) + post.up;
    at.y += post.at;
    return { from, at };
  }

  // Round the end of the row instead of through the boards.
  wayFrom(place) {
    const { across, out } = this.toLocal(place);
    const ends = this.row.map((one) => this.toLocal(one).across);
    const way = [];
    if (out < IN_FRONT - 0.4) {
      const end = across > 0 ? Math.max(...ends) + ROUND_THE_END : Math.min(...ends) - ROUND_THE_END;
      if (out < -ROUND_THE_END) way.push([end, -ROUND_THE_END]);
      way.push([end, IN_FRONT]);
    }
    return [...way, [0, IN_FRONT], [0, INSIDE]].map(([x, z]) => this.at(x, z, 0));
  }

  heightAt(place) {
    const { across, out } = this.toLocal(place);
    return groundHeight(place.x, place.z) + (Math.abs(across) < 0.5 && Math.abs(out) < 0.7 ? STEP : 0);
  }

  isNear(place) {
    const { across, out } = this.toLocal(place);
    return Math.hypot(across, out) < OPENS_WITHIN;
  }

  open() {
    this.wanted = OPENS_TO;
  }

  close() {
    this.wanted = 0;
  }

  update(dt) {
    if (!this.wanted && !this.angle) return;
    if (this.thing.piece.isBroken) {
      this.angle = this.wanted = 0;
      this.leaf.vanish();
      this.inside.visible = false;
      return;
    }
    this.leaf.comeLoose();
    this.angle = damp(this.angle, this.wanted, this.wanted ? OPENS : SHUTS, dt);
    if (!this.wanted && this.angle < 0.01) {
      this.angle = 0;
      this.leaf.settle();
    }
    this.leaf.part.rotation.y = -this.angle;
    this.inside.visible = this.angle > 0;
    const { limelight, physics } = this.village;
    const distance = Math.hypot(this.lamp.position.x - physics.x, this.lamp.position.z - physics.z);
    if (distance < LAMP.within) limelight.askForLamp(this, { position: this.lamp.position, color: this.lamp.color.copy(LAMP.color).multiplyScalar(this.angle / OPENS_TO), distance });
  }
}

// The only free outhouse in the village, and the company next door.
export class OuthouseVisit {
  constructor(scene, village, row, heartOf, hearts) {
    Object.assign(this, { village, row, heartOf, hearts });
    const inside = { boards: villageMaterial(BOARDS, INDOORS), planed: villageMaterial(PLANED, INDOORS) };
    this.doors = row.map((thing) => new OuthouseDoor(scene, village, thing, row, inside));
    this.talk = new Talk(village);
    this.memory = { visits: 0, ...recall(STORED_AS) };
    this.isSitting = false;
  }

  begin(free) {
    this.free = free;
    this.door = this.doors[free];
    this.nextDoors = this.row.map((_, i) => i).filter((i) => i !== free);
    this.village.game.messageUntil = 0;
    this.village.stroll.to(this.door, () => this.sitDown());
  }

  sitDown() {
    const { stroll } = this.village;
    stroll.stay({ hurry: () => this.talk.hurry(), calledAway: () => this.getUp() });
    this.door.close();
    this.isSitting = true;
    this.clock = 0;
    const { visits } = this.memory;
    this.after(SETTLES_FOR, () => (visits ? this.chat(LATER_VISITS[(visits - 1) % LATER_VISITS.length]) : this.converse(FIRST_VISIT)));
  }

  after(seconds, then) {
    this.later = { at: this.clock + seconds, then };
  }

  spoken({ by, says }) {
    const door = this.nextDoors[by];
    return { by: { name: DOORS[door], pitch: PITCHES[door] }, says, does: () => this.hearts.blink(this.heartOf(this.row[door]), 1) };
  }

  // The picture is taken while everybody is still in place.
  farewell(line) {
    const { by, says, does } = this.spoken(line);
    return { by, says, does: () => { does(); this.discover(); } };
  }

  discover() {
    const { from, at } = this.door.watched;
    this.picturedBy = this.clock + PICTURED_AFTER + 0.2;
    this.village.stories.yards.discover(FIND, Object.assign(at, { viewpoint: from, height: PICTURED, flash: FLASH }));
  }

  chat(lines) {
    this.talk.tell([...lines.slice(0, -1).map((line) => this.spoken(line)), this.farewell(lines.at(-1))], () => this.after(Math.max(0, this.picturedBy - this.clock), () => this.goBack()));
  }

  converse([question, ...questions]) {
    const { choice, game } = this.village;
    this.talk.tell([this.spoken(question)], () => {
      game.say(`${DOORS[this.nextDoors[question.by]]}: „${question.says[0]}“`, `“${question.says[1]}”`, 600);
      choice.ask(question.answers.map(({ text }) => text), (index) => {
        const answer = question.answers[index];
        if (questions.length) this.talk.tell([this.spoken(answer)], () => this.converse(questions));
        else this.chat([answer]);
      });
    });
  }

  goBack() {
    const { stroll, game } = this.village;
    game.messageUntil = 0;
    this.isSitting = false;
    this.door.open();
    this.memory.visits++;
    remember(STORED_AS, this.memory);
    stroll.back(() => game.say(...GUARDED, 5));
  }

  // Whoever is called away in the middle of it leaves as if nothing had happened.
  getUp() {
    this.isSitting = false;
    this.later = null;
    this.talk.stop();
    this.village.choice.close();
    this.village.game.messageUntil = 0;
  }

  update(dt) {
    for (const door of this.doors) door.update(dt);
    if (!this.isSitting) return;
    this.clock += dt;
    this.talk.update();
    if (!this.later || this.clock < this.later.at) return;
    const { then } = this.later;
    this.later = null;
    then();
  }
}
