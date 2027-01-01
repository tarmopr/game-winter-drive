import * as THREE from 'three';
import { PICTURED_AFTER } from './album.js';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { LooseBit } from './looseBit.js';
import { LONG_JOHNS_POLKA, secondsOf } from './tunes.js';
import { clamp } from './util.js';
import { WASHING } from './yardWords.js';

const FIND = 'long johns';
const DANCES = 'longJohns';
const UP = new THREE.Vector3(0, 1, 0);
const SECONDS_PER_STEP = LONG_JOHNS_POLKA.beat * 2;
const BEATS_TO_BEGIN = 3;
const IN_TIME = 2.6;
const [STIFF, CALMS] = [46, 1.5];
const KICK = [1.6, 2.9];
const STILL = { angle: 0.006, speed: 0.05 };
const [FADES_IN, FADES_OUT] = [0.35, 0.6];
const STEPS = { kicks: 0.85, splits: 0.75, turns: 0.34, sways: 0.12, others: 0.44 };
const FROST = { size: 0.10, growth: 0.5, life: 0.9, alpha: 0.34, gravity: 1.8 };
// With one leg up as high as it goes.
const SEEN_AFTER = 10.5 * SECONDS_PER_STEP - PICTURED_AFTER;
const OUT_OF_HEARING = 40;
const PORTRAIT = { out: 3.6, aside: 0.8, up: 1.3, at: 1.25, height: 2.0, flash: 6 };
const LOOKED_AT = { up: 1.35, size: 1.25, seconds: 3.5 };

// One piece on the line: it swings about the rope, and its legs about the hips, if it has any.
class Garment {
  constructor(tools, { x, z, yaw }, { shape, parts: [body, ...legs], at, hips }, index) {
    const place = new THREE.Vector3(x + Math.cos(yaw) * at.x, groundHeight(x, z) + at.y, z - Math.sin(yaw) * at.x);
    this.body = new LooseBit(body, { at: place, yaw }, tools);
    this.legs = legs.map((leg, i) => new LooseBit(leg, { at: hips[i].clone().applyAxisAngle(UP, yaw).add(place), yaw }, tools).hangOn(this.body, hips[i]));
    Object.assign(this, { index, place, isDancer: shape === DANCES, angle: 0, speed: 0 });
  }

  get bits() {
    return [this.body, ...this.legs];
  }

  kick(speed) {
    for (const bit of this.bits) bit.comeLoose();
    this.speed += speed;
  }

  // beat: how many beats of the tune have passed. share: how much it dances.
  move(dt, beat, share) {
    this.speed += (-STIFF * this.angle - CALMS * this.speed) * dt;
    this.angle += this.speed * dt;
    const { part } = this.body;
    const step = Math.sin(beat * Math.PI);
    if (this.isDancer) {
      part.rotation.set(this.angle, share * STEPS.turns * Math.sin(beat * Math.PI / 2), share * STEPS.sways * step);
      this.legs.forEach(({ part: leg }, i) => {
        const side = i ? -1 : 1;
        const kick = share * Math.max(0, side * step);
        leg.rotation.set(-STEPS.kicks * kick - this.angle * 0.5, 0, side * STEPS.splits * kick);
      });
    } else part.rotation.x = this.angle + share * STEPS.others * Math.sin((beat + this.index) * Math.PI);
    return share > 0 || Math.abs(this.angle) > STILL.angle || Math.abs(this.speed) > STILL.speed;
  }

  settle() {
    this.angle = this.speed = 0;
    for (const bit of this.bits) bit.settle();
  }

  vanish() {
    for (const bit of this.bits) bit.vanish();
  }
}

// Washing that froze on the line. It rattles when somebody honks, and long johns have an ear for rhythm.
export class FrozenWashing {
  constructor(scene, village, spots, yards) {
    Object.assign(this, { village, spots, yards });
    // The snow that lies on everything in the village would jump about on cloth that swings.
    const cloth = { paint: villageMaterial({ vertexColors: true, roughness: 0.88 }, { wrap: 0.05 }) };
    for (const spot of spots) {
      const [line] = spot.things;
      spot.garments = line.garments.map((garment, i) => new Garment({ scene, materials: cloth }, line, garment, i));
      spot.canDance = spot.garments.some(({ isDancer }) => isDancer);
    }
  }

  reset() {
    this.clock = 0;
    if (this.dance) this.village.radio.sendGuestHome();
    this.dance = null;
    for (const spot of this.spots) {
      Object.assign(spot, { inTime: 0, honkedAt: -Infinity, hasDanced: false });
      if (spot.isMoving) this.settle(spot);
    }
  }

  settle(spot) {
    spot.isMoving = false;
    const [{ piece }] = spot.things;
    for (const garment of spot.garments) {
      if (piece.isBroken) garment.vanish();
      else garment.settle();
    }
  }

  hearHorn(spot) {
    spot.inTime = this.clock - spot.honkedAt < IN_TIME ? spot.inTime + 1 : 1;
    spot.honkedAt = this.clock;
    this.rattle(spot);
    if (this.dance) return true;
    if (spot.canDance && spot.inTime >= BEATS_TO_BEGIN) {
      this.startDancing(spot);
      return true;
    }
    if (spot.canDance && spot.inTime === BEATS_TO_BEGIN - 1) {
      this.yards.narrate(WASHING.finds);
      return true;
    }
    if (spot.honks > 2 && !spot.canDance) return false;
    const { house } = spot;
    if (spot.honks > 1 || this.yards.isOut(house)) this.yards.narrate(WASHING.rattles);
    else this.yards.tell(this.yards.ownerOf(house), WASHING.first[house.id]);
    return true;
  }

  rattle(spot) {
    const { sound, puffs } = this.village;
    spot.isMoving = true;
    sound.clack();
    sound.rattle();
    for (const garment of spot.garments) {
      garment.kick((garment.index % 2 ? 1 : -1) * (KICK[0] + Math.random() * (KICK[1] - KICK[0])));
      const { x, y, z } = garment.place;
      for (let i = 0; i < 4; i++) puffs.emit({ x: x + (Math.random() - 0.5) * 0.4, y: y - 0.1 - Math.random() * 0.6, z: z + (Math.random() - 0.5) * 0.2 }, { x: (Math.random() - 0.5) * 0.8, y: 0.2, z: (Math.random() - 0.5) * 0.8 }, FROST);
    }
  }

  startDancing(spot) {
    this.dance = { spot, clock: 0, lasts: secondsOf(LONG_JOHNS_POLKA) };
    this.village.game.messageUntil = 0;
    this.village.radio.playTune(LONG_JOHNS_POLKA);
    this.village.passenger.perform('sing');
  }

  keepDancing(dance, dt) {
    dance.clock += dt;
    if (dance.isDiscovered || dance.clock < SEEN_AFTER) return;
    dance.isDiscovered = true;
    this.yards.discover(FIND, this.yards.portraitOf(this.dancersOf(dance.spot), PORTRAIT));
  }

  dancersOf({ garments, things: [{ yaw }] }) {
    const places = garments.filter(({ isDancer }) => isDancer).map(({ place }) => place);
    const middle = (axis) => places.reduce((sum, place) => sum + place[axis], 0) / places.length;
    return { x: middle('x'), z: middle('z'), yaw };
  }

  stopDancing() {
    const { spot } = this.dance;
    this.dance = null;
    spot.inTime = 0;
    this.village.radio.sendGuestHome();
    if (spot.things[0].piece.isBroken) return;
    if (spot.hasDanced || this.yards.near !== spot || this.yards.isOut(spot.house)) return;
    spot.hasDanced = true;
    this.yards.tell(this.yards.ownerOf(spot.house), WASHING.applause[spot.house.id]);
  }

  get attraction() {
    const { near } = this.yards;
    if (!near || (near !== this.dance?.spot && !(this.clock - near.honkedAt < LOOKED_AT.seconds))) return null;
    const [{ x, z }] = near.things;
    return Object.assign(new THREE.Vector3(x, groundHeight(x, z) + LOOKED_AT.up, z), { size: LOOKED_AT.size });
  }

  update(dt) {
    this.clock += dt;
    const { dance } = this;
    if (dance) this.keepDancing(dance, dt);
    for (const spot of this.spots) {
      if (!spot.isMoving) continue;
      const isDancing = dance?.spot === spot;
      const share = isDancing ? clamp(Math.min(dance.clock / FADES_IN, (dance.lasts - dance.clock) / FADES_OUT), 0, 1) : 0;
      const isAnyMoving = spot.garments.map((garment) => garment.move(dt, isDancing ? dance.clock / SECONDS_PER_STEP : 0, share)).some(Boolean);
      if (spot.things[0].piece.isBroken || (!isAnyMoving && !isDancing)) this.settle(spot);
    }
    if (dance && (dance.clock > dance.lasts || this.yards.distanceTo(dance.spot) > OUT_OF_HEARING || dance.spot.things[0].piece.isBroken)) this.stopDancing();
  }
}
