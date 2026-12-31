import * as THREE from 'three';
import { villageMaterial } from './lighting.js';
import { Figure } from './sculpt.js';
import { FLAME, flickerOf, stormLantern } from './stormLantern.js';

const ROPE = { tiedAt: 3.75, sag: 0.34, thickness: 0.011, steps: 28 };
const POST = { above: 4.0, sunk: 0.5, radius: 0.045 };
const PEGS = { width: 0.018, height: 0.085, depth: 0.034 };
const SHEET = { width: 2.3, height: 1.02 };
const LANTERN = { at: 1.55, out: 0.16, shines: 3.6, glows: 0.5 };
const LIT_WITHIN = 80;
const PEG = [0.42, 0.27, 0.14];
const WOOD = [0.23, 0.17, 0.12];
const SHEET_THICKNESS = 0.012;

const mirrored = (points) => [...points, ...[...points].reverse().map(([x, y]) => [-x, y])];
export const SHAPES = {
  longJohns: { outline: mirrored([[0.012, -0.40], [0.055, -0.98], [0.17, -0.98], [0.215, -0.45], [0.20, 0]]), seams: [[[0, 0], [0, -0.38]], [[-0.20, -0.06], [0.20, -0.06]], [[0.06, -0.92], [0.17, -0.92]], [[-0.06, -0.92], [-0.17, -0.92]]] },
  shirt: { outline: mirrored([[0, -0.72], [0.23, -0.72], [0.22, -0.30], [0.43, -0.45], [0.51, -0.33], [0.26, -0.03], [0.09, 0]]), seams: [[[0, 0], [0, -0.72]], [[0.22, -0.30], [0.26, -0.03]], [[-0.22, -0.30], [-0.26, -0.03]]] },
  sock: { outline: [[-0.06, 0], [0.055, 0], [0.055, -0.25], [0.12, -0.30], [0.20, -0.33], [0.19, -0.42], [0.05, -0.43], [-0.05, -0.41], [-0.065, -0.30]], seams: [[[-0.06, -0.05], [0.055, -0.05]]] },
  mitten: { outline: [[-0.065, 0], [0.055, 0], [0.065, -0.10], [0.13, -0.09], [0.145, -0.16], [0.075, -0.20], [0.065, -0.29], [0, -0.34], [-0.065, -0.29], [-0.08, -0.18]], seams: [[[-0.065, -0.07], [0.06, -0.07]]] },
  towel: { outline: mirrored([[0, -0.76], [0.24, -0.76], [0.24, 0]]), seams: [[[-0.24, -0.72], [0.24, -0.72]]] },
};
// What hangs beside the sheet: how far from the middle of the road, in metres, and its colour. stripes: a second colour, how often it comes and which share of the cloth it takes.
const LAUNDRY = [
  { shape: 'longJohns', at: -1.66, color: '#cdc6b2', patch: { at: [0.115, -0.62], color: '#8f3128' } },
  { shape: 'sock', at: -2.24, color: '#a32a20', stripes: { color: '#d8d2c0', every: 0.085, share: 0.42 } },
  { shape: 'sock', at: -2.60, color: '#2b4a86', stripes: { color: '#d8d2c0', every: 0.085, share: 0.42 } },
  { shape: 'towel', at: -3.16, color: '#d6d0bf', stripes: { color: '#9c2c22', every: 0.62, share: 0.10 } },
  { shape: 'shirt', at: 1.86, color: '#b9c1cb', stripes: { color: '#3b5688', every: 0.075, share: 0.36 } },
  { shape: 'mitten', at: 2.66, color: '#2f5f3c', stripes: { color: '#d8d2c0', every: 0.11, share: 0.22 } },
  { shape: 'mitten', at: 3.00, color: '#2f5f3c', stripes: { color: '#d8d2c0', every: 0.11, share: 0.22 } },
];
const CELL = { metres: 1.10, pixels: 384, across: 4 };
const ABOVE = 0.03;

// Every piece in a cell of its own, with seams, rounded edges and frost on whatever hangs lowest.
function paintedLaundry() {
  const { metres, pixels, across } = CELL;
  const canvas = Object.assign(document.createElement('canvas'), { width: pixels * across, height: pixels * Math.ceil(LAUNDRY.length / across) });
  const ctx = canvas.getContext('2d');
  LAUNDRY.forEach(({ shape, color, stripes, patch }, i) => {
    const { outline, seams } = SHAPES[shape];
    const lowest = Math.min(...outline.map(([, y]) => y));
    ctx.save();
    ctx.translate(((i % across) + 0.5) * pixels, (Math.floor(i / across) + ABOVE) * pixels);
    ctx.scale(pixels / metres, -pixels / metres);
    ctx.beginPath();
    outline.forEach(([x, y], k) => {
      const [nextX, nextY] = outline[(k + 1) % outline.length];
      const [middleX, middleY] = [(x + nextX) / 2, (y + nextY) / 2];
      if (k === 0) ctx.moveTo(middleX, middleY);
      else {
        ctx.lineTo(x * 0.92 + outline[k - 1][0] * 0.08, y * 0.92 + outline[k - 1][1] * 0.08);
        ctx.quadraticCurveTo(x, y, x * 0.92 + nextX * 0.08, y * 0.92 + nextY * 0.08);
      }
    });
    ctx.lineTo(...outline[0]);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = color;
    ctx.fillRect(-1, -2, 2, 3);
    if (stripes) {
      ctx.fillStyle = stripes.color;
      for (let y = -stripes.every * 0.8; y > lowest; y -= stripes.every) ctx.fillRect(-1, y - stripes.every * stripes.share, 2, stripes.every * stripes.share);
    }
    if (patch) {
      ctx.fillStyle = patch.color;
      ctx.fillRect(patch.at[0] - 0.045, patch.at[1] - 0.05, 0.09, 0.10);
    }
    ctx.strokeStyle = 'rgb(40 34 28 / .45)';
    ctx.lineWidth = 0.007;
    for (const [from, to] of seams) {
      ctx.beginPath();
      ctx.moveTo(...from);
      ctx.lineTo(...to);
      ctx.stroke();
    }
    const frost = ctx.createLinearGradient(0, lowest, 0, lowest * 0.45);
    frost.addColorStop(0, 'rgb(232 240 250 / .60)');
    frost.addColorStop(1, 'rgb(232 240 250 / 0)');
    ctx.fillStyle = frost;
    ctx.fillRect(-1, -2, 2, 2);
    ctx.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function paintedSheet() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 454 });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d9d4c6';
  ctx.fillRect(0, 0, 1024, 454);
  for (const x of [256, 512, 768]) {
    const fold = ctx.createLinearGradient(x - 14, 0, x + 14, 0);
    fold.addColorStop(0, 'rgb(90 84 70 / 0)');
    fold.addColorStop(0.5, 'rgb(90 84 70 / .30)');
    fold.addColorStop(1, 'rgb(90 84 70 / 0)');
    ctx.fillStyle = fold;
    ctx.fillRect(x - 14, 0, 28, 454);
  }
  ctx.fillStyle = '#8c1f18';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 290px "Overpass", Arial, sans-serif';
  [...'FINIŠ'].forEach((letter, i) => {
    ctx.save();
    ctx.translate(150 + i * 181, 262 + [6, -8, 4, 10, -6][i]);
    ctx.rotate([-0.04, 0.03, -0.02, 0.05, -0.05][i]);
    ctx.fillText(letter, 0, 0);
    ctx.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function clothOf(i, material) {
  const { metres, across } = CELL;
  const rows = Math.ceil(LAUNDRY.length / across);
  const geometry = new THREE.PlaneGeometry(metres, metres).translate(0, metres * (ABOVE - 0.5), 0);
  const { uv } = geometry.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % across) + uv.getX(k)) / across, 1 - (Math.floor(i / across) + 1 - uv.getY(k)) / rows);
  return new THREE.Mesh(geometry, material);
}

// Frozen stiff laundry between two posts, and a sheet with a word on it: the start and the end of a lap.
export class WashingLine {
  constructor(scene, village) {
    Object.assign(this, { village, clock: 0, solids: [] });
    this.root = new THREE.Group();
    this.root.visible = false;
    const wood = villageMaterial({ vertexColors: true, roughness: 0.92 }, { wrap: 0.2, snowCover: 0 });
    const cloth = villageMaterial({ map: paintedLaundry(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.94 }, { snowCover: 0, wrap: 0.35, ambient: 1.5 });
    this.posts = [-1, 1].map(() => {
      const post = new Figure().add(new THREE.CylinderGeometry(POST.radius, POST.radius * 1.2, POST.above + POST.sunk, 10), WOOD, new THREE.Matrix4().setPosition(0, (POST.above - POST.sunk) / 2, 0)).build(wood);
      const lantern = stormLantern(villageMaterial({ color: 0x3a3f42, roughness: 0.5, metalness: 0.6 }, { snowCover: 0 }));
      post.add(lantern);
      this.root.add(post);
      return { post, lantern };
    });
    this.rope = new THREE.Mesh(new THREE.BufferGeometry(), villageMaterial({ color: 0x8f8672, roughness: 0.95 }, { snowCover: 0 }));
    this.sheet = new THREE.Mesh(new THREE.BoxGeometry(SHEET.width, SHEET.height, SHEET_THICKNESS), villageMaterial({ map: paintedSheet(), roughness: 0.9 }, { snowCover: 0, wrap: 0.35, ambient: 1.5 }));
    this.sheet.geometry.translate(0, -SHEET.height / 2, 0);
    this.laundry = [{ mesh: this.sheet, at: 0, pegs: [-1.08, 0, 1.08] }, ...LAUNDRY.map(({ shape, at }, i) => ({ mesh: clothOf(i, cloth), at, pegs: SHAPES[shape].outline.filter(([, y]) => y === 0).map(([x]) => x * 0.8) }))];
    for (const { mesh, pegs } of this.laundry) {
      const wooden = new Figure();
      for (const x of pegs) wooden.add(new THREE.BoxGeometry(PEGS.width, PEGS.height, PEGS.depth), PEG, new THREE.Matrix4().setPosition(x, 0.012, 0));
      mesh.add(wooden.build(wood));
    }
    this.root.add(this.rope, ...this.laundry.map(({ mesh }) => mesh));
    this.glows = this.posts.map(() => ({ position: new THREE.Vector3(0, -99, 0), color: new THREE.Color(0, 0, 0) }));
    village.post.lamps.push(...this.glows);
    this.rope.visible = false;
    scene.add(this.root);
  }

  get isUp() {
    return this.root.visible;
  }

  get distance() {
    const { x, z } = this.village.physics;
    return Math.hypot(this.middle.x - x, this.middle.z - z);
  }

  // posts: the left and the right one, as seen by whoever drives towards the line.
  putUp(posts) {
    this.takeDown();
    const { grid } = this.village.physics;
    const [left, right] = posts.map(({ x, y, z }) => new THREE.Vector3(x, y, z));
    this.middle = left.clone().lerp(right, 0.5);
    const across = right.clone().sub(left);
    this.span = Math.hypot(across.x, across.z);
    this.ends = [left.y, right.y].map((y) => y + ROPE.tiedAt);
    this.root.position.set(this.middle.x, 0, this.middle.z);
    this.root.rotation.y = Math.atan2(-across.z, across.x);
    this.posts.forEach(({ post, lantern }, i) => {
      const side = i ? 1 : -1;
      post.position.set((side * this.span) / 2, posts[i].y, 0);
      lantern.position.set(-side * LANTERN.out, LANTERN.at, 0);
    });
    const points = Array.from({ length: ROPE.steps + 1 }, (_, i) => this.ropeAt((i / ROPE.steps - 0.5) * this.span));
    this.rope.geometry.dispose();
    this.rope.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), ROPE.steps, ROPE.thickness, 6);
    this.solids = posts.map(({ x, z }) => ({ x, z, r: POST.radius + 0.03, kind: 'post' }));
    for (const solid of this.solids) grid.add(solid);
    this.root.visible = this.rope.visible = true;
    this.root.updateMatrixWorld(true);
    this.sway();
  }

  takeDown() {
    for (const solid of this.solids) this.village.physics.grid.remove(solid);
    this.solids = [];
    this.root.visible = false;
    for (const { color } of this.glows) color.setScalar(0);
  }

  ropeAt(x) {
    const t = x / this.span + 0.5;
    return new THREE.Vector3(x, this.ends[0] + (this.ends[1] - this.ends[0]) * t - ROPE.sag * 4 * t * (1 - t), 0);
  }

  // Stiff as boards, so they swing and never flutter.
  sway() {
    this.laundry.forEach(({ mesh, at }, i) => {
      mesh.position.copy(this.ropeAt(at));
      mesh.rotation.set(0.07 * Math.sin(this.clock * (1.5 + 0.13 * i) + i * 1.9) + 0.03, 0.05 * Math.sin(this.clock * 0.8 + i * 2.3), 0);
    });
  }

  update(dt) {
    if (!this.isUp) return;
    this.clock += dt;
    this.sway();
    this.posts.forEach(({ lantern }, i) => {
      lantern.getWorldPosition(this.glows[i].position);
      this.glows[i].color.copy(FLAME.light).multiplyScalar(LANTERN.glows * flickerOf(this.clock + i));
    });
    const { distance } = this;
    if (distance > LIT_WITHIN) return;
    const strength = LANTERN.shines * flickerOf(this.clock);
    const position = this.root.localToWorld(new THREE.Vector3(0, this.ends[0] - 1.9, 0));
    this.village.limelight.askForLamp(this, { position, color: FLAME.light.clone().multiplyScalar(strength), distance });
  }
}
