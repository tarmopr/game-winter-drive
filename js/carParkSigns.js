import * as THREE from 'three';
import { canvasOf, textureOf } from './coachwork.js';
import { groundHeight } from './layout.js';
import { villageMaterial } from './lighting.js';
import { Figure, ellipsoid, v3 } from './sculpt.js';
import { valueNoise } from './util.js';

const CELL = 128;
const ACROSS = 4;
const SHEET = { width: 1024, height: 512 };
const NUMBER = { width: 0.34, height: 0.24, up: 0.50, ahead: 0.66, thick: 0.022, radius: 0.014 };
const BOARD = { width: 0.94, height: 0.75, up: 1.30, thick: 0.03, radius: 0.028, across: -0.7, out: 11.2 };
const PANCAKES = { radius: 0.105, thick: 0.014, up: 0.625, colour: [0.60, 0.33, 0.09], edge: [0.74, 0.52, 0.22] };
const [PAINT, INK, BLUE] = ['#e9e5d8', '#201c19', '#24508a'];
const CORNERS = 24;
const ROOM = 11;
const WOOD = [0.23, 0.155, 0.095];
const SNOW = [0.84, 0.88, 0.95];
const SIGN_FONT = '"Overpass", Arial, sans-serif';

const point = new THREE.Vector3();

function write(ctx, text, x, y, font, most, colour = INK) {
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font;
  ctx.fillText(text, x, y, most);
}

// A plank with a picture on its front, which looks along local z.
function plank({ width, height, thick }, [left, top, wide, high]) {
  const geometry = new THREE.BoxGeometry(width, height, thick);
  const { uv, normal } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    const isFront = normal.getZ(i) > 0.5;
    const [u, v] = isFront ? [uv.getX(i), uv.getY(i)] : [0.02, 0.02];
    uv.setXY(i, (left + u * wide) / SHEET.width, 1 - (top + (1 - v) * high) / SHEET.height);
  }
  return geometry;
}

// A stake with a cap of snow. The sign hangs in front of it.
function stake({ width, height, up, thick, radius }) {
  const top = up + height / 2;
  const figure = new Figure().add(new THREE.CylinderGeometry(radius, radius * 1.1, top + 0.3, 7).translate(0, (top - 0.3) / 2, -radius), WOOD);
  const lying = ellipsoid(0, top + 0.006, 0, width * 0.53, 0.034, thick * 0.5 + 0.028);
  return figure.sculpt(v3(0, top + 0.006, 0), (p) => lying(p) - 0.010 * valueNoise(p.x * 24 + 20, 20), SNOW, { across: 14, down: 6, reach: width });
}

// Two of them, still warm, with the post through the middle.
function pancakes() {
  const { radius, thick, up, colour, edge } = PANCAKES;
  const figure = new Figure();
  for (const [i, turn] of [0.08, -0.06].entries()) {
    const round = new THREE.CylinderGeometry(radius, radius * 0.97, thick, 22).translate(0.012 * (i ? 1 : -1), 0, 0).rotateZ(turn).translate(0, up + i * thick * 1.3, 0);
    figure.add(round, (p) => (Math.hypot(p.x, p.z) > radius * 0.9 ? edge : colour.map((c) => c * (0.75 + 0.5 * valueNoise(p.x * 40 + 20, p.z * 40 + 20)))));
  }
  return figure;
}

// The numbers in front of the places, and behind them in the list the board that says how many are free.
export class CarParkSigns {
  // paidAt: on which of the numbers somebody may leave the price.
  constructor(men, doorway, origin, paidAt) {
    this.paidAt = paidAt;
    this.canvas = canvasOf(SHEET.width, SHEET.height);
    this.map = textureOf(this.canvas);
    this.paintNumbers(men.length);
    const numbers = men.map(({ index, x, z, heading }) => this.standing({ x: x + Math.sin(heading) * NUMBER.ahead, z: z + Math.cos(heading) * NUMBER.ahead }, heading, 0.05 * Math.sin(index * 2.7), NUMBER, [(index % ACROSS) * CELL, Math.floor(index / ACROSS) * CELL, CELL, CELL * (NUMBER.height / NUMBER.width)]));
    const { right } = doorway.house;
    const board = this.standing(doorway.toWorld(BOARD.across, BOARD.out), Math.atan2(-right.x, -right.z), 0.02, BOARD, [512, 0, 512, 512 * (BOARD.height / BOARD.width)]);
    this.signs = [...numbers, board];
    this.fromWorld = new THREE.Matrix4().makeTranslation(-origin.x, -origin.y, -origin.z);
    this.pen = new THREE.Matrix4();
    this.root = new THREE.Group();
    const wood = villageMaterial({ vertexColors: true, roughness: 0.95 }, { wrap: 0.3, ambient: 1.3 });
    const room = new THREE.Sphere(new THREE.Vector3(0, 1, 0), ROOM);
    for (const [kind, count] of [[NUMBER, men.length], [BOARD, 1]]) {
      const posts = new THREE.InstancedMesh(stake(kind).build(wood).geometry, wood, count);
      posts.boundingSphere = room;
      this.signs.filter((sign) => sign.kind === kind).forEach((sign, i) => Object.assign(sign, { posts, i }));
      this.root.add(posts);
    }
    this.pancakes = pancakes().build(wood);
    this.pancakes.matrixAutoUpdate = false;
    this.root.add(this.pancakes);
    this.planks = this.allInOne();
    this.planks.boundingSphere = room;
    this.root.add(new THREE.Mesh(this.planks, villageMaterial({ map: this.map, roughness: 0.8 }, { wrap: 0.3, ambient: 1.3 })));
    this.signs.forEach((_, index) => this.lay(index, null));
  }

  standing({ x, z }, heading, tilt, kind, picture) {
    const foot = new THREE.Vector3(x, groundHeight(x, z), z);
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, heading, tilt, 'YXZ')).setPosition(foot);
    return { kind, foot, length: kind.up + kind.height / 2, matrix, plank: plank(kind, picture).translate(0, kind.up, kind.thick / 2) };
  }

  allInOne() {
    const geometry = new THREE.BufferGeometry();
    const planks = this.signs.map((sign) => sign.plank);
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(planks.flatMap(({ attributes }) => [...attributes[name].array]), size));
    geometry.setIndex(planks.flatMap(({ index }, i) => [...index.array].map((corner) => corner + i * CORNERS)));
    return geometry;
  }

  // Where one of them has got to, or null while it stands.
  lay(index, topple) {
    const { posts, i, matrix, plank: { attributes } } = this.signs[index];
    const at = this.pen.copy(this.fromWorld);
    if (topple) at.multiply(topple);
    at.multiply(matrix);
    posts.setMatrixAt(i, at);
    posts.instanceMatrix.needsUpdate = true;
    if (index === this.paidAt) {
      this.pancakes.matrix.copy(at);
      this.pancakes.matrixWorldNeedsUpdate = true;
    }
    const { position, normal } = this.planks.attributes;
    for (let corner = 0; corner < CORNERS; corner++) {
      const to = index * CORNERS + corner;
      point.fromBufferAttribute(attributes.position, corner).applyMatrix4(at);
      position.setXYZ(to, point.x, point.y, point.z);
      point.fromBufferAttribute(attributes.normal, corner).transformDirection(at);
      normal.setXYZ(to, point.x, point.y, point.z);
    }
    position.needsUpdate = normal.needsUpdate = true;
  }

  paintNumbers(count) {
    const ctx = this.canvas.getContext('2d');
    ctx.fillStyle = PAINT;
    ctx.fillRect(0, 0, SHEET.width, SHEET.height);
    for (let i = 0; i < count; i++) write(ctx, String(i + 1), (i % ACROSS + 0.5) * CELL, Math.floor(i / ACROSS) * CELL + 50, `800 84px ${SIGN_FONT}`, 110);
  }

  // free: how many places there are left. That number hangs on a nail, so that it can be changed.
  tell(free) {
    const ctx = this.canvas.getContext('2d');
    ctx.fillStyle = PAINT;
    ctx.fillRect(512, 0, 512, 512);
    ctx.fillStyle = BLUE;
    ctx.fillRect(530, 18, 120, 120);
    write(ctx, 'P', 590, 84, `800 112px ${SIGN_FONT}`, 110, PAINT);
    write(ctx, 'REINU PARKLA', 834, 56, `800 54px ${SIGN_FONT}`, 340);
    write(ctx, '2 pannkooki tund', 834, 112, `600 40px ${SIGN_FONT}`, 340);
    ctx.fillStyle = INK;
    ctx.fillRect(530, 160, 476, 5);
    write(ctx, 'KOHTI 14', 680, 226, `700 48px ${SIGN_FONT}`, 290);
    write(ctx, 'VABU', 680, 316, `700 60px ${SIGN_FONT}`, 290);
    ctx.fillStyle = '#f6f2e6';
    ctx.fillRect(856, 190, 132, 172);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeRect(856, 190, 132, 172);
    write(ctx, String(free), 922, 284, `800 150px ${SIGN_FONT}`, 120);
    this.map.needsUpdate = true;
  }
}
