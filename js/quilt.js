import * as THREE from 'three';
import { textureOf } from './coachwork.js';
import { villageMaterial } from './lighting.js';
import { v3 } from './sculpt.js';
import { clamp, makeRandom } from './util.js';

const PATCH = 0.165;
// The cloth repeats itself after this many scraps each way, and every scrap is painted this large.
const REPEATS = 12;
const PAINTED = 42;
const SCRAPS = [['#8e2f2a', '#d8c9a8'], ['#cdbb94', '#7c3a2e'], ['#2f4a72', '#c9c2b0'], ['#b98436', '#5a2f1c'], ['#3c5d44', '#cdbf97'], ['#8b5160', '#e0cfc0'], ['#7d8288', '#2e3a4a'], ['#5b3e63', '#cbb98e']];
const THREAD = 'rgba(232, 222, 196, 0.75)';
const STUFFED = { least: 0.020, more: 0.024 };
// How much of it hangs down over the face of the radiator, and from where on.
const FLAP = { from: 0.76, drops: 0.50 };
const COVERS = { rear: 1.47, front: 2.615, low: 0.30 };
const GRID = { across: 96, along: 72 };
const FOLDED = { wide: 0.66, high: 0.215, deep: 0.46, layers: 4, bulge: 0.016 };

const fraction = (value) => value - Math.floor(value);
// 0 at a seam, 1 in the middle of a scrap.
const puffed = (across, along) => Math.sqrt(Math.max(0, Math.sin(Math.PI * fraction(across / PATCH)) * Math.sin(Math.PI * fraction(along / PATCH))));

const PRINTS = {
  plain() {},
  dots: (ctx, size) => {
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc(size * (0.2 + 0.3 * (i % 3)), size * (0.2 + 0.3 * Math.floor(i / 3)), size * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  stripes: (ctx, size) => {
    for (let i = 0; i < 5; i++) ctx.fillRect(size * (0.08 + i * 0.2), 0, size * 0.07, size);
  },
  checks: (ctx, size) => {
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(size * (0.08 + i * 0.34), 0, size * 0.16, size);
      ctx.fillRect(0, size * (0.08 + i * 0.34), size, size * 0.16);
    }
    ctx.globalAlpha = 1;
  },
};

// Dresses, curtains and somebody's Sunday shirt.
function patchwork() {
  const random = makeRandom(1952);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = REPEATS * PAINTED;
  const ctx = canvas.getContext('2d');
  const prints = Object.values(PRINTS);
  let before = null;
  for (let i = 0; i < REPEATS ** 2; i++) {
    const [cloth, print] = random.pick(SCRAPS.filter((scrap) => scrap !== before));
    before = SCRAPS.find(([other]) => other === cloth);
    ctx.save();
    ctx.translate((i % REPEATS) * PAINTED, Math.floor(i / REPEATS) * PAINTED);
    ctx.fillStyle = cloth;
    ctx.fillRect(0, 0, PAINTED, PAINTED);
    ctx.fillStyle = print;
    random.pick(prints)(ctx, PAINTED);
    ctx.strokeStyle = 'rgba(20, 14, 10, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, PAINTED, PAINTED);
    ctx.strokeStyle = THREAD;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(4, 4, PAINTED - 8, PAINTED - 8);
    ctx.restore();
  }
  return canvas;
}

export function quiltCloth() {
  const map = textureOf(patchwork());
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return villageMaterial({ map, roughness: 0.95, side: THREE.DoubleSide }, { wrap: 0.5, ambient: 1.5, snowCover: 0.4, isVan: true });
}

// Lays the cloth along metres, so that seams and stuffing meet.
function sew(geometry, metres) {
  const { uv, position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, ...metres(i).map((at) => at / (PATCH * REPEATS)));
  geometry.computeVertexNormals();
  return geometry;
}

// Somebody's grandmother sewed it for a bed. It fits the bonnet of a lorry as if made for it.
export function quiltOver(shape) {
  const { rear, front, low } = COVERS;
  const lying = (across, along) => {
    const share = 1 - Math.abs(across) * (1 - low);
    const hangs = clamp((along - FLAP.from) / (1 - FLAP.from), 0, 1);
    const z = rear + (front - rear) * Math.min(1, along / FLAP.from);
    const point = shape.hoodSection(z, share);
    point.x *= Math.sign(across) || 1;
    point.y -= hangs * FLAP.drops;
    point.z += 0.055 * Math.min(1, hangs * 6) + 0.012 * Math.sin(point.x * 14) * hangs;
    return point;
  };
  const geometry = new THREE.PlaneGeometry(1, 1, GRID.across, GRID.along);
  const { position, uv } = geometry.attributes;
  const [ahead, aside] = [v3(0, 0, 0), v3(0, 0, 0)];
  const metres = [];
  for (let i = 0; i < position.count; i++) {
    const [across, along] = [1 - uv.getX(i) * 2, uv.getY(i)];
    const point = lying(across, along);
    aside.copy(lying(Math.min(1, across + 0.01), along)).sub(lying(Math.max(-1, across - 0.01), along));
    ahead.copy(lying(across, Math.min(1, along + 0.01))).sub(lying(across, Math.max(0, along - 0.01)));
    const out = ahead.cross(aside).normalize();
    metres.push([across * 0.99, along * 1.65]);
    point.addScaledVector(out, STUFFED.least + STUFFED.more * puffed(...metres[i]));
    position.setXYZ(i, point.x, point.y, point.z);
  }
  return sew(geometry, (i) => metres[i]);
}

// Folded twice and put aside. Its origin is under its middle.
export function foldedQuilt() {
  const { wide, high, deep, layers, bulge } = FOLDED;
  const geometry = new THREE.BoxGeometry(wide, high, deep, 24, 16, 18).translate(0, high / 2, 0);
  const { position } = geometry.attributes;
  const metres = [];
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const round = Math.sqrt(Math.abs(Math.sin((Math.PI * layers * y) / high))) * bulge - bulge;
    const sunk = 0.045 * Math.max(Math.abs(x) / (wide / 2), Math.abs(z) / (deep / 2)) ** 6 * (y / high);
    position.setXYZ(i, x + Math.sign(x) * round, y - sunk + 0.012 * puffed(x, z) * (y / high), z + Math.sign(z) * round);
    metres.push([x + 0.4 * y, z + y]);
  }
  return sew(geometry, (i) => metres[i]);
}
