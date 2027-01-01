import * as THREE from 'three';
import { Company } from './company.js';
import { Figure, blend, ellipsoid, v3 } from './sculpt.js';
import { SOLE } from './horse.js';
import { NAIL_HOLES } from './horseshoe.js';
import { Sledgehammer } from './sledgehammer.js';
import { SMITHY_PEOPLE } from './smithyPeople.js';
import { ANVIL, COALS } from './smithyPlaces.js';
import { smoothstep } from './util.js';
import { APRON_TIED, apronFall } from './wardrobe.js';

const [LEFT, RIGHT] = [0, 1];
const PLACES = {
  anvil: { x: 0.62, z: -1.06, heading: -0.05, pose: {} },
  bellows: { x: 1.42, z: -1.02, heading: -2.75, pose: {} },
  besideHorse: { x: -1.26, z: -1.00, heading: 0.75, pose: {} },
  hoof: { x: -1.46, z: -1.16, heading: -0.95, pose: { lean: 0.62, nod: 0.34 } },
};
const AT_EASE = [{ forward: 0.10, out: 0.13, bend: 0.34 }, { forward: 0.10, out: 0.13, bend: 0.34 }];
const LIES = {
  fire: { at: COALS.clone().add(v3(0.02, 0.050, 0.30)), turn: [0.30, Math.PI + 0.62, 0] },
  anvil: { at: ANVIL.clone().add(v3(0.06, 0.003, 0)), turn: [0, -0.35, 0] },
};
const HELD_FOOT = 'frontRight';
const NECK_OF_HORSE = v3(-1.80, 1.28, -0.52);
const [PUMPS_FOR, TAP_EVERY, NAIL_EVERY] = [1.15, 0.46, 0.40];
const HAMMER = { raised: 0.34, down: 0.085 };
const CALLS = 3;
const HEAT_LOST = 0.035;
const HAIR = SMITHY_PEOPLE.hilja.outfit.hair;

// A thick plait, from the nape over the left shoulder, out of the way of the sparks.
const FALLS_ALONG = new THREE.CatmullRomCurve3([v3(0.030, 0.605, -0.062), v3(0.078, 0.592, -0.030), v3(0.100, 0.562, 0.030), v3(0.096, 0.510, 0.086), v3(0.090, 0.440, 0.118), v3(0.086, 0.340, 0.136)]);
const STRANDS = 14;

function plait() {
  const figure = new Figure();
  for (let i = 0; i < STRANDS; i++) {
    const { x, y, z } = FALLS_ALONG.getPointAt(i / STRANDS);
    const wide = 0.023 * (1 - i * 0.022);
    const s = i % 2 ? 1 : -1;
    figure.sculpt(v3(x, y, z), blend(0.008, ellipsoid(x + s * 0.007, y, z, wide, 0.021, 0.018), ellipsoid(x - s * 0.009, y - 0.011, z, wide * 0.8, 0.017, 0.016)), HAIR, { across: 18, down: 14, reach: 0.1 });
  }
  const end = FALLS_ALONG.getPointAt(1);
  figure.sculpt(end, ellipsoid(end.x, end.y, end.z, 0.016, 0.010, 0.014), [0.42, 0.05, 0.04], { across: 14, down: 8, reach: 0.1 });
  return figure.sculpt(v3(end.x, end.y - 0.030, end.z), ellipsoid(end.x, end.y - 0.030, end.z, 0.015, 0.030, 0.012), HAIR, { across: 14, down: 12, reach: 0.1 });
}

function smallHammer() {
  const hammer = new THREE.Group();
  const ash = new THREE.MeshStandardMaterial({ color: 0xa57f50, roughness: 0.6 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x55524e, roughness: 0.5, metalness: 0.6 });
  hammer.add(new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.013, 0.34, 10).rotateX(Math.PI / 2).translate(0, 0, 0.11), ash));
  hammer.add(new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.095, 0.034).translate(0, 0, 0.28), steel));
  return hammer;
}

// Hilja at the anvil, at the bellows and under the horse, and the iron that goes from one to the other.
export class SmithyCompany extends Company {
  constructor(room) {
    super(room, SMITHY_PEOPLE);
    Object.assign(this, { iron: room.iron, sound: room.village.sound });
    this.hilja = this.guests.hilja;
    this.hilja.resting = AT_EASE;
    this.hilja.person.body.add(plait().build(room.materials.figure));
    this.apron = this.hangApron();
    this.hammer = smallHammer();
    this.hilja.person.arms[RIGHT].elbow.add(this.hammer);
    this.hilja.person.palmPoint(this.hammer.position);
    this.hammer.rotation.x = 0.75;
    room.castShadowsOf(this.hilja.root);
    room.castShadowsOf(this.iron.root);
    this.sledge = new Sledgehammer(room, ANVIL);
    this.at = v3(0, 0, 0);
    this.settleDown();
  }

  hangApron() {
    const apron = new THREE.Group();
    const fall = apronFall(SMITHY_PEOPLE.hilja.outfit).build(this.room.materials.figure);
    fall.position.set(0, -APRON_TIED.y, -APRON_TIED.z);
    apron.position.set(0, APRON_TIED.y, APRON_TIED.z);
    apron.add(fall);
    this.hilja.person.body.add(apron);
    return apron;
  }

  settleDown() {
    Object.assign(this.hilja, { busy: null, hands: [null, null] });
    this.standAt('anvil');
    this.putAway();
    this.sledge.root.visible = false;
    this.room.horse.root.visible = false;
    this.room.horse.wanted.raises = null;
    this.room.holdLamp('room');
    this.room.puffs(0);
  }

  // Only ever while nobody is looking.
  standAt(name) {
    const { hilja } = this;
    const { x, z, heading, pose } = PLACES[name];
    hilja.root.position.set(x, 0, z);
    Object.assign(hilja, { heading, wantedHeading: heading, pose });
    hilja.put(LEFT, null);
    hilja.put(RIGHT, null);
    this.hammer.visible = name !== 'bellows';
  }

  idlyWatches() {
    return this.you;
  }

  putAway() {
    this.iron.root.visible = false;
  }

  // place: 'fire' or 'anvil'.
  lay(place) {
    const { iron, room } = this;
    const { at, turn } = LIES[place];
    room.root.add(iron.root);
    iron.root.visible = true;
    iron.tongs.visible = true;
    iron.root.position.copy(at);
    iron.root.rotation.set(...turn);
  }

  atFire() {
    this.lay('fire');
    this.standAt('bellows');
    this.hilja.put(LEFT, () => this.room.leverEnd(this.at));
  }

  atAnvil() {
    this.lay('anvil');
    this.standAt('anvil');
    this.hilja.put(LEFT, () => this.tongsEnd());
  }

  tongsEnd() {
    return this.room.root.worldToLocal(this.iron.tongs.localToWorld(this.at.set(0, 0.03, -0.46)));
  }

  pump() {
    this.hilja.do(this.pumping());
  }

  *pumping() {
    const { room, sound } = this;
    sound.bellowsBreathe();
    let hasBlown = false;
    for (let t = 0; t < 1; t += (yield) / PUMPS_FOR) {
      room.puffs(t < 0.45 ? smoothstep(0, 0.45, t) : 1 - smoothstep(0.50, 0.95, t));
      if (t < 0.5 || hasBlown) continue;
      hasBlown = true;
      room.blow();
    }
    room.puffs(0);
  }

  // Three strokes on the bare anvil can be heard as far as the forest.
  call(onEnd) {
    this.hilja.do(this.tapping(CALLS, 1, onEnd));
  }

  tap(times, onTap, onEnd) {
    this.hilja.do(this.tapping(times, 0.55, onEnd, onTap));
  }

  *tapping(times, strength, onEnd, onTap = () => {}) {
    const { hilja, sound, room } = this;
    const over = (up) => ANVIL.clone().add(v3(-0.02, up, -0.26));
    hilja.put(RIGHT, over(HAMMER.raised));
    yield* hilja.wait(0.45);
    for (let i = 0; i < times; i++) {
      hilja.put(RIGHT, over(HAMMER.down));
      yield* hilja.wait(TAP_EVERY * 0.42);
      sound.anvilRings(strength);
      onTap(i + 1);
      if (this.iron.root.visible) room.shower(LIES.anvil.at, 5, 0.5);
      hilja.put(RIGHT, over(HAMMER.raised));
      yield* hilja.wait(TAP_EVERY * 0.58);
    }
    hilja.put(RIGHT, null);
    yield* hilja.wait(0.25);
    onEnd();
  }

  // Your turn, with the big one.
  strike(times, onEnd) {
    this.sledge.strike(times, () => {
      this.sound.anvilStruck();
      this.room.shower(LIES.anvil.at, 26);
      this.iron.wantedHeat = Math.max(0.3, this.iron.wantedHeat - HEAT_LOST);
    }, onEnd);
  }

  // White iron burns up in a shower of stars, and what is left of it does not look like anything.
  burn() {
    this.sound.ironBurns();
    this.room.shower(COALS, 60, 0.9);
    this.iron.become('art');
  }

  quench() {
    this.iron.wantedHeat = 0;
    this.sound.ironHisses(1.2);
    this.room.fume(LIES.anvil.at, 9);
  }

  bringHorse() {
    this.room.horse.root.visible = true;
    this.room.turnHorse('greets');
    Object.assign(this.room.horse.wanted, { turn: 0.15, drop: 0, alarm: 0, raises: null });
  }

  liftFoot() {
    this.standAt('hoof');
    this.putAway();
    this.room.turnHorse('shod');
    this.room.holdLamp('hoof');
    this.room.horse.wanted.raises = HELD_FOOT;
    this.room.horse.wanted.turn = 0.25;
    this.hilja.put(LEFT, () => this.soleInRoom(v3(0.05, 0.10, -0.02)));
    this.hilja.put(RIGHT, { forward: 0.5, out: 0.25, bend: 1.0 });
  }

  get foot() {
    return this.room.horse.legs.find(({ name }) => name === HELD_FOOT).foot;
  }

  soleInRoom(beside) {
    return this.room.root.worldToLocal(this.foot.localToWorld(this.at.copy(SOLE).add(beside)));
  }

  // Still hot, so that it burns its own bed.
  fit() {
    const { iron, room } = this;
    this.foot.add(iron.root);
    iron.root.visible = true;
    iron.tongs.visible = true;
    iron.rasp();
    iron.root.position.copy(SOLE);
    iron.root.rotation.set(0, 0, Math.PI);
    iron.coolAtOnce(0.56);
    iron.wantedHeat = 0;
    this.sound.ironHisses(1.8);
    this.hilja.put(RIGHT, () => this.tongsEnd());
    this.hilja.do(this.fuming(room));
  }

  *fuming(room) {
    for (let i = 0; i < 9; i++) {
      room.fume(this.soleInRoom(v3(0, 0, 0)), 3);
      yield* this.hilja.wait(0.16);
    }
  }

  nail(onEnd) {
    this.hilja.do(this.nailing(onEnd));
  }

  *nailing(onEnd) {
    const { hilja, sound, room, iron } = this;
    iron.tongs.visible = false;
    for (const [i, { x, z }] of NAIL_HOLES.entries()) {
      const over = (up) => () => this.soleInRoom(v3(-x, 0, z)).add(v3(0.20, up + 0.06, -0.12));
      hilja.put(RIGHT, over(0.16));
      yield* hilja.wait(NAIL_EVERY * 0.55);
      hilja.put(RIGHT, over(0.02));
      yield* hilja.wait(NAIL_EVERY * 0.45);
      sound.nailGoesIn();
      iron.driveNails(i + 1);
      room.shower(this.soleInRoom(v3(-x, -0.01, z)), 3, 0.3);
    }
    hilja.put(RIGHT, { forward: 0.3, out: 0.2, bend: 0.6 });
    onEnd();
  }

  setFootDown() {
    this.room.horse.wanted.raises = null;
    this.hilja.pose = {};
    this.hilja.put(LEFT, null);
    this.hilja.put(RIGHT, null);
  }

  admire() {
    this.room.holdLamp('room');
    this.room.turnHorse('greets');
    this.standAt('besideHorse');
    this.hilja.put(RIGHT, NECK_OF_HORSE);
  }

  update(dt) {
    super.update(dt);
    this.apron.rotation.x = -this.hilja.person.body.rotation.x;
    this.sledge.update(dt);
  }
}
