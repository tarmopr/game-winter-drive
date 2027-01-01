import * as THREE from 'three';
import { feltBoot } from './horn.js';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { nearby } from './tailor.js';
import { damp } from './util.js';
import { FROM, KENNELS, TENANT } from './yardWords.js';

const FIND = 'man in the kennel';
const RENTED = 'lepa';
const PITCH = 104;
const BOOTS = { apart: 0.085, up: 0.17, out: 0.30, pulledIn: 0.62, splay: 0.16 };
const KEEPS_IN = 7;
const OWNS_UP = { in: 0.4, pictured: 1.4 };
const PORTRAIT = { out: 2.6, aside: 1.1, up: 0.85, at: 0.42, height: 1.3, flash: 6 };
const SNORES_EVERY = 5.5;
const SNORES_AFTER = 2.5;
const DRAWN_WITHIN = 70;
const LOOKS_FOR = { answer: 9.5, snoring: 4 };
const LOOKED_AT = { up: 0.45, size: 0.85 };

// Two kennels stand empty, because the dogs sleep on sofas. In the third somebody has found some peace.
export class Kennels {
  constructor(scene, village, spots, yards) {
    Object.assign(this, { village, spots, yards, sound: village.sound });
    this.rented = spots.find(({ house: { id } }) => id === RENTED);
    const [{ x, z, yaw, wayIn }] = this.rented.things;
    this.boots = new THREE.Group();
    this.boots.position.set(x, groundHeight(x, z), z);
    this.boots.rotation.y = yaw;
    const felt = villageMaterial({ vertexColors: true, roughness: 0.95 }, { wrap: 0.3 });
    this.pair = nearby({ x, z }, () => [-1, 1].map((side) => {
      const boot = feltBoot(felt);
      boot.visible = true;
      boot.rotation.set(-Math.PI / 2, 0, side * BOOTS.splay, 'YXZ');
      boot.position.set(wayIn.x + side * BOOTS.apart, BOOTS.up, 0);
      return boot;
    }));
    this.sill = wayIn.z;
    this.boots.add(...this.pair);
    scene.add(this.boots);
  }

  reset() {
    Object.assign(this, { clock: 0, comesOutAt: 0, pulled: 0, snoresAt: 0, looksUntil: 0, picturedAt: Infinity, isFed: false });
  }

  get isTenantIn() {
    return !this.yards.isOut(this.rented.house) && !this.rented.things[0].piece.isBroken;
  }

  pullIn() {
    this.comesOutAt = this.clock + KEEPS_IN;
    this.looksUntil = this.clock + LOOKS_FOR.answer;
  }

  bark(line) {
    this.pullIn();
    this.yards.tell({ name: FROM.kennel[0], pitch: PITCH }, line);
  }

  hearHorn(spot) {
    const { house, honks } = spot;
    if (spot === this.rented) return this.askTenant(honks);
    const line = KENNELS[house.id][honks - 1];
    if (!line || this.yards.isOut(house)) return false;
    for (const delay of [0.1, 0.55]) this.sound.gruffBark(delay);
    this.yards.tell(this.yards.ownerOf(house), line);
    return true;
  }

  askTenant(honks) {
    if (!this.isTenantIn) {
      if (honks === 1) this.yards.narrate(TENANT.isOut);
      return honks === 1;
    }
    const line = TENANT.barks[honks - 1] ?? (honks === TENANT.barks.length + 1 ? TENANT.after : null);
    if (!line) return false;
    this.bark(line);
    if (honks === TENANT.barks.length) this.ownUp();
    return true;
  }

  ownUp() {
    this.comesOutAt = this.clock + OWNS_UP.in;
    this.picturedAt = this.clock + OWNS_UP.pictured;
  }

  deedAt(spot) {
    const { purse } = this.village;
    if (spot !== this.rented || !this.isTenantIn || this.isFed || spot.honks < TENANT.barks.length || !purse.count('sausage')) return null;
    return { says: TENANT.giveSausage, does: () => this.feed() };
  }

  feed() {
    this.isFed = true;
    this.village.purse.take('sausage');
    this.sound.bite();
    this.bark(TENANT.thanks);
  }

  // His wife asks from the cellar.
  answerWife() {
    this.pullIn();
  }

  get attraction() {
    if (this.clock > this.looksUntil) return null;
    const { x, y, z } = this.boots.position;
    return Object.assign(new THREE.Vector3(x, y + LOOKED_AT.up, z), { size: LOOKED_AT.size });
  }

  update(dt, near, stoodFor) {
    this.clock += dt;
    if (this.clock > this.picturedAt) {
      this.picturedAt = Infinity;
      this.yards.discover(FIND, this.yards.portraitOf(this.rented.things[0], PORTRAIT));
    }
    const { x, z } = this.boots.position;
    this.boots.visible = this.isTenantIn && Math.hypot(this.village.physics.x - x, this.village.physics.z - z) < DRAWN_WITHIN;
    if (!this.boots.visible) return;
    const isIn = this.clock < this.comesOutAt;
    this.pulled = damp(this.pulled, isIn ? 1 : 0, isIn ? 14 : 2, dt);
    this.pair.forEach((boot, i) => {
      boot.position.z = this.sill + BOOTS.out - BOOTS.pulledIn * this.pulled;
      boot.rotation.z = (i ? 1 : -1) * BOOTS.splay + 0.05 * Math.sin(this.clock * 1.15 + i * 0.6);
    });
    if (near !== this.rented || isIn || stoodFor < SNORES_AFTER || this.clock < this.snoresAt) return;
    if (!this.snoresAt) this.looksUntil = this.clock + LOOKS_FOR.snoring;
    this.snoresAt = this.clock + SNORES_EVERY;
    this.sound.snore();
  }
}
