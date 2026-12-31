import * as THREE from 'three';
import { makeRandom } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const [WIDE, HIGH, DEEP, WALL] = [2.7, 2.9, 2.5, 0.24];
const HEADROOM = 0.16;
const SHEET = { size: 1024, metre: 190 };
const LAMP = v3(0.15, 2.3, -1.3);
const [NEVER_DARKER, REACHES] = [0.30, 1.9];
const LAMPLIGHT = [1.30, 0.98, 0.62];
const SHOWS_ONLY = { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc };
const COMES_AFTER_HOUSES = 1;
const COMES_AFTER_ROOM = 2;

// Whoever walks through a door is drawn after the room that is behind them, with all their limbs.
export const mayGoIndoors = (root) => root.traverse((part) => { part.renderOrder = COMES_AFTER_ROOM; });

// Where the paper, the boards and the floor are on the sheet, in metres.
const FACES = { side: [0, 0, DEEP, HIGH], back: [DEEP + 0.05, 0, WIDE, HIGH], floor: [0, HIGH + 0.05, WIDE, DEEP], plain: [WIDE + 0.1, HIGH + 0.1, 0.1, 0.1], logs: [WIDE + 0.25, HIGH + 0.05, 2.3, 2.3] };
const PAPERS = [[1, 1, 1], [0.86, 1.0, 1.12], [1.08, 0.86, 0.78], [0.92, 1.04, 0.84], [1.05, 0.96, 0.70]];
const RUG = ['#8c2f2a', '#d9c8a0', '#3c5a6a', '#c98a3a', '#40352c', '#7d8a55', '#e6dcc0', '#6b2a3a'];
const COATS_AT = [-0.98, -0.72, -0.46];
const CLOTHS = [[0.10, 0.13, 0.22], [0.30, 0.10, 0.07], [0.20, 0.17, 0.11], [0.09, 0.18, 0.13], [0.26, 0.24, 0.22], [0.34, 0.25, 0.08]];

function drawPaper(ctx, [left, top, width, height], random) {
  ctx.fillStyle = '#c9b48a';
  ctx.fillRect(left, top, width, height);
  for (let x = 0; x < width; x += 0.12) {
    ctx.fillStyle = 'rgb(140 96 58 / .30)';
    ctx.fillRect(left + x, top, 0.045, height);
  }
  ctx.fillStyle = 'rgb(120 44 34 / .55)';
  for (let x = 0.10; x < width; x += 0.24) for (let y = 0.08; y < height; y += 0.20) ctx.fillRect(left + x, top + y + random() * 0.01, 0.022, 0.03);
  const panels = height - 0.95;
  ctx.fillStyle = '#6d7a5e';
  ctx.fillRect(left, top + panels, width, 0.95);
  ctx.fillStyle = 'rgb(20 24 16 / .5)';
  for (let x = 0; x < width; x += 0.11) ctx.fillRect(left + x, top + panels, 0.008, 0.95);
  ctx.fillStyle = '#e3d6b8';
  ctx.fillRect(left, top + panels - 0.03, width, 0.05);
  ctx.fillRect(left, top + height - 0.10, width, 0.10);
}

// The next door is ajar, and it is lighter there.
function drawInnerDoor(ctx, [left, top, , height]) {
  const [x, y, w, h] = [left + 1.45, top + height - 2.02, 0.86, 2.02];
  ctx.fillStyle = '#e3d6b8';
  ctx.fillRect(x - 0.08, y - 0.08, w + 0.16, h + 0.08);
  const beyond = ctx.createLinearGradient(x, 0, x + w, 0);
  beyond.addColorStop(0, '#fff0c0');
  beyond.addColorStop(1, '#f0c070');
  ctx.fillStyle = beyond;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#8d6a44';
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + 0.42, y + 0.05);
  ctx.lineTo(x + 0.42, y + h - 0.05);
  ctx.lineTo(x + w, y + h);
  ctx.fill();
  ctx.fillStyle = '#2c2018';
  ctx.fillRect(left + 0.25, top + 0.86, 0.90, 0.045);
}

function drawFloor(ctx, [left, top, width, height], random) {
  for (let x = 0; x < width; x += 0.16) {
    ctx.fillStyle = `rgb(${112 + random() * 22} ${66 + random() * 14} 36)`;
    ctx.fillRect(left + x, top, 0.152, height);
  }
  for (let y = 0; y < height; y += 0.05) {
    ctx.fillStyle = RUG[Math.floor(random() * RUG.length)];
    ctx.fillRect(left + width / 2 - 0.40, top + y, 0.80, 0.045);
  }
}

function drawLogs(ctx, [left, top, width, height], random) {
  for (let y = 0; y < height; y += 0.23) {
    const round = ctx.createLinearGradient(0, top + y, 0, top + y + 0.23);
    const light = random() * 14;
    round.addColorStop(0, `rgb(${120 + light} ${80 + light} 48)`);
    round.addColorStop(0.7, `rgb(${98 + light} ${62 + light} 36)`);
    round.addColorStop(1, '#2a1a0e');
    ctx.fillStyle = round;
    ctx.fillRect(left, top + y, width, 0.23);
  }
}

// Oil paint as high as the shoulders and whitewash above it, like in every stairwell.
function drawOilPaint(ctx, [left, top, width, height]) {
  ctx.fillStyle = '#d8d2c0';
  ctx.fillRect(left, top, width, height);
  ctx.fillStyle = '#5f8172';
  ctx.fillRect(left, top + height - 1.45, width, 1.45);
  ctx.fillStyle = '#2f4a40';
  ctx.fillRect(left, top + height - 1.47, width, 0.035);
  ctx.fillRect(left, top + height - 0.12, width, 0.12);
}

// Twelve letterboxes, and beside them the stairs to the flats.
function drawLetterboxes(ctx, [left, top, , height], random) {
  const floor = top + height;
  for (let i = 0; i < 12; i++) {
    const [x, y] = [left + 0.22 + (i % 4) * 0.285, floor - 1.92 + Math.floor(i / 4) * 0.25];
    ctx.fillStyle = `rgb(${52 + random() * 10} ${78 + random() * 14} ${112 + random() * 16})`;
    ctx.fillRect(x, y, 0.27, 0.235);
    ctx.fillStyle = '#141c26';
    ctx.fillRect(x + 0.045, y + 0.035, 0.18, 0.022);
    ctx.fillStyle = '#e8e2cc';
    ctx.fillRect(x + 0.095, y + 0.11, 0.08, 0.05);
  }
  ctx.fillStyle = '#efe9d6';
  ctx.fillRect(left + 0.85, floor - 1.95, 0.13, 0.09);
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? '#7f7b72' : '#908c82';
    ctx.fillRect(left + 1.55 + i * 0.13, floor - (i + 1) * 0.17, 1.2 - i * 0.13, 0.17);
  }
  ctx.strokeStyle = '#3a2a1c';
  ctx.lineWidth = 0.055;
  ctx.beginPath();
  ctx.moveTo(left + 1.50, floor - 1.0);
  ctx.lineTo(left + 2.70, floor - 2.57);
  ctx.stroke();
}

function drawTiles(ctx, [left, top, width, height], random) {
  for (let i = 0; i * 0.15 < width; i++) for (let k = 0; k * 0.15 < height; k++) {
    const light = random() * 10;
    ctx.fillStyle = (i + k) % 2 ? `rgb(${134 + light} ${62 + light} 46)` : `rgb(${186 + light} ${172 + light} 138)`;
    ctx.fillRect(left + i * 0.15, top + k * 0.15, 0.144, 0.144);
  }
}

const SHEETS = {
  home(ctx, random) {
    drawPaper(ctx, FACES.side, random);
    drawPaper(ctx, FACES.back, random);
    drawInnerDoor(ctx, FACES.back);
    drawFloor(ctx, FACES.floor, random);
    drawLogs(ctx, FACES.logs, random);
  },
  stairwell(ctx, random) {
    drawOilPaint(ctx, FACES.side);
    drawOilPaint(ctx, FACES.back);
    drawLetterboxes(ctx, FACES.back, random);
    drawTiles(ctx, FACES.floor, random);
  },
};
const LININGS = {
  paper: { sheet: 'home', side: FACES.side, back: FACES.back, tints: PAPERS, hasCoats: true },
  logs: { sheet: 'home', side: FACES.logs, back: FACES.logs, tints: [PAPERS[0]], hasCoats: true },
  stairwell: { sheet: 'stairwell', side: FACES.side, back: FACES.back, tints: [PAPERS[0]], hasCoats: false },
};

function drawSheet(name) {
  const canvas = Object.assign(document.createElement('canvas'), { width: SHEET.size, height: SHEET.size });
  const ctx = canvas.getContext('2d');
  const random = makeRandom(1987);
  ctx.scale(SHEET.metre, SHEET.metre);
  SHEETS[name](ctx, random);
  ctx.fillStyle = '#fff';
  ctx.fillRect(...FACES.plain);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const lampOn = (color, lamp = LAMP) => (at, normal) => {
  const toLamp = lamp.clone().sub(at);
  const away = toLamp.length();
  const faces = Math.max(0, toLamp.normalize().dot(normal));
  const light = NEVER_DARKER + (0.35 + 0.65 * faces) / (0.55 + (away / REACHES) ** 2);
  return color.map((share, i) => share * light * LAMPLIGHT[i]);
};
const alight = (color) => () => color;

// Each shape shows a part of the sheet and carries the lamplight in its corners.
class Walls {
  constructor() {
    Object.assign(this, { position: [], uv: [], color: [], index: [] });
  }

  add(geometry, face, lit = lampOn([1, 1, 1])) {
    const { position, normal, uv } = geometry.attributes;
    const [left, top, width, height] = face;
    const first = this.position.length / 3;
    const metres = SHEET.size / SHEET.metre;
    for (let i = 0; i < position.count; i++) {
      const at = v3(0, 0, 0).fromBufferAttribute(position, i);
      this.position.push(at.x, at.y, at.z);
      this.uv.push((left + uv.getX(i) * width) / metres, 1 - (top + (1 - uv.getY(i)) * height) / metres);
      this.color.push(...lit(at, v3(0, 0, 0).fromBufferAttribute(normal, i)));
    }
    this.index.push(...geometry.index.array.map((i) => i + first));
  }

  get geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geometry.setIndex(this.index);
    return geometry;
  }
}

// lined: with what the walls are covered. Which paper, and whose coats, is chance, but the same chance every evening.
function furnish({ width, height, lined, seed }) {
  const walls = new Walls();
  const random = makeRandom(seed);
  const { side, back, tints, hasCoats } = LININGS[lined];
  const tint = random.pick(tints);
  const flat = (w, h) => new THREE.PlaneGeometry(w, h, 8, 8);
  const middle = -WALL - DEEP / 2;
  walls.add(flat(WIDE, HIGH).translate(0, HIGH / 2, -WALL - DEEP), back, lampOn(tint));
  for (const s of [1, -1]) walls.add(flat(DEEP, HIGH).rotateY(-s * Math.PI / 2).translate(s * WIDE / 2, HIGH / 2, middle), side, lampOn(tint));
  walls.add(flat(WIDE, DEEP).rotateX(-Math.PI / 2).translate(0, 0, middle), FACES.floor);
  walls.add(flat(WIDE, DEEP).rotateX(Math.PI / 2).translate(0, HIGH, middle), FACES.plain, lampOn([0.74, 0.70, 0.60]));

  const wood = [0.55, 0.47, 0.34];
  const inTheDoor = v3(0, 1.5, 0.3);
  for (const s of [1, -1]) walls.add(flat(WALL, height).rotateY(-s * Math.PI / 2).translate(s * width / 2, height / 2, -WALL / 2), FACES.plain, lampOn(wood, inTheDoor));
  walls.add(flat(width, WALL).rotateX(Math.PI / 2).translate(0, height, -WALL / 2), FACES.plain, lampOn(wood, inTheDoor));
  walls.add(flat(width, WALL).rotateX(-Math.PI / 2).translate(0, 0, -WALL / 2), FACES.plain, lampOn([0.30, 0.22, 0.14], inTheDoor));

  if (hasCoats) hangCoats(walls, random);
  walls.add(new THREE.CylinderGeometry(0.006, 0.006, HIGH - LAMP.y, 5).translate(LAMP.x, (HIGH + LAMP.y) / 2, LAMP.z), FACES.plain, lampOn([0.1, 0.1, 0.1]));
  walls.add(new THREE.CylinderGeometry(0.05, 0.17, 0.13, 16, 1, true).translate(LAMP.x, LAMP.y, LAMP.z), FACES.plain, alight([2.6, 1.9, 0.95]));
  walls.add(new THREE.SphereGeometry(0.05, 12, 8).translate(LAMP.x, LAMP.y - 0.04, LAMP.z), FACES.plain, alight([4.5, 3.6, 2.2]));
  return walls.geometry;
}

function hangCoats(walls, random) {
  const wall = -WALL - DEEP;
  for (const x of COATS_AT) {
    const cloth = lampOn(random.pick(CLOTHS));
    const long = random.range(0.78, 1.0);
    walls.add(new THREE.CylinderGeometry(0.10, 0.145, long, 14, 4).scale(1, 1, 0.62).translate(x, 1.58 - long / 2, wall + 0.12), FACES.plain, cloth);
    walls.add(new THREE.SphereGeometry(0.105, 14, 8).scale(1, 0.55, 0.65).translate(x, 1.58, wall + 0.12), FACES.plain, cloth);
    for (const s of [1, -1]) walls.add(new THREE.CylinderGeometry(0.036, 0.046, 0.58, 8).rotateZ(s * 0.10).translate(x + s * 0.125, 1.30, wall + 0.17), FACES.plain, cloth);
  }
  for (const [x, turn] of [[-0.98, 0.1], [-0.84, -0.06], [-0.60, 0.05], [-0.47, -0.12]]) {
    walls.add(new THREE.CylinderGeometry(0.055, 0.06, 0.30, 10).translate(x, 0.17, wall + 0.20), FACES.plain, lampOn([0.07, 0.06, 0.05]));
    walls.add(new THREE.SphereGeometry(0.06, 10, 8).scale(1, 0.75, 2.1).rotateY(turn).translate(x, 0.05, wall + 0.27), FACES.plain, lampOn([0.07, 0.06, 0.05]));
  }
}

const made = {};
const scissors = () => (made.scissors ??= new THREE.ShaderMaterial({
  ...SHOWS_ONLY,
  colorWrite: false,
  depthFunc: THREE.AlwaysDepth,
  vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
  fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
}));
const marker = () => (made.marker ??= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp }));
const papered = (sheet) => (made[sheet] ??= new THREE.MeshBasicMaterial({ ...SHOWS_ONLY, map: drawSheet(sheet), vertexColors: true }));

// The room behind a front door, seen through a hole that is cut into the finished picture. The house itself is solid.
// First the opening is marked where nothing stands before it, then the wall is forgotten there, and then the room is drawn into it.
export class Hallway {
  constructor({ width, height, lined = 'paper' }, seed) {
    this.root = new THREE.Group();
    this.root.renderOrder = COMES_AFTER_HOUSES;
    const opening = new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0);
    const mark = new THREE.Mesh(opening, marker());
    const cut = new THREE.Mesh(opening, scissors());
    const room = new THREE.Mesh(furnish({ width, height: Math.min(height, HIGH - HEADROOM), lined, seed }), papered(LININGS[lined].sheet));
    [mark, cut, room].forEach((part, i) => {
      part.renderOrder = i;
      this.root.add(part);
    });
  }
}
