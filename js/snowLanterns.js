import * as THREE from 'three';
import { groundHeight, houses } from './layout.js';
import { Kit } from './kit.js';
import { solidPost } from './colliders.js';
import { SNOW, v3 } from './houseParts.js';
import { snowySpot } from './snowySpot.js';
import { recall, remember } from './storage.js';
import { clamp, smoothstep, valueNoise } from './util.js';

const RINGS = [[0.36, 9], [0.28, 7], [0.19, 5], [0.09, 3]];
const TOP = { x: 0, y: 0.75, z: 0, r: 0.095 };
const LAMP = { height: 0.42, color: [6.2, 3.5, 1.35], radius: 10 };
const CANDLE = new THREE.Color(5.2, 2.7, 0.95);
const AT_MOST = 10;
const PLACE = { ahead: 5.4, aside: 1.9, radius: 0.55 };
const BALL_EVERY = 0.17;
const FALLS_FOR = 0.16;
const FALLS_FROM = 0.45;
const FLARES_UP_FOR = 1.3;
const LINE_STAYS = 5;
const NEAR_HOUSE = 32;
const ADMIRED = { seconds: 4.5, size: 0.62 };

const PILING = ['Pall palli peale. Muri annab nõu.', 'Ball upon ball. Muri is giving advice.'];
const LIT = ['Põleb. Nüüd leiab koju ka see, kes ei otsi.', 'It is lit. Now even those who are not looking will find home.'];
const LIT_FOR_SOMEBODY = ['Aknas liikus kardin. See tähendab aitäh.', 'A curtain moved. That means thank you.'];
const NO_ROOM = ['Siia latern ei mahu. Küünal ootab.', 'No room for a lantern here. The candle can wait.'];

const balls = [
  ...RINGS.flatMap(([radius, count], level) => Array.from({ length: count }, (_, i) => {
    const around = ((i + (level % 2) / 2) / count) * Math.PI * 2;
    const uneven = Math.sin(i * 7.3 + level * 2.1);
    return { x: Math.cos(around) * (radius + 0.012 * uneven), y: 0.09 + level * 0.165, z: Math.sin(around) * (radius + 0.012 * uneven), r: 0.106 + 0.013 * uneven };
  })),
  TOP,
];

// The snow is thin where a ball turns to the candle, and thinner towards the top.
function litThrough({ x, y, z }, n) {
  const inwards = -(n.x * x + n.z * z) / (Math.hypot(x, z) + 0.02);
  const warmth = 0.10 + 0.90 * smoothstep(-0.75, 0.35, inwards) * (1 - 0.35 * y);
  return new THREE.Color(1, 1 - 0.35 * warmth, 1 - warmth);
}

// Pressed by hand, in mittens, in a hurry.
function layBall(kit, { x, y, z, r }, color) {
  const own = 40 + x * 13 + y * 29 + z * 17;
  kit.grid('snow', 20, 12, (u, v) => {
    const [around, down] = [u * Math.PI * 2, v * Math.PI];
    const n = v3(Math.sin(down) * Math.cos(around), Math.cos(down), Math.sin(down) * Math.sin(around));
    const dented = 1 + 0.085 * valueNoise(own + n.x * 1.7 + n.y, own + n.z * 1.7) + 0.035 * valueNoise(own + n.x * 5, own + n.z * 5 + n.y * 4);
    return v3(x, y, z).addScaledVector(n, r * dented);
  }, color);
}
// On a slope the lowest balls would hang in the air without it.
const layFloor = (kit) => kit.blob('snow', 0, -0.10, 0, 0.66, 0.15, 0.66, SNOW, 28);

function pileUp(kit) {
  layFloor(kit);
  for (const ball of balls) layBall(kit, ball, litThrough);
  for (const [height, radius] of [[0.19, 0.31], [0.35, 0.225], [0.51, 0.135]]) kit.cylinder('glow', v3(0, height - 0.07, 0), v3(0, height + 0.05, 0), radius, radius * 0.86, 16, CANDLE);
}

// Children pile these up from snowballs and hide a candle inside.
export function snowballLantern(kit, lights, group) {
  pileUp(kit);
  lights.add({ position: kit.toWorld(0, LAMP.height, 0).toArray(), color: LAMP.color, radius: LAMP.radius, group });
  solidPost(kit, 0, 0, 0.42, 'soft');
}

function modelOf(materials, build) {
  const kit = new Kit().setFrame(0, 0, 0, 0);
  build(kit);
  return kit.finish(new THREE.Group(), materials);
}

// Lanterns out of the player's own candles. They burn on every evening to come.
export class SnowLanterns {
  constructor(scene, { physics, game, sound, surprises, purse, wildlife, passenger, puffs, lights, spareLamps, materials }) {
    Object.assign(this, { car: physics, game, sound, surprises, purse, wildlife, passenger, puffs, lights });
    const lit = modelOf(materials, pileUp);
    const unlit = modelOf(materials, (kit) => {
      layFloor(kit);
      balls.forEach((ball) => layBall(kit, ball, SNOW));
    });
    this.slots = spareLamps.map((light) => {
      const root = new THREE.Group().add(lit.clone(), unlit.clone());
      root.visible = false;
      scene.add(root);
      return { root, light, solid: null };
    });
    const ball = modelOf(materials, (kit) => layBall(kit, { x: 0, y: 0, z: 0, r: 1 }, SNOW));
    this.balls = balls.map(({ r }) => {
      const model = ball.clone();
      model.scale.setScalar(r);
      model.visible = false;
      scene.add(model);
      return model;
    });
    this.standing = [];
    for (const place of recall('lanterns') ?? []) this.putUp(place);
    this.work = null;
  }

  reset() {
    if (this.work) this.finishWork();
  }

  save() {
    return {};
  }

  restore() {}

  begin(id) {
    if (this.work) this.finishWork();
    const spot = snowySpot(this.car, PLACE, (x, z, radius) => this.wildlife.isOpen(x, z, radius));
    if (!spot) {
      this.game.say(...NO_ROOM, LINE_STAYS);
      return;
    }
    this.purse.take(id);
    this.work = { place: { x: spot.x, z: spot.z, yaw: this.car.yaw }, laid: 0, clock: -0.8 };
    this.game.say(...PILING, LINE_STAYS);
  }

  get attraction() {
    const place = this.work?.place;
    return place ? Object.assign(new THREE.Vector3(place.x, groundHeight(place.x, place.z) + 0.5, place.z), { size: ADMIRED.size }) : null;
  }

  update(dt) {
    if (!this.work) return;
    this.work.clock += dt;
    if (this.work.lantern) this.flareUp();
    else this.pile();
  }

  pile() {
    const { work } = this;
    const { x, z } = work.place;
    const ground = groundHeight(x, z);
    this.balls.forEach((model, i) => {
      const age = work.clock - i * BALL_EVERY;
      const { x: dx, y, z: dz } = balls[i];
      const falling = clamp(1 - age / FALLS_FOR, 0, 1);
      model.visible = age > 0;
      model.position.set(x + dx, ground + y + FALLS_FROM * falling * falling, z + dz);
      if (falling === 0 && i === work.laid) this.lands(i, model.position);
    });
    if (work.laid === balls.length) this.light();
  }

  lands(i, { x, y, z }) {
    this.work.laid++;
    this.sound.burst({ filter: 'lowpass', from: 620 - i * 9, to: 260, q: 0.6, seconds: 0.09, gain: 0.20 });
    for (let k = 0; k < 2; k++) this.puffs.emit({ x, y, z }, { x: (Math.random() - 0.5) * 0.5, y: 0.25, z: (Math.random() - 0.5) * 0.5 }, { size: 0.05, growth: 0.25, life: 0.6, alpha: 0.18, gravity: 0.4 });
  }

  light() {
    const { place } = this.work;
    if (this.standing.length === this.slots.length) this.takeDown(this.standing[0]);
    this.balls.forEach((model) => { model.visible = false; });
    this.work.lantern = this.putUp({ ...place, yaw: 0 });
    this.work.clock = 0;
    this.sound.lightSwitch();
    remember('lanterns', this.standing.map((lantern) => lantern.place));
    this.surprises.found.add('own lantern');
    this.passenger.perform('joy');
    const isForSomebody = houses.some(({ person, x, z }) => person && Math.hypot(place.x - x, place.z - z) < NEAR_HOUSE);
    this.game.say(...(isForSomebody ? LIT_FOR_SOMEBODY : LIT), LINE_STAYS);
    this.flareUp();
  }

  // A match, then the wick, then the whole ball of snow.
  flareUp() {
    const { clock, lantern } = this.work;
    const level = clamp(clock / FLARES_UP_FOR, 0, 1);
    const flicker = level < 1 ? 0.82 + 0.18 * Math.sin(clock * 31) * Math.sin(clock * 19) : 1;
    this.lights.setLevel(lantern.light, level * flicker);
    this.showLit(lantern, level * flicker > 0.45);
    if (clock > FLARES_UP_FOR + ADMIRED.seconds) this.work = null;
  }

  showLit({ root: { children: [lit, unlit] } }, isLit) {
    lit.visible = isLit;
    unlit.visible = !isLit;
  }

  finishWork() {
    if (!this.work.lantern) this.light();
    this.work.clock = FLARES_UP_FOR;
    this.flareUp();
    this.work = null;
  }

  putUp(place) {
    const lantern = this.slots.find(({ solid }) => !solid);
    const { x, z } = place;
    const y = groundHeight(x, z);
    lantern.place = place;
    lantern.root.position.set(x, y, z);
    lantern.root.visible = true;
    this.showLit(lantern, true);
    lantern.solid = { x, z, r: 0.42, kind: 'soft' };
    this.car.grid.add(lantern.solid);
    this.lights.moveTo(lantern.light, [x, y + LAMP.height, z]);
    this.standing.push(lantern);
    return lantern;
  }

  takeDown(lantern) {
    this.car.grid.remove(lantern.solid);
    lantern.solid = null;
    lantern.root.visible = false;
    this.standing = this.standing.filter((other) => other !== lantern);
  }
}

// Lamps for lanterns that nobody has built yet, kept beyond the edge of the village.
export function keepSpareLamps(lights) {
  const nowhere = [1e5, 0, 1e5];
  return Array.from({ length: AT_MOST }, () => lights.add({ position: nowhere, color: LAMP.color, radius: LAMP.radius }));
}
