import * as THREE from 'three';
import { Kit } from './kit.js';
import { ClueOnStick } from './clueOnStick.js';
import { LOOSE_PAGES, PAPER_SNOW, PaperStorm } from './paperStorm.js';
import { TinSheet, WindMachine } from './stageMachines.js';
import { paintedKitchen } from './stageBackdrop.js';
import { damp, smoothstep } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);

export const STAGE = { at: -3.2, floor: 0.90, from: -3.05, to: 3.05, top: 3.28 };
const BACK = -5.75;
const BACKDROP = { width: 6.1, height: 2.62 };
const [VELVET, GOLD, WOOD, RAW, DARK_WOOD, NIGHT] = [0x7c1418, 0xc99a3a, 0x9a6a3c, 0xb99a68, 0x5a3118, 0x0b0b0d].map(color);
const TABLE = { x: -0.72, z: -4.95, width: 0.96, depth: 0.60, height: 0.74 };
const CUPBOARD = { x: 1.42, z: -5.42, width: 0.74, height: 1.42, depth: 0.34 };
const PANCAKES = 22;
const GATHERED = 0.17;
const CLOTH_EASES = 3.2;
const DIMS_IN = 1.6;
// The moment in which nobody sees who comes and goes.
export const DARK_AFTER = DIMS_IN / 2;
export const CURTAIN_OPENS = 1.6;
export const CURTAIN_FALLS = 1.4;
// Four footlights, one lamp from the front, and what is left of the light in the hall.
const STAGE_LIGHTS = [
  { position: v3(-1.7, 1.12, -3.34), power: 2.3 }, { position: v3(1.7, 1.12, -3.34), power: 2.3 },
  { position: v3(-1.2, 3.35, -4.3), power: 2.6 }, { position: v3(1.2, 3.35, -4.3), power: 2.6 },
  { position: v3(0.5, 2.72, 0.6), power: 105, aim: v3(0, 1.75, -4.7) }, { position: v3(0, 1, 0), power: 0.30 },
];

// The lamp over the raffle table hangs so high that everybody on the floor gets a moustache. For a dance it comes from behind you.
const FLOOR_LIGHT = { position: v3(0.25, 2.10, 3.10), power: 30, aim: v3(0.70, 1.20, -0.30) };

// From the prompter's box, at the feet of everybody. A low screen looks higher up, so that the faces are below what is said. An upright phone has room for one at a time, or for all of them from the middle of the hall.
const BOX = [0.12, 1.42, -1.72];
const LOW_SCREEN = 400;
const onStage = (x, upright) => ({ eye: BOX, aim: [x * 0.22, 1.95, -4.6], fov: 56, wide: { eye: BOX, aim: [x * 0.22, 2.56, -4.6], fov: 68, below: LOW_SCREEN }, upright });
const alone = (x) => ({ eye: [x * 0.5, 1.55, -2.35], aim: [x, 1.435, -4.4], fov: 34 });
const towards = (x) => onStage(x, alone(x));
// Whoever is stuck, and what they make of a word. face: how high it is.
const closeTo = (x, face) => {
  const eye = [0.12 + (x - 0.12) * 0.45, 1.62, -2.20];
  return { eye, aim: [x, face - 0.24, -4.4], fov: 42, wide: { eye, aim: [x, face + 0.26, -4.4], fov: 48, below: LOW_SCREEN }, upright: alone(x) };
};
export const STAGE_VIEWS = {
  stage: onStage(0, { eye: [-0.1, 1.72, 0.55], aim: [-0.22, 0.45, -4.5], fov: 40 }),
  'on tiiu': towards(-1.60), 'on evi': towards(-0.36), 'on milvi': towards(0.36), 'on rein': towards(0.96),
  'close tiiu': closeTo(-1.62, 2.08), 'close evi': closeTo(-0.10, 2.48), 'close milvi': closeTo(0.30, 2.48), 'close rein': closeTo(1.06, 2.52),
  clue: { eye: [0.05, 1.62, -1.72], aim: [-0.52, 1.72, -4.4], fov: 48, wide: { eye: [0.05, 1.62, -1.72], aim: [-0.52, 2.34, -4.4], fov: 65, below: LOW_SCREEN }, upright: { eye: [-0.50, 1.70, -1.35], aim: [-0.52, 1.60, -4.4], fov: 22 } },
  tin: { eye: [1.62, 1.98, -3.46], aim: [2.94, 2.30, -3.98], fov: 48 },
  wind: { eye: [-1.36, 1.86, -3.44], aim: [-2.66, 1.62, -3.94], fov: 48, wide: { eye: [-1.30, 1.90, -3.30], aim: [-2.70, 1.62, -3.76], fov: 36, below: LOW_SCREEN } },
};

// Behind the red curtain of the village hall: a kitchen of cloth and slats, and what makes the weather in it.
export class Stage {
  constructor(room) {
    this.room = room;
    this.opened = this.wantedOpen = 0;
    this.evening = this.wantedEvening = 0;
    this.lights = [];
    this.hangCurtain();
    this.set = room.add(new THREE.Group());
    this.buildSet();
    this.tin = new TinSheet(room, this.set, v3(3.05, 0, -3.74));
    this.wind = new WindMachine(room, this.set, v3(-2.70, STAGE.floor, -3.66));
    this.snow = new PaperStorm(this.set, STAGE.floor, PAPER_SNOW);
    this.pages = new PaperStorm(this.set, STAGE.floor, LOOSE_PAGES);
    this.clue = new ClueOnStick(room, this.set, v3(-0.98, STAGE.floor, -3.98));
    room.castShadowsOf(this.set);
    this.close();
  }

  // Red velvet, bought in 1961 with the money of a pancake morning. The moths paid nothing.
  hangCurtain() {
    const { room } = this;
    const { at, floor, from, to, top } = STAGE;
    const folds = (x) => 0.052 * Math.sin(x * 21) + 0.022 * Math.sin(x * 47 + 1);
    this.halves = [-1, 1].map((s) => {
      const kit = new Kit().setFrame(0, 0, 0, 0);
      const [x0, x1] = s < 0 ? [from + 0.02, 0.03] : [-0.03, to - 0.02];
      const edge = s < 0 ? x0 : x1;
      const behind = s < 0 ? 0 : -0.04;
      const across = (u) => x0 + (x1 - x0) * u;
      kit.grid('cloth', 130, 12, (u, v) => v3(across(u) - edge, top - v * (top - floor - 0.02), behind + folds(across(u)) * (0.55 + 0.45 * v)), (p, n) => VELVET.clone().multiplyScalar(0.62 + 0.55 * Math.max(0, n.z) ** 2), { flip: true });
      kit.grid('cloth', 130, 1, (u, v) => v3(across(u) - edge, floor + 0.13 - v * 0.10, behind + 0.015 + folds(across(u))), GOLD, { flip: true });
      const half = room.add(new THREE.Group(), edge, 0, at - 0.17);
      kit.finish(half, room.materials);
      room.castShadowsOf(half);
      return half;
    });
    const { kit } = room;
    const scallop = (x) => 0.36 + 0.13 * Math.abs(Math.sin(((x - from) / (to - from)) * Math.PI * 6));
    const drop = (u) => from + 0.10 + (to - from - 0.20) * u;
    kit.grid('cloth', 150, 5, (u, v) => v3(drop(u), top - v * scallop(drop(u)), at - 0.05 + 0.020 * Math.sin(drop(u) * 34)), (p, n) => VELVET.clone().multiplyScalar(0.72 + 0.5 * Math.max(0, n.z) ** 2), { flip: true });
    kit.grid('cloth', 150, 1, (u, v) => v3(drop(u), top - scallop(drop(u)) + 0.02 - v * 0.055, at - 0.043 + 0.020 * Math.sin(drop(u) * 34)), GOLD, { flip: true });
  }

  buildSet() {
    const { room, set } = this;
    const { at, floor, from, to } = STAGE;
    const kit = new Kit().setFrame(0, 0, 0, 0);
    kit.quad('boardH', v3(from - 0.7, floor, at), v3(to + 0.7, floor, at), v3(to + 0.7, floor, BACK - 0.3), v3(from - 0.7, floor, BACK - 0.3), color(0x8a6240), [[0, 0], [4.8, 0], [4.8, 1.8], [0, 1.8]]);
    for (const s of [-1, 1]) {
      const x = s * (to + 0.7);
      const [near, far] = s < 0 ? [at, BACK - 0.3] : [BACK - 0.3, at];
      kit.quad('cloth', v3(x, floor, far), v3(x, floor, near), v3(x, 4.2, near), v3(x, 4.2, far), NIGHT);
    }
    kit.quad('cloth', v3(from - 0.7, floor, BACK - 0.3), v3(to + 0.7, floor, BACK - 0.3), v3(to + 0.7, 4.2, BACK - 0.3), v3(from - 0.7, 4.2, BACK - 0.3), NIGHT);
    kit.quad('cloth', v3(from - 0.7, 4.0, BACK - 0.3), v3(to + 0.7, 4.0, BACK - 0.3), v3(to + 0.7, 4.0, at), v3(from - 0.7, 4.0, at), NIGHT);
    this.sideFlats(kit);
    this.furniture(kit);
    kit.finish(set, room.materials);
    const kitchen = room.picture(paintedKitchen(BACKDROP.width, BACKDROP.height), 0, floor + BACKDROP.height / 2, BACK, BACKDROP.width, BACKDROP.height, 0);
    kitchen.material.roughness = 0.95;
    set.add(kitchen);
  }

  // Their edges show how they are made: slats, sacking and one nail too few.
  sideFlats(kit) {
    const { floor } = STAGE;
    for (const s of [-1, 1]) {
      const [front, back] = [v3(s * 2.30, floor, -4.72), v3(s * 2.86, floor, BACK + 0.02)];
      const up = v3(0, 2.36, 0);
      const [left, right] = s < 0 ? [front, back] : [back, front];
      const corners = [left, right, right.clone().add(up), left.clone().add(up)];
      kit.quad('boardH', ...corners, color(0xb5834c));
      kit.quad('cloth', ...[...corners].reverse(), color(0xa8926a));
      kit.box('varnish', front.x, floor + 1.18, front.z + 0.012, 0.045, 2.40, 0.028, RAW);
      kit.cylinder('varnish', v3(front.x + s * 0.03, floor + 1.45, front.z - 0.03), v3(front.x + s * 0.50, floor + 0.02, front.z - 0.05), 0.016, 0.016, 6, RAW);
    }
  }

  furniture(kit) {
    const { floor } = STAGE;
    const { x, z, width, depth, height } = TABLE;
    const top = floor + height;
    kit.box('varnish', x, top - 0.02, z, width, 0.035, depth, WOOD, { skipBottom: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('varnish', x + sx * (width / 2 - 0.06), floor + height / 2 - 0.02, z + sz * (depth / 2 - 0.06), 0.05, height - 0.03, 0.05, DARK_WOOD);
    const [squares, fall] = [12, 0.17];
    for (let i = 0; i < squares; i++) {
      const at = x - width / 2 - 0.01 + ((i + 0.5) / squares) * (width + 0.02);
      const wide = (width + 0.02) / squares;
      for (let row = 0; row < 7; row++) kit.box('cloth', at, top + 0.001, z - depth / 2 + ((row + 0.5) / 7) * depth, wide, 0.004, depth / 7, (i + row) % 2 ? color(0xd9d2c0) : color(0xb23b34));
      for (let row = 0; row < 2; row++) kit.box('cloth', at, top - fall * ((row + 0.5) / 2), z + depth / 2 + 0.008, wide, fall / 2, 0.006, (i + row) % 2 ? color(0xb23b34) : color(0xd9d2c0), { skipBottom: false });
    }
    this.pancakes(kit, x - 0.12, top, z + 0.05);
    this.cupboard(kit);
    this.stool(kit, -1.76, -4.42, 0.42);
  }

  // From the prompter's box one looks up at the table, so it takes a good many to be seen.
  pancakes(kit, x, y, z) {
    const [thick, plate] = [0.0095, 0.014];
    kit.cylinder('polish', v3(x, y, z), v3(x, y + plate, z), 0.105, 0.135, 28, color(0xe4e0d4));
    for (let i = 0; i < PANCAKES; i++) {
      const [dx, dz] = [0.010 * Math.sin(i * 2.6) + 0.018 * Math.sin(i * 0.31), 0.010 * Math.cos(i * 1.9)];
      const from = y + plate + i * thick;
      kit.cylinder('paint', v3(x + dx, from, z + dz), v3(x + dx, from + thick * 0.86, z + dz), 0.098, 0.101, 24, color(i % 2 ? 0xc98a3c : 0xd9a457));
    }
  }

  cupboard(kit) {
    const { floor } = STAGE;
    const { x, z, width, height, depth } = CUPBOARD;
    const [green, light] = [color(0x4d6f5c), color(0xd8c89a)];
    kit.box('paint', x, floor + height / 2, z, width, height, depth, green);
    kit.box('paint', x, floor + height + 0.015, z + 0.01, width + 0.07, 0.035, depth + 0.05, light, { skipBottom: false });
    for (const s of [-1, 1]) {
      kit.box('paint', x + s * width * 0.245, floor + 0.40, z + depth / 2 + 0.006, width * 0.44, 0.62, 0.014, light, { skipBottom: false });
      kit.box('paint', x + s * width * 0.245, floor + 0.40, z + depth / 2 + 0.012, width * 0.34, 0.50, 0.012, green, { skipBottom: false });
      kit.blob('polish', x + s * 0.035, floor + 0.44, z + depth / 2 + 0.030, 0.014, 0.014, 0.014, GOLD, 10);
    }
    kit.box('paint', x, floor + 1.08, z + depth / 2 + 0.002, width * 0.88, 0.52, 0.008, NIGHT);
    kit.box('paint', x, floor + 0.835, z + depth / 2 + 0.05, width * 0.92, 0.022, 0.11, light, { skipBottom: false });
    this.jarStands = v3(x - 0.10, floor + 0.846, z + depth / 2 + 0.055);
  }

  stool(kit, x, z, yaw) {
    const { floor } = STAGE;
    kit.setFrame(x, floor, z, yaw);
    kit.cylinder('varnish', v3(0, 0.43, 0), v3(0, 0.46, 0), 0.19, 0.19, 28, WOOD);
    for (let i = 0; i < 4; i++) {
      const turn = Math.PI / 4 + (i * Math.PI) / 2;
      kit.cylinder('varnish', v3(Math.cos(turn) * 0.13, 0.43, Math.sin(turn) * 0.13), v3(Math.cos(turn) * 0.19, 0, Math.sin(turn) * 0.19), 0.017, 0.014, 8, DARK_WOOD);
    }
    kit.setFrame(0, 0, 0, 0);
  }

  // The lamps of the hall become the footlights. No light is added, because each one would cost something in every frame, all evening.
  borrow({ lamps, spot, daylight }) {
    this.lights = [...lamps, spot, daylight].map((light, i) => ({ light, home: { position: light.position.clone(), power: light.intensity, aim: light.target?.position.clone() }, there: STAGE_LIGHTS[i] }));
    this.spot = this.lights.find(({ light }) => light === spot);
    this.overTable = this.spot.home;
  }

  lightFloor() {
    this.spot.home = FLOOR_LIGHT;
  }

  lightTable() {
    this.spot.home = this.overTable;
  }

  close() {
    this.opened = this.wantedOpen = 0;
    this.evening = this.wantedEvening = 0;
    this.set.visible = false;
    this.clearUp();
    this.showLights();
  }

  clearUp() {
    for (const paper of [this.snow, this.pages]) paper.sweepUp();
    this.clue.takeAway();
  }

  // How far the curtain is drawn, from shut, 0, to open, 1.
  drawTo(share) {
    this.wantedOpen = share;
    this.set.visible = true;
  }

  dim() {
    this.wantedEvening = 1;
  }

  brighten() {
    this.wantedEvening = 0;
  }

  // Thunder, snow or wind.
  make(kind) {
    const happens = {
      tin: () => this.tin.shake(),
      snow: () => this.snow.blow(),
      wind: () => {
        this.wind.crank();
        this.pages.blow();
      },
    };
    happens[kind]();
  }

  // Half way everything is dark, and that is when the lamps change places.
  showLights() {
    const isThere = this.evening > 0.5;
    const share = isThere ? smoothstep(0.5, 1, this.evening) : 1 - smoothstep(0, 0.5, this.evening);
    const flash = isThere ? 1 + this.tin.flash : 1;
    for (const { light, home, there } of this.lights) {
      const { position, power, aim } = isThere ? there : home;
      light.position.copy(position);
      light.intensity = power * share * flash;
      if (aim) light.target.position.copy(aim);
    }
  }

  update(dt) {
    this.opened = damp(this.opened, this.wantedOpen, CLOTH_EASES, dt);
    for (const half of this.halves) half.scale.x = 1 - (1 - GATHERED) * this.opened;
    if (!this.wantedOpen && this.opened < 0.004) this.set.visible = false;
    const step = dt / DIMS_IN;
    this.evening += Math.max(-step, Math.min(step, this.wantedEvening - this.evening));
    if (this.lights.length) this.showLights();
    if (!this.set.visible) return;
    this.tin.update(dt);
    this.wind.update(dt);
    this.snow.update(dt);
    this.pages.update(dt);
    this.clue.update(dt);
  }
}
