import * as THREE from 'three';
import { driveHeight, roadEdge } from './layout.js';
import { villageMaterial } from './lighting.js';
import { distanceToObstacle } from './colliders.js';
import { Villager, AT_EASE } from './villager.js';
import { Figure } from './sculpt.js';
import { clamp, damp, lerp, wrapAngle } from './util.js';
import { RoadsideScene } from './roadsides.js';
import { recall, remember } from './storage.js';

const HITCH = { back: 2.0, height: 0.42 };
const ROPE = 4.0;
const RUNNERS = [{ slot: 6, side: 0.21 }, { slot: 7, side: -0.21 }];
const FRICTION = { road: 1.35, snow: 6.5 };
const SITS_AT = -0.50;
const LONG_ENOUGH = 40;
const WORTH_RELEASING = 5;
const HINT_AFTER = 8;
const HELLO = ['Vastlapäev! Võta kelk järele! Mida pikem liug, seda pikem lina.', 'It is Shrovetide! Tow my sledge! The longer the ride, the longer the flax.'];
const HITCHED = ['Tuututa, kui lahti lasta! Hoog sisse!', 'Honk and I let go! Get some speed up!'];
const CHEERS = [
  ['Kiiremini! Nii saab ainult taskurätiku!', 'Faster! This is only enough for a handkerchief!'],
  ['Sirge tee peal lase lahti! Tuut!', 'Let me go on a straight bit! Honk!'],
];
const LET_GO = ['Lasen nööri lahti', 'Let go of the rope'];
const TOO_SLOW = ['Nii ei liugle isegi tigu! Hoogu, hoogu!', 'Not even a snail slides like that! Faster, faster!'];
const RESULTS = [
  [70, ['Linad kasvavad üle kirikutorni!', 'The flax will outgrow the church tower!']],
  [LONG_ENOUGH, ['Linad kasvavad üle aia! Särgid kogu perele!', 'The flax will outgrow the fence! Shirts for the whole family!']],
  [20, ['Üks särk tuleb ära. Lühikeste käistega.', 'That makes one shirt. With short sleeves.']],
  [0, ['Taskurätik. Väike. Proovime uuesti!', 'A handkerchief. A small one. Let us try again!']],
];
const RECORD = ['Küla rekord!', 'A village record!'];

const linda = ([estonian, english]) => [`Linda: „${estonian}“`, `“${english}”`];

function sledge(material) {
  const birch = [0.36, 0.22, 0.11];
  const red = [0.36, 0.045, 0.035];
  const steel = [0.22, 0.23, 0.25];
  const figure = new Figure();
  const box = (w, h, d, x, y, z, color, tilt = 0) => figure.add(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), color);
  for (const s of [1, -1]) {
    box(0.030, 0.022, 1.16, s * 0.21, 0.014, -0.05, steel);
    box(0.034, 0.055, 1.12, s * 0.21, 0.055, -0.05, birch);
    for (let i = 0; i < 5; i++) {
      const turn = (i + 0.5) * 0.30;
      box(0.034, 0.050, 0.092, s * 0.21, 0.045 + 0.27 * (1 - Math.cos(turn)), 0.50 + 0.27 * Math.sin(turn), birch, -turn);
    }
    for (const z of [-0.45, 0.02, 0.42]) box(0.030, 0.20, 0.040, s * 0.20, 0.165, z, birch);
  }
  for (let i = 0; i < 5; i++) box(0.078, 0.020, 1.12, (i - 2) * 0.098, 0.275, -0.05, i % 2 ? red : birch);
  box(0.46, 0.030, 0.034, 0, 0.255, 0.42, birch);
  box(0.46, 0.030, 0.034, 0, 0.255, -0.45, birch);
  return figure.build(material);
}

// Shrovetide: who slides farthest gets the longest flax.
export class SledgeRide extends RoadsideScene {
  constructor(scene, application) {
    super(application, { appearsAfter: 1, radius: 0.5, eyeHeight: 0.9 });
    const wool = villageMaterial({ vertexColors: true, roughness: 0.92 }, { wrap: 0.3, ambient: 1.2 });
    this.rider = new Villager(wool, { cloth: [0.10, 0.17, 0.12], trim: [0.05, 0.08, 0.06], scarf: [[0.50, 0.12, 0.07], [0.60, 0.52, 0.36]], hat: 'beanie', hatColor: [0.45, 0.10, 0.07], hatBand: [0.60, 0.55, 0.45], length: 0.10, belly: 0.05, trousers: [0.06, 0.065, 0.09] });
    this.rider.root.position.set(0, SITS_AT, -0.16);
    this.rider.wanted = this.riding();
    this.root.add(sledge(wool), this.rider.root);
    this.rope = new Figure().add(new THREE.CylinderGeometry(0.013, 0.013, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), [0.30, 0.24, 0.15]).build(wool);
    this.rope.visible = false;
    scene.add(this.root, this.rope);
    this.best = recall('longest-ride') ?? 0;
  }

  leave(state) {
    super.leave(state);
    this.rope.visible = false;
  }

  get attraction() {
    return ['waiting', 'inviting'].includes(this.state) ? super.attraction : null;
  }

  say(lines, seconds) {
    this.sound.mumble(6, 205);
    this.game.say(...linda(lines), seconds);
  }

  riding(joy = 0) {
    const holds = { forward: 0.95, out: 0.12, bend: 0.35 };
    const waves = { forward: 1.2 + 1.2 * joy, out: 0.5, bend: 0.4 };
    return { ...AT_EASE, sit: 1, lean: -0.10, nod: 0.05, arms: [holds, joy > 0.1 ? waves : holds] };
  }

  perform(dt) {
    this.rider.wanted = this.riding(this.distance < 30 ? 0.5 + 0.5 * Math.sin(this.clock * 6) : 0);
    this.rider.update(dt);
  }

  greet() {
    this.state = 'inviting';
    this.hitchesAt = this.clock + (this.hasRidden ? 1.4 : 4.8);
    if (!this.hasRidden) this.say(HELLO, 4.8);
    this.passenger.perform('perk');
  }

  inviting(dt) {
    this.perform(dt);
    if (this.isLeftBehind) {
      this.state = 'waiting';
      return;
    }
    if (this.clock < this.hitchesAt) return;
    this.state = 'towed';
    this.car.grid.remove(this.body);
    this.rope.visible = true;
    this.speed = 0;
    this.towedAt = this.clock;
    this.cheers = 0;
    this.sound.clank();
    this.say(HITCHED, 4);
    const { x, z } = this.hitch();
    const heading = Math.atan2(x - this.root.position.x, z - this.root.position.z);
    this.start = { x: this.root.position.x, z: this.root.position.z, heading: this.root.rotation.y };
    this.aligned = 0;
    this.heading = heading;
  }

  hitch() {
    const { trailer } = this.village;
    if (trailer.isHitched) return trailer.tail;
    const { x, z, yaw } = this.car;
    return { x: x - Math.sin(yaw) * HITCH.back, z: z - Math.cos(yaw) * HITCH.back };
  }

  // The sledge follows the end of its rope, so it cuts every corner a little.
  towed(dt) {
    const hitch = this.hitch();
    const { position } = this.root;
    const dx = hitch.x - position.x;
    const dz = hitch.z - position.z;
    const pull = Math.hypot(dx, dz);
    const slack = Math.max(0, pull - ROPE);
    const move = Math.min(slack, Math.max(this.speed + 14 * dt, Math.hypot(this.car.vx, this.car.vz) + 3) * dt);
    const nx = position.x + (dx / pull) * move;
    const nz = position.z + (dz / pull) * move;
    this.speed = damp(this.speed, move / Math.max(dt, 1e-4), 9, dt);
    if (move > 1e-4) this.heading += wrapAngle(Math.atan2(dx, dz) - this.heading) * (1 - Math.exp(-7 * dt));
    this.slideTo(nx, nz, dt);
    this.drawRope(hitch);
    this.rider.wanted = this.riding(this.speed > 7 ? 0.6 + 0.4 * Math.sin(this.clock * 9) : 0);
    this.rider.update(dt);
    const isDue = this.clock - this.towedAt > HINT_AFTER * (this.cheers + 1);
    if (isDue && this.cheers < CHEERS.length && !this.game.isTalking) this.say(CHEERS[this.cheers++], 4);
  }

  slideTo(x, z, dt) {
    const y = driveHeight(x, z);
    const ahead = driveHeight(x + Math.sin(this.heading) * 0.5, z + Math.cos(this.heading) * 0.5);
    const { root } = this;
    root.position.set(x, damp(root.position.y, y, 18, dt), z);
    root.rotation.set(-Math.atan2(ahead - y, 0.5) * 0.8, this.heading, 0.03 * Math.sin(this.clock * 11) * clamp(this.speed / 10, 0, 1), 'YXZ');
    RUNNERS.forEach(({ slot, side }) => this.village.tracks.stampWheel(slot, x + Math.cos(this.heading) * side, z - Math.sin(this.heading) * side, 0.045, 0.6));
    const isOffRoad = roadEdge(x, z) > 0;
    if (this.speed > 4 && Math.random() < dt * (isOffRoad ? 60 : this.speed * 1.3)) this.puffs.emit({ x, y: y + 0.08, z }, { x: (Math.random() - 0.5) * 1.6, y: 0.4 + Math.random(), z: (Math.random() - 0.5) * 1.6 }, { size: 0.2, growth: 1.1, life: 0.8, alpha: 0.22, gravity: 1.6 });
  }

  drawRope({ x, z }) {
    const from = this.root.localToWorld(new THREE.Vector3(0, 0.30, 0.60));
    const to = new THREE.Vector3(x, this.car.y + HITCH.height, z);
    this.rope.position.copy(from);
    this.rope.lookAt(to);
    this.rope.scale.set(1, 1, from.distanceTo(to));
  }

  get deed() {
    return this.state === 'towed' && this.speed >= WORTH_RELEASING ? { says: LET_GO, does: () => this.release() } : null;
  }

  hearHorn() {
    if (this.state !== 'towed') return false;
    if (this.speed < WORTH_RELEASING) {
      this.say(TOO_SLOW, 3.4);
      return true;
    }
    this.release();
    return true;
  }

  release() {
    this.state = 'gliding';
    this.rope.visible = false;
    this.from = { x: this.root.position.x, z: this.root.position.z };
    this.length = 0;
    this.sound.whoosh();
    this.sound.giggle(0.2);
    this.passenger.perform('joy');
  }

  gliding(dt) {
    const { x, z } = this.root.position;
    const deceleration = lerp(FRICTION.road, FRICTION.snow, clamp(roadEdge(x, z) / 0.6, 0, 1));
    this.speed = Math.max(0, this.speed - deceleration * dt);
    const step = this.speed * dt;
    const nx = x + Math.sin(this.heading) * step;
    const nz = z + Math.cos(this.heading) * step;
    const isBlocked = this.car.grid.near(nx, nz).some((o) => o !== this.body && distanceToObstacle(o, nx, nz) < 0.35);
    if (isBlocked) this.speed = 0;
    else {
      this.length += step;
      this.slideTo(nx, nz, dt);
    }
    this.rider.wanted = this.riding(1);
    this.rider.update(dt);
    if (this.speed < 0.25) this.measure();
  }

  measure() {
    const metres = Math.round(this.length);
    const [, [estonian, english]] = RESULTS.find(([atLeast]) => metres >= atLeast);
    const isRecord = this.best > 0 && metres > this.best;
    if (metres > this.best) {
      this.best = metres;
      remember('longest-ride', metres);
    }
    if (metres >= LONG_ENOUGH) this.surprises.found.add('longest ride');
    this.say([`${metres} meetrit! ${isRecord ? `${RECORD[0]} ` : ''}${estonian}`, `${metres} metres! ${isRecord ? `${RECORD[1]} ` : ''}${english}`], 5.5);
    this.sound.sweetLands();
    this.hasRidden = true;
    this.moveTo(this.root.position.x, this.root.position.z, this.heading);
    this.state = 'waiting';
  }
}
