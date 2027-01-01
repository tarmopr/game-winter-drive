import * as THREE from 'three';
import { Kit } from './kit.js';
import { SNOW, color, v3 } from './houseParts.js';
import { groundHeight, roadEdge, obstacles, LAKE, RINK } from './layout.js';
import { contact } from './carPhysics.js';
import { makeRandom, wrapAngle } from './util.js';

const GRAVITY = 9.8;
const STANDS_BELOW = 0.15;
const SHADOW_REACH = 3;
const BOUNCE = 0.3;
const SHEDS_SNOW_AT = 0.4;
const LINE_STAYS = 5;

const wrapped = color(0xaab2b4);
const netting = color(0x98a0a2);
const steel = color(0x40444a);
const birch = color(0xb48a55);
const red = color(0xa2342a);
const pipe = color(0xb5281f);
const BALE_RADIUS = 0.64;

// Plastic, wound round in overlapping turns.
function modelBale(kit) {
  kit.cylinder('paint', v3(-0.6, 0, 0), v3(0.6, 0, 0), BALE_RADIUS, BALE_RADIUS, 24, wrapped);
  for (const x of [-0.42, -0.2, 0.02, 0.24, 0.46]) kit.cylinder('paint', v3(x, 0, 0), v3(x + 0.12, 0, 0), BALE_RADIUS + 0.008, BALE_RADIUS + 0.002, 24, netting);
}

function modelBaleSnow(kit) {
  kit.blob('snow', 0, 0.58, 0, 0.62, 0.17, 0.42, SNOW, 12);
}

function modelKicksled(kit) {
  for (const s of [-1, 1]) {
    kit.box('metal', s * 0.19, 0.03, 0.2, 0.012, 0.03, 1.9, steel, { skipBottom: false });
    kit.cylinder('metal', v3(s * 0.19, 0.03, 1.15), v3(s * 0.17, 0.26, 1.33), 0.01, 0.01, 5, steel);
    kit.cylinder('paint', v3(s * 0.19, 0.04, 0.12), v3(s * 0.21, 0.95, -0.08), 0.017, 0.017, 6, birch);
    kit.cylinder('paint', v3(s * 0.19, 0.04, 0.80), v3(s * 0.17, 0.42, 0.72), 0.015, 0.015, 6, birch);
  }
  kit.cylinder('paint', v3(-0.28, 0.95, -0.08), v3(0.28, 0.95, -0.08), 0.017, 0.017, 6, birch);
  for (let i = 0; i < 4; i++) kit.box('paint', 0, 0.42, 0.30 + i * 0.12, 0.40, 0.02, 0.085, red, { skipBottom: false });
  for (const h of [0.55, 0.70]) kit.box('paint', 0, h, 0.02, 0.38, 0.06, 0.018, red, { skipBottom: false });
}

function modelGoal(kit) {
  for (const p of [-0.9, 0.9]) {
    kit.cylinder('paint', v3(-0.35, 0, p), v3(-0.35, 1.15, p), 0.035, 0.035, 7, pipe);
    kit.cylinder('paint', v3(-0.35, 1.15, p), v3(0.35, 0.05, p), 0.022, 0.022, 6, pipe);
  }
  kit.cylinder('paint', v3(-0.35, 1.15, -0.9), v3(-0.35, 1.15, 0.9), 0.035, 0.035, 7, pipe);
  kit.cylinder('paint', v3(0.35, 0.05, -0.9), v3(0.35, 0.05, 0.9), 0.025, 0.025, 6, pipe);
}

// Weight in kilograms. grip: how hard the snow holds it back, as a share of its weight.
const KINDS = {
  bale: {
    mass: 420, grip: 0.17, halfX: 0.62, halfZ: 0.66, lift: 0.52, rollsOver: BALE_RADIUS, model: modelBale, cap: modelBaleSnow, turns: 0.5,
    lines: [['Silopall läks jalutama.', 'The silage bale has gone for a walk.'], ['Lehmad ootavad palli. Pall ootab lehmi.', 'The cows are waiting for the bale. The bale is waiting for the cows.']],
  },
  kicksled: {
    mass: 14, grip: 0.16, halfX: 0.28, halfZ: 0.95, lift: 0, model: modelKicksled, turns: 2.2,
    lines: [['Tõukekelk sõitis ära. Omanikku peal ei olnud.', 'The kicksled has left. Its owner was not on it.']],
  },
  goal: {
    mass: 38, grip: 0.16, halfX: 0.39, halfZ: 0.94, lift: 0, model: modelGoal, turns: 1.3,
    lines: [['Värav liigub! Väravavahi unistus.', 'The goal is moving! Every goalkeeper’s dream.'], ['Kohtunik Muri: värav loeb.', 'Muri, the referee: the goal counts.']],
  },
};

const BALES = [[132, 226], [135.5, 229], [139, 227.5], [46, 214], [49, 217], [150, 222], [62, 158], [66, 156], [-92, 116], [-88, 118]];

function placesOfThings() {
  const random = makeRandom(517);
  const goalsAt = [-1, 1].map((side) => {
    const out = side * (RINK.rx - 1.25);
    return { kind: 'goal', x: RINK.x + out * Math.cos(RINK.yaw), z: RINK.z + out * Math.sin(RINK.yaw), yaw: -RINK.yaw + (side < 0 ? Math.PI : 0) };
  });
  return [
    ...BALES.map(([x, z]) => ({ kind: 'bale', x, z, yaw: random() * 3 })).filter(({ x, z }) => roadEdge(x, z) >= 1.5),
    { kind: 'kicksled', x: -27.6, z: 11.5, yaw: 1.5 },
    ...goalsAt,
  ];
}

class LooseThing {
  constructor(scene, materials, home) {
    this.home = home;
    this.kind = KINDS[home.kind];
    Object.assign(this, { mass: this.kind.mass, vx: 0, vz: 0, turning: 0, rolled: 0 });
    this.root = new THREE.Group();
    this.body = this.modelled(this.kind.model, materials);
    this.cap = this.kind.cap ? this.modelled(this.kind.cap, materials) : null;
    scene.add(this.root);
    this.solid = { box: true, hx: this.kind.halfX, hz: this.kind.halfZ, kind: 'soft', load: this };
    this.put(home);
    obstacles.push(this.solid);
  }

  modelled(model, materials) {
    const kit = new Kit();
    kit.setFrame(0, 0, 0, 0);
    model(kit);
    return kit.finish(this.root, materials);
  }

  put({ x, z, yaw }) {
    Object.assign(this.solid, { x, z, yaw });
    this.show();
  }

  get isMoving() {
    return this.vx !== 0 || this.vz !== 0;
  }

  show() {
    const { x, z, yaw } = this.solid;
    const ground = Math.hypot(x - RINK.x, z - RINK.z) < RINK.rx + 2 ? LAKE.level : groundHeight(x, z);
    this.root.position.set(x, ground + this.kind.lift, z);
    this.root.rotation.y = yaw;
    this.body.rotation.x = this.rolled;
    if (this.cap) this.cap.rotation.x = this.rolled;
  }

  moveBy(dx, dz) {
    this.solid.x += dx;
    this.solid.z += dz;
  }

  push(vx, vz) {
    this.vx += vx;
    this.vz += vz;
    const { yaw } = this.solid;
    this.turning = Math.sin(vx * 7.3 + vz * 3.1 + yaw * 5) * this.kind.turns * Math.min(1, Math.hypot(vx, vz) / 4);
  }

  stop() {
    this.vx = this.vz = this.turning = 0;
  }

  // It slows down in the snow, and what stands in the way stops it.
  move(dt, grid) {
    const speed = Math.hypot(this.vx, this.vz);
    const slower = Math.max(0, speed - this.kind.grip * GRAVITY * dt);
    if (slower < STANDS_BELOW) {
      this.stop();
      return;
    }
    this.vx *= slower / speed;
    this.vz *= slower / speed;
    const { solid } = this;
    grid.remove(solid);
    this.moveBy(this.vx * dt, this.vz * dt);
    solid.yaw = wrapAngle(solid.yaw + this.turning * dt);
    this.turning *= Math.exp(-1.2 * dt);
    if (this.kind.rollsOver) this.rolled += ((this.vx * Math.sin(solid.yaw) + this.vz * Math.cos(solid.yaw)) * dt) / this.kind.rollsOver;
    for (const other of grid.near(solid.x, solid.z)) this.meet(other);
    grid.add(solid);
    this.show();
  }

  meet(other) {
    if (other.kind === 'brush') return;
    const { solid } = this;
    const hit = contact(other, solid.x, solid.z, Math.min(solid.hx, solid.hz));
    if (!hit) return;
    this.moveBy(hit.nx * hit.depth, hit.nz * hit.depth);
    const closing = this.vx * hit.nx + this.vz * hit.nz;
    if (closing >= 0) return;
    this.vx -= (1 + BOUNCE) * closing * hit.nx;
    this.vz -= (1 + BOUNCE) * closing * hit.nz;
  }
}

export const layOutLooseThings = (scene, materials) => placesOfThings().map((home) => new LooseThing(scene, materials, home));

// Things that nothing holds: a car pushes them along. By the next evening everything is back where it belongs.
export class LooseThings {
  constructor(things, { physics, game, sound, puffs, bakedShadows }) {
    Object.assign(this, { things, car: physics, game, sound, puffs, bakedShadows });
    this.random = makeRandom(61);
    this.said = new Set();
  }

  update(dt) {
    for (const thing of this.things) {
      if (thing.isMoving) this.follow(thing, dt);
      else if (this.bakedShadows.movers.includes(thing.root)) this.comeToRest(thing);
    }
  }

  follow(thing, dt) {
    const { movers } = this.bakedShadows;
    if (!movers.includes(thing.root)) this.setOff(thing);
    thing.move(dt, this.car.grid);
    const { x, z } = thing.solid;
    const speed = Math.hypot(thing.vx, thing.vz);
    if (thing.cap?.visible && Math.abs(thing.rolled) > SHEDS_SNOW_AT) this.shed(thing);
    if (this.random() < speed * dt * 3) this.puffs.emit({ x, y: groundHeight(x, z) + 0.15, z }, { x: -thing.vx * 0.1, y: this.random.range(0.3, 1), z: -thing.vz * 0.1 }, { size: 0.25, growth: 1.1, life: 0.9, alpha: 0.26, gravity: 2.4 });
  }

  // The snow on top does not come along when it rolls.
  shed(thing) {
    const { random } = this;
    thing.cap.visible = false;
    for (let i = 0; i < 16; i++) {
      const at = thing.cap.localToWorld(new THREE.Vector3(random.range(-0.5, 0.5), BALE_RADIUS, random.range(-0.25, 0.25)));
      this.puffs.emit(at, { x: thing.vx * 0.7 + random.range(-0.5, 0.5), y: random.range(-0.2, 0.8), z: thing.vz * 0.7 + random.range(-0.5, 0.5) }, { size: random.range(0.1, 0.24), growth: 0.5, life: 0.9, alpha: 0.5, gravity: 5 });
    }
  }

  setOff(thing) {
    this.bakedShadows.movers.push(thing.root);
    this.shadowChanged(thing);
    this.sound.splinter(0.3, thing.home.kind);
    const line = thing.kind.lines.find((candidate) => !this.said.has(candidate));
    if (!line || this.game.isTalking) return;
    this.said.add(line);
    this.game.say(...line, LINE_STAYS);
  }

  comeToRest(thing) {
    const { movers } = this.bakedShadows;
    movers.splice(movers.indexOf(thing.root), 1);
    this.shadowChanged(thing);
  }

  shadowChanged({ root }) {
    this.bakedShadows.changedAt(root.position.clone(), SHADOW_REACH);
  }

  put(thing, place) {
    this.car.grid.remove(thing.solid);
    this.shadowChanged(thing);
    thing.stop();
    thing.put(place);
    this.car.grid.add(thing.solid);
    this.shadowChanged(thing);
  }

  isAway({ solid, home }) {
    return solid.x !== home.x || solid.z !== home.z;
  }

  reset() {
    this.said.clear();
    for (const thing of this.things.filter(this.isAway)) {
      thing.rolled = 0;
      this.put(thing, thing.home);
      if (thing.cap) thing.cap.visible = true;
    }
  }

  save() {
    return this.things.flatMap((thing, i) => (this.isAway(thing) ? [[i, ...['x', 'z', 'yaw'].map((name) => Number(thing.solid[name].toFixed(2)))]] : []));
  }

  restore(moved) {
    for (const [i, x, z, yaw] of moved) {
      const thing = this.things[i];
      if (!thing) continue;
      this.put(thing, { x, z, yaw });
      if (thing.cap) thing.cap.visible = false;
    }
  }
}
