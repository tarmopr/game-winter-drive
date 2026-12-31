import * as THREE from 'three';
import { Interior } from './interior.js';
import { Villager, AT_EASE } from './villager.js';
import { PUB_PEOPLE } from './pubPeople.js';
import { PubCompany } from './pubCompany.js';
import { DrinkGlass } from './beer.js';
import { CardTable } from './cardTable.js';
import { drawDeck } from './cardFaces.js';
import { keepBoth } from './keptOnce.js';
import { makeRandom } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);
const lit = (r, g, b) => new THREE.Color().setRGB(r, g, b);

const oneOf = (list, random) => list[Math.floor(random() * list.length)];

const LEFT = -4.3;
const RIGHT = 4.1;
const BACK = -3.5;
const FRONT = 3.1;
const CEILING = 2.62;
const BAR = { from: -1.35, to: 3.35, z: -1.75, depth: 0.52, top: 1.09 };
const TABLE = { x: -1.95, z: 0.55, radius: 0.60, top: 0.76 };
const CORNER_TABLE = { x: 2.75, z: 1.15 };
const LOGS = color(0xb98a5c);
const DARK_WOOD = color(0x5a3118);
const LIGHT_WOOD = color(0xb98a55);
const SEAT = 0.47;
const HIP_ABOVE_SEAT = 0.90 - 0.09;

const AT_CARDS = { eye: [-1.95, 1.62, 1.68], aim: [-1.95, 0.87, 0.42], fov: 49, wide: { eye: [-1.95, 1.78, 1.66], aim: [-1.95, 0.70, 0.40], fov: 58 }, upright: { eye: [-1.95, 2.02, 2.42], aim: [-1.95, 0.60, 0.62], fov: 47 } };
// On a phone held upright only one of the neighbours fits in beside the pastor.
const turnedTowards = (across) => ({ ...AT_CARDS, upright: { ...AT_CARDS.upright, aim: [-1.95 + across, 0.62, 0.55] } });

export const PUB_VIEWS = {
  door: { eye: [0.55, 1.66, 2.75], aim: [-0.35, 1.13, -1.2], fov: 56, upright: { eye: [1.20, 1.66, 2.75], aim: [0.55, 1.20, -2.0], fov: 50 } },
  bar: { eye: [0.95, 1.58, -0.42], aim: [0.95, 1.50, -2.52], fov: 40, upright: { eye: [0.95, 1.58, -0.42], aim: [0.95, 1.72, -2.52], fov: 40 } },
  taps: { eye: [0.86, 1.56, -0.52], aim: [0.52, 1.42, -2.40], fov: 46 },
  table: { eye: [-1.95, 1.50, 1.78], aim: [-1.95, 0.93, 0.10], fov: 56 },
  cards: AT_CARDS,
  'cards of kalju': turnedTowards(-0.34),
  'cards of pastor': AT_CARDS,
  'cards of leida': turnedTowards(0.34),
  guests: { eye: [-0.62, 1.50, 1.98], aim: [-2.05, 1.05, 0.10], fov: 50 },
  corner: { eye: [1.45, 1.42, 0.35], aim: [3.75, 1.10, 0.98], fov: 42 },
  bell: { eye: [1.02, 1.52, -0.30], aim: [1.16, 2.03, -2.50], fov: 42, upright: { eye: [1.10, 1.52, -0.20], aim: [1.18, 2.24, -2.50], fov: 36 } },
  plate: { eye: [2.02, 1.27, -2.52], aim: [2.15, 1.115, -3.46], fov: 34, upright: { eye: [2.12, 1.22, -2.62], aim: [2.15, 1.10, -3.46], fov: 28 } },
  toast: { eye: [-0.35, 1.80, 2.50], aim: [-0.85, 1.05, -0.80], fov: 60, upright: { eye: [-0.45, 1.62, 2.65], aim: [-1.95, 1.10, -0.10], fov: 48 } },
};

function painted(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  return canvas;
}

const FONT = '"Overpass", Arial, sans-serif';

// What the regulars see when they look out: the church, and more snow.
function churchView(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#08162c');
  sky.addColorStop(1, '#27476b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const random = makeRandom(8);
  ctx.fillStyle = '#0b1a2b';
  for (let i = 0; i < 16; i++) {
    const [x, tall] = [random.range(0, w), random.range(0.16, 0.30) * h];
    ctx.beginPath();
    ctx.moveTo(x - tall * 0.25, h * 0.72);
    ctx.lineTo(x, h * 0.72 - tall);
    ctx.lineTo(x + tall * 0.25, h * 0.72);
    ctx.fill();
  }
  ctx.fillStyle = '#5d7590';
  ctx.fillRect(w * 0.40, h * 0.46, w * 0.32, h * 0.26);
  ctx.fillRect(w * 0.66, h * 0.34, w * 0.12, h * 0.38);
  ctx.fillStyle = '#9db4ca';
  ctx.beginPath();
  ctx.moveTo(w * 0.37, h * 0.47);
  ctx.lineTo(w * 0.42, h * 0.36);
  ctx.lineTo(w * 0.66, h * 0.36);
  ctx.lineTo(w * 0.66, h * 0.47);
  ctx.fill();
  ctx.fillStyle = '#172a40';
  ctx.beginPath();
  ctx.moveTo(w * 0.645, h * 0.35);
  ctx.lineTo(w * 0.72, h * 0.06);
  ctx.lineTo(w * 0.795, h * 0.35);
  ctx.fill();
  ctx.fillStyle = '#ffc86e';
  for (const x of [0.45, 0.53, 0.61]) ctx.fillRect(w * x, h * 0.53, w * 0.025, h * 0.10);
  ctx.fillRect(w * 0.708, h * 0.47, w * 0.022, h * 0.06);
  ctx.fillStyle = '#7f9dbb';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.72);
  ctx.quadraticCurveTo(w * 0.4, h * 0.66, w, h * 0.76);
  ctx.lineTo(w, h);
  ctx.fill();
  ctx.fillStyle = 'rgb(235 244 255 / .85)';
  for (let i = 0; i < 90; i++) {
    ctx.beginPath();
    ctx.arc(random.range(0, w), random.range(0, h), random.range(0.6, 2.4), 0, 7);
    ctx.fill();
  }
}

function slate(lines) {
  return (ctx, w, h) => {
    ctx.fillStyle = '#1b211e';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    lines.forEach(({ text, size, y, ink = '#e8e4d6', weight = 700 }) => {
      ctx.font = `${weight} ${size}px ${FONT}`;
      ctx.fillStyle = ink;
      ctx.fillText(text, w / 2, y);
    });
  };
}

const MENU = slate([
  { text: 'KIRIKUKÕRTS', size: 46, y: 62, weight: 800, ink: '#f0c873' },
  { text: 'Õlu, mitut sorti', size: 36, y: 130 },
  { text: 'Kali 0.40', size: 40, y: 182 },
  { text: 'Vaikus tasuta', size: 40, y: 234 },
  { text: 'Võlg: Kalju', size: 30, y: 292, ink: '#e08a78' },
]);
const WIFI = slate([
  { text: 'WIFI', size: 52, y: 62, weight: 800, ink: '#8fc7e8' },
  { text: 'Parool: küsi Urmolt.', size: 30, y: 116 },
  { text: 'Kaks korda.', size: 30, y: 158 },
]);

const CLAPPER = 0.09;
const CORD = 0.29;
const BELOW_HAND = 0.06;
const PLATE = { x: 2.15, y: 1.115, width: 0.36, height: 0.18 };
const MARKS_IN_ROW = 25;
const MARKS_FIT = 50;
const FIRST_MARK_AT = 62;

function screw(ctx, x, y) {
  ctx.fillStyle = '#6d5120';
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e6cb85';
  ctx.beginPath();
  ctx.arc(x - 1, y - 1, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4b3510';
  ctx.save();
  ctx.translate(x - 1, y - 1);
  ctx.rotate(x + y);
  ctx.fillRect(-7, -1.5, 14, 3);
  ctx.restore();
}

// Scratched into brass with a nail, in fives.
function plateWith(rounds) {
  const marks = Math.min(rounds, MARKS_FIT);
  return (ctx, w, h) => {
    const brass = ctx.createLinearGradient(0, 0, w, h);
    for (const [stop, tone] of [[0, '#8a6a2c'], [0.35, '#d8b765'], [0.55, '#b8923f'], [1, '#80602a']]) brass.addColorStop(stop, tone);
    ctx.fillStyle = brass;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgb(60 40 12 / .7)';
    ctx.lineWidth = 5;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    for (const [x, y] of [[30, 30], [w - 30, 30], [30, h - 30], [w - 30, h - 30]]) screw(ctx, x, y);
    ctx.fillStyle = '#35240a';
    ctx.textAlign = 'center';
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText('SÕBRA KOHT', w / 2, 82);
    ctx.font = `500 25px ${FONT}`;
    ctx.fillText('kes tegi kõigile välja', w / 2, 118);
    const random = makeRandom(3);
    const step = Math.min(26, (w - 2 * FIRST_MARK_AT) / (Math.min(marks, MARKS_IN_ROW) * 1.2));
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2b1c06';
    for (let i = 0; i < marks; i++) {
      const row = Math.floor(i / MARKS_IN_ROW);
      const inRow = i % MARKS_IN_ROW;
      const x = FIRST_MARK_AT + (inRow + Math.floor(inRow / 5) * 0.8) * step;
      const y = (marks > MARKS_IN_ROW ? 138 : 150) + row * 46;
      ctx.beginPath();
      if (inRow % 5 === 4) {
        ctx.moveTo(x - step * 4.4, y + 34);
        ctx.lineTo(x - step * 0.6, y + 4);
      } else {
        ctx.moveTo(x + random.range(-2, 2), y);
        ctx.lineTo(x + random.range(-3, 3), y + 38);
      }
      ctx.stroke();
    }
  };
}

function certificate(ctx, w, h) {
  ctx.fillStyle = '#efe6cf';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#a98645';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3a2a18';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('AASTA LIGIPÄÄS', w / 2, 76);
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText('Urmo', w / 2, 130);
  ctx.font = `500 21px ${FONT}`;
  ctx.fillText('kõik uksed, üks võti', w / 2, 168);
  ctx.fillStyle = '#a03020';
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.80, 22, 0, 7);
  ctx.fill();
}

export class PubRoom extends Interior {
  // Built bit by bit, so that the curtain can go on moving in front of it.
  static async build(village, pause) {
    const room = new PubRoom(village);
    room.buildShell();
    room.buildBar();
    room.buildStove();
    room.buildFurniture();
    room.light();
    await pause();
    for (const id of Object.keys(PUB_PEOPLE)) {
      room.invite(id);
      await pause();
    }
    room.settle([-0.3, 1.5, 0.3]);
    room.company = new PubCompany(room, { tap: room.tap, barTop: BAR.top, table: TABLE, uno: { glassAt: v3(CORNER_TABLE.x + 0.26, 0.758, CORNER_TABLE.z - 0.32) } });
    await pause();
    room.cardTable = new CardTable(room, TABLE, drawDeck());
    return room;
  }

  constructor(village) {
    super(village);
    this.views = PUB_VIEWS;
    this.people = {};
    this.clock = 0;
    this.cracklesAt = 0;
    this.random = makeRandom(41);
  }

  buildShell() {
    const { kit } = this;
    this.floorAndCeiling('boardH', [LEFT, BACK], [RIGHT, FRONT], 0, color(0x8d6a45));
    this.floorAndCeiling('boardH', [LEFT, BACK], [RIGHT, FRONT], CEILING, color(0x9a7650), true);
    this.wall('log', [LEFT, BACK], [RIGHT, BACK], 0, CEILING, LOGS);
    this.wall('log', [RIGHT, BACK], [RIGHT, FRONT], 0, CEILING, LOGS);
    this.wall('log', [LEFT, FRONT], [LEFT, BACK], 0, CEILING, LOGS);
    this.wall('log', [RIGHT, FRONT], [LEFT, FRONT], 0, CEILING, LOGS);
    for (const z of [-2.6, -1.1, 0.4, 1.9]) kit.box('log', (LEFT + RIGHT) / 2, CEILING - 0.10, z, RIGHT - LEFT, 0.20, 0.20, color(0x5f3e24), { skipBottom: false });
    for (const [x, z, w, d] of [[(LEFT + RIGHT) / 2, BACK + 0.02, RIGHT - LEFT, 0.04], [RIGHT - 0.02, (BACK + FRONT) / 2, 0.04, FRONT - BACK], [LEFT + 0.02, (BACK + FRONT) / 2, 0.04, FRONT - BACK]]) kit.box('paint', x, 0.07, z, w, 0.14, d, DARK_WOOD);
    this.buildWindow(RIGHT, 1.55, 0.95, -Math.PI / 2, churchView);
    this.buildWindow(LEFT, 1.55, 1.35, Math.PI / 2, churchView);
    this.buildStoreDoor();
  }

  buildWindow(x, y, z, yaw, view) {
    const { kit } = this;
    const side = Math.sign(x);
    const [w, h] = [1.10, 1.05];
    this.picture(painted(512, 480, view), x - side * 0.012, y, z, w, h, yaw, { isLit: true, brightness: 0.34 });
    const frame = color(0xd8cdb8);
    const at = (across, up, wide, high, deep) => kit.box('paint', x - side * deep * 0.5, y + up, z + across, deep, high, wide, frame, { skipBottom: false });
    for (const s of [-1, 1]) {
      at((s * w) / 2, 0, 0.08, h + 0.16, 0.07);
      at(0, (s * h) / 2, w + 0.16, 0.08, 0.07);
    }
    at(0, 0, 0.045, h, 0.045);
    at(0, h * 0.14, w, 0.045, 0.045);
    kit.box('varnish', x - side * 0.12, y - h / 2 - 0.05, z, 0.24, 0.035, w + 0.3, LIGHT_WOOD, { skipBottom: false });
    for (const s of [-1, 1]) {
      kit.grid('cloth', 10, 10, (u, v) => v3(x - side * (0.10 + 0.018 * Math.sin(u * 25)), y + h / 2 + 0.12 - v * (h + 0.10), z + s * (w / 2 + 0.10 - u * 0.24 * (1 - 0.3 * Math.sin(v * 3)))), color(0x9c2f26), { flip: s * side > 0 });
    }
    this.candlestick(x - side * 0.13, y - h / 2 - 0.03, z);
  }

  candlestick(x, y, z) {
    const { kit } = this;
    for (let i = -3; i <= 3; i++) {
      const up = 0.05 + 0.13 * (1 - Math.abs(i) / 3);
      kit.cylinder('varnish', v3(x, y, z + i * 0.055), v3(x, y + up, z + i * 0.055), 0.006, 0.006, 6, LIGHT_WOOD);
      kit.cylinder('paint', v3(x, y + up, z + i * 0.055), v3(x, y + up + 0.07, z + i * 0.055), 0.009, 0.009, 8, color(0xf0e8d8));
      kit.blob('glow', x, y + up + 0.088, z + i * 0.055, 0.007, 0.016, 0.007, lit(5.5, 2.9, 0.9), 8);
    }
    kit.box('varnish', x, y + 0.01, z, 0.07, 0.025, 0.42, LIGHT_WOOD);
  }

  // The store room still has the card reader that came with Urmo from the city.
  buildStoreDoor() {
    const { kit } = this;
    const x = -2.45;
    kit.box('paint', x, 1.02, BACK + 0.04, 0.98, 2.10, 0.06, color(0x3f5a4a));
    for (const up of [0.55, 1.45]) kit.box('paint', x, up, BACK + 0.075, 0.70, 0.66, 0.02, color(0x35503f));
    for (const s of [-1, 1]) kit.box('varnish', x + s * 0.54, 1.05, BACK + 0.05, 0.10, 2.16, 0.10, DARK_WOOD);
    kit.box('varnish', x, 2.13, BACK + 0.05, 1.18, 0.10, 0.10, DARK_WOOD);
    kit.cylinder('metal', v3(x + 0.38, 1.02, BACK + 0.09), v3(x + 0.38, 1.02, BACK + 0.14), 0.022, 0.028, 12, color(0xc9a24a));
    kit.box('paint', x + 0.72, 1.18, BACK + 0.05, 0.10, 0.16, 0.05, color(0x1b1d20));
    kit.blob('glow', x + 0.72, 1.23, BACK + 0.08, 0.009, 0.009, 0.006, lit(6, 0.25, 0.15), 8);
    this.picture(painted(300, 90, slate([{ text: 'LADU', size: 54, y: 64, weight: 800 }])), x, 1.78, BACK + 0.076, 0.34, 0.10, 0);
  }

  buildBar() {
    const { kit, random } = this;
    const middle = (BAR.from + BAR.to) / 2;
    const length = BAR.to - BAR.from;
    kit.box('boardV', middle, 0.5, BAR.z, length, 1.0, BAR.depth, color(0x7a4a28));
    kit.box('varnish', middle, BAR.top - 0.03, BAR.z + 0.02, length + 0.14, 0.06, BAR.depth + 0.20, color(0x9a5c30), { skipBottom: false });
    for (let x = BAR.from + 0.40; x < BAR.to; x += 0.78) {
      kit.box('varnish', x, 0.53, BAR.z + BAR.depth / 2 + 0.012, 0.62, 0.70, 0.024, color(0x6d3f20));
      kit.box('varnish', x, 0.53, BAR.z + BAR.depth / 2 + 0.028, 0.50, 0.58, 0.012, color(0x8a5229));
    }
    kit.cylinder('metal', v3(BAR.from, 0.20, BAR.z + BAR.depth / 2 + 0.17), v3(BAR.to, 0.20, BAR.z + BAR.depth / 2 + 0.17), 0.022, 0.022, 12, color(0xc9a24a));
    for (let x = BAR.from + 0.2; x < BAR.to; x += 1.4) kit.box('metal', x, 0.20, BAR.z + BAR.depth / 2 + 0.09, 0.03, 0.03, 0.18, color(0xc9a24a));

    this.taps(0.16);
    this.hangBell(1.40, -2.50);
    this.jar(2.02, BAR.top, BAR.z + 0.02);
    this.till(2.62);
    for (const x of [-0.35, 1.72, 3.0]) this.stool(x, BAR.z + 0.80);

    kit.box('boardV', middle + 0.35, 0.45, BACK + 0.22, length - 0.7, 0.90, 0.42, color(0x6d4224));
    kit.box('varnish', middle + 0.35, 0.92, BACK + 0.23, length - 0.6, 0.05, 0.48, color(0x9a5c30));
    kit.box('boardV', middle + 0.35, 1.58, BACK + 0.03, length - 0.7, 1.30, 0.04, color(0x5a3820));
    for (const [level, y] of [1.27, 1.63, 1.99].entries()) {
      kit.box('varnish', middle + 0.35, y, BACK + 0.14, length - 0.7, 0.03, 0.22, color(0x8a5229), { skipBottom: false });
      kit.box('glow', middle + 0.35, y - 0.021, BACK + 0.235, length - 0.8, 0.007, 0.010, lit(1.5, 0.78, 0.32), { skipBottom: false });
      for (let x = BAR.from + 0.86; x < BAR.to - 0.12; x += random.range(0.10, 0.17)) {
        if (Math.abs(x - 0.95) < 0.02) continue;
        this.bottle(x, y + 0.015, BACK + 0.14 + random.range(-0.02, 0.03), level);
      }
    }
    for (let i = 0; i < 9; i++) this.emptyGlass(-0.30 + (i % 5) * 0.10, 0.945, BACK + 0.20 + Math.floor(i / 5) * 0.11);
    this.picture(painted(420, 320, MENU), 3.72, 1.62, BACK + 0.03, 0.60, 0.46, 0);
    this.picture(painted(400, 190, WIFI), -1.52, 1.88, BACK + 0.03, 0.50, 0.24, 0);
    this.picture(painted(360, 260, certificate), -1.52, 1.52, BACK + 0.03, 0.36, 0.26, 0);
    kit.box('varnish', -1.52, 1.52, BACK + 0.015, 0.41, 0.31, 0.02, DARK_WOOD, { skipBottom: false });
    kit.box('varnish', 3.72, 1.62, BACK + 0.015, 0.66, 0.52, 0.02, DARK_WOOD, { skipBottom: false });
  }

  hangBell(x, z) {
    const brass = color(0xc9a24a);
    const at = (up) => v3(x, up, z);
    this.kit.cylinder('metal', at(2.30), at(CEILING), 0.007, 0.007, 8, brass);
    this.kit.cylinder('metal', at(CEILING - 0.012), at(CEILING), 0.032, 0.038, 20, brass);
    const metal = new THREE.MeshStandardMaterial({ color: brass, roughness: 0.28, metalness: 0.9, envMap: this.materials.metal.envMap, side: THREE.DoubleSide });
    const profile = [[0.006, 0], [0.030, -0.006], [0.043, -0.030], [0.048, -0.070], [0.058, -0.098], [0.072, -0.112], [0.068, -0.114]];
    this.bell = new THREE.Group().add(new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 32), metal));
    this.add(this.bell, x, 2.31, z);
    const red = new THREE.MeshStandardMaterial({ color: 0x9c3328, roughness: 0.9 });
    this.cord = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 6).translate(0, -0.5, 0), red));
    this.knot = this.add(new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), red));
    this.bellCord = v3(x, 1.93, z + 0.02);
    this.pulledBy = null;
    this.swing = 0;
  }

  // The cord ends in the hand that pulls it, and hangs free otherwise.
  hangCord(tilt) {
    const top = v3(0, -CLAPPER, 0).applyAxisAngle(v3(0, 0, 1), tilt).add(this.bell.position);
    const end = this.pulledBy?.() ?? top.clone().add(v3(Math.sin(tilt * 0.7), -Math.cos(tilt * 0.7), 0).multiplyScalar(CORD));
    this.cord.position.copy(top);
    this.cord.quaternion.setFromUnitVectors(v3(0, -1, 0), end.clone().sub(top).normalize());
    this.cord.scale.y = end.distanceTo(top) + (this.pulledBy ? BELOW_HAND : 0);
    this.knot.position.set(0, -this.cord.scale.y, 0).applyQuaternion(this.cord.quaternion).add(top);
  }

  swingBell() {
    this.swing = 1;
    this.swungAt = this.clock;
  }

  // A plate for whoever has paid for everybody, with a mark for each time.
  showPlate(rounds) {
    this.plate?.removeFromParent();
    if (!rounds) return;
    const { x, y, width, height } = PLATE;
    this.plate = this.picture(painted(512, 256, plateWith(rounds)), x, y, BACK + 0.071, width, height, 0);
    Object.assign(this.plate.material, { roughness: 0.42, metalness: 0.35 });
    this.plate.add(new THREE.Mesh(new THREE.BoxGeometry(width + 0.004, height + 0.004, 0.008).translate(0, 0, -0.0045), new THREE.MeshStandardMaterial({ color: 0x8a6a2c, roughness: 0.4, metalness: 0.6 })));
  }

  taps(x) {
    const { kit } = this;
    const z = BAR.z - 0.02;
    const chrome = color(0xd9dde0);
    for (const s of [-1, 1]) kit.cylinder('metal', v3(x + s * 0.13, BAR.top, z), v3(x + s * 0.13, BAR.top + 0.30, z), 0.024, 0.021, 14, chrome);
    kit.cylinder('metal', v3(x - 0.20, BAR.top + 0.31, z), v3(x + 0.20, BAR.top + 0.31, z), 0.034, 0.034, 16, chrome);
    for (const [i, handle] of [0x1b5fae, 0x101114, 0xf2f2ee].entries()) {
      const at = x + (i - 1) * 0.13;
      kit.cylinder('metal', v3(at, BAR.top + 0.31, z), v3(at, BAR.top + 0.285, z - 0.10), 0.013, 0.011, 10, chrome);
      kit.cylinder('metal', v3(at, BAR.top + 0.285, z - 0.10), v3(at, BAR.top + 0.215, z - 0.105), 0.010, 0.008, 10, chrome);
      kit.cylinder('polish', v3(at, BAR.top + 0.34, z), v3(at, BAR.top + 0.50, z + 0.02), 0.011, 0.019, 12, color(handle));
    }
    kit.box('metal', x, BAR.top + 0.006, z - 0.08, 0.46, 0.012, 0.16, color(0x9aa0a5));
    this.tap = v3(x + 0.13, BAR.top + 0.012, z - 0.105);
  }

  bottle(x, y, z, level) {
    const { kit, random } = this;
    const glass = oneOf([0x1f4a24, 0x5a300e, 0x143820, 0x9a5614, 0xa9b6b6, 0x22436e, 0x641512], random);
    const [r, tall] = [random.range(0.030, 0.040), random.range(0.155, 0.205) * (level === 2 ? 1.15 : 1)];
    const at = (up) => v3(x, y + up, z);
    kit.cylinder('polish', at(0), at(tall), r, r, 14, color(glass));
    kit.cylinder('polish', at(tall), at(tall + 0.045), r, 0.013, 14, color(glass), { caps: false });
    kit.cylinder('polish', at(tall + 0.045), at(tall + 0.10), 0.013, 0.012, 10, color(glass));
    kit.cylinder('paint', at(tall + 0.092), at(tall + 0.112), 0.0145, 0.0145, 10, color(oneOf([0xc9a24a, 0x9c2f26, 0x1a1a1a], random)));
    kit.cylinder('paint', at(tall * 0.22), at(tall * 0.72), r + 0.0012, r + 0.0012, 14, color(oneOf([0xb9ae92, 0xa8925e, 0x93a0a4, 0x7e2a20], random)), { caps: false });
  }

  emptyGlass(x, y, z) {
    const glass = new DrinkGlass('pilku');
    glass.level = 0;
    this.add(glass.root, x, y, z);
  }

  // Pickled cucumbers, and a fork that belongs to everybody.
  jar(x, y, z) {
    const { kit, random } = this;
    for (let i = 0; i < 14; i++) {
      const [turn, out] = [i * 2.4, 0.045 * Math.sqrt(random())];
      kit.blob('polish', x + Math.cos(turn) * out, y + 0.04 + (i % 7) * 0.024, z + Math.sin(turn) * out, 0.017, 0.036, 0.017, color(0x4f6a1e), 8);
    }
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.22, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfe0b0, roughness: 0.05, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }));
    this.add(jar, x, y + 0.11, z);
    kit.cylinder('paint', v3(x, y + 0.215, z), v3(x, y + 0.24, z), 0.079, 0.079, 24, color(0xa83a2c));
  }

  till(x) {
    const { kit } = this;
    const z = BAR.z - 0.06;
    kit.box('paint', x, BAR.top + 0.07, z, 0.36, 0.14, 0.30, color(0x7e2d20));
    kit.box('paint', x, BAR.top + 0.19, z - 0.06, 0.32, 0.12, 0.10, color(0x6a241a), { tilt: new THREE.Euler(0.35, 0, 0) });
    kit.box('metal', x, BAR.top + 0.145, z, 0.37, 0.012, 0.31, color(0xc9a24a));
    for (let i = 0; i < 12; i++) kit.cylinder('polish', v3(x - 0.10 + (i % 4) * 0.065, BAR.top + 0.15, z - 0.03 - Math.floor(i / 4) * 0.045), v3(x - 0.10 + (i % 4) * 0.065, BAR.top + 0.165, z - 0.03 - Math.floor(i / 4) * 0.045), 0.014, 0.013, 10, color(0xe9e2d0));
  }

  stool(x, z) {
    const { kit } = this;
    kit.cylinder('varnish', v3(x, 0.70, z), v3(x, 0.745, z), 0.17, 0.175, 22, color(0x8a5229));
    for (let i = 0; i < 4; i++) {
      const turn = Math.PI / 4 + (i * Math.PI) / 2;
      kit.cylinder('varnish', v3(x + Math.cos(turn) * 0.10, 0.70, z + Math.sin(turn) * 0.10), v3(x + Math.cos(turn) * 0.19, 0, z + Math.sin(turn) * 0.19), 0.018, 0.014, 8, DARK_WOOD);
    }
    kit.cylinder('metal', v3(x, 0.27, z), v3(x, 0.285, z), 0.165, 0.165, 22, color(0xa9843c), { caps: false });
  }

  // Whitewashed, warm all winter, with a bench for those who mean to stay.
  buildStove() {
    const { kit } = this;
    const [x, z] = [LEFT + 0.55, -1.75];
    const lime = color(0xe2dccd);
    kit.box('plaster', x, 0.70, z - 0.51, 1.10, 1.40, 0.28, lime);
    kit.box('plaster', x, 0.70, z + 0.51, 1.10, 1.40, 0.28, lime);
    kit.box('plaster', x, 0.24, z, 1.10, 0.48, 0.80, lime);
    kit.box('plaster', x, 1.20, z, 1.10, 0.40, 0.80, lime, { skipBottom: false });
    kit.box('plaster', x - 0.10, 2.0, z, 0.90, 1.24, 1.10, lime);
    kit.box('plaster', x, 1.42, z, 1.22, 0.07, 1.42, color(0xcfc6b2), { skipBottom: false });
    kit.box('brick', x - 0.50, 0.74, z, 0.10, 0.54, 0.80, color(0x3a241c));
    kit.box('stone', x + 0.02, 0.485, z, 1.06, 0.02, 0.78, color(0x3f3a36));
    for (const [i, tilt] of [0.35, -0.3, 0.1].entries()) kit.cylinder('log', v3(x - 0.05, 0.54 + i * 0.05, z - 0.24), v3(x + 0.05 + tilt * 0.2, 0.54 + ((i * 2) % 3) * 0.05, z + 0.24), 0.045, 0.045, 10, color(0x4a2f1c));
    kit.blob('glow', x, 0.51, z, 0.24, 0.022, 0.26, lit(2.2, 0.50, 0.06), 12);
    this.fire(x + 0.05, 0.52, z, 0.72, 0.46, Math.PI / 2, 3);
    this.fireLight = this.pointLight(x + 0.62, 0.72, z, 0xff7a2a, 3.2, 6);
    kit.box('plaster', LEFT + 0.32, 0.22, -0.55, 0.60, 0.44, 0.92, lime);
    kit.box('varnish', LEFT + 0.32, 0.455, -0.55, 0.64, 0.035, 0.96, LIGHT_WOOD);
    this.cat(LEFT + 0.36, 0.475, -0.62);
  }

  cat(x, y, z) {
    const { kit } = this;
    const fur = color(0x5c4632);
    kit.blob('cloth', x, y + 0.075, z, 0.155, 0.080, 0.185, fur, 18);
    kit.blob('cloth', x + 0.075, y + 0.075, z + 0.125, 0.058, 0.050, 0.055, color(0x6b523a), 14);
    for (const s of [-1, 1]) kit.cylinder('cloth', v3(x + 0.075 + s * 0.032, y + 0.105, z + 0.125), v3(x + 0.075 + s * 0.040, y + 0.150, z + 0.128), 0.018, 0.001, 8, fur);
    for (let i = 0; i < 9; i++) {
      const turn = 0.3 + i * 0.24;
      kit.blob('cloth', x + Math.cos(turn) * 0.165, y + 0.030, z + Math.sin(turn) * 0.19, 0.026, 0.026, 0.026, i % 2 ? fur : color(0x3f2f22), 8);
    }
  }

  buildFurniture() {
    const { kit } = this;
    const { x, z, radius, top } = TABLE;
    kit.cylinder('varnish', v3(x, top - 0.045, z), v3(x, top - 0.004, z), radius, radius, 48, color(0x7a4522));
    kit.cylinder('cloth', v3(x, top - 0.004, z), v3(x, top, z), radius - 0.055, radius - 0.055, 48, color(0x14351f));
    kit.cylinder('varnish', v3(x, 0.05, z), v3(x, top - 0.04, z), 0.055, 0.075, 16, DARK_WOOD);
    for (let i = 0; i < 4; i++) {
      const turn = Math.PI / 4 + (i * Math.PI) / 2;
      kit.cylinder('varnish', v3(x, 0.14, z), v3(x + Math.cos(turn) * 0.34, 0.025, z + Math.sin(turn) * 0.34), 0.035, 0.028, 10, DARK_WOOD);
    }
    for (const seat of Object.values(this.seats)) this.chair(seat.x, seat.z, seat.yaw);

    const corner = CORNER_TABLE;
    kit.box('varnish', corner.x, 0.735, corner.z, 0.72, 0.045, 1.10, color(0x8a5229), { skipBottom: false });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('varnish', corner.x + sx * 0.30, 0.36, corner.z + sz * 0.48, 0.055, 0.72, 0.055, DARK_WOOD);
    kit.box('varnish', RIGHT - 0.24, SEAT - 0.02, corner.z, 0.42, 0.045, 1.9, color(0x7a4522), { skipBottom: false });
    kit.box('boardV', RIGHT - 0.24, 0.22, corner.z, 0.36, 0.44, 1.84, color(0x6d4224));

    this.pike(-2.45, 2.40, BACK + 0.06);
    this.skis(LEFT + 0.10, 2.35);
    kit.box('cloth', 0.2, 0.006, 1.1, 1.5, 0.012, 2.2, color(0x7a2b24));
    for (let i = 0; i < 9; i++) kit.box('cloth', 0.2, 0.0125, 0.12 + i * 0.245, 1.5, 0.002, 0.075, color([0xd8c08a, 0x24445e, 0xd8d2c0][i % 3]));
  }

  get seats() {
    const { x, z } = TABLE;
    return {
      west: { x: x - 0.86, z: z - 0.02, yaw: Math.PI / 2 },
      north: { x: x - 0.02, z: z - 0.88, yaw: 0 },
      east: { x: x + 0.86, z: z - 0.02, yaw: -Math.PI / 2 },
    };
  }

  chair(x, z, yaw) {
    const { kit } = this;
    kit.setFrame(x, 0, z, yaw);
    kit.box('varnish', 0, SEAT - 0.02, 0, 0.42, 0.04, 0.40, color(0x9a6a3c), { skipBottom: false });
    for (const sx of [-1, 1]) {
      kit.cylinder('varnish', v3(sx * 0.17, 0, 0.17), v3(sx * 0.17, SEAT - 0.03, 0.16), 0.017, 0.021, 8, DARK_WOOD);
      kit.cylinder('varnish', v3(sx * 0.18, 0, -0.19), v3(sx * 0.185, 0.96, -0.24), 0.017, 0.017, 8, DARK_WOOD);
    }
    for (const up of [0.66, 0.79, 0.92]) kit.box('varnish', 0, up, -0.225, 0.37, 0.06, 0.018, color(0x9a6a3c), { skipBottom: false });
    kit.setFrame(0, 0, 0, 0);
  }

  // A stuffed relative of the one in the lake. It does not wear glasses.
  pike(x, y, z) {
    const { kit } = this;
    const board = 1.15;
    kit.box('varnish', x, y, z - 0.02, board, 0.26, 0.03, DARK_WOOD, { skipBottom: false });
    const radius = (u) => 0.066 * Math.sin(Math.min(1, u * 1.15 + 0.10) * Math.PI) ** 0.55 * (u > 0.8 ? 1 - (u - 0.8) * 3.2 : 1);
    kit.grid('polish', 30, 14, (u, v) => {
      const turn = v * Math.PI * 2;
      const r = Math.max(0.006, radius(u));
      return v3(x - 0.46 + u * 0.80, y + Math.sin(turn) * r, z + 0.045 + Math.cos(turn) * r * 0.62);
    }, color(0x5a6a34));
    for (const s of [-1, 1]) kit.triangle('polish', v3(x + 0.33, y, z + 0.045), v3(x + 0.48, y + s * 0.10, z + 0.046), v3(x + 0.40, y, z + 0.047), color(0x7a4a24));
    kit.blob('polish', x - 0.37, y + 0.020, z + 0.080, 0.011, 0.011, 0.007, color(0xe8c860), 10);
    kit.blob('polish', x - 0.37, y + 0.020, z + 0.086, 0.005, 0.005, 0.004, color(0x080808), 8);
  }

  skis(x, z) {
    for (const s of [-1, 1]) this.kit.box('varnish', x, 1.28, z + s * 0.13, 0.02, 2.3, 0.075, color(0xb2703a), { tilt: new THREE.Euler(s * 0.12, 0, 0) });
  }

  light() {
    const { kit } = this;
    this.scene.add(new THREE.HemisphereLight(0xffe6c8, 0x7a5236, 0.95));
    const hang = 1.72;
    kit.cylinder('paint', v3(TABLE.x, hang + 0.14, TABLE.z), v3(TABLE.x, CEILING, TABLE.z), 0.006, 0.006, 6, color(0x151515));
    for (const [side, paint] of [[THREE.FrontSide, 0x1f4d3a], [THREE.BackSide, 0xf2ead8]]) {
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.22, 0.15, 40, 1, true), new THREE.MeshStandardMaterial({ color: paint, side, roughness: 0.3, emissive: side === THREE.BackSide ? 0x6a4420 : 0x000000 }));
      this.add(shade, TABLE.x, hang + 0.075, TABLE.z);
    }
    kit.blob('glow', TABLE.x, hang + 0.045, TABLE.z, 0.035, 0.040, 0.035, lit(9, 5.8, 2.7), 12);
    this.shadowLight(TABLE.x, hang + 0.03, TABLE.z, [TABLE.x, 0, TABLE.z], 0xffd8a6, 15, { angle: 1.22 });
    this.pointLight(TABLE.x, hang - 0.10, TABLE.z, 0xffd09a, 1.8, 5);
    this.halo(TABLE.x, hang, TABLE.z, [0.10, 0.062, 0.028]);

    for (const x of [0.35, 1.55, 2.75]) {
      kit.cylinder('paint', v3(x, 2.17, -1.55), v3(x, CEILING, -1.55), 0.005, 0.005, 6, color(0x151515));
      kit.blob('glow', x, 2.10, -1.55, 0.052, 0.066, 0.052, lit(5.2, 2.9, 1.15), 14);
      this.halo(x, 2.10, -1.55, [0.075, 0.044, 0.018]);
    }
    this.shadowLight(1.75, 2.05, -0.35, [0.85, 1.25, -2.5], 0xffdcb4, 17, { angle: 1.1, size: 1024 });
    this.pointLight(0.2, 1.75, -0.6, 0xffc48c, 2.2, 5);
    this.pointLight(2.5, 2.0, -1.5, 0xffc890, 4.2, 6);
    for (const x of [-0.4, 2.3]) this.pointLight(x, 1.72, -2.85, 0xffca92, 1.5, 3);
    this.pointLight(0.2, 2.2, -2.6, 0xffc28a, 2.6, 5);
    this.pointLight(2.6, 1.9, 1.6, 0xffcd98, 4.6, 6);
    for (const [x, z] of [[RIGHT - 0.5, 0.95], [LEFT + 0.5, 1.35]]) this.pointLight(x, 1.45, z, 0x5d86c4, 0.5, 2.6);
  }

  invite(id) {
    const { outfit, scale } = PUB_PEOPLE[id];
    const person = new Villager(this.materials.figure, outfit);
    person.root.scale.set(...scale);
    this.root.add(person.root);
    this.castShadowsOf(person.root);
    // Whoever loses at the Black Pig gets soot on it.
    keepBoth(person.face.geometry);
    this.people[id] = person;
    this.seat(id, person);
  }

  seat(id, person) {
    if (id === 'urmo') {
      person.placeAt(0.95, 0, -2.52, 0);
      return;
    }
    const { x, z, yaw } = { kalju: this.seats.west, pastor: this.seats.north, leida: this.seats.east, uno: { x: RIGHT - 0.28, z: CORNER_TABLE.z - 0.25, yaw: -Math.PI / 2 - 0.25 } }[id];
    const { y: size } = person.root.scale;
    person.placeAt(x, SEAT - HIP_ABOVE_SEAT * size, z, yaw);
    person.now.sit = 1;
    person.wanted = { ...AT_EASE, sit: 1 };
  }

  update(dt) {
    this.clock += dt;
    this.company.update(dt);
    this.swing *= Math.exp(-1.6 * dt);
    this.bell.rotation.z = this.swing * 0.42 * Math.sin((this.clock - (this.swungAt ?? 0)) * 13);
    this.hangCord(this.bell.rotation.z);
    this.fireLight.intensity = 3.2 * (1 + 0.16 * Math.sin(this.clock * 11.3) + 0.12 * Math.sin(this.clock * 17.9 + 1));
    if (this.clock < this.cracklesAt) return;
    this.cracklesAt = this.clock + 0.15 + Math.random() * 1.1;
    this.village.sound.crackle();
  }
}
