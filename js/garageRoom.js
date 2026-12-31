import * as THREE from 'three';
import { Interior } from './interior.js';
import { DRAWN } from './carShape.js';
import { drapeSheet } from './dustSheet.js';
import { makeRandom, smoothstep } from './util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const color = (hex) => new THREE.Color(hex);
const lit = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const tilted = (x, y, z) => new THREE.Euler(x, y, z);

const [LEFT, RIGHT, BACK, FRONT, CEILING] = [-4.5, 4.5, -3.9, 7.6, 3.55];
const TURNTABLE = { radius: 2.32, top: 0.055 };
const BENCH = { x: -2.35, z: -3.45, width: 2.7, depth: 0.72, top: 0.90 };
const STOVE = { x: 3.45, z: -2.85 };
const [WOOD, DARK_WOOD, OLD_WOOD] = [color(0x9a7650), color(0x4f3522), color(0x7d6a55)];
const [STEEL, RUST, RUBBER, RED, BLUE, GREEN, CREAM] = [0x9aa0a6, 0x7a3e20, 0x16171a, 0x9a2418, 0x24508a, 0x3c6b46, 0xd9cdb0].map(color);
const SHEET = 0x8b8474;
const SHADE = { beyond: 0.5, above: 0.006, underBody: 0.74, underWheel: 0.45, insideSides: 0.07, insideEnds: 0.25 };
const BOARDS_IN_TEXTURE = 8;
const TEXTURE_LENGTH = 1.5;
const LAMP = 104;
const PULLED_UP_IN = 1.4;
const CLEARS_ROOF = 0.45;
const FONT = '"Overpass", Arial, sans-serif';

// What a car keeps from the lamps, for screens that draw no shadows, and for the crevices on those that do.
function shadeUnder({ shape, dynamics }) {
  const { halfWidth, offCentre = 0 } = shape.plan;
  const halfLength = (shape.nose - shape.tail) / 2;
  const [reachesAcross, reachesAlong] = [halfWidth + SHADE.beyond, halfLength + SHADE.beyond];
  const [across, along] = [96, 192];
  const texture = new THREE.CanvasTexture(painted(across, along, (ctx) => {
    const picture = ctx.createImageData(across, along);
    for (let i = 0; i < across * along; i++) {
      const x = (((i % across) + 0.5) / across * 2 - 1) * reachesAcross;
      const z = ((Math.floor(i / across) + 0.5) / along * 2 - 1) * reachesAlong;
      const body = smoothstep(0.46, -0.06, Math.hypot(Math.max(0, Math.abs(x) - halfWidth + SHADE.insideSides), Math.max(0, Math.abs(z) - halfLength + SHADE.insideEnds)));
      const wheels = dynamics.stance.wheels.map((wheel) => smoothstep(1, 0, Math.hypot((x + offCentre - wheel.x) / 0.26, (z + wheel.z) / 0.38)));
      picture.data[i * 4 + 3] = 255 * Math.min(0.94, body * SHADE.underBody + Math.max(...wheels) * SHADE.underWheel);
    }
    ctx.putImageData(picture, 0, 0);
  }));
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(reachesAcross * 2, reachesAlong * 2), new THREE.MeshBasicMaterial({ map: texture, color: 0x000000, transparent: true, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(offCentre, SHADE.above, 0);
  return shade;
}

// Here the card stands beside the car, as the stylesheet has it.
const LOW_SCREEN = 400;
export const GARAGE_VIEWS = {
  car: { eye: [0, 1.62, 5.9], aim: [0, 0.36, 0], fov: 40, wide: { eye: [-1.35, 1.55, 6.1], aim: [-1.35, 0.72, 0], fov: 40, below: LOW_SCREEN }, upright: { eye: [0, 1.95, 7.4], aim: [0, -0.12, 0], fov: 38 } },
  long: { eye: [0, 1.72, 6.9], aim: [0, 0.34, 0], fov: 42, wide: { eye: [-1.55, 1.65, 7.1], aim: [-1.55, 0.74, 0], fov: 42, below: LOW_SCREEN }, upright: { eye: [0, 1.95, 7.45], aim: [0, -0.35, 0], fov: 46 } },
  bus: { eye: [0, 1.85, 7.45], aim: [0, 0.95, 0], fov: 58, wide: { eye: [-1.5, 1.8, 7.45], aim: [-1.5, 1.05, 0], fov: 56, below: LOW_SCREEN }, upright: { eye: [0, 1.95, 7.45], aim: [0, 0.05, 0], fov: 56 } },
};

function painted(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  return canvas;
}

function sign(ctx, w, h) {
  ctx.fillStyle = '#1f4a86';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#efe9d8';
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, w - 32, h - 32);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#efe9d8';
  ctx.font = `800 92px ${FONT}`;
  ctx.fillText('KÜLA GARAAŽ', w / 2, 122);
  ctx.font = `500 36px ${FONT}`;
  ctx.fillText('Parandame kõike peale ilma', w / 2, 182);
}

function calendar(ctx, w, h) {
  ctx.fillStyle = '#efe8d6';
  ctx.fillRect(0, 0, w, h);
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.5);
  sky.addColorStop(0, '#79a9cf');
  sky.addColorStop(1, '#e7d9b4');
  ctx.fillStyle = sky;
  ctx.fillRect(12, 12, w - 24, h * 0.48);
  ctx.fillStyle = '#5b8a45';
  ctx.fillRect(12, h * 0.36, w - 24, h * 0.145);
  // July's picture: a tractor, seen from its best side.
  ctx.fillStyle = '#b5301f';
  ctx.fillRect(w * 0.42, h * 0.27, w * 0.32, h * 0.08);
  ctx.fillRect(w * 0.30, h * 0.18, w * 0.15, h * 0.17);
  ctx.fillStyle = '#1c1c1c';
  for (const [x, r] of [[0.36, 0.085], [0.70, 0.052]]) {
    ctx.beginPath();
    ctx.arc(w * x, h * 0.385, h * r, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#7a1c14';
  ctx.textAlign = 'center';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('JUULI 1984', w / 2, h * 0.585);
  ctx.font = `500 17px ${FONT}`;
  ctx.fillStyle = '#2b2b2b';
  for (let day = 0; day < 31; day++) ctx.fillText(day + 1, w * (0.14 + (day % 7) * 0.12), h * (0.665 + Math.floor(day / 7) * 0.068));
}

function nightView(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#091931');
  sky.addColorStop(1, '#2b4c70');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const random = makeRandom(5);
  ctx.fillStyle = '#0a1828';
  for (let i = 0; i < 22; i++) {
    const [x, tall] = [random.range(0, w), random.range(0.25, 0.55) * h];
    ctx.beginPath();
    ctx.moveTo(x - tall * 0.2, h * 0.78);
    ctx.lineTo(x, h * 0.78 - tall);
    ctx.lineTo(x + tall * 0.2, h * 0.78);
    ctx.fill();
  }
  ctx.fillStyle = '#8aa6c2';
  ctx.fillRect(0, h * 0.77, w, h * 0.23);
  ctx.fillStyle = 'rgb(235 244 255 / .8)';
  for (let i = 0; i < 70; i++) {
    ctx.beginPath();
    ctx.arc(random.range(0, w), random.range(0, h), random.range(0.8, 2.6), 0, 7);
    ctx.fill();
  }
}

// The village garage: a plank turntable in the middle, and everything that might come in useful round the walls.
export class GarageRoom extends Interior {
  static async build(village, pause) {
    const room = new GarageRoom(village);
    room.buildShell();
    room.buildTurntable();
    room.buildBench();
    room.buildTyres();
    room.buildStove();
    await pause();
    room.light();
    room.settle([0, 1.5, 1.2]);
    return room;
  }

  constructor(village) {
    super(village);
    this.views = GARAGE_VIEWS;
    this.stage = new THREE.Group();
    this.sheets = new Map();
    this.shades = new Map();
    this.sheetCloth = new THREE.MeshStandardMaterial({ color: SHEET, roughness: 0.95, side: THREE.DoubleSide });
    this.pulled = null;
    this.add(this.stage, 0, TURNTABLE.top, 0);
  }

  get contactShade() {
    return 0.8;
  }

  buildShell() {
    const { kit } = this;
    this.floorAndCeiling('plaster', [LEFT, BACK], [RIGHT, FRONT], 0, color(0x6b665e));
    this.floorAndCeiling('boardH', [LEFT, BACK], [RIGHT, FRONT], CEILING, color(0x6d5842), true);
    this.wall('boardV', [LEFT, BACK], [RIGHT, BACK], 0, CEILING, color(0x8a745c));
    this.wall('brick', [RIGHT, BACK], [RIGHT, FRONT], 0, CEILING, color(0xb9ab9a));
    this.wall('brick', [LEFT, FRONT], [LEFT, BACK], 0, CEILING, color(0xb9ab9a));
    this.wall('boardV', [RIGHT, FRONT], [LEFT, FRONT], 0, CEILING, color(0x8a745c));
    for (const z of [-2.6, -0.4, 1.8, 4.0, 6.2]) kit.box('boardH', 0, CEILING - 0.09, z, RIGHT - LEFT, 0.18, 0.16, DARK_WOOD, { skipBottom: false });
    this.picture(painted(1024, 224, sign), 0.95, 2.52, BACK + 0.03, 2.3, 0.50, 0);
    this.picture(painted(320, 460, calendar), 2.62, 1.62, BACK + 0.03, 0.40, 0.575, 0);
    this.picture(painted(512, 400, nightView), 1.55, 1.52, BACK + 0.02, 1.20, 0.94, 0, { isLit: true, brightness: 0.4 });
    const frame = (x, y, w, h) => kit.box('paint', x, y, BACK + 0.05, w, h, 0.07, CREAM, { skipBottom: false });
    for (const s of [-1, 1]) {
      frame(1.55 + s * 0.62, 1.52, 0.08, 1.10);
      frame(1.55, 1.52 + s * 0.50, 1.32, 0.08);
    }
    frame(1.55, 1.52, 0.04, 0.94);
    kit.box('boardH', 1.55, 0.985, BACK + 0.12, 1.40, 0.04, 0.22, OLD_WOOD);
    kit.cylinder('metal', v3(1.16, 1.0, BACK + 0.13), v3(1.16, 1.14, BACK + 0.13), 0.045, 0.045, 16, RED);
    kit.cylinder('polish', v3(1.94, 1.0, BACK + 0.13), v3(1.94, 1.12, BACK + 0.13), 0.040, 0.040, 16, color(0x7e9c94));
  }

  buildTurntable() {
    const { radius, top } = TURNTABLE;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.03, radius + 0.05, top - 0.006, 72), new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0.9, color: 0x55504a }));
    ring.position.y = -top / 2 - 0.003;
    ring.receiveShadow = true;
    const planks = 18;
    const width = (radius * 2) / planks;
    this.turning = new THREE.Group();
    for (let i = 0; i < planks; i++) {
      const x = -radius + (i + 0.5) * width;
      const length = 2 * Math.sqrt(Math.max(0.05, radius ** 2 - (Math.abs(x) + width * 0.42) ** 2));
      const shade = 0.80 + 0.35 * Math.abs(Math.sin(i * 12.9));
      const plank = new THREE.Mesh(this.plankGeometry(i, width - 0.010, length), new THREE.MeshStandardMaterial({ map: this.materials.boardH.map, roughness: 0.85, color: color(0x8a6a48).multiplyScalar(shade) }));
      plank.position.set(x, -0.011, 0);
      plank.receiveShadow = true;
      this.turning.add(plank);
    }
    this.stage.add(ring, this.turning);
  }

  // Each plank shows one board of the texture, along its whole length.
  plankGeometry(i, width, length) {
    const geometry = new THREE.BoxGeometry(width, 0.022, length);
    const { position, uv } = geometry.attributes;
    for (let k = 0; k < position.count; k++) uv.setXY(k, position.getZ(k) / TEXTURE_LENGTH + i * 0.37, ((i % BOARDS_IN_TEXTURE) + 0.5 + (position.getX(k) / width) * 0.8) / BOARDS_IN_TEXTURE);
    return geometry;
  }

  buildBench() {
    const { kit } = this;
    const { x, z, width, depth, top } = BENCH;
    kit.box('boardH', x, top - 0.035, z, width, 0.07, depth, WOOD, { skipBottom: false });
    for (const s of [-1, 1]) for (const d of [-1, 1]) kit.box('boardV', x + s * (width / 2 - 0.08), (top - 0.07) / 2, z + d * (depth / 2 - 0.07), 0.09, top - 0.07, 0.09, DARK_WOOD);
    kit.box('boardH', x, 0.32, z, width - 0.2, 0.035, depth - 0.12, OLD_WOOD);
    this.buildVice(x + 0.95, top, z + 0.20);
    kit.box('paint', x - 0.85, top + 0.13, z - 0.05, 0.46, 0.26, 0.24, RED);
    kit.box('metal', x - 0.85, top + 0.275, z - 0.05, 0.20, 0.03, 0.03, STEEL);
    for (const [dx, height, tint] of [[-0.35, 0.14, GREEN], [-0.22, 0.11, BLUE], [0.38, 0.16, CREAM]]) kit.cylinder('paint', v3(x + dx, top, z - 0.18), v3(x + dx, top + height, z - 0.18), 0.052, 0.052, 18, tint);
    for (const [dx, w, h, tint] of [[-0.9, 0.50, 0.30, color(0x86653f)], [-0.25, 0.44, 0.24, color(0x6f7f56)], [0.55, 0.62, 0.34, color(0x8a5a34)]]) kit.box('boardH', x + dx, 0.34 + h / 2, z, w, h, 0.42, tint);
    kit.box('boardV', x, 1.72, BACK + 0.03, width - 0.1, 0.95, 0.03, color(0x5e4a37));
    this.hangTools(x, BACK + 0.06);
    kit.box('boardH', x, 2.34, BACK + 0.15, width - 0.1, 0.035, 0.28, OLD_WOOD);
    for (let i = 0; i < 9; i++) {
      const [jx, h] = [x - 1.12 + i * 0.28, 0.12 + 0.06 * Math.abs(Math.sin(i * 7.1))];
      kit.cylinder(i % 3 ? 'paint' : 'polish', v3(jx, 2.36, BACK + 0.15), v3(jx, 2.36 + h, BACK + 0.15), 0.055, 0.055, 16, [GREEN, RED, CREAM, BLUE, color(0xb58a2a)][i % 5]);
    }
  }

  buildVice(x, y, z) {
    const { kit } = this;
    kit.cylinder('metal', v3(x, y, z), v3(x, y + 0.05, z), 0.09, 0.08, 18, BLUE);
    kit.box('metal', x, y + 0.11, z - 0.03, 0.15, 0.12, 0.12, BLUE);
    kit.box('metal', x, y + 0.12, z + 0.10, 0.15, 0.10, 0.05, BLUE);
    kit.cylinder('metal', v3(x, y + 0.09, z - 0.02), v3(x, y + 0.09, z + 0.26), 0.014, 0.014, 10, STEEL);
    kit.cylinder('metal', v3(x - 0.09, y + 0.09, z + 0.25), v3(x + 0.09, y + 0.09, z + 0.25), 0.008, 0.008, 8, STEEL);
  }

  hangTools(x, z) {
    const { kit } = this;
    for (let i = 0; i < 6; i++) {
      const [tx, length] = [x - 1.12 + i * 0.13, 0.17 + i * 0.035];
      kit.box('metal', tx, 1.98 - length / 2, z, 0.022, length, 0.010, STEEL);
      for (const y of [1.98, 1.98 - length]) kit.cylinder('metal', v3(tx, y, z - 0.007), v3(tx, y, z + 0.008), 0.026, 0.026, 12, STEEL);
    }
    for (const [dx, tint] of [[-0.12, RED], [0.02, GREEN], [0.14, color(0xb58a2a)]]) {
      kit.cylinder('paint', v3(x + dx, 1.98, z), v3(x + dx, 1.86, z), 0.017, 0.014, 10, tint);
      kit.cylinder('metal', v3(x + dx, 1.86, z), v3(x + dx, 1.68, z), 0.006, 0.006, 8, STEEL);
    }
    kit.cylinder('boardV', v3(x + 0.40, 2.02, z), v3(x + 0.40, 1.66, z), 0.015, 0.018, 10, WOOD);
    kit.box('metal', x + 0.40, 2.03, z, 0.15, 0.05, 0.045, color(0x4a4d50));
    kit.box('metal', x + 0.86, 1.86, z, 0.44, 0.11, 0.006, STEEL, { tilt: tilted(0, 0, -0.12) });
    kit.box('boardV', x + 1.10, 1.83, z, 0.11, 0.13, 0.025, RED, { tilt: tilted(0, 0, -0.12) });
    kit.cylinder('paint', v3(x - 0.75, 1.46, z), v3(x - 0.75, 1.46, z + 0.06), 0.15, 0.15, 24, color(0x2c2c2e));
    kit.cylinder('paint', v3(x - 0.75, 1.46, z), v3(x - 0.75, 1.46, z + 0.065), 0.10, 0.10, 24, color(0x5e4a37));
  }

  buildTyres() {
    const { kit } = this;
    const tyre = (x, y, z) => {
      const [r, tube] = [0.215, 0.085];
      const point = (a, b) => {
        const [turn, around] = [a * Math.PI * 2, b * Math.PI * 2];
        const out = r + Math.cos(around) * tube;
        return v3(x + Math.cos(turn) * out, y + Math.sin(around) * tube * 1.05, z + Math.sin(turn) * out);
      };
      kit.grid('cloth', 30, 12, point, RUBBER, { flip: true });
    };
    for (const [x, z, count] of [[-3.95, 1.0, 4], [-3.92, 0.33, 2], [3.98, 1.3, 3]]) for (let i = 0; i < count; i++) tyre(x + Math.sin(i * 5) * 0.03, 0.09 + i * 0.172, z);
    for (const [x, z, tint] of [[3.95, 0.35, GREEN], [3.95, 0.02, RUST]]) {
      kit.box('metal', x, 0.23, z, 0.36, 0.46, 0.17, tint);
      kit.box('metal', x, 0.485, z, 0.16, 0.035, 0.03, tint);
      kit.cylinder('metal', v3(x + 0.12, 0.46, z), v3(x + 0.12, 0.51, z), 0.03, 0.03, 12, STEEL);
    }
    kit.box('boardH', -3.85, 0.22, -0.75, 0.62, 0.44, 0.75, color(0x8d6b43));
    for (let i = 0; i < 3; i++) kit.cylinder('varnish', v3(-3.30 - i * 0.12, 0.02, BACK + 2.05), v3(-4.36, 2.1 + i * 0.08, BACK + 1.6 + i * 0.16), 0.022, 0.018, 10, [RED, BLUE, WOOD][i]);
  }

  // An oil drum that has become a stove.
  buildStove() {
    const { kit } = this;
    const { x, z } = STOVE;
    const iron = color(0x2a2724);
    kit.cylinder('metal', v3(x, 0.12, z), v3(x, 0.98, z), 0.33, 0.33, 32, iron);
    for (const y of [0.13, 0.42, 0.70, 0.97]) kit.cylinder('metal', v3(x, y - 0.014, z), v3(x, y + 0.014, z), 0.345, 0.345, 32, iron);
    for (const s of [-1, 1]) for (const d of [-1, 1]) kit.box('metal', x + s * 0.2, 0.06, z + d * 0.2, 0.05, 0.12, 0.05, iron);
    kit.cylinder('metal', v3(x, 0.97, z), v3(x, CEILING, z), 0.075, 0.075, 18, iron);
    const mouth = v3(x - 0.20, 0.50, z + 0.275);
    kit.box('glow', mouth.x, mouth.y, mouth.z, 0.24, 0.20, 0.03, lit(1.1, 0.26, 0.03), { tilt: tilted(0, -0.63, 0) });
    this.fire(mouth.x - 0.012, mouth.y - 0.09, mouth.z + 0.025, 0.20, 0.20, -0.63, 1);
    this.stoveLight = this.pointLight(x - 0.55, 0.60, z + 0.75, 0xff7a2e, 5, 6);
    kit.cylinder('metal', v3(x + 0.02, 0.98, z), v3(x + 0.02, 1.13, z), 0.10, 0.085, 20, BLUE);
    kit.cylinder('metal', v3(x + 0.10, 1.06, z), v3(x + 0.19, 1.12, z), 0.016, 0.010, 10, BLUE);
    for (let i = 0; i < 9; i++) kit.cylinder('boardV', v3(4.05, 0.07 + Math.floor(i / 3) * 0.125, -1.98 + (i % 3) * 0.14), v3(4.42, 0.07 + Math.floor(i / 3) * 0.125, -1.98 + (i % 3) * 0.14), 0.062, 0.060, 12, color(0xcbb89a));
  }

  light() {
    const { kit } = this;
    this.scene.add(new THREE.HemisphereLight(0x9fb2c8, 0x5a4a3a, 0.55));
    for (const s of [-1, 1]) {
      kit.box('metal', s * 1.75, CEILING - 0.20, 1.1, 0.16, 0.05, 2.7, CREAM, { skipBottom: false });
      kit.box('glow', s * 1.75, CEILING - 0.245, 1.1, 0.07, 0.045, 2.55, lit(5.2, 4.9, 4.2), { skipBottom: false });
      this.pointLight(s * 2.3, CEILING - 0.45, 2.7, 0xfff0d8, 21, 10);
    }
    this.lamp = this.shadowLight(0.7, CEILING - 0.14, 2.9, [0, 0, -0.1], 0xffe6c4, LAMP, { angle: 1.05, softness: 6, distance: 9, size: 2048 });
    this.lamp.shadow.normalBias = 0.035;
    this.pointLight(BENCH.x + 0.2, 2.1, BENCH.z + 0.55, 0xffc888, 5, 4.5);
    this.halo(1.75, CEILING - 0.24, 1.1, [0.7, 0.66, 0.56]);
    this.halo(-1.75, CEILING - 0.24, 1.1, [0.7, 0.66, 0.56]);
  }

  // A long one stands farther from the bench, and a tall one so close to the lamp that it needs less of it.
  makeRoomFor(car) {
    this.lamp.intensity = LAMP * car.garage.lamps;
    this.stage.position.z = car.garage.forward;
    this.shade?.removeFromParent();
    if (!this.shades.has(car.id)) this.shades.set(car.id, shadeUnder(car));
    this.shade = this.shades.get(car.id);
    this.stage.add(this.shade);
  }

  sheetOver(car) {
    if (!this.sheets.has(car.id)) this.sheets.set(car.id, drapeSheet(car.shape, { ...car.garage.sheet, lift: car.dynamics.clearance - DRAWN.clearance }, this.sheetCloth));
    return this.sheets.get(car.id);
  }

  cover(car) {
    this.uncover();
    this.sheet = this.sheetOver(car);
    this.sheet.position.set(0, 0, 0);
    this.sheet.scale.set(1, 1, 1);
    this.stage.add(this.sheet);
  }

  uncover() {
    this.sheet?.removeFromParent();
    this.sheet = this.pulled = null;
  }

  // Somebody up in the rafters pulls the string.
  pullSheet() {
    this.pulled = 0;
  }

  update(dt) {
    this.stoveLight.intensity = 4.4 + 1.2 * Math.sin(this.fires[0].uTime.value * 9) * Math.sin(this.fires[0].uTime.value * 5.3);
    if (this.pulled === null) return;
    this.pulled = Math.min(1, this.pulled + dt / PULLED_UP_IN);
    const k = this.pulled;
    const gathered = smoothstep(CLEARS_ROOF, 1, k);
    this.sheet.position.y = 4.6 * k ** 1.5;
    this.sheet.scale.set(1 - 0.70 * gathered, 1 + 0.35 * k, 1 - 0.78 * gathered);
    if (k === 1) this.uncover();
  }
}
