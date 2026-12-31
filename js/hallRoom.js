import * as THREE from 'three';
import { Kit } from './kit.js';
import { Showroom } from './showroom.js';
import { Villager } from './villager.js';
import { HALL_PEOPLE } from './hallPeople.js';
import { HallCompany } from './hallCompany.js';
import { RaffleDrum } from './raffleDrum.js';
import { RaffleTickets } from './raffleTickets.js';
import { numbersSheet, onSheet } from './raffleNumbers.js';
import { drawPaper } from './noticePapers.js';
import { makeRandom } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);
const lit = (r, g, b) => new THREE.Color().setRGB(r, g, b);

const FONT = '"Overpass", Arial, sans-serif';
const [LEFT, RIGHT, FRONT, CEILING] = [-4.5, 4.5, 5.0, 4.0];
const STAGE = { at: -3.2, floor: 0.90, from: -3.05, to: 3.05, top: 3.28 };
const TABLE = { x: 1.02, z: -1.52, width: 1.94, depth: 0.76, top: 0.77 };
const DRUM_AT = { x: -0.42, z: -1.62 };
const MACHINE_AT = { x: -1.22, z: -2.36, width: 0.60, height: 0.85, depth: 0.55 };
const BOARD = { x: LEFT + 0.045, y: 1.62, z: 2.35, width: 1.90, height: 1.16 };
const SEAT = 0.46;
const HIP_ABOVE_SEAT = 0.90 - 0.09;
const [CREAM, OIL_GREEN, WOOD, DARK_WOOD, WHITE, VELVET, GOLD, BRASS] = [0xe6d8b4, 0x6f8f7c, 0x9a6a3c, 0x5a3118, 0xe9e4d6, 0x7c1418, 0xc99a3a, 0xc9a24a].map(color);
const HAND = { x: TABLE.x, towards: 0.35, y: 1.17, z: -1.04 };
const CLOTH_FALLS = 0.42;
const LAMPS = [[-2.0, -0.4], [2.0, -0.4], [-2.0, 2.9], [2.0, 2.9]];

// Five in front and three behind them, in the order of their numbers.
const SPOTS = [...[-0.52, -0.18, 0.16, 0.50, 0.84].map((x) => [x, 0.15]), ...[-0.35, -0.01, 0.33].map((x) => [x, -0.17])];

const SEATS = {
  tiiu: { x: -1.62, z: 0.62, yaw: 2.22 },
  evi: { x: -2.32, z: 0.16, yaw: 2.02 },
  rein: { x: 1.78, z: -2.28, yaw: -0.12 },
};
const STANDS_AT = { x: 0.62, z: -2.30 };

const PAPERS = [
  { across: -0.56, up: 0, width: 0.60, height: 0.84, tilt: -0.012 },
  { across: 0.10, up: 0.20, width: 0.46, height: 0.62, tilt: 0.025 },
  { across: 0.64, up: 0.10, width: 0.46, height: 0.62, tilt: -0.030 },
];
// Between what is being said and the answers, or above both on an upright phone.
const paperView = ({ across, up, height }) => {
  const [y, z] = [BOARD.y + up, BOARD.z - across];
  const level = (away, higher) => ({ eye: [BOARD.x + away, y + higher, z], aim: [BOARD.x, y + higher, z], fov: 34 });
  return { ...level(height * 3.5, height * 0.05), wide: level(height * 4.2, height * 0.24), upright: { eye: [BOARD.x + height * 4, y, z], aim: [BOARD.x, y - height * 1.65, z], fov: 50 } };
};

const HALL_VIEWS = {
  door: { eye: [0.25, 1.68, 4.45], aim: [0.10, 1.52, -2.4], fov: 58, upright: { eye: [0.55, 1.68, 4.3], aim: [0.45, 1.55, -2.4], fov: 52 } },
  milvi: { eye: [0.62, 1.56, -0.42], aim: [0.62, 1.30, -2.30], fov: 46, upright: { eye: [0.62, 1.56, -0.42], aim: [0.62, 1.42, -2.30], fov: 44 } },
  rein: { eye: [1.46, 1.44, -0.56], aim: [1.78, 1.16, -2.28], fov: 42, upright: { eye: [1.46, 1.44, -0.50], aim: [1.78, 1.36, -2.28], fov: 46 } },
  audience: { eye: [0.25, 1.46, -0.15], aim: [-1.98, 1.06, 0.44], fov: 42, upright: { eye: [0.35, 1.46, -0.40], aim: [-1.98, 1.27, 0.54], fov: 46 } },
  drum: { eye: [-0.02, 1.56, -0.16], aim: [-0.20, 1.26, -2.0], fov: 52, upright: { eye: [-0.02, 1.56, -0.10], aim: [-0.16, 1.50, -2.0], fov: 52 } },
  tickets: { eye: [0.32, 1.36, -0.72], aim: [0.24, 0.82, -1.40], fov: 40 },
  table: { eye: [1.02, 1.62, -0.55], aim: [1.04, 0.92, -1.58], fov: 57, upright: { eye: [1.16, 2.02, 0.42], aim: [1.16, 1.16, -1.55], fov: 48 } },
  machine: { eye: [-0.92, 1.42, -0.62], aim: [-1.20, 0.66, -2.36], fov: 44 },
  ...Object.fromEntries(PAPERS.map((paper, i) => [`paper ${i}`, paperView(paper)])),
};

function painted(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  return canvas;
}

const lettered = (text, { ground, ink, size, font = FONT }) => (ctx, w, h) => {
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${size}px ${font}`;
  ctx.fillText(text, w / 2, h * 0.54, w * 0.94);
};

// The road goes by outside, under one lamp.
function roadView(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#07132a');
  sky.addColorStop(1, '#2a4668');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const random = makeRandom(23);
  ctx.fillStyle = '#0a1827';
  for (let i = 0; i < 15; i++) {
    const [x, tall] = [random.range(0, w), random.range(0.18, 0.42) * h];
    for (const [low, wide] of [[0, 0.20], [0.25, 0.15], [0.5, 0.09]]) {
      ctx.beginPath();
      ctx.moveTo(x - tall * wide, h * 0.74 - tall * low);
      ctx.lineTo(x, h * 0.74 - tall * Math.min(1, low + 0.5));
      ctx.lineTo(x + tall * wide, h * 0.74 - tall * low);
      ctx.fill();
    }
  }
  const glow = ctx.createRadialGradient(w * 0.7, h * 0.52, 4, w * 0.7, h * 0.52, w * 0.34);
  glow.addColorStop(0, 'rgb(255 214 150 / .95)');
  glow.addColorStop(0.1, 'rgb(255 190 110 / .45)');
  glow.addColorStop(1, 'rgb(255 170 90 / 0)');
  ctx.fillStyle = '#78828e';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.75);
  ctx.quadraticCurveTo(w * 0.5, h * 0.69, w, h * 0.77);
  ctx.lineTo(w, h);
  ctx.fill();
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgb(235 244 255 / .85)';
  for (let i = 0; i < 110; i++) {
    ctx.beginPath();
    ctx.arc(random.range(0, w), random.range(0, h), random.range(0.6, 2.2), 0, 7);
    ctx.fill();
  }
}

// A ring with two crooked lines in it. What they say, only Rein knows.
function stampedShape() {
  const ring = new THREE.Shape().absarc(0, 0, 0.0255, 0, Math.PI * 2);
  ring.holes.push(new THREE.Path().absarc(0, 0, 0.0205, 0, Math.PI * 2, true));
  const lines = [0.006, -0.005].map((y) => new THREE.Shape([[-0.013, y], [0.013, y], [0.013, y + 0.0045], [-0.013, y + 0.0045]].map((at) => new THREE.Vector2(...at))));
  return new THREE.ShapeGeometry([ring, ...lines], 24).rotateZ(0.35).rotateX(-Math.PI / 2);
}

// The hall of the village on an evening when something is on: a table with prizes in front of a stage whose curtain is closed.
export class HallRoom extends Showroom {
  // Built bit by bit, so that the curtain of the game can go on moving in front of it.
  static async build(village, pause) {
    const room = new HallRoom(village);
    room.buildShell();
    room.buildStage();
    await pause();
    room.buildFurniture();
    room.buildTable();
    room.light();
    await pause();
    for (const id of Object.keys(HALL_PEOPLE)) {
      room.invite(id);
      await pause();
    }
    room.settle([0.4, 1.7, 0.2]);
    room.company = new HallCompany(room);
    return room;
  }

  constructor(village) {
    super(village);
    this.hand = HAND;
    this.views = HALL_VIEWS;
    this.people = {};
    this.clock = 0;
    this.random = makeRandom(1934);
    this.materials.numbers = new THREE.MeshStandardMaterial({ map: numbersSheet(), roughness: 0.9, vertexColors: true });
  }

  buildShell() {
    const { kit } = this;
    const corners = [[[RIGHT, STAGE.at], [RIGHT, FRONT]], [[LEFT, FRONT], [LEFT, STAGE.at]], [[RIGHT, FRONT], [LEFT, FRONT]]];
    this.floorAndCeiling('boardH', [LEFT, STAGE.at], [RIGHT, FRONT], 0, color(0x9a6f45));
    this.floorAndCeiling('boardV', [LEFT, STAGE.at], [RIGHT, FRONT], CEILING, color(0xd8d0bc), true);
    for (const [from, to] of corners) {
      this.wall('boardV', from, to, 0, 1.18, OIL_GREEN);
      this.wall('plaster', from, to, 1.18, CEILING, CREAM);
    }
    const depth = FRONT - STAGE.at;
    const middle = (FRONT + STAGE.at) / 2;
    for (const s of [-1, 1]) {
      kit.box('paint', s * (RIGHT - 0.02), 0.08, middle, 0.04, 0.16, depth, DARK_WOOD);
      kit.box('paint', s * (RIGHT - 0.02), 1.19, middle, 0.045, 0.06, depth, WHITE, { skipBottom: false });
      kit.box('paint', s * (RIGHT - 0.06), CEILING - 0.07, middle, 0.12, 0.14, depth, WHITE, { skipBottom: false });
    }
    for (const z of [-1.9, 0.75, 3.4]) this.buildWindow(RIGHT, z);
    for (const z of [0.55, 4.15]) this.buildWindow(LEFT, z);
  }

  buildWindow(x, z) {
    const { kit } = this;
    const side = Math.sign(x);
    const [w, h, y] = [1.10, 2.0, 2.28];
    this.picture(painted(300, 540, roadView), x - side * 0.012, y, z, w, h, -side * Math.PI / 2, { isLit: true, brightness: 0.32 });
    const at = (across, up, wide, high, deep) => kit.box('paint', x - side * deep * 0.5, y + up, z + across, deep, high, wide, WHITE, { skipBottom: false });
    for (const s of [-1, 1]) {
      at((s * w) / 2, 0, 0.09, h + 0.18, 0.08);
      at(0, (s * h) / 2, w + 0.18, 0.09, 0.08);
    }
    at(0, 0, 0.045, h, 0.05);
    for (const up of [0.42, -0.32]) at(0, up, w, 0.045, 0.05);
    kit.box('paint', x - side * 0.12, y - h / 2 - 0.05, z, 0.24, 0.04, w + 0.26, WHITE, { skipBottom: false });
    for (const s of [-1, 1]) {
      kit.grid('cloth', 12, 10, (u, v) => v3(x - side * (0.11 + 0.020 * Math.sin(u * 28)), y + h / 2 + 0.10 - v * (h + 0.06), z + s * (w / 2 + 0.12 - u * 0.25 * (1 - 0.35 * Math.sin(v * 3)))), color(0xb9b08e), { flip: s * side > 0 });
    }
    kit.cylinder('varnish', v3(x - side * 0.11, y + h / 2 + 0.11, z - w / 2 - 0.2), v3(x - side * 0.11, y + h / 2 + 0.11, z + w / 2 + 0.2), 0.014, 0.014, 8, DARK_WOOD);
  }

  buildStage() {
    const { kit } = this;
    const { at, floor, from, to, top } = STAGE;
    const wall = (x0, x1, y0, y1, material, tint) => kit.quad(material, v3(x0, y0, at), v3(x1, y0, at), v3(x1, y1, at), v3(x0, y1, at), tint);
    wall(LEFT, RIGHT, 0, floor, 'boardV', color(0x7a4a30));
    for (const [x0, x1] of [[LEFT, from], [to, RIGHT]]) wall(x0, x1, floor, top, 'plaster', CREAM);
    wall(LEFT, RIGHT, top, CEILING, 'plaster', CREAM);
    kit.box('varnish', 0, floor - 0.02, at + 0.03, RIGHT - LEFT, 0.06, 0.18, WOOD, { skipBottom: false });
    kit.box('paint', 0, 0.08, at + 0.02, RIGHT - LEFT, 0.16, 0.04, DARK_WOOD);
    for (const s of [-1, 1]) {
      const x = s < 0 ? from : to;
      kit.box('paint', x, (floor + top) / 2, at + 0.04, 0.26, top - floor, 0.10, WHITE, { skipBottom: false });
      kit.box('paint', x, (floor + top) / 2, at + 0.10, 0.12, top - floor - 0.2, 0.03, OIL_GREEN, { skipBottom: false });
      kit.box('paint', x, top - 0.10, at + 0.08, 0.34, 0.16, 0.18, WHITE, { skipBottom: false });
    }
    kit.box('paint', 0, top + 0.05, at + 0.05, to - from + 0.36, 0.22, 0.13, WHITE, { skipBottom: false });
    this.picture(painted(1400, 120, lettered('KES TULI, SEE ON OMA', { ground: '#2f4a3e', ink: '#e8c877', size: 84, font: 'Georgia, serif' })), 0, top + 0.42, at + 0.035, 4.4, 0.377, 0);
    kit.box('varnish', 0, top + 0.42, at + 0.015, 4.52, 0.49, 0.03, DARK_WOOD, { skipBottom: false });
    this.hangCurtain();
    for (let i = 0; i < 9; i++) {
      const x = from + 0.45 + (i * (to - from - 0.9)) / 8;
      kit.cylinder('metal', v3(x, floor + 0.01, at + 0.05), v3(x, floor + 0.10, at + 0.02), 0.055, 0.075, 12, color(0x8c8f92), { caps: false });
      kit.blob('glow', x, floor + 0.055, at + 0.02, 0.030, 0.034, 0.030, lit(1.9, 1.25, 0.6), 10);
    }
    for (const [i, x] of [-3.98, -3.98, -3.98].entries()) kit.box('varnish', x, floor * (0.25 + i * 0.25) / 2, at + 0.92 - i * 0.28, 0.72, floor * (0.25 + i * 0.25), 0.28, i % 2 ? WOOD : color(0x8a5c33));
  }

  // Red velvet, bought in 1961 with the money of a pancake morning. The moths paid nothing.
  hangCurtain() {
    const { kit } = this;
    const { at, floor, from, to, top } = STAGE;
    const folds = (x) => 0.052 * Math.sin(x * 21) + 0.022 * Math.sin(x * 47 + 1);
    for (const s of [-1, 1]) {
      const [x0, x1] = s < 0 ? [from + 0.02, 0.03] : [-0.03, to - 0.02];
      kit.grid('cloth', 130, 12, (u, v) => {
        const x = x0 + (x1 - x0) * u;
        return v3(x, top - v * (top - floor - 0.02), at - 0.17 + (s < 0 ? 0 : -0.04) + folds(x) * (0.55 + 0.45 * v));
      }, (p, n) => VELVET.clone().multiplyScalar(0.62 + 0.55 * Math.max(0, n.z) ** 2), { flip: true });
      kit.grid('cloth', 130, 1, (u, v) => {
        const x = x0 + (x1 - x0) * u;
        return v3(x, floor + 0.13 - v * 0.10, at - 0.155 + (s < 0 ? 0 : -0.04) + folds(x));
      }, GOLD, { flip: true });
    }
    const scallop = (x) => 0.36 + 0.13 * Math.abs(Math.sin(((x - from) / (to - from)) * Math.PI * 6));
    const drop = (u) => from + 0.10 + (to - from - 0.20) * u;
    kit.grid('cloth', 150, 5, (u, v) => v3(drop(u), top - v * scallop(drop(u)), at - 0.05 + 0.020 * Math.sin(drop(u) * 34)), (p, n) => VELVET.clone().multiplyScalar(0.72 + 0.5 * Math.max(0, n.z) ** 2), { flip: true });
    kit.grid('cloth', 150, 1, (u, v) => v3(drop(u), top - scallop(drop(u)) + 0.02 - v * 0.055, at - 0.043 + 0.020 * Math.sin(drop(u) * 34)), GOLD, { flip: true });
  }

  buildFurniture() {
    const { kit } = this;
    for (const [z, seats] of [[2.05, [-2.7, -2.15, -1.6, 1.75, 2.3, 2.85]], [2.95, [-2.7, -2.15, -1.6, 1.75, 2.3, 2.85, 3.4]]]) for (const x of seats) this.chair(x + 0.03 * Math.sin(x * 9 + z), z, Math.PI + 0.10 * Math.sin(x * 7 + z * 3));
    for (const { x, z, yaw } of Object.values(SEATS)) this.chair(x, z, yaw);
    this.stove(LEFT + 0.52, -1.45);
    this.piano(3.52, STAGE.at + 0.36);
    this.spruce(-2.45, -2.50);
    this.machine();
    kit.box('varnish', BOARD.x, BOARD.y, BOARD.z, 0.05, BOARD.height + 0.12, BOARD.width + 0.12, WOOD, { skipBottom: false });
    kit.box('cloth', BOARD.x + 0.012, BOARD.y, BOARD.z, 0.05, BOARD.height, BOARD.width, color(0xa77a4c), { skipBottom: false });
    this.picture(painted(700, 130, lettered('TEADETETAHVEL', { ground: '#5a3118', ink: '#f0dca8', size: 84 })), BOARD.x + 0.03, BOARD.y + BOARD.height / 2 + 0.17, BOARD.z, 0.98, 0.18, Math.PI / 2);
    this.paperChains();
  }

  chair(x, z, yaw) {
    const { kit } = this;
    kit.setFrame(x, 0, z, yaw);
    kit.box('varnish', 0, SEAT - 0.015, 0.01, 0.41, 0.03, 0.40, color(0xa87a48), { skipBottom: false });
    for (const sx of [-1, 1]) {
      kit.cylinder('varnish', v3(sx * 0.17, 0, 0.18), v3(sx * 0.17, SEAT - 0.03, 0.16), 0.014, 0.019, 8, DARK_WOOD);
      kit.cylinder('varnish', v3(sx * 0.17, 0, -0.21), v3(sx * 0.17, SEAT, -0.18), 0.014, 0.019, 8, DARK_WOOD);
      kit.cylinder('varnish', v3(sx * 0.17, SEAT, -0.18), v3(sx * 0.17, 0.86, -0.25), 0.019, 0.015, 8, DARK_WOOD);
    }
    kit.grid('varnish', 8, 2, (u, v) => v3((u - 0.5) * 0.38, 0.86 - v * 0.17, -0.235 + 0.035 * (2 * u - 1) ** 2 + v * 0.030), color(0xa87a48), { flip: true });
    kit.grid('varnish', 8, 2, (u, v) => v3((u - 0.5) * 0.38, 0.86 - v * 0.17, -0.252 + 0.035 * (2 * u - 1) ** 2 + v * 0.030), color(0x8a5c33));
    kit.setFrame(0, 0, 0, 0);
  }

  // As tall as the doors and clad in black tin, like in every schoolhouse and station.
  stove(x, z) {
    const { kit } = this;
    const tin = color(0x1d1f22);
    kit.cylinder('stone', v3(x, 0, z), v3(x, 0.10, z), 0.50, 0.50, 32, color(0x8d8880));
    kit.cylinder('polish', v3(x, 0.10, z), v3(x, 2.70, z), 0.42, 0.42, 40, tin);
    for (const y of [0.12, 0.98, 1.84, 2.68]) kit.cylinder('metal', v3(x, y - 0.018, z), v3(x, y + 0.018, z), 0.428, 0.428, 40, color(0x63666a));
    for (const [y, w, h] of [[0.52, 0.30, 0.26], [0.25, 0.26, 0.12]]) {
      kit.box('metal', x + 0.415, y, z, 0.04, h, w, color(0x3a3c40), { skipBottom: false });
      kit.blob('metal', x + 0.445, y, z + w * 0.36, 0.014, 0.014, 0.020, BRASS, 8);
    }
    kit.box('glow', x + 0.437, 0.44, z, 0.004, 0.012, 0.20, lit(4.2, 1.1, 0.16), { skipBottom: false });
    kit.box('metal', x + 0.60, 0.012, z, 0.62, 0.02, 0.72, color(0x54575b));
    for (const [dz, dy, thick] of [[-0.17, 0.078, 0.076], [-0.02, 0.066, 0.064], [0.13, 0.080, 0.078], [-0.10, 0.196, 0.062], [0.05, 0.200, 0.070]]) this.log(x + 0.16, dy + 0.022, z + 0.98 + dz, thick);
    this.stoveLight = this.pointLight(x + 0.75, 0.45, z, 0xff7a2a, 0.9, 3.5);
  }

  // Lies across, and shows its rings.
  log(x, y, z, thick) {
    const { kit } = this;
    kit.cylinder('log', v3(x - 0.46, y, z), v3(x, y, z), thick, thick, 14, color(0x5d4530));
    for (const [share, tint] of [[0.88, 0xc4a06c], [0.62, 0x9a7446], [0.54, 0xc4a06c], [0.26, 0x9a7446], [0.18, 0xb58f5c]]) kit.cylinder('paint', v3(x - 0.01, y, z), v3(x + 0.004 - 0.003 * share, y, z), thick * share, thick * share, 14, color(tint));
  }

  // Its middle C is somewhere in the building.
  piano(x, z) {
    const { kit } = this;
    const black = color(0x2a1610);
    kit.box('varnish', x, 0.62, z, 1.44, 1.24, 0.40, black);
    kit.box('varnish', x, 1.255, z + 0.01, 1.52, 0.035, 0.46, color(0x3a2016), { skipBottom: false });
    kit.box('varnish', x, 0.70, z + 0.32, 1.44, 0.07, 0.30, black, { skipBottom: false });
    kit.box('varnish', x, 0.80, z + 0.215, 1.36, 0.10, 0.03, color(0x3a2016));
    for (const s of [-1, 1]) {
      kit.box('varnish', x + s * 0.68, 0.36, z + 0.40, 0.07, 0.72, 0.07, black);
      kit.box('varnish', x + s * 0.70, 0.76, z + 0.32, 0.05, 0.09, 0.30, black);
    }
    kit.box('paint', x, 0.742, z + 0.36, 1.30, 0.014, 0.15, color(0xded6c0));
    for (let i = 0; i < 38; i++) {
      kit.box('paint', x - 0.65 + (i + 1) * (1.30 / 39), 0.7495, z + 0.36, 0.0025, 0.002, 0.15, color(0x5a5448));
      if (![2, 6].includes(i % 7)) kit.box('paint', x - 0.65 + (i + 1) * (1.30 / 39), 0.756, z + 0.325, 0.016, 0.016, 0.085, color(0x0c0c0d));
    }
    kit.box('cloth', x + 0.25, 1.277, z + 0.04, 0.62, 0.008, 0.36, WHITE);
    kit.cylinder('polish', v3(x + 0.28, 1.28, z + 0.04), v3(x + 0.28, 1.42, z + 0.04), 0.045, 0.060, 18, color(0x35598a));
    for (let i = 0; i < 7; i++) {
      const turn = i * 0.9;
      kit.cylinder('cloth', v3(x + 0.28, 1.40, z + 0.04), v3(x + 0.28 + Math.cos(turn) * 0.13, 1.66 + 0.05 * Math.sin(i * 2), z + 0.04 + Math.sin(turn) * 0.08), 0.004, 0.003, 5, color(0x6b4a2a));
      kit.blob('cloth', x + 0.28 + Math.cos(turn) * 0.13, 1.67 + 0.05 * Math.sin(i * 2), z + 0.04 + Math.sin(turn) * 0.08, 0.016, 0.022, 0.016, color(0xe4dfd2), 8);
    }
    kit.cylinder('varnish', v3(x - 0.05, 0.44, z + 0.80), v3(x - 0.05, 0.50, z + 0.80), 0.17, 0.175, 24, black);
    for (let i = 0; i < 3; i++) kit.cylinder('varnish', v3(x - 0.05, 0.44, z + 0.80), v3(x - 0.05 + Math.cos(i * 2.1) * 0.19, 0, z + 0.80 + Math.sin(i * 2.1) * 0.19), 0.02, 0.014, 8, black);
  }

  spruce(x, z) {
    const { kit, random } = this;
    kit.cylinder('log', v3(x, 0, z), v3(x, 2.1, z), 0.040, 0.010, 8, color(0x5b412b));
    for (const s of [0, 1]) kit.box('varnish', x, 0.03, z, s ? 0.55 : 0.06, 0.05, s ? 0.06 : 0.55, DARK_WOOD);
    const green = [0x1f3d25, 0x2a4c2c, 0x17321f].map(color);
    for (let tier = 0; tier < 15; tier++) {
      const t = tier / 14;
      const reach = 0.70 * (1 - t) + 0.07;
      const branches = Math.round(15 - 8 * t);
      for (let i = 0; i < branches; i++) {
        const turn = (i / branches) * Math.PI * 2 + tier * 1.3 + random.range(-0.12, 0.12);
        const [out, tip] = [v3(Math.cos(turn), 0, Math.sin(turn)), reach * random.range(0.84, 1.08)];
        const root = v3(x, 0.40 + t * 1.66, z);
        const across = v3(-out.z, 0, out.x);
        const shade = green[(tier + i) % 3];
        const end = root.clone().addScaledVector(out, tip).add(v3(0, -0.13 - 0.10 * (1 - t), 0));
        const bend = root.clone().addScaledVector(out, tip * 0.55).add(v3(0, 0.005, 0));
        for (const [side, dy] of [[1, -0.035], [-1, -0.035]]) {
          const wing = bend.clone().addScaledVector(across, side * tip * 0.24).add(v3(0, dy, 0));
          kit.triangle('cloth', ...(side > 0 ? [root, end, wing] : [root, wing, end]), shade);
          kit.triangle('cloth', ...(side > 0 ? [root, wing, end] : [root, end, wing]), shade);
        }
        if ((i + tier) % 4 === 0) kit.blob('glow', end.x, end.y + 0.03, end.z, 0.011, 0.016, 0.011, lit(5.0, 2.7, 0.85), 8);
        if ((i + tier) % 5 === 1) kit.blob('polish', bend.x, bend.y - 0.05, bend.z, 0.027, 0.027, 0.027, [color(0x9c2a22), color(0xb98a34), color(0x2f5b86)][tier % 3], 12);
      }
    }
    kit.blob('polish', x, 2.17, z, 0.026, 0.085, 0.026, GOLD, 12);
  }

  // The first prize, year after year. Its drum has found other work.
  machine() {
    const { kit } = this;
    const { x, z, width: w, height: h, depth: d } = MACHINE_AT;
    const enamel = color(0xe4e2da);
    kit.box('paint', x, h / 2 + 0.02, z, w, h, d, enamel);
    kit.box('paint', x, h + 0.01, z, w + 0.02, 0.03, d + 0.02, color(0xd2cfc4));
    const face = z + d / 2;
    kit.box('paint', x, h - 0.075, face + 0.004, w - 0.02, 0.11, 0.01, color(0xc9ccc8));
    kit.box('paint', x - 0.17, h - 0.075, face + 0.012, 0.18, 0.075, 0.01, color(0x49606e));
    this.knobAt = v3(x + 0.20, h - 0.075, face + 0.012);
    kit.cylinder('metal', v3(x, 0.40, face), v3(x, 0.40, face + 0.025), 0.195, 0.185, 40, color(0xc2c6c8));
    kit.cylinder('paint', v3(x, 0.40, face + 0.02), v3(x, 0.40, face + 0.027), 0.150, 0.150, 36, color(0x07080a));
    const hinge = v3(x - 0.20, 0.40, face + 0.03);
    const ajar = 2.23;
    const door = hinge.clone().add(v3(Math.cos(ajar), 0, Math.sin(ajar)).multiplyScalar(0.185));
    const inside = v3(Math.sin(ajar), 0, -Math.cos(ajar));
    kit.cylinder('metal', door.clone().addScaledVector(inside, -0.019), door, 0.185, 0.185, 36, color(0xc2c6c8));
    kit.cylinder('polish', door, door.clone().addScaledVector(inside, 0.026), 0.145, 0.115, 36, color(0x4c5a62));
    kit.box('metal', hinge.x, 0.40, face + 0.018, 0.034, 0.10, 0.036, color(0x8a8f93), { skipBottom: false });
    const ribbon = color(0xb0221c);
    kit.box('cloth', x + 0.05, h / 2 + 0.02, z, 0.055, h + 0.035, d + 0.022, ribbon);
    for (const s of [-1, 1]) {
      kit.grid('cloth', 12, 5, (u, v) => v3(x + 0.05 + s * (0.012 + 0.14 * Math.sin(u * Math.PI) * (0.6 + 0.4 * u)), h + 0.055 + 0.075 * Math.sin(u * Math.PI * 1.0) + (u - 0.5) * 0.035, z + (v - 0.5) * 0.06 + 0.02 * u), ribbon);
      kit.grid('cloth', 12, 5, (u, v) => v3(x + 0.05 + s * (0.010 + 0.12 * Math.sin(u * Math.PI) * (0.6 + 0.4 * u)), h + 0.050 + 0.060 * Math.sin(u * Math.PI) + (u - 0.5) * 0.035, z + (v - 0.5) * 0.06 + 0.02 * u), color(0x7c1614), { flip: true });
    }
    kit.blob('cloth', x + 0.05, h + 0.065, z, 0.026, 0.024, 0.036, ribbon, 12);
    this.picture(painted(520, 200, lettered('PEAVÕIT', { ground: '#f3e6be', ink: '#8c1f16', size: 118 })), x - 0.02, 0.675, face + 0.016, 0.34, 0.13, 0).rotation.z = 0.03;
    const knob = new THREE.CylinderGeometry(0.030, 0.034, 0.030, 24).rotateX(Math.PI / 2);
    this.knob = this.add(new THREE.Mesh(knob, new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.4 })), this.knobAt.x, this.knobAt.y, this.knobAt.z);
    this.castShadowsOf(this.knob);
  }

  paperChains() {
    const { kit } = this;
    const tints = [0xb03a2c, 0xd9a63c, 0x3f7a55, 0x35598a, 0xe4dfd2].map(color);
    for (const [from, to] of [[v3(LEFT + 0.1, 3.72, -2.9), v3(0, 3.62, 1.4)], [v3(0, 3.62, 1.4), v3(RIGHT - 0.1, 3.72, -2.9)], [v3(LEFT + 0.1, 3.72, 4.6), v3(0, 3.62, 1.4)], [v3(0, 3.62, 1.4), v3(RIGHT - 0.1, 3.72, 4.6)]]) {
      const links = 52;
      for (let i = 0; i < links; i++) {
        const t = (i + 0.5) / links;
        const p = from.clone().lerp(to, t).add(v3(0, -0.62 * 4 * t * (1 - t), 0));
        const yaw = Math.atan2(to.x - from.x, to.z - from.z);
        kit.box('cloth', p.x, p.y, p.z, i % 2 ? 0.022 : 0.066, i % 2 ? 0.066 : 0.022, 0.085, tints[i % tints.length], { tilt: new THREE.Euler(0.45 * (2 * t - 1) * -1, yaw, 0, 'YXZ'), skipBottom: false });
      }
    }
  }

  buildTable() {
    const { kit } = this;
    const { x, z, width, depth, top } = TABLE;
    const linen = color(0xb3a98f);
    const shaded = color(0x9f9478);
    const band = color(0x9c2a22);
    kit.box('cloth', x, top - 0.012, z, width, 0.024, depth, linen);
    for (const [from, to] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) {
      const [a, b] = [from, to].map(([sx, sz]) => v3(x + sx * width / 2, top, z + sz * depth / 2));
      const outward = v3(b.z - a.z, 0, a.x - b.x).normalize().negate();
      const length = a.distanceTo(b);
      const fall = (u, v) => a.clone().lerp(b, u).addScaledVector(outward, v * (0.030 + 0.026 * Math.sin(u * length * 19) + 0.010 * Math.sin(u * length * 41))).setY(top - v * CLOTH_FALLS);
      const rows = [[0, 0.07, linen], [0.07, 0.12, band], [0.12, 0.70, shaded], [0.70, 0.76, band], [0.76, 0.80, shaded], [0.80, 0.90, band], [0.90, 1, shaded]];
      for (const [v0, v1, tint] of rows) kit.grid('cloth', Math.round(length * 44), v1 - v0 > 0.5 ? 5 : 1, (u, v) => fall(u, v0 + (v1 - v0) * v), tint, { flip: true });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('varnish', x + sx * (width / 2 - 0.10), top / 2 - 0.02, z + sz * (depth / 2 - 0.08), 0.06, top - 0.04, 0.06, DARK_WOOD);
    this.cards = SPOTS.map(([dx, dz], i) => this.numberCard(i + 1, x + dx, z + dz + (dz > 0 ? 0.185 : 0.145)));
    this.drum = new RaffleDrum(this, DRUM_AT);
    this.tickets = new RaffleTickets(this, v3(x - 0.82, top, z + 0.15));
    this.cashBox(x - 0.78, z - 0.22);
    this.minutes(x + 0.76, z - 0.20);
  }

  // A folded card that stands up by itself.
  numberCard(number, x, z) {
    const kit = new Kit().setFrame(0, 0, 0, 0);
    const card = this.add(new THREE.Group(), 0, 0, 0);
    const [w, h, y] = [0.040, 0.058, TABLE.top + 0.001];
    kit.quad('numbers', v3(x - w, y, z), v3(x + w, y, z), v3(x + w, y + h, z - 0.022), v3(x - w, y + h, z - 0.022), color(0xffffff), onSheet(number));
    kit.quad('numbers', v3(x + w, y, z - 0.044), v3(x - w, y, z - 0.044), v3(x - w, y + h, z - 0.022), v3(x + w, y + h, z - 0.022), color(0xffffff), onSheet(number));
    kit.finish(card, this.materials);
    return card;
  }

  cashBox(x, z) {
    const { kit } = this;
    kit.box('metal', x, TABLE.top + 0.045, z, 0.22, 0.09, 0.16, color(0x3f5c4a));
    kit.box('metal', x, TABLE.top + 0.095, z, 0.225, 0.012, 0.165, color(0x4d6e59));
    kit.box('paint', x, TABLE.top + 0.103, z, 0.05, 0.003, 0.006, color(0x101010));
  }

  // Rein writes down who won what. In 1998 he needed a second page.
  minutes(x, z) {
    const { kit } = this;
    kit.box('paint', x - 0.02, TABLE.top + 0.008, z, 0.30, 0.014, 0.21, color(0x2c3a30));
    for (const s of [-1, 1]) kit.box('cloth', x - 0.02 + s * 0.070, TABLE.top + 0.019, z, 0.136, 0.008, 0.195, color(0xeae3cd), { tilt: new THREE.Euler(0, 0, -s * 0.03) });
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) kit.box('cloth', x - 0.02 + s * 0.070, TABLE.top + 0.0265, z - 0.078 + i * 0.019, 0.104 - 0.03 * ((i * 7) % 3) / 2, 0.0012, 0.0022, color(0x33415e));
    this.stampsAt = v3(x + 0.05, TABLE.top + 0.024, z);
    const violet = new THREE.MeshStandardMaterial({ color: 0x4b2f86, roughness: 0.9, transparent: true, opacity: 0.85 });
    this.stampMark = this.add(new THREE.Mesh(stampedShape(), violet), this.stampsAt.x, this.stampsAt.y + 0.004, this.stampsAt.z);
  }

  // Lays out the prizes, each on its number.
  showPrizes(prizes) {
    this.cards.forEach((card, i) => { card.visible = Boolean(prizes[i]); });
    const shown = prizes.flatMap((id, i) => (id ? [[id, i]] : []));
    const places = Object.fromEntries(shown.map(([id, i]) => {
      const [dx, dz] = SPOTS[i];
      return [id, { at: [TABLE.x + dx, TABLE.top + 0.002, TABLE.z + dz], turn: 0.35 * Math.sin(i * 2.3) }];
    }));
    this.layOut(shown.map(([id]) => [id, 1]), places);
  }

  // The knob is all that anybody has ever taken home of it.
  showKnob(isThere) {
    this.knob.visible = isThere;
  }

  pinUp(papers) {
    this.pinned ??= PAPERS.map(({ across, up, width, height, tilt }) => {
      const sheet = this.picture(painted(width * 1100, height * 1100, () => {}), BOARD.x + 0.040, BOARD.y + up, BOARD.z - across, width, height, Math.PI / 2);
      sheet.rotation.set(0, Math.PI / 2, 0);
      sheet.rotateZ(tilt);
      sheet.receiveShadow = true;
      return sheet;
    });
    this.pinned.forEach(({ material: { map } }, i) => {
      const { image } = map;
      drawPaper(papers[i])(image.getContext('2d'), image.width, image.height);
      map.needsUpdate = true;
    });
  }

  light() {
    const { kit } = this;
    this.scene.add(new THREE.HemisphereLight(0xffe9cc, 0x7a5a3c, 0.85));
    for (const [x, z] of LAMPS) {
      kit.cylinder('metal', v3(x, 3.36, z), v3(x, CEILING, z), 0.010, 0.010, 8, BRASS);
      kit.cylinder('metal', v3(x, 3.30, z), v3(x, 3.37, z), 0.070, 0.042, 20, BRASS);
      kit.blob('glow', x, 3.18, z, 0.145, 0.135, 0.145, lit(2.9, 2.15, 1.25), 24);
      this.pointLight(x, 2.92, z, 0xffd6a0, 6.5, 7);
      this.halo(x, 3.18, z, [0.060, 0.042, 0.022]);
    }
    this.shadowLight(0.55, 3.55, 0.75, [0.75, 0.7, -1.75], 0xffe2ba, 46, { angle: 0.80, distance: 8, size: 1024 });
    this.pointLight(0.4, 2.0, -2.75, 0xffc890, 1.8, 4);
    this.pointLight(BOARD.x + 0.9, 2.35, BOARD.z, 0xffe0b0, 2.6, 3.5);
    kit.cylinder('metal', v3(BOARD.x, 2.62, BOARD.z), v3(BOARD.x + 0.32, 2.58, BOARD.z), 0.010, 0.010, 6, BRASS);
    kit.cylinder('metal', v3(BOARD.x + 0.33, 2.55, BOARD.z - 0.24), v3(BOARD.x + 0.33, 2.55, BOARD.z + 0.24), 0.028, 0.028, 12, BRASS);
  }

  invite(id) {
    const { outfit, scale } = HALL_PEOPLE[id];
    const person = new Villager(this.materials.figure, outfit);
    person.root.scale.set(...scale);
    this.root.add(person.root);
    this.castShadowsOf(person.root);
    this.people[id] = person;
    if (!SEATS[id]) {
      person.placeAt(STANDS_AT.x, 0, STANDS_AT.z, 0);
      return;
    }
    const { x, z, yaw } = SEATS[id];
    person.placeAt(x, SEAT - HIP_ABOVE_SEAT * person.root.scale.y, z, yaw);
    person.now.sit = 1;
  }

  update(dt) {
    super.update(dt);
    this.clock += dt;
    this.drum.update(dt);
    this.tickets.update(dt);
    this.company.update(dt);
    this.stoveLight.intensity = 0.9 * (1 + 0.2 * Math.sin(this.clock * 9.1));
  }
}
